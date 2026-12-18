from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.models.cliente import EstadoCliente, TipoOrigen


class DatosRegistroCreate(BaseModel):
    tipo_origen: TipoOrigen
    identificacion: str = Field(..., min_length=5, max_length=30)
    apellidos_nombres: str = Field(..., min_length=3, max_length=150)
    fecha_nacimiento: date
    pais_id: int
    provincia_id: int | None = None
    ciudad_id: int | None = None
    ciudad_internacional: str | None = Field(default=None, max_length=100)
    telefono: str = Field(..., min_length=6, max_length=25)
    direccion: str = Field(..., min_length=3, max_length=255)
    email: EmailStr
    usuario: str = Field(..., min_length=4, max_length=50)
    password: str = Field(..., min_length=6, max_length=128)
    confirmar_password: str = Field(..., min_length=6, max_length=128)

    @field_validator("identificacion", "apellidos_nombres", "telefono", "direccion", "usuario")
    @classmethod
    def strip_required_strings(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Este campo no puede estar vacío.")
        return cleaned

    @field_validator("ciudad_internacional")
    @classmethod
    def strip_optional_city(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned if cleaned else None

    @model_validator(mode="after")
    def validate_business_rules(self) -> "DatosRegistroCreate":
        if self.password != self.confirmar_password:
            raise ValueError("Las contraseñas no coinciden.")

        if self.tipo_origen == TipoOrigen.NACIONAL:
            if self.provincia_id is None or self.ciudad_id is None:
                raise ValueError(
                    "Para clientes de tipo NACIONAL, provincia_id y ciudad_id son obligatorios."
                )
            self.ciudad_internacional = None
        elif self.tipo_origen == TipoOrigen.INTERNACIONAL:
            if not self.ciudad_internacional:
                raise ValueError(
                    "Para clientes de tipo INTERNACIONAL, ciudad_internacional es obligatoria."
                )
            self.provincia_id = None
            self.ciudad_id = None

        return self


class DatosFacturacionCreate(BaseModel):
    ci_ruc: str = Field(..., min_length=5, max_length=20)
    nombre_razon_social: str = Field(..., min_length=2, max_length=150)
    cedula_representante_legal: str | None = Field(default=None, max_length=20)
    direccion: str | None = Field(default=None, max_length=255)
    telefono: str | None = Field(default=None, max_length=25)
    email: EmailStr | None = None

    @field_validator("ci_ruc", "nombre_razon_social")
    @classmethod
    def strip_required(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Este campo es obligatorio.")
        return cleaned

    @field_validator("cedula_representante_legal", "direccion", "telefono", mode="before")
    @classmethod
    def empty_to_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if isinstance(v, str):
            cleaned = v.strip()
            return cleaned if cleaned else None
        return v

    @field_validator("email", mode="before")
    @classmethod
    def empty_email_to_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if isinstance(v, str) and not v.strip():
            return None
        return v


class RegistroClienteRequest(BaseModel):
    datos_registro: DatosRegistroCreate
    datos_facturacion: DatosFacturacionCreate


class DatosFacturacionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ci_ruc: str
    nombre_razon_social: str
    cedula_representante_legal: str | None
    direccion: str | None
    telefono: str | None
    email: str | None
    created_at: datetime
    updated_at: datetime


class ClienteProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tipo_origen: TipoOrigen
    identificacion: str
    apellidos_nombres: str
    fecha_nacimiento: date
    pais_id: int
    pais_nombre: str | None = None
    provincia_id: int | None
    provincia_nombre: str | None = None
    ciudad_id: int | None
    ciudad_nombre: str | None = None
    ciudad_internacional: str | None
    telefono: str
    direccion: str
    email: str
    usuario: str
    estado: EstadoCliente
    datos_facturacion: DatosFacturacionResponse | None = None
    created_at: datetime
    updated_at: datetime


class RegistroClienteResponse(BaseModel):
    message: str
    cliente: ClienteProfileResponse


class ClienteEstadoUpdate(BaseModel):
    estado: EstadoCliente
