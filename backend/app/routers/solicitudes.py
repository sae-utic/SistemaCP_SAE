from datetime import datetime, timezone
import json
from pathlib import Path
import re
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.models.cliente import Cliente
from app.models.empleado import Empleado
from app.models.solicitud import SolicitudCertificado
from app.routers.auth import (
    _decode_token_payload,
    bearer_scheme,
    get_current_cliente,
    get_current_empleado,
    require_tecnico_revisor,
)
from app.routers.configuracion import get_or_create_config
from app.schemas.solicitud import RevisionSolicitudRequest, SolicitudCertificadoResponse

router = APIRouter(prefix="/api/v1/solicitudes", tags=["Solicitudes de Certificado"])

UPLOADS_DIR = Path(__file__).resolve().parents[2] / "uploads" / "certificados"
TIPOS_TRAMITE_VALIDOS = {"MEER"}


def _sanitize_filename(filename: str) -> str:
    base = Path(filename).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned or "certificado.pdf"


def _build_solicitud_response(sol: SolicitudCertificado) -> SolicitudCertificadoResponse:
    cliente = sol.cliente
    fact = cliente.datos_facturacion if cliente else None
    empresa = (fact.nombre_razon_social if fact else None) or (
        cliente.apellidos_nombres if cliente else None
    )
    ruc = (fact.ci_ruc if fact else None) or (cliente.identificacion if cliente else None)
    cedula_rep = fact.cedula_representante_legal if fact else None

    return SolicitudCertificadoResponse(
        id=sol.id,
        codigo=sol.codigo or f"SOL-{sol.id:06d}",
        cliente_id=sol.cliente_id,
        empresa=empresa,
        ruc=ruc,
        cliente_nombre=cliente.apellidos_nombres if cliente else None,
        cedula_representante=cedula_rep,
        producto_servicio=sol.producto_servicio,
        tipo_tramite=sol.tipo_tramite,
        paises_origen=sol.paises_origen,
        archivo_nombre=sol.archivo_nombre,
        archivo_tamano_bytes=sol.archivo_tamano_bytes,
        link_busqueda=sol.link_busqueda,
        estado=sol.estado,
        tipo_certificado=sol.tipo_certificado,
        subtipo_certificado=sol.subtipo_certificado,
        organismo_acreditacion=sol.organismo_acreditacion,
        vigencia_acreditacion=sol.vigencia_acreditacion,
        emisor_certificado=sol.emisor_certificado,
        documentacion_revisada=sol.documentacion_revisada,
        alcance_acreditacion=sol.alcance_acreditacion,
        observacion=sol.observacion,
        motivo_negacion=sol.motivo_negacion,
        revisor_id=sol.revisor_id,
        revisor_nombre=sol.revisor.apellidos_nombres if sol.revisor else None,
        fecha_revision=sol.fecha_revision,
        created_at=sol.created_at,
        updated_at=sol.updated_at,
    )


def _load_solicitud(db: Session, solicitud_id: int) -> SolicitudCertificado | None:
    return db.scalar(
        select(SolicitudCertificado)
        .options(
            joinedload(SolicitudCertificado.cliente).joinedload(Cliente.datos_facturacion),
            joinedload(SolicitudCertificado.revisor),
        )
        .where(SolicitudCertificado.id == solicitud_id)
    )


@router.post(
    "",
    response_model=SolicitudCertificadoResponse,
    status_code=status.HTTP_201_CREATED,
)
async def crear_solicitud(
    producto_servicio: str = Form(..., min_length=1, max_length=600),
    tipo_tramite: str = Form(...),
    paises_origen: str = Form(..., description="Lista JSON de países de origen"),
    link_busqueda: str = Form(..., min_length=1, max_length=500),
    archivo: UploadFile = File(...),
    current_cliente: Cliente = Depends(get_current_cliente),
    db: Session = Depends(get_db),
) -> SolicitudCertificadoResponse:
    producto_limpio = producto_servicio.strip()
    if not producto_limpio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El campo Producto/Servicio es obligatorio.",
        )
    if len(producto_limpio) > 600:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El campo Producto/Servicio no puede superar los 600 caracteres.",
        )

    tramite_limpio = tipo_tramite.strip().upper()
    if tramite_limpio not in TIPOS_TRAMITE_VALIDOS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tipo de trámite no válido. Opciones disponibles: MEER.",
        )

    try:
        paises_list = json.loads(paises_origen)
        if not isinstance(paises_list, list):
            raise ValueError
        paises_limpios = [str(p).strip() for p in paises_list if str(p).strip()]
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El formato de países de origen no es válido.",
        ) from exc

    if not paises_limpios:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debe agregar al menos un país de origen del producto.",
        )

    link_limpio = link_busqueda.strip()
    if not link_limpio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El link para búsqueda de certificado es obligatorio.",
        )

    if not archivo.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debe adjuntar el archivo del certificado.",
        )

    if not archivo.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo del certificado debe estar en formato PDF.",
        )

    config = get_or_create_config(db)
    max_bytes = config.max_archivo_mb * 1024 * 1024

    contenido = await archivo.read()
    tamano = len(contenido)
    if tamano == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo adjunto está vacío.",
        )
    if tamano > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"El archivo supera el tamaño máximo permitido de {config.max_archivo_mb} MB.",
        )

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = _sanitize_filename(archivo.filename)
    stored_filename = f"{uuid.uuid4().hex}_{safe_name}"
    file_path = UPLOADS_DIR / stored_filename
    file_path.write_bytes(contenido)

    solicitud = SolicitudCertificado(
        cliente_id=current_cliente.id,
        producto_servicio=producto_limpio,
        tipo_tramite=tramite_limpio,
        paises_origen=paises_limpios,
        archivo_nombre=Path(archivo.filename).name,
        archivo_ruta=str(file_path),
        archivo_tamano_bytes=tamano,
        link_busqueda=link_limpio,
        estado="INGRESADA",
    )
    db.add(solicitud)
    db.flush()
    solicitud.codigo = f"SOL-{solicitud.id:06d}"
    db.commit()

    loaded = _load_solicitud(db, solicitud.id)
    return _build_solicitud_response(loaded)


@router.get("/mias", response_model=list[SolicitudCertificadoResponse])
def listar_mis_solicitudes(
    current_cliente: Cliente = Depends(get_current_cliente),
    db: Session = Depends(get_db),
) -> list[SolicitudCertificadoResponse]:
    stmt = (
        select(SolicitudCertificado)
        .options(
            joinedload(SolicitudCertificado.cliente).joinedload(Cliente.datos_facturacion),
            joinedload(SolicitudCertificado.revisor),
        )
        .where(SolicitudCertificado.cliente_id == current_cliente.id)
        .order_by(SolicitudCertificado.created_at.desc())
    )
    return [_build_solicitud_response(s) for s in db.scalars(stmt).all()]


@router.get("/revision", response_model=list[SolicitudCertificadoResponse])
def listar_solicitudes_revision(
    estado: str | None = Query(default=None, description="Filtrar por estado"),
    codigo: str | None = Query(default=None, description="Filtrar por código"),
    ruc: str | None = Query(default=None, description="Filtrar por RUC/C.I."),
    _revisor: Empleado = Depends(require_tecnico_revisor),
    db: Session = Depends(get_db),
) -> list[SolicitudCertificadoResponse]:
    stmt = (
        select(SolicitudCertificado)
        .options(
            joinedload(SolicitudCertificado.cliente).joinedload(Cliente.datos_facturacion),
            joinedload(SolicitudCertificado.revisor),
        )
        .order_by(SolicitudCertificado.created_at.desc())
    )
    if estado and estado.strip() and estado.strip().upper() != "TODOS":
        stmt = stmt.where(SolicitudCertificado.estado == estado.strip().upper())

    solicitudes = [_build_solicitud_response(s) for s in db.scalars(stmt).all()]

    if codigo and codigo.strip():
        q_cod = codigo.strip().lower()
        solicitudes = [s for s in solicitudes if q_cod in (s.codigo or "").lower()]

    if ruc and ruc.strip():
        q_ruc = ruc.strip().lower()
        solicitudes = [s for s in solicitudes if q_ruc in (s.ruc or "").lower()]

    return solicitudes


@router.get("/{solicitud_id}", response_model=SolicitudCertificadoResponse)
def obtener_solicitud_detalle(
    solicitud_id: int,
    _revisor: Empleado = Depends(require_tecnico_revisor),
    db: Session = Depends(get_db),
) -> SolicitudCertificadoResponse:
    solicitud = _load_solicitud(db, solicitud_id)
    if not solicitud:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Solicitud no encontrada.",
        )
    return _build_solicitud_response(solicitud)


@router.put("/{solicitud_id}/revisar", response_model=SolicitudCertificadoResponse)
def revisar_solicitud(
    solicitud_id: int,
    payload: RevisionSolicitudRequest,
    revisor: Empleado = Depends(require_tecnico_revisor),
    db: Session = Depends(get_db),
) -> SolicitudCertificadoResponse:
    solicitud = db.get(SolicitudCertificado, solicitud_id)
    if not solicitud:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Solicitud no encontrada.",
        )

    solicitud.estado = payload.estado
    solicitud.tipo_certificado = payload.tipo_certificado
    solicitud.subtipo_certificado = payload.subtipo_certificado
    solicitud.organismo_acreditacion = payload.organismo_acreditacion
    solicitud.vigencia_acreditacion = payload.vigencia_acreditacion
    solicitud.emisor_certificado = payload.emisor_certificado
    solicitud.documentacion_revisada = payload.documentacion_revisada
    solicitud.alcance_acreditacion = payload.alcance_acreditacion
    solicitud.observacion = payload.observacion
    solicitud.motivo_negacion = (
        payload.motivo_negacion if payload.estado == "NO_APROBADO" else None
    )
    solicitud.revisor_id = revisor.id
    solicitud.fecha_revision = datetime.now(timezone.utc)

    db.commit()
    loaded = _load_solicitud(db, solicitud_id)
    return _build_solicitud_response(loaded)


@router.get("/{solicitud_id}/archivo")
def descargar_archivo_solicitud(
    solicitud_id: int,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> FileResponse:
    payload = _decode_token_payload(credentials)
    tipo = payload.get("tipo", "cliente")

    if tipo == "empleado":
        empleado = get_current_empleado(credentials=credentials, db=db)
        require_tecnico_revisor(current_empleado=empleado)
        solicitud = db.get(SolicitudCertificado, solicitud_id)
    else:
        cliente = get_current_cliente(credentials=credentials, db=db)
        solicitud = db.scalar(
            select(SolicitudCertificado).where(
                SolicitudCertificado.id == solicitud_id,
                SolicitudCertificado.cliente_id == cliente.id,
            )
        )

    if not solicitud:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Solicitud no encontrada.",
        )

    path = Path(solicitud.archivo_ruta)
    if not path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El archivo del certificado no se encuentra disponible.",
        )

    return FileResponse(
        path=str(path),
        media_type="application/pdf",
        filename=solicitud.archivo_nombre,
    )
