from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import hash_password
from app.models.empleado import Empleado
from app.models.organizacion import Area, Role
from app.routers.auth import build_empleado_profile, require_administrador
from app.schemas.empleado import (
    EmpleadoCreate,
    EmpleadoResponse,
    EmpleadoRoleUpdate,
    EmpleadoUpdate,
)
from app.schemas.organizacion import EstadoToggle

router = APIRouter(prefix="/api/v1/empleados", tags=["Empleados"])


def _load_empleado(db: Session, empleado_id: int) -> Empleado | None:
    return db.scalar(
        select(Empleado)
        .options(joinedload(Empleado.area), joinedload(Empleado.role))
        .where(Empleado.id == empleado_id)
    )


@router.get("", response_model=list[EmpleadoResponse])
def listar_empleados(
    solo_activos: bool = Query(default=False, description="Filtrar solo empleados activos"),
    role_id: int | None = Query(default=None, description="Filtrar por rol"),
    area_id: int | None = Query(default=None, description="Filtrar por área"),
    _current: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> list[EmpleadoResponse]:
    stmt = select(Empleado).options(joinedload(Empleado.area), joinedload(Empleado.role))
    if solo_activos:
        stmt = stmt.where(Empleado.is_active.is_(True))
    if role_id is not None:
        stmt = stmt.where(Empleado.role_id == role_id)
    if area_id is not None:
        stmt = stmt.where(Empleado.area_id == area_id)

    stmt = stmt.order_by(Empleado.apellidos_nombres.asc())
    empleados = list(db.scalars(stmt).all())
    return [build_empleado_profile(emp) for emp in empleados]


@router.get("/{empleado_id}", response_model=EmpleadoResponse)
def obtener_empleado(
    empleado_id: int,
    _current: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> EmpleadoResponse:
    empleado = _load_empleado(db, empleado_id)
    if not empleado:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Empleado no encontrado.",
        )
    return build_empleado_profile(empleado)


@router.post("", response_model=EmpleadoResponse, status_code=status.HTTP_201_CREATED)
def crear_empleado(
    payload: EmpleadoCreate,
    _current: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> EmpleadoResponse:
    if db.scalar(select(Empleado).where(Empleado.identificacion == payload.identificacion)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un empleado con esa identificación.",
        )
    if db.scalar(select(Empleado).where(Empleado.email == str(payload.email))):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un empleado con ese correo electrónico.",
        )
    if db.scalar(select(Empleado).where(Empleado.usuario == payload.usuario)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El nombre de usuario ya está en uso.",
        )

    role = db.get(Role, payload.role_id)
    if not role:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El rol seleccionado no existe.",
        )

    if payload.area_id is not None and not db.get(Area, payload.area_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El área seleccionada no existe.",
        )

    empleado = Empleado(
        identificacion=payload.identificacion,
        apellidos_nombres=payload.apellidos_nombres,
        email=str(payload.email),
        usuario=payload.usuario,
        password_hash=hash_password(payload.password),
        area_id=payload.area_id,
        role_id=payload.role_id,
        is_active=payload.is_active,
    )
    db.add(empleado)
    db.commit()

    loaded = _load_empleado(db, empleado.id)
    return build_empleado_profile(loaded)


@router.put("/{empleado_id}", response_model=EmpleadoResponse)
def actualizar_empleado(
    empleado_id: int,
    payload: EmpleadoUpdate,
    _current: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> EmpleadoResponse:
    empleado = db.get(Empleado, empleado_id)
    if not empleado:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Empleado no encontrado.",
        )

    if db.scalar(
        select(Empleado).where(
            Empleado.identificacion == payload.identificacion,
            Empleado.id != empleado_id,
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe otro empleado con esa identificación.",
        )
    if db.scalar(
        select(Empleado).where(
            Empleado.email == str(payload.email),
            Empleado.id != empleado_id,
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe otro empleado con ese correo electrónico.",
        )
    if db.scalar(
        select(Empleado).where(
            Empleado.usuario == payload.usuario,
            Empleado.id != empleado_id,
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe otro empleado con ese nombre de usuario.",
        )

    if not db.get(Role, payload.role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El rol seleccionado no existe.",
        )
    if payload.area_id is not None and not db.get(Area, payload.area_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El área seleccionada no existe.",
        )

    empleado.identificacion = payload.identificacion
    empleado.apellidos_nombres = payload.apellidos_nombres
    empleado.email = str(payload.email)
    empleado.usuario = payload.usuario
    empleado.area_id = payload.area_id
    empleado.role_id = payload.role_id
    empleado.is_active = payload.is_active
    if payload.password:
        empleado.password_hash = hash_password(payload.password)

    db.commit()
    loaded = _load_empleado(db, empleado_id)
    return build_empleado_profile(loaded)


@router.patch("/{empleado_id}/rol", response_model=EmpleadoResponse)
def asignar_rol_empleado(
    empleado_id: int,
    payload: EmpleadoRoleUpdate,
    _current: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> EmpleadoResponse:
    empleado = db.get(Empleado, empleado_id)
    if not empleado:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Empleado no encontrado.",
        )

    if not db.get(Role, payload.role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El rol seleccionado no existe.",
        )

    empleado.role_id = payload.role_id
    db.commit()
    loaded = _load_empleado(db, empleado_id)
    return build_empleado_profile(loaded)


@router.patch("/{empleado_id}/estado", response_model=EmpleadoResponse)
def cambiar_estado_empleado(
    empleado_id: int,
    payload: EstadoToggle,
    current_empleado: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> EmpleadoResponse:
    empleado = db.get(Empleado, empleado_id)
    if not empleado:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Empleado no encontrado.",
        )
    if empleado.id == current_empleado.id and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes desactivar tu propia cuenta.",
        )

    empleado.is_active = payload.is_active
    db.commit()
    loaded = _load_empleado(db, empleado_id)
    return build_empleado_profile(loaded)


@router.delete("/{empleado_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_empleado(
    empleado_id: int,
    current_empleado: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> Response:
    empleado = db.get(Empleado, empleado_id)
    if not empleado:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Empleado no encontrado.",
        )
    if empleado.id == current_empleado.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes eliminar tu propia cuenta.",
        )

    db.delete(empleado)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
