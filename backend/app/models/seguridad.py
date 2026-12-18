from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class ConfiguracionSeguridad(TimestampMixin, Base):
    __tablename__ = "configuracion_seguridad"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    otp_duracion_segundos: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    max_archivo_mb: Mapped[int] = mapped_column(Integer, default=5, nullable=False)


class OtpCode(TimestampMixin, Base):
    __tablename__ = "otp_codes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    challenge_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    tipo_usuario: Mapped[str] = mapped_column(String(20), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(120), nullable=False)
    code_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
