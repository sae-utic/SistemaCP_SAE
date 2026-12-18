from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import hash_password
from app.models.catalogos import Ciudad, Pais, Provincia
from app.models.cliente import Cliente, DatosFacturacion, EstadoCliente, TipoOrigen
from app.models.empleado import Empleado
from app.routers.auth import build_cliente_profile, require_aprobador
from app.schemas.cliente import (
    ClienteEstadoUpdate,
    ClienteProfileResponse,
    RegistroClienteRequest,
    RegistroClienteResponse,
)

router = APIRouter(prefix="/api/v1/clientes", tags=["Clientes"])


@router.get("/validar-disponibilidad")
def validar_disponibilidad(
    usuario: str = Query(..., min_length=1),
    identificacion: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, bool | str | None]:
    usuario_limpio = usuario.strip()
    usuario_existe = (
        db.scalar(select(Cliente.id).where(Cliente.usuario == usuario_limpio)) is not None
    )

    identificacion_existe = False
    if identificacion and identificacion.strip():
        identificacion_existe = (
            db.scalar(select(Cliente.id).where(Cliente.identificacion == identificacion.strip()))
            is not None
        )

    mensaje = None
    if usuario_existe:
        mensaje = "El nombre de usuario ya está en uso. Por favor elige otro."
    elif identificacion_existe:
        mensaje = "Ya existe un cliente registrado con ese número de identificación."

    return {
        "usuario_disponible": not usuario_existe,
        "identificacion_disponible": not identificacion_existe,
        "detail": mensaje,
    }


@router.post(
    "/registro",
    response_model=RegistroClienteResponse,
    status_code=status.HTTP_201_CREATED,
)
def registrar_cliente(
    payload: RegistroClienteRequest,
    db: Session = Depends(get_db),
) -> RegistroClienteResponse:
    reg = payload.datos_registro
    fac = payload.datos_facturacion

    # Validar unicidad de identificación y usuario
    existing_id = db.scalar(select(Cliente).where(Cliente.identificacion == reg.identificacion))
    if existing_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un cliente registrado con ese número de identificación.",
        )

    existing_user = db.scalar(select(Cliente).where(Cliente.usuario == reg.usuario))
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El nombre de usuario ya está en uso. Por favor elige otro.",
        )

    # Validar existencia de país y relaciones geográficas
    pais = db.get(Pais, reg.pais_id)
    if not pais:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El país seleccionado no es válido.",
        )

    provincia_id = None
    ciudad_id = None
    ciudad_internacional = None

    if reg.tipo_origen == TipoOrigen.NACIONAL:
        provincia = db.scalar(
            select(Provincia).where(
                Provincia.id == reg.provincia_id,
                Provincia.pais_id == reg.pais_id,
            )
        )
        if not provincia:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La provincia seleccionada no corresponde al país indicado.",
            )

        ciudad = db.scalar(
            select(Ciudad).where(
                Ciudad.id == reg.ciudad_id,
                Ciudad.provincia_id == reg.provincia_id,
            )
        )
        if not ciudad:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La ciudad seleccionada no corresponde a la provincia indicada.",
            )

        provincia_id = provincia.id
        ciudad_id = ciudad.id
    else:
        ciudad_internacional = reg.ciudad_internacional

    # Transacción atómica para cliente + datos de facturación
    try:
        nuevo_cliente = Cliente(
            tipo_origen=reg.tipo_origen,
            identificacion=reg.identificacion,
            apellidos_nombres=reg.apellidos_nombres,
            fecha_nacimiento=reg.fecha_nacimiento,
            pais_id=reg.pais_id,
            provincia_id=provincia_id,
            ciudad_id=ciudad_id,
            ciudad_internacional=ciudad_internacional,
            telefono=reg.telefono,
            direccion=reg.direccion,
            email=str(reg.email),
            usuario=reg.usuario,
            password_hash=hash_password(reg.password),
            estado=EstadoCliente.NO_APROBADO,
        )
        db.add(nuevo_cliente)
        db.flush()

        nuevos_datos_facturacion = DatosFacturacion(
            cliente_id=nuevo_cliente.id,
            ci_ruc=fac.ci_ruc,
            nombre_razon_social=fac.nombre_razon_social,
            cedula_representante_legal=fac.cedula_representante_legal,
            direccion=fac.direccion,
            telefono=fac.telefono,
            email=str(fac.email) if fac.email else None,
        )
        db.add(nuevos_datos_facturacion)
        db.commit()
    except Exception:
        db.rollback()
        raise

    cliente_cargado = db.scalar(
        select(Cliente)
        .options(
            joinedload(Cliente.pais),
            joinedload(Cliente.provincia),
            joinedload(Cliente.ciudad),
            joinedload(Cliente.datos_facturacion),
        )
        .where(Cliente.id == nuevo_cliente.id)
    )

    return RegistroClienteResponse(
        message="Registro completado exitosamente. Tu cuenta se encuentra en espera de aprobación.",
        cliente=build_cliente_profile(cliente_cargado),
    )


@router.get("", response_model=list[ClienteProfileResponse])
def listar_clientes(
    estado: EstadoCliente | None = Query(
        default=None, description="Filtrar por estado (NO_APROBADO o APROBADO)"
    ),
    _aprobador: Empleado = Depends(require_aprobador),
    db: Session = Depends(get_db),
) -> list[ClienteProfileResponse]:
    stmt = select(Cliente).options(
        joinedload(Cliente.pais),
        joinedload(Cliente.provincia),
        joinedload(Cliente.ciudad),
        joinedload(Cliente.datos_facturacion),
    )
    if estado is not None:
        stmt = stmt.where(Cliente.estado == estado)

    stmt = stmt.order_by(Cliente.created_at.desc())
    clientes = list(db.scalars(stmt).all())
    return [build_cliente_profile(c) for c in clientes]


@router.patch("/{cliente_id}/estado", response_model=ClienteProfileResponse)
def actualizar_estado_cliente(
    cliente_id: int,
    payload: ClienteEstadoUpdate,
    _aprobador: Empleado = Depends(require_aprobador),
    db: Session = Depends(get_db),
) -> ClienteProfileResponse:
    cliente = db.scalar(
        select(Cliente)
        .options(
            joinedload(Cliente.pais),
            joinedload(Cliente.provincia),
            joinedload(Cliente.ciudad),
            joinedload(Cliente.datos_facturacion),
        )
        .where(Cliente.id == cliente_id)
    )
    if not cliente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cliente no encontrado.",
        )

    cliente.estado = payload.estado
    db.commit()
    db.refresh(cliente)
    return build_cliente_profile(cliente)
