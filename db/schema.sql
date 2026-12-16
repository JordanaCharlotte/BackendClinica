-- Tablas del backend de la clínica (esquema "app" en la RDS).
-- Mismos datos y nombres que src/data/ del frontend.
CREATE SCHEMA IF NOT EXISTS app;
SET search_path TO app;

-- Usuarios (data/usuarios.js). La contraseña se guarda con hash, nunca en texto plano.
CREATE TABLE IF NOT EXISTS usuarios (
    id            SERIAL PRIMARY KEY,
    run           VARCHAR(12)  NOT NULL UNIQUE,
    nombre        VARCHAR(50)  NOT NULL,
    apellidos     VARCHAR(50)  NOT NULL,
    correo        VARCHAR(100) NOT NULL UNIQUE,
    telefono      VARCHAR(15),
    password_hash VARCHAR(255) NOT NULL,
    rol           VARCHAR(15)  NOT NULL DEFAULT 'cliente' CHECK (rol IN ('admin', 'cliente', 'nutricionista')),
    activo        BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en     TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- Catálogo de servicios (data/servicios.js).
CREATE TABLE IF NOT EXISTS servicios (
    id              SERIAL PRIMARY KEY,
    codigo          VARCHAR(10)  NOT NULL UNIQUE,
    categoria       VARCHAR(30)  NOT NULL,
    nombre          VARCHAR(100) NOT NULL,
    duracion        VARCHAR(20),
    modalidad       VARCHAR(30),
    profesional     VARCHAR(30),
    precio          INTEGER NOT NULL CHECK (precio >= 0),
    precio_anterior INTEGER CHECK (precio_anterior >= 0),
    oferta          BOOLEAN NOT NULL DEFAULT FALSE,
    disponibilidad  BOOLEAN NOT NULL DEFAULT TRUE,
    cupos           INTEGER NOT NULL DEFAULT 0 CHECK (cupos >= 0),
    descripcion     TEXT
);

-- Nutricionistas (data/nutricionistas.js).
CREATE TABLE IF NOT EXISTS nutricionistas (
    id           VARCHAR(10)  PRIMARY KEY,
    nombre       VARCHAR(100) NOT NULL,
    especialidad VARCHAR(100),
    dias         VARCHAR(50),
    horario      VARCHAR(30)
);

-- Citas: la operación principal (Confirmacion.jsx y citaService.js).
CREATE TABLE IF NOT EXISTS citas (
    id               SERIAL PRIMARY KEY,
    usuario_id       INTEGER     NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    servicio_id      INTEGER     NOT NULL REFERENCES servicios(id) ON DELETE RESTRICT,
    nutricionista_id VARCHAR(10) NOT NULL REFERENCES nutricionistas(id) ON DELETE RESTRICT,
    fecha            DATE        NOT NULL,
    hora             VARCHAR(5)  NOT NULL,
    nombre           VARCHAR(100) NOT NULL,
    correo           VARCHAR(100) NOT NULL,
    precio           INTEGER     NOT NULL CHECK (precio >= 0),
    estado           VARCHAR(15) NOT NULL DEFAULT 'pendiente'
                     CHECK (estado IN ('pendiente', 'confirmada', 'reprogramada', 'cancelada', 'inasistencia'))
);

-- Un usuario con rol nutricionista queda vinculado a su ficha de profesional.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS nutricionista_id VARCHAR(10) REFERENCES nutricionistas(id) ON DELETE SET NULL;

-- Sesiones: tokens de renovación, para poder cerrar sesión y renovar el acceso.
CREATE TABLE IF NOT EXISTS sesiones (
    id         SERIAL PRIMARY KEY,
    usuario_id INTEGER      NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expira_en  TIMESTAMP    NOT NULL,
    revocada   BOOLEAN      NOT NULL DEFAULT FALSE
);
-- Mensajes del formulario de contacto (página /contacto). El admin los revisa en el panel.
CREATE TABLE IF NOT EXISTS mensajes_contacto (
    id        SERIAL PRIMARY KEY,
    nombre    VARCHAR(50)  NOT NULL,
    correo    VARCHAR(100) NOT NULL,
    asunto    VARCHAR(40)  NOT NULL,
    mensaje   VARCHAR(500) NOT NULL,
    leido     BOOLEAN      NOT NULL DEFAULT FALSE,
    creado_en TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- Fichas clínicas, mediciones y plan alimenticio (ver db/migracion_fichas.sql).

-- Una ficha por paciente: objetivo y antecedentes que registra su nutricionista.
CREATE TABLE IF NOT EXISTS fichas_clinicas (
    id               SERIAL PRIMARY KEY,
    paciente_id      INT           NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
    nutricionista_id VARCHAR(10)   REFERENCES nutricionistas(id) ON DELETE SET NULL,
    objetivo         VARCHAR(120)  NOT NULL,
    antecedentes     VARCHAR(1000) NOT NULL DEFAULT '',
    observaciones    VARCHAR(1000) NOT NULL DEFAULT '',
    actualizado_en   TIMESTAMP     NOT NULL DEFAULT NOW()
);

-- Mediciones fechadas de cada sesión (peso, talla y cintura).
CREATE TABLE IF NOT EXISTS mediciones (
    id               SERIAL PRIMARY KEY,
    paciente_id      INT          NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nutricionista_id VARCHAR(10)  REFERENCES nutricionistas(id) ON DELETE SET NULL,
    fecha            DATE         NOT NULL,
    peso_kg          NUMERIC(5,1) NOT NULL CHECK (peso_kg > 0),
    talla_cm         NUMERIC(5,1) NOT NULL CHECK (talla_cm > 0),
    cintura_cm       NUMERIC(5,1) CHECK (cintura_cm > 0),
    notas            VARCHAR(300) NOT NULL DEFAULT '',
    creado_en        TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mediciones_paciente ON mediciones (paciente_id, fecha);

-- Planes alimenticios: el más reciente es el vigente; los anteriores quedan como historial.
CREATE TABLE IF NOT EXISTS planes_alimenticios (
    id               SERIAL PRIMARY KEY,
    paciente_id      INT           NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nutricionista_id VARCHAR(10)   REFERENCES nutricionistas(id) ON DELETE SET NULL,
    objetivo         VARCHAR(120)  NOT NULL,
    indicaciones     VARCHAR(2000) NOT NULL,
    vigente_desde    DATE          NOT NULL DEFAULT CURRENT_DATE,
    creado_en        TIMESTAMP     NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_planes_paciente ON planes_alimenticios (paciente_id, creado_en);
