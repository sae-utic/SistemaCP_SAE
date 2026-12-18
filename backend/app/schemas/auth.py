from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.cliente import ClienteProfileResponse
from app.schemas.empleado import EmpleadoResponse


class LoginRequest(BaseModel):
    usuario: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class LoginOtpResponse(BaseModel):
    otp_required: bool = True
    challenge_id: str
    email_masked: str
    expires_in_seconds: int
    message: str
    dev_otp_code: str | None = None


class VerifyOtpRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    code: str = Field(..., pattern=r"^\d{6}$", description="Código OTP numérico de 6 dígitos")


class ResendOtpRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    tipo_usuario: Literal["cliente", "empleado"]
    cliente: ClienteProfileResponse | None = None
    empleado: EmpleadoResponse | None = None


class SessionMeResponse(BaseModel):
    tipo_usuario: Literal["cliente", "empleado"]
    cliente: ClienteProfileResponse | None = None
    empleado: EmpleadoResponse | None = None


class OtpConfigResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    otp_duracion_segundos: int
    updated_at: datetime | None = None


class OtpConfigUpdate(BaseModel):
    otp_duracion_segundos: int = Field(
        ...,
        ge=15,
        le=600,
        description="Duración del código OTP en segundos (entre 15 y 600)",
    )
