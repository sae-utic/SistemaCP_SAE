from datetime import datetime, timedelta, timezone
import secrets
import uuid

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.email import mask_email, send_otp_email
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.cliente import Cliente, EstadoCliente
from app.models.empleado import Empleado
from app.models.seguridad import ConfiguracionSeguridad, OtpCode
from app.schemas.auth import (
    LoginOtpResponse,
    LoginRequest,
    LoginResponse,
    ResendOtpRequest,
    SessionMeResponse,
    VerifyOtpRequest,
)
from app.schemas.cliente import ClienteProfileResponse
from app.schemas.empleado import EmpleadoResponse

router = APIRouter(prefix="/api/v1/auth", tags=["Autenticación"])
bearer_scheme = HTTPBearer(auto_error=False)

ROLES_APROBADORES = {"aprobador"}
ROLES_ADMINISTRADORES = {"administrador"}
ROLES_REVISORES = {"técnico revisor", "tecnico revisor"}
MAX_OTP_ATTEMPTS = 5


def build_cliente_profile(cliente: Cliente) -> ClienteProfileResponse:
    return ClienteProfileResponse(
        id=cliente.id,
        tipo_origen=cliente.tipo_origen,
        identificacion=cliente.identificacion,
        apellidos_nombres=cliente.apellidos_nombres,
        fecha_nacimiento=cliente.fecha_nacimiento,
        pais_id=cliente.pais_id,
        pais_nombre=cliente.pais.nombre if cliente.pais else None,
        provincia_id=cliente.provincia_id,
        provincia_nombre=cliente.provincia.nombre if cliente.provincia else None,
        ciudad_id=cliente.ciudad_id,
        ciudad_nombre=cliente.ciudad.nombre if cliente.ciudad else None,
        ciudad_internacional=cliente.ciudad_internacional,
        telefono=cliente.telefono,
        direccion=cliente.direccion,
        email=cliente.email,
        usuario=cliente.usuario,
        estado=cliente.estado,
        datos_facturacion=cliente.datos_facturacion,
        created_at=cliente.created_at,
        updated_at=cliente.updated_at,
    )


def build_empleado_profile(empleado: Empleado) -> EmpleadoResponse:
    return EmpleadoResponse(
        id=empleado.id,
        identificacion=empleado.identificacion,
        apellidos_nombres=empleado.apellidos_nombres,
        email=empleado.email,
        usuario=empleado.usuario,
        area_id=empleado.area_id,
        area_nombre=empleado.area.nombre_area if empleado.area else None,
        area_iniciales=empleado.area.iniciales if empleado.area else None,
        role_id=empleado.role_id,
        role_name=empleado.role.role_name if empleado.role else None,
        is_active=empleado.is_active,
        created_at=empleado.created_at,
        updated_at=empleado.updated_at,
    )


def get_otp_duration_seconds(db: Session) -> int:
    config = db.scalar(select(ConfiguracionSeguridad).limit(1))
    if not config:
        config = ConfiguracionSeguridad(otp_duracion_segundos=60)
        db.add(config)
        db.commit()
        db.refresh(config)
    return config.otp_duracion_segundos


def _create_and_send_otp(
    db: Session,
    *,
    tipo_usuario: str,
    user_id: int,
    email: str,
    nombre: str,
) -> LoginOtpResponse:
    duracion = get_otp_duration_seconds(db)

    # Invalidar códigos previos sin usar para este usuario
    db.execute(
        update(OtpCode)
        .where(
            OtpCode.tipo_usuario == tipo_usuario,
            OtpCode.user_id == user_id,
            OtpCode.is_used.is_(False),
        )
        .values(is_used=True)
    )

    code = f"{secrets.randbelow(1_000_000):06d}"
    challenge_id = uuid.uuid4().hex
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=duracion)

    otp_record = OtpCode(
        challenge_id=challenge_id,
        tipo_usuario=tipo_usuario,
        user_id=user_id,
        email=email,
        code_hash=hash_password(code),
        expires_at=expires_at,
        is_used=False,
        attempts=0,
    )
    db.add(otp_record)
    db.commit()

    try:
        sent_via_smtp = send_otp_email(
            to_email=email,
            nombre=nombre,
            otp_code=code,
            duracion_segundos=duracion,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"No se pudo enviar el correo con el código OTP: {exc}",
        ) from exc

    return LoginOtpResponse(
        otp_required=True,
        challenge_id=challenge_id,
        email_masked=mask_email(email),
        expires_in_seconds=duracion,
        message=f"Se ha enviado un código de verificación de 6 dígitos a {mask_email(email)}.",
        dev_otp_code=None if sent_via_smtp else code,
    )


def _decode_token_payload(credentials: HTTPAuthorizationCredentials | None) -> dict:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de autenticación no proporcionado.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials)
        if payload.get("sub") is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token inválido.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión ha expirado. Inicia sesión nuevamente.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido.",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_cliente(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Cliente:
    payload = _decode_token_payload(credentials)
    if payload.get("tipo") != "cliente":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acceso permitido únicamente para clientes.",
        )

    cliente = db.scalar(
        select(Cliente)
        .options(
            joinedload(Cliente.pais),
            joinedload(Cliente.provincia),
            joinedload(Cliente.ciudad),
            joinedload(Cliente.datos_facturacion),
        )
        .where(Cliente.id == int(payload["sub"]))
    )
    if not cliente:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cliente no encontrado.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if cliente.estado != EstadoCliente.APROBADO:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tu cuenta está pendiente de aprobación por un administrador.",
        )

    return cliente


def get_current_empleado(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Empleado:
    payload = _decode_token_payload(credentials)
    if payload.get("tipo") != "empleado":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acceso permitido únicamente para empleados internos.",
        )

    empleado = db.scalar(
        select(Empleado)
        .options(joinedload(Empleado.area), joinedload(Empleado.role))
        .where(Empleado.id == int(payload["sub"]))
    )
    if not empleado:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Empleado no encontrado.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not empleado.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tu cuenta de empleado se encuentra inactiva.",
        )

    return empleado


def require_aprobador(
    current_empleado: Empleado = Depends(get_current_empleado),
) -> Empleado:
    role_name = (current_empleado.role.role_name if current_empleado.role else "").strip().lower()
    if role_name not in ROLES_APROBADORES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para aprobar o desaprobar clientes. Se requiere el rol de Aprobador.",
        )
    return current_empleado


def require_administrador(
    current_empleado: Empleado = Depends(get_current_empleado),
) -> Empleado:
    role_name = (current_empleado.role.role_name if current_empleado.role else "").strip().lower()
    if role_name not in ROLES_ADMINISTRADORES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para gestionar empleados, roles o áreas. Se requiere el rol de Administrador.",
        )
    return current_empleado


def require_tecnico_revisor(
    current_empleado: Empleado = Depends(get_current_empleado),
) -> Empleado:
    role_name = (current_empleado.role.role_name if current_empleado.role else "").strip().lower()
    if role_name not in ROLES_REVISORES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para revisar solicitudes. Se requiere el rol de Técnico Revisor.",
        )
    return current_empleado


@router.post("/login", response_model=LoginOtpResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginOtpResponse:
    usuario_limpio = payload.usuario.strip()

    # 1. Buscar en clientes
    cliente = db.scalar(select(Cliente).where(Cliente.usuario == usuario_limpio))
    if cliente:
        if not verify_password(payload.password, cliente.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Usuario o contraseña incorrectos.",
            )
        if cliente.estado == EstadoCliente.NO_APROBADO:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tu cuenta está pendiente de aprobación por un administrador.",
            )
        return _create_and_send_otp(
            db,
            tipo_usuario="cliente",
            user_id=cliente.id,
            email=cliente.email,
            nombre=cliente.apellidos_nombres,
        )

    # 2. Buscar en empleados internos
    empleado = db.scalar(select(Empleado).where(Empleado.usuario == usuario_limpio))
    if empleado:
        if not verify_password(payload.password, empleado.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Usuario o contraseña incorrectos.",
            )
        if not empleado.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tu cuenta de empleado se encuentra inactiva. Contacta al administrador.",
            )
        return _create_and_send_otp(
            db,
            tipo_usuario="empleado",
            user_id=empleado.id,
            email=empleado.email,
            nombre=empleado.apellidos_nombres,
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Usuario o contraseña incorrectos.",
    )


@router.post("/verify-otp", response_model=LoginResponse)
def verify_otp(payload: VerifyOtpRequest, db: Session = Depends(get_db)) -> LoginResponse:
    otp = db.scalar(select(OtpCode).where(OtpCode.challenge_id == payload.challenge_id.strip()))
    if not otp or otp.is_used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El código de verificación no es válido o ya fue utilizado.",
        )

    now = datetime.now(timezone.utc)
    if otp.expires_at < now:
        otp.is_used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El código OTP ha expirado. Solicita un nuevo código.",
        )

    if otp.attempts >= MAX_OTP_ATTEMPTS:
        otp.is_used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Se superó el máximo de intentos. Solicita un nuevo código OTP.",
        )

    if not verify_password(payload.code.strip(), otp.code_hash):
        otp.attempts += 1
        if otp.attempts >= MAX_OTP_ATTEMPTS:
            otp.is_used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Código OTP incorrecto. Verifica e intenta nuevamente.",
        )

    otp.is_used = True
    db.commit()

    if otp.tipo_usuario == "cliente":
        cliente = db.scalar(
            select(Cliente)
            .options(
                joinedload(Cliente.pais),
                joinedload(Cliente.provincia),
                joinedload(Cliente.ciudad),
                joinedload(Cliente.datos_facturacion),
            )
            .where(Cliente.id == otp.user_id)
        )
        if not cliente or cliente.estado != EstadoCliente.APROBADO:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tu cuenta no está habilitada para ingresar.",
            )
        access_token = create_access_token(
            data={"sub": str(cliente.id), "usuario": cliente.usuario, "tipo": "cliente"}
        )
        return LoginResponse(
            access_token=access_token,
            token_type="bearer",
            tipo_usuario="cliente",
            cliente=build_cliente_profile(cliente),
        )

    empleado = db.scalar(
        select(Empleado)
        .options(joinedload(Empleado.area), joinedload(Empleado.role))
        .where(Empleado.id == otp.user_id)
    )
    if not empleado or not empleado.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tu cuenta de empleado se encuentra inactiva.",
        )
    access_token = create_access_token(
        data={
            "sub": str(empleado.id),
            "usuario": empleado.usuario,
            "tipo": "empleado",
            "role": empleado.role.role_name if empleado.role else "",
        }
    )
    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        tipo_usuario="empleado",
        empleado=build_empleado_profile(empleado),
    )


@router.post("/resend-otp", response_model=LoginOtpResponse)
def resend_otp(payload: ResendOtpRequest, db: Session = Depends(get_db)) -> LoginOtpResponse:
    otp = db.scalar(select(OtpCode).where(OtpCode.challenge_id == payload.challenge_id.strip()))
    if not otp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sesión de verificación no encontrada. Inicia sesión nuevamente.",
        )

    if otp.tipo_usuario == "cliente":
        cliente = db.get(Cliente, otp.user_id)
        if not cliente or cliente.estado != EstadoCliente.APROBADO:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tu cuenta no está habilitada para ingresar.",
            )
        return _create_and_send_otp(
            db,
            tipo_usuario="cliente",
            user_id=cliente.id,
            email=cliente.email,
            nombre=cliente.apellidos_nombres,
        )

    empleado = db.get(Empleado, otp.user_id)
    if not empleado or not empleado.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tu cuenta de empleado se encuentra inactiva.",
        )
    return _create_and_send_otp(
        db,
        tipo_usuario="empleado",
        user_id=empleado.id,
        email=empleado.email,
        nombre=empleado.apellidos_nombres,
    )


@router.get("/me", response_model=SessionMeResponse)
def get_me(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> SessionMeResponse:
    payload = _decode_token_payload(credentials)
    tipo = payload.get("tipo", "cliente")

    if tipo == "empleado":
        empleado = get_current_empleado(credentials=credentials, db=db)
        return SessionMeResponse(
            tipo_usuario="empleado",
            empleado=build_empleado_profile(empleado),
        )

    cliente = get_current_cliente(credentials=credentials, db=db)
    return SessionMeResponse(
        tipo_usuario="cliente",
        cliente=build_cliente_profile(cliente),
    )
