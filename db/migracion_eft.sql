-- Migración del Examen Final (EFT) para una base que ya tiene datos.
-- Se puede ejecutar más de una vez sin romper nada.
--   1. Rol nutricionista y vínculo del usuario con su ficha de profesional.
--   2. Cuentas activas o desactivadas (el admin desactiva sin borrar el historial).
--   3. Fecha de creación de la cuenta (para reportes de pacientes nuevos).
--   4. Estado "inasistencia" en las citas (para la tasa de inasistencia de los reportes).
--   5. Tabla de mensajes del formulario de contacto.
SET search_path TO app;

ALTER TABLE usuarios ALTER COLUMN rol TYPE VARCHAR(15);
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_rol_check CHECK (rol IN ('admin', 'cliente', 'nutricionista'));

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS creado_en TIMESTAMP NOT NULL DEFAULT NOW();
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS nutricionista_id VARCHAR(10) REFERENCES nutricionistas(id) ON DELETE SET NULL;

ALTER TABLE citas DROP CONSTRAINT IF EXISTS citas_estado_check;
ALTER TABLE citas ADD CONSTRAINT citas_estado_check
  CHECK (estado IN ('pendiente', 'confirmada', 'reprogramada', 'cancelada', 'inasistencia'));

-- 5. Mensajes del formulario de contacto (antes se guardaban en el navegador).
CREATE TABLE IF NOT EXISTS mensajes_contacto (
    id        SERIAL PRIMARY KEY,
    nombre    VARCHAR(50)  NOT NULL,
    correo    VARCHAR(100) NOT NULL,
    asunto    VARCHAR(40)  NOT NULL,
    mensaje   VARCHAR(500) NOT NULL,
    leido     BOOLEAN      NOT NULL DEFAULT FALSE,
    creado_en TIMESTAMP    NOT NULL DEFAULT NOW()
);
