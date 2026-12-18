import enum
from datetime import date

from sqlalchemy import Date, Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class TipoOrigen(str, enum.Enum):
    NACIONAL = "NACIONAL"
    INTERNACIONAL = "INTERNACIONAL"


class EstadoCliente(str, enum.Enum):
    NO_APROBADO = "NO_APROBADO"
    APROBADO = "APROBADO"


class Cliente(TimestampMixin, Base):
    __tablename__ = "clientes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tipo_origen: Mapped[TipoOrigen] = mapped_column(
        Enum(TipoOrigen, name="tipo_origen_enum"),
        nullable=False,
    )
    identificacion: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)
    apellidos_nombres: Mapped[str] = mapped_column(String(150), nullable=False)
    fecha_nacimiento: Mapped[date] = mapped_column(Date, nullable=False)

    pais_id: Mapped[int] = mapped_column(ForeignKey("paises.id"), nullable=False, index=True)
    provincia_id: Mapped[int | None] = mapped_column(
        ForeignKey("provincias.id"), nullable=True, index=True
    )
    ciudad_id: Mapped[int | None] = mapped_column(
        ForeignKey("ciudades.id"), nullable=True, index=True
    )
    ciudad_internacional: Mapped[str | None] = mapped_column(String(100), nullable=True)

    telefono: Mapped[str] = mapped_column(String(25), nullable=False)
    direccion: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(String(120), nullable=False)
    usuario: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    estado: Mapped[EstadoCliente] = mapped_column(
        Enum(EstadoCliente, name="estado_cliente_enum"),
        default=EstadoCliente.NO_APROBADO,
        nullable=False,
    )

    pais = relationship("Pais")
    provincia = relationship("Provincia")
    ciudad = relationship("Ciudad")
    datos_facturacion: Mapped["DatosFacturacion | None"] = relationship(
        "DatosFacturacion",
        back_populates="cliente",
        uselist=False,
        cascade="all, delete-orphan",
    )


class DatosFacturacion(TimestampMixin, Base):
    __tablename__ = "datos_facturacion"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cliente_id: Mapped[int] = mapped_column(
        ForeignKey("clientes.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    ci_ruc: Mapped[str] = mapped_column(String(20), nullable=False)
    nombre_razon_social: Mapped[str] = mapped_column(String(150), nullable=False)
    cedula_representante_legal: Mapped[str | None] = mapped_column(String(20), nullable=True)
    direccion: Mapped[str | None] = mapped_column(String(255), nullable=True)
    telefono: Mapped[str | None] = mapped_column(String(25), nullable=True)
    email: Mapped[str | None] = mapped_column(String(120), nullable=True)

    cliente: Mapped["Cliente"] = relationship("Cliente", back_populates="datos_facturacion")
