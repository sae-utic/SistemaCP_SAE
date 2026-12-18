-- ============================================================================
-- Script de Base de Datos (PostgreSQL 16) - Sistema de Compras Públicas
-- Contiene los tipos ENUM, tablas, llaves primarias, foráneas e índices.
-- Nota: Para cargar datos iniciales (países, provincias, cantones, roles,
-- áreas y usuarios base), ejecutar: python -m app.seed
-- ============================================================================

CREATE TYPE tipo_origen_enum AS ENUM ('NACIONAL', 'INTERNACIONAL');
CREATE TYPE estado_cliente_enum AS ENUM ('NO_APROBADO', 'APROBADO');

CREATE TABLE areas (
	id SERIAL NOT NULL, 
	nombre_area VARCHAR(120) NOT NULL, 
	iniciales VARCHAR(20) NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (nombre_area), 
	UNIQUE (iniciales)
);
CREATE INDEX ix_areas_id ON areas (id);

CREATE TABLE configuracion_seguridad (
	id SERIAL NOT NULL, 
	otp_duracion_segundos INTEGER NOT NULL, 
	max_archivo_mb INTEGER NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX ix_configuracion_seguridad_id ON configuracion_seguridad (id);

CREATE TABLE otp_codes (
	id SERIAL NOT NULL, 
	challenge_id VARCHAR(64) NOT NULL, 
	tipo_usuario VARCHAR(20) NOT NULL, 
	user_id INTEGER NOT NULL, 
	email VARCHAR(120) NOT NULL, 
	code_hash VARCHAR(255) NOT NULL, 
	expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	is_used BOOLEAN NOT NULL, 
	attempts INTEGER NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX ix_otp_codes_challenge_id ON otp_codes (challenge_id);
CREATE INDEX ix_otp_codes_id ON otp_codes (id);
CREATE INDEX ix_otp_codes_user_id ON otp_codes (user_id);

CREATE TABLE paises (
	id SERIAL NOT NULL, 
	nombre VARCHAR(100) NOT NULL, 
	es_nacional BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (nombre)
);
CREATE INDEX ix_paises_id ON paises (id);

CREATE TABLE roles (
	id SERIAL NOT NULL, 
	role_name VARCHAR(120) NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (role_name)
);
CREATE INDEX ix_roles_id ON roles (id);

CREATE TABLE empleados (
	id SERIAL NOT NULL, 
	identificacion VARCHAR(30) NOT NULL, 
	apellidos_nombres VARCHAR(150) NOT NULL, 
	email VARCHAR(120) NOT NULL, 
	usuario VARCHAR(50) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	area_id INTEGER, 
	role_id INTEGER NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(area_id) REFERENCES areas (id), 
	FOREIGN KEY(role_id) REFERENCES roles (id)
);
CREATE INDEX ix_empleados_area_id ON empleados (area_id);
CREATE UNIQUE INDEX ix_empleados_email ON empleados (email);
CREATE INDEX ix_empleados_id ON empleados (id);
CREATE UNIQUE INDEX ix_empleados_identificacion ON empleados (identificacion);
CREATE INDEX ix_empleados_role_id ON empleados (role_id);
CREATE UNIQUE INDEX ix_empleados_usuario ON empleados (usuario);

CREATE TABLE provincias (
	id SERIAL NOT NULL, 
	pais_id INTEGER NOT NULL, 
	nombre VARCHAR(100) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_provincia_pais_nombre UNIQUE (pais_id, nombre), 
	FOREIGN KEY(pais_id) REFERENCES paises (id)
);
CREATE INDEX ix_provincias_id ON provincias (id);
CREATE INDEX ix_provincias_pais_id ON provincias (pais_id);

CREATE TABLE ciudades (
	id SERIAL NOT NULL, 
	provincia_id INTEGER NOT NULL, 
	nombre VARCHAR(100) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_ciudad_provincia_nombre UNIQUE (provincia_id, nombre), 
	FOREIGN KEY(provincia_id) REFERENCES provincias (id)
);
CREATE INDEX ix_ciudades_id ON ciudades (id);
CREATE INDEX ix_ciudades_provincia_id ON ciudades (provincia_id);

CREATE TABLE clientes (
	id SERIAL NOT NULL, 
	tipo_origen tipo_origen_enum NOT NULL, 
	identificacion VARCHAR(30) NOT NULL, 
	apellidos_nombres VARCHAR(150) NOT NULL, 
	fecha_nacimiento DATE NOT NULL, 
	pais_id INTEGER NOT NULL, 
	provincia_id INTEGER, 
	ciudad_id INTEGER, 
	ciudad_internacional VARCHAR(100), 
	telefono VARCHAR(25) NOT NULL, 
	direccion VARCHAR(255) NOT NULL, 
	email VARCHAR(120) NOT NULL, 
	usuario VARCHAR(50) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	estado estado_cliente_enum NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(pais_id) REFERENCES paises (id), 
	FOREIGN KEY(provincia_id) REFERENCES provincias (id), 
	FOREIGN KEY(ciudad_id) REFERENCES ciudades (id)
);
CREATE INDEX ix_clientes_ciudad_id ON clientes (ciudad_id);
CREATE INDEX ix_clientes_id ON clientes (id);
CREATE UNIQUE INDEX ix_clientes_identificacion ON clientes (identificacion);
CREATE INDEX ix_clientes_pais_id ON clientes (pais_id);
CREATE INDEX ix_clientes_provincia_id ON clientes (provincia_id);
CREATE UNIQUE INDEX ix_clientes_usuario ON clientes (usuario);

CREATE TABLE datos_facturacion (
	id SERIAL NOT NULL, 
	cliente_id INTEGER NOT NULL, 
	ci_ruc VARCHAR(20) NOT NULL, 
	nombre_razon_social VARCHAR(150) NOT NULL, 
	cedula_representante_legal VARCHAR(20), 
	direccion VARCHAR(255), 
	telefono VARCHAR(25), 
	email VARCHAR(120), 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(cliente_id) REFERENCES clientes (id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX ix_datos_facturacion_cliente_id ON datos_facturacion (cliente_id);
CREATE INDEX ix_datos_facturacion_id ON datos_facturacion (id);

CREATE TABLE solicitudes_certificado (
	id SERIAL NOT NULL, 
	codigo VARCHAR(30), 
	cliente_id INTEGER NOT NULL, 
	producto_servicio VARCHAR(600) NOT NULL, 
	tipo_tramite VARCHAR(50) NOT NULL, 
	paises_origen JSON NOT NULL, 
	archivo_nombre VARCHAR(255) NOT NULL, 
	archivo_ruta VARCHAR(500) NOT NULL, 
	archivo_tamano_bytes INTEGER NOT NULL, 
	link_busqueda VARCHAR(500) NOT NULL, 
	estado VARCHAR(30) NOT NULL, 
	tipo_certificado VARCHAR(150), 
	subtipo_certificado VARCHAR(150), 
	organismo_acreditacion VARCHAR(255), 
	vigencia_acreditacion VARCHAR(100), 
	emisor_certificado VARCHAR(255), 
	documentacion_revisada VARCHAR(255), 
	alcance_acreditacion TEXT, 
	observacion TEXT, 
	motivo_negacion TEXT, 
	revisor_id INTEGER, 
	fecha_revision TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(cliente_id) REFERENCES clientes (id) ON DELETE CASCADE, 
	FOREIGN KEY(revisor_id) REFERENCES empleados (id)
);
CREATE INDEX ix_solicitudes_certificado_cliente_id ON solicitudes_certificado (cliente_id);
CREATE UNIQUE INDEX ix_solicitudes_certificado_codigo ON solicitudes_certificado (codigo);
CREATE INDEX ix_solicitudes_certificado_id ON solicitudes_certificado (id);
CREATE INDEX ix_solicitudes_certificado_revisor_id ON solicitudes_certificado (revisor_id);
