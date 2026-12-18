from sqlalchemy import select

from app.core.database import SessionLocal, engine
from app.core.security import hash_password
from app.models import (
    Area,
    Base,
    Ciudad,
    ConfiguracionSeguridad,
    Empleado,
    Pais,
    Provincia,
    Role,
)

PAISES_INICIALES = [
    {"nombre": "Ecuador", "es_nacional": True},
    {"nombre": "Alemania", "es_nacional": False},
    {"nombre": "Argentina", "es_nacional": False},
    {"nombre": "Bolivia", "es_nacional": False},
    {"nombre": "Brasil", "es_nacional": False},
    {"nombre": "Canadá", "es_nacional": False},
    {"nombre": "Chile", "es_nacional": False},
    {"nombre": "China", "es_nacional": False},
    {"nombre": "Colombia", "es_nacional": False},
    {"nombre": "Costa Rica", "es_nacional": False},
    {"nombre": "España", "es_nacional": False},
    {"nombre": "Estados Unidos", "es_nacional": False},
    {"nombre": "Francia", "es_nacional": False},
    {"nombre": "Italia", "es_nacional": False},
    {"nombre": "México", "es_nacional": False},
    {"nombre": "Panamá", "es_nacional": False},
    {"nombre": "Paraguay", "es_nacional": False},
    {"nombre": "Perú", "es_nacional": False},
    {"nombre": "Reino Unido", "es_nacional": False},
    {"nombre": "Uruguay", "es_nacional": False},
]

PROVINCIAS_CIUDADES_ECUADOR: dict[str, list[str]] = {
    "Azuay": [
        "Camilo Ponce Enríquez",
        "Chordeleg",
        "Cuenca",
        "El Pan",
        "Girón",
        "Guachapala",
        "Gualaceo",
        "Nabón",
        "Oña",
        "Paute",
        "Pucará",
        "San Fernando",
        "Santa Isabel",
        "Sevilla de Oro",
        "Sígsig",
    ],
    "Bolívar": [
        "Caluma",
        "Chillanes",
        "Chimbo",
        "Echeandía",
        "Guaranda",
        "Las Naves",
        "San Miguel",
    ],
    "Cañar": [
        "Azogues",
        "Biblián",
        "Cañar",
        "Déleg",
        "El Tambo",
        "La Troncal",
        "Suscal",
    ],
    "Carchi": [
        "Bolívar",
        "Espejo",
        "Mira",
        "Montúfar",
        "San Pedro de Huaca",
        "Tulcán",
    ],
    "Chimborazo": [
        "Alausí",
        "Chambo",
        "Chunchi",
        "Colta",
        "Cumandá",
        "Guamote",
        "Guano",
        "Pallatanga",
        "Penipe",
        "Riobamba",
    ],
    "Cotopaxi": [
        "La Maná",
        "Latacunga",
        "Pangua",
        "Pujilí",
        "Salcedo",
        "Saquisilí",
        "Sigchos",
    ],
    "El Oro": [
        "Arenillas",
        "Atahualpa",
        "Balsas",
        "Chilla",
        "El Guabo",
        "Huaquillas",
        "Las Lajas",
        "Machala",
        "Marcabelí",
        "Pasaje",
        "Piñas",
        "Portovelo",
        "Santa Rosa",
        "Zaruma",
    ],
    "Esmeraldas": [
        "Atacames",
        "Eloy Alfaro",
        "Esmeraldas",
        "Muisne",
        "Quinindé",
        "Rioverde",
        "San Lorenzo",
    ],
    "Galápagos": [
        "Isabela",
        "San Cristóbal",
        "Santa Cruz",
    ],
    "Guayas": [
        "Alfredo Baquerizo Moreno (Juján)",
        "Balao",
        "Balzar",
        "Colimes",
        "Coronel Marcelino Maridueña",
        "Daule",
        "Durán",
        "El Empalme",
        "El Triunfo",
        "General Antonio Elizalde (Bucay)",
        "Guayaquil",
        "Isidro Ayora",
        "Lomas de Sargentillo",
        "Milagro",
        "Naranjal",
        "Naranjito",
        "Nobol",
        "Palestina",
        "Pedro Carbo",
        "Playas",
        "Salitre",
        "Samborondón",
        "San Jacinto de Yaguachi",
        "Santa Lucía",
        "Simón Bolívar",
    ],
    "Imbabura": [
        "Antonio Ante",
        "Cotacachi",
        "Ibarra",
        "Otavalo",
        "Pimampiro",
        "San Miguel de Urcuquí",
    ],
    "Loja": [
        "Calvas",
        "Catamayo",
        "Celica",
        "Chaguarpamba",
        "Espíndola",
        "Gonzanamá",
        "Loja",
        "Macará",
        "Olmedo",
        "Paltas",
        "Pindal",
        "Puyango",
        "Quilanga",
        "Saraguro",
        "Sozoranga",
        "Zapotillo",
    ],
    "Los Ríos": [
        "Baba",
        "Babahoyo",
        "Buena Fe",
        "Mocache",
        "Montalvo",
        "Palenque",
        "Puebloviejo",
        "Quevedo",
        "Quinsaloma",
        "Urdaneta",
        "Valencia",
        "Ventanas",
        "Vinces",
    ],
    "Manabí": [
        "24 de Mayo",
        "Bolívar",
        "Chone",
        "El Carmen",
        "Flavio Alfaro",
        "Jama",
        "Jaramijó",
        "Jipijapa",
        "Junín",
        "Manta",
        "Montecristi",
        "Olmedo",
        "Paján",
        "Pedernales",
        "Pichincha",
        "Portoviejo",
        "Puerto López",
        "Rocafuerte",
        "San Vicente",
        "Santa Ana",
        "Sucre",
        "Tosagua",
    ],
    "Morona Santiago": [
        "Gualaquiza",
        "Huamboya",
        "Limón Indanza",
        "Logroño",
        "Morona",
        "Pablo Sexto",
        "Palora",
        "San Juan Bosco",
        "Santiago",
        "Sucúa",
        "Taisha",
        "Tiwintza",
    ],
    "Napo": [
        "Archidona",
        "Carlos Julio Arosemena Tola",
        "El Chaco",
        "Quijos",
        "Tena",
    ],
    "Orellana": [
        "Aguarico",
        "Francisco de Orellana",
        "La Joya de los Sachas",
        "Loreto",
    ],
    "Pastaza": [
        "Arajuno",
        "Mera",
        "Pastaza",
        "Santa Clara",
    ],
    "Pichincha": [
        "Cayambe",
        "Mejía",
        "Pedro Moncayo",
        "Pedro Vicente Maldonado",
        "Puerto Quito",
        "Quito",
        "Rumiñahui",
        "San Miguel de los Bancos",
    ],
    "Santa Elena": [
        "La Libertad",
        "Salinas",
        "Santa Elena",
    ],
    "Santo Domingo de los Tsáchilas": [
        "La Concordia",
        "Santo Domingo",
    ],
    "Sucumbíos": [
        "Cascales",
        "Cuyabeno",
        "Gonzalo Pizarro",
        "Lago Agrio",
        "Putumayo",
        "Shushufindi",
        "Sucumbíos",
    ],
    "Tungurahua": [
        "Ambato",
        "Baños de Agua Santa",
        "Cevallos",
        "Mocha",
        "Patate",
        "Pelileo",
        "Píllaro",
        "Quero",
        "Tisaleo",
    ],
    "Zamora Chinchipe": [
        "Centinela del Cóndor",
        "Chinchipe",
        "El Pangui",
        "Nangaritza",
        "Palanda",
        "Paquisha",
        "Yacuambi",
        "Yantzaza",
        "Zamora",
    ],
}

AREAS_INICIALES = [
    {"nombre_area": "Inspección", "iniciales": "DAI", "is_active": True},
    {"nombre_area": "Laboratorios", "iniciales": "DAL", "is_active": True},
    {"nombre_area": "Certificación", "iniciales": "DAC", "is_active": True},
]

ROLES_INICIALES = [
    {"role_name": "Gestor técnico de expediente", "is_active": True},
    {"role_name": "Director de área", "is_active": True},
    {"role_name": "Aprobador", "is_active": True},
    {"role_name": "Administrador", "is_active": True},
    {"role_name": "Técnico Revisor", "is_active": True},
]

EMPLEADOS_INICIALES = [
    {
        "identificacion": "1700000001",
        "apellidos_nombres": "Administrador del Sistema",
        "email": "admin@compraspublicas.gob.ec",
        "usuario": "admin",
        "password": "Admin123!",
        "area_iniciales": "DAC",
        "role_name": "Administrador",
    },
    {
        "identificacion": "1700000002",
        "apellidos_nombres": "Aprobador de Clientes",
        "email": "aprobador@compraspublicas.gob.ec",
        "usuario": "aprobador",
        "password": "Aprobador123!",
        "area_iniciales": "DAI",
        "role_name": "Aprobador",
    },
    {
        "identificacion": "1700000003",
        "apellidos_nombres": "Técnico Revisor de Solicitudes",
        "email": "revisor@compraspublicas.gob.ec",
        "usuario": "revisor",
        "password": "Revisor123!",
        "area_iniciales": "DAI",
        "role_name": "Técnico Revisor",
    },
]


def seed_database() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # 1. Países
        paises_map: dict[str, Pais] = {}
        for item in PAISES_INICIALES:
            pais = db.scalar(select(Pais).where(Pais.nombre == item["nombre"]))
            if not pais:
                pais = Pais(**item)
                db.add(pais)
                db.flush()
            paises_map[pais.nombre] = pais

        # 2. Provincias y Ciudades de Ecuador
        ecuador = paises_map["Ecuador"]
        for nombre_prov, ciudades in PROVINCIAS_CIUDADES_ECUADOR.items():
            provincia = db.scalar(
                select(Provincia).where(
                    Provincia.pais_id == ecuador.id,
                    Provincia.nombre == nombre_prov,
                )
            )
            if not provincia:
                provincia = Provincia(pais_id=ecuador.id, nombre=nombre_prov)
                db.add(provincia)
                db.flush()

            for nombre_ciudad in ciudades:
                ciudad = db.scalar(
                    select(Ciudad).where(
                        Ciudad.provincia_id == provincia.id,
                        Ciudad.nombre == nombre_ciudad,
                    )
                )
                if not ciudad:
                    db.add(Ciudad(provincia_id=provincia.id, nombre=nombre_ciudad))

        # 3. Áreas
        areas_map: dict[str, Area] = {}
        for item in AREAS_INICIALES:
            area = db.scalar(select(Area).where(Area.iniciales == item["iniciales"]))
            if not area:
                area = Area(**item)
                db.add(area)
                db.flush()
            areas_map[area.iniciales] = area

        # 4. Roles
        roles_map: dict[str, Role] = {}
        for item in ROLES_INICIALES:
            role = db.scalar(select(Role).where(Role.role_name == item["role_name"]))
            if not role:
                role = Role(**item)
                db.add(role)
                db.flush()
            roles_map[role.role_name] = role

        # 5. Empleados iniciales (Administrador y Aprobador)
        for item in EMPLEADOS_INICIALES:
            emp = db.scalar(select(Empleado).where(Empleado.usuario == item["usuario"]))
            if not emp:
                area = areas_map.get(item["area_iniciales"])
                role = roles_map[item["role_name"]]
                db.add(
                    Empleado(
                        identificacion=item["identificacion"],
                        apellidos_nombres=item["apellidos_nombres"],
                        email=item["email"],
                        usuario=item["usuario"],
                        password_hash=hash_password(item["password"]),
                        area_id=area.id if area else None,
                        role_id=role.id,
                        is_active=True,
                    )
                )

        # 6. Configuración de seguridad (duración OTP por defecto: 60 segundos)
        config_seg = db.scalar(select(ConfiguracionSeguridad).limit(1))
        if not config_seg:
            db.add(ConfiguracionSeguridad(otp_duracion_segundos=60))

        db.commit()
        print("Seed completado exitosamente.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
