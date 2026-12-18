# Sistema de Compras Públicas

Aplicación web full-stack para la gestión de **clientes externos**, **solicitudes de certificados de conformidad**, **revisión técnica** y **administración interna basada en roles (RBAC)** con verificación en dos pasos (**OTP de 6 dígitos por correo electrónico**).

---

## 1. Flujo General del Aplicativo

1. **Registro de Clientes (`/registro`):**
   - Formulario paso a paso (Wizard de 2 pasos): **Datos de Registro** y **Datos de Facturación**.
   - Lógica condicional **Nacional** (24 provincias y 221 cantones de Ecuador) e **Internacional** (selección de país + ciudad internacional).
   - Validación inmediata de disponibilidad de usuario e identificación antes de avanzar a Facturación.
   - Al registrarse, la cuenta queda en estado `NO_APROBADO` en espera de habilitación.
2. **Aprobación de Clientes (Rol `Aprobador`):**
   - El empleado con rol **Aprobador** revisa las solicitudes de cuentas nuevas y aprueba o desaprueba el acceso del cliente.
3. **Autenticación con OTP de 6 dígitos (`/login`):**
   - Al ingresar usuario y contraseña (tanto clientes aprobados como empleados activos), el sistema genera un código OTP numérico de 6 dígitos con expiración configurable y lo envía por correo (SMTP o modo desarrollo).
   - Al validar el código, se emite un token **JWT** para acceder al panel correspondiente.
4. **Solicitud de Certificado de Conformidad (`/dashboard` — Cliente):**
   - El cliente aprobado ingresa solicitudes de verificación (producto/servicio hasta 600 caracteres, tipo de trámite `MEER`, uno o varios países de origen desde catálogo o ingresados manualmente, archivo PDF con límite de tamaño en MB administrable y enlace de búsqueda).
   - Puede consultar el historial en **Mis Solicitudes**, descargar su PDF y ver el resultado de la revisión.
5. **Revisión Técnica (`/panel-interno` — Rol `Técnico Revisor`):**
   - Visualiza y filtra las solicitudes asignadas (por estado, código o RUC/C.I.), descarga el PDF adjunto, completa los campos de verificación técnica (tipo de certificado, organismo de acreditación, vigencia, emisor, documentación revisada, alcance, observación/motivo de negación) y **Aprueba** o **No Aprueba** la solicitud.
6. **Administración (`/panel-interno` — Rol `Administrador`):**
   - Gestiona **Empleados** (CRUD y asignación rápida de roles/áreas), **Roles** (CRUD), **Áreas** (CRUD) y **Configuración** (duración del código OTP en segundos y tamaño máximo de anexos PDF en MB).

---

## 2. Stack Tecnológico y Versiones

### Infraestructura y Base de Datos
| Tecnología | Versión | Uso |
| :--- | :--- | :--- |
| **PostgreSQL** | `16-alpine` (Docker) | Base de datos relacional persistente |
| **Docker Compose** | v2 | Orquestación del contenedor de PostgreSQL |

### Backend (Python `3.11+` / probado en `3.13.11`)
| Paquete | Versión | Uso |
| :--- | :--- | :--- |
| **FastAPI** | `0.115.6` | Framework API REST y documentación OpenAPI/Swagger |
| **Uvicorn (`standard`)** | `0.34.0` | Servidor ASGI |
| **SQLAlchemy** | `2.0.36` | ORM y creación automática de esquema (`Base.metadata.create_all`) |
| **psycopg2-binary** | `2.9.10` | Driver de conexión a PostgreSQL |
| **Pydantic** | `2.10.4` | Validación de esquemas Request/Response |
| **pydantic-settings** | `2.7.0` | Gestión de variables de entorno desde `.env` |
| **email-validator** | `2.2.0` | Validación de correos electrónicos |
| **bcrypt** | `4.2.1` | Hashing seguro de contraseñas y códigos OTP |
| **PyJWT** | `2.10.1` | Generación y validación de tokens JWT |
| **python-multipart** | `0.0.20` | Recepción de formularios y carga de archivos PDF |

### Frontend (Node.js `22+`)
| Paquete | Versión | Uso |
| :--- | :--- | :--- |
| **React** | `^19.0.0` | Librería de interfaz de usuario |
| **Vite** | `^6.0.7` | Empaquetador y servidor de desarrollo |
| **React Router DOM** | `^7.1.1` | Enrutamiento SPA y rutas protegidas |
| **Tailwind CSS** | `^4.0.0` (`@tailwindcss/vite`) | Estilos utilitarios |
| **Axios** | `^1.7.9` | Cliente HTTP con interceptor Bearer JWT |
| **Lucide React** | `^0.469.0` | Iconografía |

---

## 3. Estructura del Proyecto

```text
Compras_Publicas/
├── docker-compose.yml               # Servicio PostgreSQL 16 con volumen persistente y healthcheck
├── .env.example                     # Plantilla de variables de entorno (copiar como .env)
├── .gitignore
├── README.md
├── database/
│   └── schema.sql                   # Script DDL completo de PostgreSQL (11 tablas, 2 enums e índices)
├── backend/
│   ├── requirements.txt             # Dependencias Python con versiones fijadas
│   ├── uploads/                     # Archivos PDF subidos (ignorado en Git)
│   │   └── certificados/
│   └── app/
│       ├── main.py                  # Instancia FastAPI, CORS, lifespan (create_all) y routers
│       ├── seed.py                  # Carga inicial idempotente (catálogos, áreas, roles, empleados, config)
│       ├── core/
│       │   ├── config.py            # Lectura de variables .env
│       │   ├── database.py          # Engine y SessionLocal (SQLAlchemy 2.0)
│       │   ├── security.py          # Hashing bcrypt y manejo de JWT
│       │   └── email.py             # Envío de códigos OTP (SMTP real o modo consola/dev)
│       ├── models/
│       │   ├── base.py              # Base ORM + TimestampMixin (created_at, updated_at)
│       │   ├── catalogos.py         # Pais, Provincia, Ciudad
│       │   ├── organizacion.py      # Area, Role
│       │   ├── cliente.py           # Cliente, DatosFacturacion, enums de origen y estado
│       │   ├── empleado.py          # Empleado (usuarios internos)
│       │   ├── seguridad.py         # ConfiguracionSeguridad (OTP y máx MB), OtpCode
│       │   └── solicitud.py         # SolicitudCertificado (datos de solicitud + revisión técnica)
│       ├── schemas/
│       │   ├── auth.py              # Login, OTP, sesión y configuración OTP
│       │   ├── catalogos.py         # Países, provincias y ciudades
│       │   ├── cliente.py           # Registro, facturación y perfil de cliente
│       │   ├── empleado.py          # CRUD de empleados y asignación de rol
│       │   ├── organizacion.py      # CRUD de áreas y roles
│       │   └── solicitud.py         # Solicitud, revisión técnica y límite de archivos
│       └── routers/
│           ├── auth.py              # Login, verify-otp, resend-otp, /me y dependencias RBAC
│           ├── catalogos.py         # Endpoints de países, provincias y ciudades
│           ├── clientes.py          # Registro, disponibilidad, listado y aprobación de clientes
│           ├── empleados.py         # CRUD completo de empleados (solo Administrador)
│           ├── areas.py             # CRUD de áreas (escritura solo Administrador)
│           ├── roles.py             # CRUD de roles (escritura solo Administrador)
│           ├── configuracion.py     # Duración OTP y tamaño máximo de archivo PDF
│           └── solicitudes.py       # Carga PDF, listado del cliente y revisión técnica
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx                 # Punto de entrada con BrowserRouter y AuthProvider
        ├── App.jsx                  # Definición de rutas (/login, /registro, /dashboard, /panel-interno)
        ├── index.css                # Configuración Tailwind CSS v4
        ├── api/
        │   └── client.js            # Instancia Axios + módulos de API
        ├── context/
        │   └── AuthContext.jsx      # Estado de sesión JWT (cliente / empleado) y flujo OTP
        ├── components/
        │   ├── ProtectedRoute.jsx           # Guardia de rutas por autenticación y tipo de usuario
        │   ├── StepperRegistro.jsx          # Indicador visual de 2 pasos para registro
        │   ├── SolicitudCertificadoForm.jsx # Formulario de solicitud de certificado de conformidad
        │   └── PanelTecnicoRevisor.jsx      # Listado, detalle, descarga PDF y aprobación técnica
        └── pages/
            ├── Login.jsx                    # Inicio de sesión + paso de verificación OTP
            ├── RegistroCliente.jsx          # Wizard de registro Nacional/Internacional
            ├── EsperaAprobacion.jsx         # Pantalla informativa post-registro
            ├── DashboardCliente.jsx         # Panel de cliente (Nueva Solicitud, Mis Solicitudes, Perfil)
            └── PanelInterno.jsx             # Panel interno dinámico según rol (Admin / Aprobador / Revisor)
```

---

## 4. Modelo de Base de Datos

Todas las tablas heredan de `TimestampMixin` e incluyen obligatoriamente `created_at` y `updated_at` (`TIMESTAMP WITH TIME ZONE`).

| Tabla | Descripción |
| :--- | :--- |
| `paises` | Catálogo de países (Ecuador marcado como `es_nacional = true` + 19 países internacionales). |
| `provincias` | Las **24 provincias** del Ecuador vinculadas a `paises`. |
| `ciudades` | Los **221 cantones/ciudades** del Ecuador vinculados a `provincias`. |
| `areas` | Áreas institucionales (`DAI` Inspección, `DAL` Laboratorios, `DAC` Certificación). |
| `roles` | Roles internos (`Administrador`, `Aprobador`, `Técnico Revisor`, `Director de área`, `Gestor técnico de expediente`). |
| `clientes` | Usuarios externos (origen `NACIONAL`/`INTERNACIONAL`, estado `NO_APROBADO`/`APROBADO`). |
| `datos_facturacion` | Información fiscal (relación 1 a 1 con `clientes`). |
| `empleados` | Personal interno vinculado a `roles` y opcionalmente a `areas`. |
| `configuracion_seguridad` | Parámetros administrables: `otp_duracion_segundos` (default `60`) y `max_archivo_mb` (default `5`). |
| `otp_codes` | Retos temporales de verificación OTP (código hasheado, expiración, control de intentos y un solo uso). |
| `solicitudes_certificado` | Solicitudes ingresadas por clientes, metadatos del PDF adjunto y campos de verificación del Técnico Revisor. |

---

## 5. Roles, Permisos (RBAC) y Usuarios Iniciales

El control de acceso se aplica estrictamente tanto en el backend (`403 Forbidden`) como en las vistas del frontend:

| Rol / Tipo | Permisos Principales | Usuario Inicial (`seed.py`) | Contraseña |
| :--- | :--- | :--- | :--- |
| **Administrador** | CRUD de **Empleados**, **Roles**, **Áreas** y **Configuración** (tiempo OTP y tamaño máx. PDF). | `admin` | `Admin123!` |
| **Aprobador** | Listar clientes registrados y **aprobar o desaprobar** sus cuentas para ingresar al sistema. | `aprobador` | `Aprobador123!` |
| **Técnico Revisor** | Ver solicitudes de certificados, descargar PDFs, llenar datos técnicos y **Aprobar / No Aprobar**. | `revisor` | `Revisor123!` |
| **Cliente** | Registrarse; una vez aprobado, ingresar solicitudes de certificado y consultar su estado. | *(Registro en `/registro`)* | *(Definida por el cliente)* |

---

## 6. Variables de Entorno (`.env`)

Archivo ubicado en la raíz del proyecto:

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres123
POSTGRES_DB=compras_publicas
POSTGRES_PORT=5433

DATABASE_URL=postgresql://postgres:postgres123@localhost:5433/compras_publicas
SECRET_KEY=compras-publicas-dev-secret-key-2026-change-in-prod
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Configuración SMTP para correos OTP (si SMTP_HOST está vacío, opera en modo desarrollo)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=no-reply@compraspublicas.gob.ec
SMTP_USE_TLS=true
```

> **Estado actual del envío de correos (SMTP): Modo Desarrollador**
> Actualmente el servidor **SMTP no está configurado** (`SMTP_HOST` vacío). Mientras permanezca así, el aplicativo opera en **modo desarrollador**: el código OTP de 6 dígitos se imprime en la consola del backend y se muestra en un aviso temporal en la pantalla de inicio de sesión para facilitar las pruebas locales.

### Cómo configurar SMTP cuando ya se disponga del servidor de correo

Cuando tengas las credenciales de un servidor SMTP real, sigue estos pasos:

1. Abre el archivo `.env` en la raíz del proyecto y completa las variables `SMTP_*`:

| Variable | Descripción | Ejemplo |
| :--- | :--- | :--- |
| `SMTP_HOST` | Host del servidor SMTP | `smtp.gmail.com` / `smtp.office365.com` / `mail.tuinstitucion.gob.ec` |
| `SMTP_PORT` | Puerto SMTP (`587` para STARTTLS o `465` para SSL) | `587` |
| `SMTP_USER` | Usuario o correo de autenticación SMTP | `notificaciones@tuinstitucion.gob.ec` |
| `SMTP_PASSWORD` | Contraseña SMTP (en Gmail usar *Contraseña de aplicación*) | `xxxx xxxx xxxx xxxx` |
| `SMTP_FROM_EMAIL` | Dirección remitente visible en el correo | `no-reply@compraspublicas.gob.ec` |
| `SMTP_USE_TLS` | Activar STARTTLS (`true` para puerto `587`, `false` si usas SSL `465`) | `true` |

2. **Ejemplo rápido (Gmail / Office 365):**
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=tu_correo@gmail.com
SMTP_PASSWORD=tu_contrasena_de_aplicacion
SMTP_FROM_EMAIL=tu_correo@gmail.com
SMTP_USE_TLS=true
```

3. **Reinicia el servidor backend (Uvicorn)** para que tome los cambios de `.env`.
4. Al detectar `SMTP_HOST` configurado, el sistema enviará automáticamente los códigos OTP al correo registrado del usuario (cliente o empleado) y **ocultará por completo el aviso de modo desarrollador** en el login.

---

## 7. Instalación y Ejecución Local

### Prerrequisitos
- **Docker Desktop**
- **Python 3.11+**
- **Node.js 20+** y **npm**

### Paso 1: Configurar variables de entorno y levantar PostgreSQL
```powershell
Copy-Item .env.example .env
# Edita .env con tu contraseña de PostgreSQL, SECRET_KEY y (opcional) SMTP
docker compose up -d
```

> El script DDL completo de la base de datos se encuentra disponible en `database/schema.sql` (también se crea automáticamente al ejecutar `python -m app.seed` o iniciar FastAPI).

### Paso 2: Configurar y ejecutar el Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# Crear tablas y cargar datos iniciales (países, 24 provincias, 221 cantones, áreas, roles y usuarios base)
.\.venv\Scripts\python.exe -m app.seed

# Iniciar servidor FastAPI (puerto 8000)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- **Documentación interactiva (Swagger UI):** `http://localhost:8000/docs`
- **Health check:** `http://localhost:8000/health`

### Paso 3: Configurar y ejecutar el Frontend
En otra terminal:
```powershell
cd frontend
npm install
npm run dev
```
- **Aplicación web:** `http://localhost:5173`

---

## 8. Endpoints Principales de la API (`/api/v1`)

| Módulo | Endpoints | Acceso |
| :--- | :--- | :--- |
| **Autenticación** | `POST /auth/login`, `POST /auth/verify-otp`, `POST /auth/resend-otp`, `GET /auth/me` | Público / JWT |
| **Catálogos** | `GET /catalogos/paises`, `GET /catalogos/provincias`, `GET /catalogos/ciudades` | Público |
| **Clientes** | `GET /clientes/validar-disponibilidad`, `POST /clientes/registro` | Público |
| **Aprobación Clientes** | `GET /clientes`, `PATCH /clientes/{id}/estado` | Solo `Aprobador` |
| **Empleados** | `GET/POST /empleados`, `GET/PUT/DELETE /empleados/{id}`, `PATCH /empleados/{id}/rol`, `PATCH /empleados/{id}/estado` | Solo `Administrador` |
| **Áreas y Roles** | `GET/POST /areas`, `PUT /areas/{id}`, `PATCH /areas/{id}/estado` *(y equivalentes en `/roles`)* | Escritura solo `Administrador` |
| **Configuración** | `GET/PUT /configuracion/otp`, `GET /configuracion/archivos`, `PUT /configuracion/archivos` | `PUT` solo `Administrador` |
| **Solicitudes** | `POST /solicitudes`, `GET /solicitudes/mias`, `GET /solicitudes/{id}/archivo` | `Cliente` (descarga también `Técnico Revisor`) |
| **Revisión Técnica** | `GET /solicitudes/revision`, `GET /solicitudes/{id}`, `PUT /solicitudes/{id}/revisar` | Solo `Técnico Revisor` |
