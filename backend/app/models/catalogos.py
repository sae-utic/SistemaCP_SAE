from sqlalchemy import Boolean, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Pais(TimestampMixin, Base):
    __tablename__ = "paises"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    nombre: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    es_nacional: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    provincias: Mapped[list["Provincia"]] = relationship(
        "Provincia", back_populates="pais", cascade="all, delete-orphan"
    )


class Provincia(TimestampMixin, Base):
    __tablename__ = "provincias"
    __table_args__ = (UniqueConstraint("pais_id", "nombre", name="uq_provincia_pais_nombre"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    pais_id: Mapped[int] = mapped_column(ForeignKey("paises.id"), nullable=False, index=True)
    nombre: Mapped[str] = mapped_column(String(100), nullable=False)

    pais: Mapped["Pais"] = relationship("Pais", back_populates="provincias")
    ciudades: Mapped[list["Ciudad"]] = relationship(
        "Ciudad", back_populates="provincia", cascade="all, delete-orphan"
    )


class Ciudad(TimestampMixin, Base):
    __tablename__ = "ciudades"
    __table_args__ = (UniqueConstraint("provincia_id", "nombre", name="uq_ciudad_provincia_nombre"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    provincia_id: Mapped[int] = mapped_column(
        ForeignKey("provincias.id"), nullable=False, index=True
    )
    nombre: Mapped[str] = mapped_column(String(100), nullable=False)

    provincia: Mapped["Provincia"] = relationship("Provincia", back_populates="ciudades")
