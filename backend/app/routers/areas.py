from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.empleado import Empleado
from app.models.organizacion import Area
from app.routers.auth import require_administrador
from app.schemas.organizacion import AreaCreate, AreaResponse, AreaUpdate, EstadoToggle

router = APIRouter(prefix="/api/v1/areas", tags=["Áreas"])


@router.get("", response_model=list[AreaResponse])
def listar_areas(
    solo_activos: bool = Query(default=False, description="Filtrar solo áreas activas"),
    db: Session = Depends(get_db),
) -> list[Area]:
    stmt = select(Area)
    if solo_activos:
        stmt = stmt.where(Area.is_active.is_(True))
    stmt = stmt.order_by(Area.nombre_area.asc())
    return list(db.scalars(stmt).all())


@router.post("", response_model=AreaResponse, status_code=status.HTTP_201_CREATED)
def crear_area(
    payload: AreaCreate,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> Area:
    nombre = payload.nombre_area.strip()
    iniciales = payload.iniciales.strip().upper()

    if db.scalar(select(Area).where(Area.nombre_area == nombre)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un área con ese nombre.",
        )
    if db.scalar(select(Area).where(Area.iniciales == iniciales)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un área con esas iniciales.",
        )

    area = Area(nombre_area=nombre, iniciales=iniciales, is_active=payload.is_active)
    db.add(area)
    db.commit()
    db.refresh(area)
    return area


@router.put("/{area_id}", response_model=AreaResponse)
def actualizar_area(
    area_id: int,
    payload: AreaUpdate,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> Area:
    area = db.get(Area, area_id)
    if not area:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Área no encontrada.")

    nombre = payload.nombre_area.strip()
    iniciales = payload.iniciales.strip().upper()

    dup_nombre = db.scalar(
        select(Area).where(Area.nombre_area == nombre, Area.id != area_id)
    )
    if dup_nombre:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe otra área con ese nombre.",
        )

    dup_iniciales = db.scalar(
        select(Area).where(Area.iniciales == iniciales, Area.id != area_id)
    )
    if dup_iniciales:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe otra área con esas iniciales.",
        )

    area.nombre_area = nombre
    area.iniciales = iniciales
    db.commit()
    db.refresh(area)
    return area


@router.patch("/{area_id}/estado", response_model=AreaResponse)
def cambiar_estado_area(
    area_id: int,
    payload: EstadoToggle,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> Area:
    area = db.get(Area, area_id)
    if not area:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Área no encontrada.")

    area.is_active = payload.is_active
    db.commit()
    db.refresh(area)
    return area
