from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.empleado import Empleado
from app.models.seguridad import ConfiguracionSeguridad
from app.routers.auth import require_administrador
from app.schemas.auth import OtpConfigResponse, OtpConfigUpdate
from app.schemas.solicitud import ArchivoConfigResponse, ArchivoConfigUpdate

router = APIRouter(prefix="/api/v1/configuracion", tags=["Configuración de Seguridad"])


def get_or_create_config(db: Session) -> ConfiguracionSeguridad:
    config = db.scalar(select(ConfiguracionSeguridad).limit(1))
    if not config:
        config = ConfiguracionSeguridad(otp_duracion_segundos=60, max_archivo_mb=5)
        db.add(config)
        db.commit()
        db.refresh(config)
    return config


@router.get("/otp", response_model=OtpConfigResponse)
def obtener_config_otp(
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> ConfiguracionSeguridad:
    return get_or_create_config(db)


@router.put("/otp", response_model=OtpConfigResponse)
def actualizar_config_otp(
    payload: OtpConfigUpdate,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> ConfiguracionSeguridad:
    config = get_or_create_config(db)
    config.otp_duracion_segundos = payload.otp_duracion_segundos
    db.commit()
    db.refresh(config)
    return config


@router.get("/archivos", response_model=ArchivoConfigResponse)
def obtener_config_archivos(
    db: Session = Depends(get_db),
) -> ConfiguracionSeguridad:
    return get_or_create_config(db)


@router.put("/archivos", response_model=ArchivoConfigResponse)
def actualizar_config_archivos(
    payload: ArchivoConfigUpdate,
    _admin: Empleado = Depends(require_administrador),
    db: Session = Depends(get_db),
) -> ConfiguracionSeguridad:
    config = get_or_create_config(db)
    config.max_archivo_mb = payload.max_archivo_mb
    db.commit()
    db.refresh(config)
    return config
