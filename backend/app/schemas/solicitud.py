from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class SolicitudCertificadoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    codigo: str | None = None
    cliente_id: int
    empresa: str | None = None
    ruc: str | None = None
    cliente_nombre: str | None = None
    cedula_representante: str | None = None
    producto_servicio: str
    tipo_tramite: str
    paises_origen: list[str]
    archivo_nombre: str
    archivo_tamano_bytes: int
    link_busqueda: str
    estado: str

    # Campos de revisión técnica
    tipo_certificado: str | None = None
    subtipo_certificado: str | None = None
    organismo_acreditacion: str | None = None
    vigencia_acreditacion: str | None = None
    emisor_certificado: str | None = None
    documentacion_revisada: str | None = None
    alcance_acreditacion: str | None = None
    observacion: str | None = None
    motivo_negacion: str | None = None
    revisor_id: int | None = None
    revisor_nombre: str | None = None
    fecha_revision: datetime | None = None

    created_at: datetime
    updated_at: datetime


class RevisionSolicitudRequest(BaseModel):
    estado: Literal["APROBADO", "NO_APROBADO"]
    tipo_certificado: str | None = Field(default=None, max_length=150)
    subtipo_certificado: str | None = Field(default=None, max_length=150)
    organismo_acreditacion: str | None = Field(default=None, max_length=255)
    vigencia_acreditacion: str | None = Field(default=None, max_length=100)
    emisor_certificado: str | None = Field(default=None, max_length=255)
    documentacion_revisada: str | None = Field(default=None, max_length=255)
    alcance_acreditacion: str | None = None
    observacion: str | None = None
    motivo_negacion: str | None = None

    @field_validator(
        "tipo_certificado",
        "subtipo_certificado",
        "organismo_acreditacion",
        "vigencia_acreditacion",
        "emisor_certificado",
        "documentacion_revisada",
        "alcance_acreditacion",
        "observacion",
        "motivo_negacion",
        mode="before",
    )
    @classmethod
    def clean_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if isinstance(v, str):
            cleaned = v.strip()
            return cleaned if cleaned else None
        return v

    @model_validator(mode="after")
    def validate_decision(self) -> "RevisionSolicitudRequest":
        if self.estado == "NO_APROBADO" and not self.motivo_negacion:
            raise ValueError(
                "Debe especificar el motivo de negación cuando la solicitud no es aprobada."
            )
        return self


class ArchivoConfigResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    max_archivo_mb: int
    updated_at: datetime | None = None


class ArchivoConfigUpdate(BaseModel):
    max_archivo_mb: int = Field(
        ...,
        ge=1,
        le=50,
        description="Tamaño máximo permitido para archivos anexos en MB (entre 1 y 50)",
    )
