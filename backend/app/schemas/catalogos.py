from datetime import datetime
from pydantic import BaseModel, ConfigDict


class PaisResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    es_nacional: bool
    created_at: datetime
    updated_at: datetime


class ProvinciaResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pais_id: int
    nombre: str
    created_at: datetime
    updated_at: datetime


class CiudadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    provincia_id: int
    nombre: str
    created_at: datetime
    updated_at: datetime
