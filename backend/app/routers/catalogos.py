from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.catalogos import Ciudad, Pais, Provincia
from app.schemas.catalogos import CiudadResponse, PaisResponse, ProvinciaResponse

router = APIRouter(prefix="/api/v1/catalogos", tags=["Catálogos Geográficos"])


@router.get("/paises", response_model=list[PaisResponse])
def listar_paises(db: Session = Depends(get_db)) -> list[Pais]:
    stmt = select(Pais).order_by(desc(Pais.es_nacional), Pais.nombre.asc())
    return list(db.scalars(stmt).all())


@router.get("/provincias", response_model=list[ProvinciaResponse])
def listar_provincias(
    pais_id: int = Query(..., description="ID del país"),
    db: Session = Depends(get_db),
) -> list[Provincia]:
    stmt = (
        select(Provincia)
        .where(Provincia.pais_id == pais_id)
        .order_by(Provincia.nombre.asc())
    )
    return list(db.scalars(stmt).all())


@router.get("/ciudades", response_model=list[CiudadResponse])
def listar_ciudades(
    provincia_id: int = Query(..., description="ID de la provincia"),
    db: Session = Depends(get_db),
) -> list[Ciudad]:
    stmt = (
        select(Ciudad)
        .where(Ciudad.provincia_id == provincia_id)
        .order_by(Ciudad.nombre.asc())
    )
    return list(db.scalars(stmt).all())
