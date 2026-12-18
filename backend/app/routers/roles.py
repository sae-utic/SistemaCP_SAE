from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.empleado import Empleado
from app.models.organizacion import Role
from app.routers.auth import require_administrador
from app.schemas.organizacion import EstadoToggle, RoleCreate, RoleResponse, RoleUpdate

router = APIRouter(prefix="/api/v1/roles", tags=["Roles"])


@router.get("", response_model=list[RoleResponse])
def listar_roles(
    solo_activos: bool = Query(default=False, description="Filtrar solo roles activos"),
    db: Session = Depends(get_db),
) -> list[Role]:
    stmt = select(Role)
    if solo_activos:
        stmt = stmt.where(Role.is_active.is_(True))
    stmt = stmt.order_by(Role.role_name.asc())
    return list(db.scalars(stmt).all())


@router.post("", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
def crear_role(
    payload: RoleCreate,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> Role:
    role_name = payload.role_name.strip()

    if db.scalar(select(Role).where(Role.role_name == role_name)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un rol con ese nombre.",
        )

    role = Role(role_name=role_name, is_active=payload.is_active)
    db.add(role)
    db.commit()
    db.refresh(role)
    return role


@router.put("/{role_id}", response_model=RoleResponse)
def actualizar_role(
    role_id: int,
    payload: RoleUpdate,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> Role:
    role = db.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rol no encontrado.")

    role_name = payload.role_name.strip()
    dup = db.scalar(select(Role).where(Role.role_name == role_name, Role.id != role_id))
    if dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe otro rol con ese nombre.",
        )

    role.role_name = role_name
    db.commit()
    db.refresh(role)
    return role


@router.patch("/{role_id}/estado", response_model=RoleResponse)
def cambiar_estado_role(
    role_id: int,
    payload: EstadoToggle,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> Role:
    role = db.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rol no encontrado.")

    role.is_active = payload.is_active
    db.commit()
    db.refresh(role)
    return role
