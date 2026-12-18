from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class EmpleadoCreate(BaseModel):
    identificacion: str = Field(..., min_length=5, max_length=30)
    apellidos_nombres: str = Field(..., min_length=3, max_length=150)
    email: EmailStr
    usuario: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6, max_length=128)
    area_id: int | None = None
    role_id: int
    is_active: bool = True

    @field_validator("identificacion", "apellidos_nombres", "usuario")
    @classmethod
    def strip_required(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Este campo es obligatorio.")
        return cleaned


class EmpleadoUpdate(BaseModel):
    identificacion: str = Field(..., min_length=5, max_length=30)
    apellidos_nombres: str = Field(..., min_length=3, max_length=150)
    email: EmailStr
    usuario: str = Field(..., min_length=3, max_length=50)
    password: str | None = Field(default=None, min_length=6, max_length=128)
    area_id: int | None = None
    role_id: int
    is_active: bool = True

    @field_validator("identificacion", "apellidos_nombres", "usuario")
    @classmethod
    def strip_required(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Este campo es obligatorio.")
        return cleaned

    @field_validator("password", mode="before")
    @classmethod
    def empty_password_to_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if isinstance(v, str) and not v.strip():
            return None
        return v


class EmpleadoRoleUpdate(BaseModel):
    role_id: int


class EmpleadoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    identificacion: str
    apellidos_nombres: str
    email: str
    usuario: str
    area_id: int | None
    area_nombre: str | None = None
    area_iniciales: str | None = None
    role_id: int
    role_name: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
