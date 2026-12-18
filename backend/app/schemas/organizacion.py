from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class AreaCreate(BaseModel):
    nombre_area: str = Field(..., min_length=2, max_length=120)
    iniciales: str = Field(..., min_length=1, max_length=20)
    is_active: bool = True


class AreaUpdate(BaseModel):
    nombre_area: str = Field(..., min_length=2, max_length=120)
    iniciales: str = Field(..., min_length=1, max_length=20)


class EstadoToggle(BaseModel):
    is_active: bool


class AreaResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre_area: str
    iniciales: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class RoleCreate(BaseModel):
    role_name: str = Field(..., min_length=2, max_length=120)
    is_active: bool = True


class RoleUpdate(BaseModel):
    role_name: str = Field(..., min_length=2, max_length=120)


class RoleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role_name: str
    is_active: bool
    created_at: datetime
    updated_at: datetime
