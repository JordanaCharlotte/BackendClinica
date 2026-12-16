// Consultas de datos clínicos: ficha, mediciones y plan alimenticio de cada paciente.
import pool from '../config/db.js';

// ¿Este nutricionista atiende (o atendió) al paciente? Se considera su paciente si tiene
// al menos una cita con él que no fue cancelada.
export async function atiendeA(nutricionistaId, pacienteId) {
  const { rows } = await pool.query(
    `SELECT 1 FROM citas
     WHERE nutricionista_id = $1 AND usuario_id = $2 AND estado <> 'cancelada'
     LIMIT 1`,
    [nutricionistaId, pacienteId],
  );
  return rows.length > 0;
}

// Pacientes de un nutricionista, con su próxima cita y su última medición.
export async function pacientesDeNutricionista(nutricionistaId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.apellidos, u.correo, u.telefono,
            COUNT(c.id)::int AS total_citas,
            TO_CHAR(MIN(c.fecha) FILTER (WHERE c.fecha >= CURRENT_DATE AND c.estado IN ('pendiente', 'confirmada', 'reprogramada')), 'YYYY-MM-DD') AS proxima_cita,
            (SELECT TO_CHAR(MAX(m.fecha), 'YYYY-MM-DD') FROM mediciones m WHERE m.paciente_id = u.id) AS ultima_medicion
     FROM usuarios u
     JOIN citas c ON c.usuario_id = u.id
     WHERE c.nutricionista_id = $1 AND c.estado <> 'cancelada' AND u.rol = 'cliente'
     GROUP BY u.id
     ORDER BY u.apellidos, u.nombre`,
    [nutricionistaId],
  );
  return rows;
}

export async function buscarFicha(pacienteId) {
  const { rows } = await pool.query(
    `SELECT f.id, f.paciente_id, f.nutricionista_id, n.nombre AS nutricionista,
            f.objetivo, f.antecedentes, f.observaciones, f.actualizado_en
     FROM fichas_clinicas f LEFT JOIN nutricionistas n ON n.id = f.nutricionista_id
     WHERE f.paciente_id = $1`,
    [pacienteId],
  );
  return rows[0] ?? null;
}

// Crea la ficha o la actualiza si ya existe (una ficha por paciente).
export async function guardarFicha(pacienteId, nutricionistaId, { objetivo, antecedentes, observaciones }) {
  const { rows } = await pool.query(
    `INSERT INTO fichas_clinicas (paciente_id, nutricionista_id, objetivo, antecedentes, observaciones)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (paciente_id) DO UPDATE
       SET nutricionista_id = EXCLUDED.nutricionista_id, objetivo = EXCLUDED.objetivo,
           antecedentes = EXCLUDED.antecedentes, observaciones = EXCLUDED.observaciones,
           actualizado_en = NOW()
     RETURNING id, paciente_id, nutricionista_id, objetivo, antecedentes, observaciones, actualizado_en`,
    [pacienteId, nutricionistaId, objetivo, antecedentes, observaciones],
  );
  return rows[0];
}

const COLUMNAS_MEDICION = `m.id, TO_CHAR(m.fecha, 'YYYY-MM-DD') AS fecha, m.peso_kg::float AS peso_kg,
  m.talla_cm::float AS talla_cm, m.cintura_cm::float AS cintura_cm, m.notas,
  m.nutricionista_id, n.nombre AS nutricionista`;

// Mediciones del paciente, de la más antigua a la más nueva (para ver el progreso).
export async function listarMediciones(pacienteId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_MEDICION}
     FROM mediciones m LEFT JOIN nutricionistas n ON n.id = m.nutricionista_id
     WHERE m.paciente_id = $1
     ORDER BY m.fecha, m.id`,
    [pacienteId],
  );
  return rows;
}

export async function crearMedicion(pacienteId, nutricionistaId, { fecha, pesoKg, tallaCm, cinturaCm, notas }) {
  const { rows } = await pool.query(
    `INSERT INTO mediciones (paciente_id, nutricionista_id, fecha, peso_kg, talla_cm, cintura_cm, notas)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [pacienteId, nutricionistaId, fecha, pesoKg, tallaCm, cinturaCm, notas],
  );
  const { rows: completa } = await pool.query(
    `SELECT ${COLUMNAS_MEDICION} FROM mediciones m LEFT JOIN nutricionistas n ON n.id = m.nutricionista_id
     WHERE m.id = $1`,
    [rows[0].id],
  );
  return completa[0];
}

const COLUMNAS_PLAN = `p.id, p.objetivo, p.indicaciones, TO_CHAR(p.vigente_desde, 'YYYY-MM-DD') AS vigente_desde,
  p.nutricionista_id, n.nombre AS nutricionista, p.creado_en`;

// Planes del paciente, del más nuevo al más antiguo. El primero es el vigente.
export async function listarPlanes(pacienteId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_PLAN}
     FROM planes_alimenticios p LEFT JOIN nutricionistas n ON n.id = p.nutricionista_id
     WHERE p.paciente_id = $1
     ORDER BY p.vigente_desde DESC, p.id DESC`,
    [pacienteId],
  );
  return rows;
}

export async function crearPlan(pacienteId, nutricionistaId, { objetivo, indicaciones, vigenteDesde }) {
  const { rows } = await pool.query(
    `INSERT INTO planes_alimenticios (paciente_id, nutricionista_id, objetivo, indicaciones, vigente_desde)
     VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE))
     RETURNING id`,
    [pacienteId, nutricionistaId, objetivo, indicaciones, vigenteDesde],
  );
  const { rows: completo } = await pool.query(
    `SELECT ${COLUMNAS_PLAN} FROM planes_alimenticios p LEFT JOIN nutricionistas n ON n.id = p.nutricionista_id
     WHERE p.id = $1`,
    [rows[0].id],
  );
  return completo[0];
}
