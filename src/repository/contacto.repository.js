// Consultas a la tabla mensajes_contacto.
import pool from '../config/db.js';

export async function crearMensaje({ nombre, correo, asunto, mensaje }) {
  const { rows } = await pool.query(
    `INSERT INTO mensajes_contacto (nombre, correo, asunto, mensaje)
     VALUES ($1, $2, $3, $4)
     RETURNING id, nombre, correo, asunto, mensaje, leido, creado_en`,
    [nombre, correo, asunto, mensaje],
  );
  return rows[0];
}

// Del más nuevo al más antiguo. soloNoLeidos = true deja solo los pendientes.
export async function listarMensajes({ soloNoLeidos = false } = {}) {
  const { rows } = await pool.query(
    `SELECT id, nombre, correo, asunto, mensaje, leido, creado_en
     FROM mensajes_contacto
     ${soloNoLeidos ? 'WHERE NOT leido' : ''}
     ORDER BY creado_en DESC, id DESC`,
  );
  return rows;
}

export async function marcarLeido(id, leido) {
  const { rows } = await pool.query(
    `UPDATE mensajes_contacto SET leido = $2 WHERE id = $1
     RETURNING id, nombre, correo, asunto, mensaje, leido, creado_en`,
    [id, leido],
  );
  return rows[0] ?? null;
}
