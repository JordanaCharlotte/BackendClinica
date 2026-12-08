// Consultas de reportes: todo se calcula con SQL sobre las tablas reales.
// Solo datos administrativos (cantidades, estados, montos); nunca datos clínicos.
import pool from '../config/db.js';

// Estados que no generan ingreso.
const SIN_INGRESO = ['cancelada', 'inasistencia'];

// Arma el WHERE de las citas según los filtros (período y nutricionista).
function filtroCitas({ desde, hasta, nutricionistaId } = {}, alias = 'c') {
  const condiciones = [];
  const valores = [];
  if (desde) {
    valores.push(desde);
    condiciones.push(`${alias}.fecha >= $${valores.length}`);
  }
  if (hasta) {
    valores.push(hasta);
    condiciones.push(`${alias}.fecha <= $${valores.length}`);
  }
  if (nutricionistaId) {
    valores.push(nutricionistaId);
    condiciones.push(`${alias}.nutricionista_id = $${valores.length}`);
  }
  return { where: condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : '', valores };
}

// Totales para las tarjetas del Dashboard.
export async function resumen() {
  const { rows } = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM usuarios) AS total_usuarios,
       (SELECT COUNT(*)::int FROM usuarios WHERE rol = 'cliente') AS total_pacientes,
       (SELECT COUNT(*)::int FROM usuarios WHERE rol = 'nutricionista') AS total_cuentas_nutricionista,
       (SELECT COUNT(*)::int FROM usuarios WHERE rol = 'admin') AS total_admins,
       (SELECT COUNT(*)::int FROM usuarios WHERE NOT activo) AS cuentas_desactivadas,
       (SELECT COUNT(*)::int FROM usuarios WHERE rol = 'cliente' AND creado_en >= NOW() - INTERVAL '30 days') AS pacientes_nuevos_30_dias,
       (SELECT COUNT(*)::int FROM servicios) AS total_servicios,
       (SELECT COUNT(*)::int FROM servicios WHERE disponibilidad AND cupos <= 3) AS servicios_criticos,
       (SELECT COUNT(*)::int FROM nutricionistas) AS total_nutricionistas,
       (SELECT COUNT(*)::int FROM citas) AS total_citas,
       (SELECT COUNT(*)::int FROM citas WHERE estado = 'pendiente') AS citas_pendientes,
       (SELECT COUNT(*)::int FROM citas WHERE fecha >= CURRENT_DATE AND estado IN ('pendiente', 'confirmada', 'reprogramada')) AS citas_proximas,
       (SELECT COALESCE(SUM(precio), 0)::int FROM citas WHERE estado <> ALL($1)) AS ingresos,
       (SELECT COUNT(*)::int FROM mensajes_contacto WHERE NOT leido) AS mensajes_sin_leer`,
    [SIN_INGRESO],
  );
  return rows[0];
}

// Últimas solicitudes de cita, con el nombre del servicio y del profesional.
export async function ultimasCitas(cantidad = 5) {
  const { rows } = await pool.query(
    `SELECT c.id, c.fecha, c.hora, c.nombre AS paciente, s.nombre AS servicio,
            n.nombre AS nutricionista, c.estado, c.precio
     FROM citas c
     JOIN servicios s ON s.id = c.servicio_id
     JOIN nutricionistas n ON n.id = c.nutricionista_id
     ORDER BY c.id DESC
     LIMIT $1`,
    [cantidad],
  );
  return rows;
}

// Citas agrupadas por estado.
export async function citasPorEstado(filtros) {
  const { where, valores } = filtroCitas(filtros);
  const { rows } = await pool.query(
    `SELECT c.estado AS etiqueta, COUNT(*)::int AS cantidad
     FROM citas c ${where}
     GROUP BY c.estado ORDER BY cantidad DESC`,
    valores,
  );
  return rows;
}

// Atenciones e inasistencias por nutricionista (distribución por profesional).
export async function citasPorNutricionista(filtros) {
  const { where, valores } = filtroCitas(filtros);
  const { rows } = await pool.query(
    `SELECT n.id, n.nombre AS etiqueta,
            COUNT(*)::int AS cantidad,
            COUNT(*) FILTER (WHERE c.estado = 'inasistencia')::int AS inasistencias
     FROM citas c JOIN nutricionistas n ON n.id = c.nutricionista_id
     ${where}
     GROUP BY n.id, n.nombre ORDER BY cantidad DESC`,
    valores,
  );
  return rows;
}

// Atenciones por mes (período), para ver la evolución en el tiempo.
export async function citasPorMes(filtros) {
  const { where, valores } = filtroCitas(filtros);
  const { rows } = await pool.query(
    `SELECT TO_CHAR(c.fecha, 'YYYY-MM') AS etiqueta, COUNT(*)::int AS cantidad
     FROM citas c ${where}
     GROUP BY etiqueta ORDER BY etiqueta`,
    valores,
  );
  return rows;
}

// Ingresos por servicio (sin canceladas ni inasistencias).
export async function ingresosPorServicio(filtros) {
  const { where, valores } = filtroCitas(filtros);
  valores.push(SIN_INGRESO);
  const condicion = `${where ? where + ' AND' : 'WHERE'} c.estado <> ALL($${valores.length})`;
  const { rows } = await pool.query(
    `SELECT s.nombre AS etiqueta, COALESCE(SUM(c.precio), 0)::int AS monto
     FROM citas c JOIN servicios s ON s.id = c.servicio_id
     ${condicion}
     GROUP BY s.nombre ORDER BY monto DESC`,
    valores,
  );
  return rows;
}

// Detalle de las citas del período (para la tabla y el CSV).
export async function detalleCitas(filtros) {
  const { where, valores } = filtroCitas(filtros);
  const { rows } = await pool.query(
    `SELECT c.id, TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha, c.hora, c.nombre AS paciente,
            s.nombre AS servicio, n.nombre AS nutricionista, c.estado, c.precio
     FROM citas c
     JOIN servicios s ON s.id = c.servicio_id
     JOIN nutricionistas n ON n.id = c.nutricionista_id
     ${where}
     ORDER BY c.fecha DESC, c.hora DESC`,
    valores,
  );
  return rows;
}
