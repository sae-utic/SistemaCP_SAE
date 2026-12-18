from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class SolicitudCertificado(TimestampMixin, Base):
    __tablename__ = "solicitudes_certificado"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    codigo: Mapped[str | None] = mapped_column(String(30), unique=True, nullable=True, index=True)
    cliente_id: Mapped[int] = mapped_column(
        ForeignKey("clientes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    producto_servicio: Mapped[str] = mapped_column(String(600), nullable=False)
    tipo_tramite: Mapped[str] = mapped_column(String(50), nullable=False)
    paises_origen: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    archivo_nombre: Mapped[str] = mapped_column(String(255), nullable=False)
    archivo_ruta: Mapped[str] = mapped_column(String(500), nullable=False)
    archivo_tamano_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    link_busqueda: Mapped[str] = mapped_column(String(500), nullable=False)
    estado: Mapped[str] = mapped_column(String(30), default="INGRESADA", nullable=False)

    # Campos de revisión técnica (llenados por el Técnico Revisor)
    tipo_certificado: Mapped[str | None] = mapped_column(String(150), nullable=True)
    subtipo_certificado: Mapped[str | None] = mapped_column(String(150), nullable=True)
    organismo_acreditacion: Mapped[str | None] = mapped_column(String(255), nullable=True)
    vigencia_acreditacion: Mapped[str | None] = mapped_column(String(100), nullable=True)
    emisor_certificado: Mapped[str | None] = mapped_column(String(255), nullable=True)
    documentacion_revisada: Mapped[str | None] = mapped_column(String(255), nullable=True)
    alcance_acreditacion: Mapped[str | None] = mapped_column(Text, nullable=True)
    observacion: Mapped[str | None] = mapped_column(Text, nullable=True)
    motivo_negacion: Mapped[str | None] = mapped_column(Text, nullable=True)
    revisor_id: Mapped[int | None] = mapped_column(
        ForeignKey("empleados.id"),
        nullable=True,
        index=True,
    )
    fecha_revision: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    cliente = relationship("Cliente")
    revisor = relationship("Empleado")
