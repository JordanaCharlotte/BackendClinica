-- Fichas clínicas, mediciones y plan alimenticio (caso NutriVida, Guía 21).
-- Se puede ejecutar más de una vez sin romper nada.
-- Los datos clínicos solo los ven el paciente y su nutricionista (el que lo atiende en sus citas).
SET search_path TO app;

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
