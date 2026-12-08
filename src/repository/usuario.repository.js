// Consultas a la tabla usuarios.
import pool from '../config/db.js';

// Para el login: trae también el hash de la contraseña.
export async function buscarPorCorreo(correo) {
  const { rows } = await pool.query('SELECT * FROM usuarios WHERE correo = $1', [correo]);
  return rows[0] ?? null;
}

// Revisa si el correo ya está usado. excluirId sirve al editar, para no chocar consigo mismo.
// 0 = no excluir a nadie (los id parten en 1).
export async function existeCorreo(correo, excluirId = 0) {
  const { rows } = await pool.query('SELECT 1 FROM usuarios WHERE correo = $1 AND id <> $2', [correo, excluirId]);
  return rows.length > 0;
}

// Igual que existeCorreo, pero con el RUN.
export async function existeRun(run, excluirId = 0) {
  const { rows } = await pool.query('SELECT 1 FROM usuarios WHERE run = $1 AND id <> $2', [run, excluirId]);
  return rows.length > 0;
}

export async function crearUsuario({ run, nombre, apellidos, correo, telefono, passwordHash, rol }) {
  const { rows } = await pool.query(
    `INSERT INTO usuarios (run, nombre, apellidos, correo, telefono, password_hash, rol)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, run, nombre, apellidos, correo, telefono, rol, activo, nutricionista_id, creado_en`,
    [run, nombre, apellidos, correo, telefono, passwordHash, rol],
  );
  return rows[0];
}

// Para /me: datos del usuario sin la contraseña.
export async function buscarPorId(id) {
  const { rows } = await pool.query(
    'SELECT id, run, nombre, apellidos, correo, telefono, rol, activo, nutricionista_id, creado_en FROM usuarios WHERE id = $1',
    [id],
  );
  return rows[0] ?? null;
}

// Lista todos los usuarios, sin la contraseña.
export async function listarUsuarios() {
  const { rows } = await pool.query(
    'SELECT id, run, nombre, apellidos, correo, telefono, rol, activo, nutricionista_id, creado_en FROM usuarios ORDER BY id',
  );
  return rows;
}

// Edita un usuario. Si passwordHash viene vacío (null), se mantiene la contraseña actual.
// nutricionistaId solo se guarda si el rol es nutricionista (si no, queda en null).
export async function actualizarUsuario(id, { run, nombre, apellidos, correo, telefono, rol, nutricionistaId, passwordHash }) {
  const { rows } = await pool.query(
    `UPDATE usuarios
     SET run = $2, nombre = $3, apellidos = $4, correo = $5, telefono = $6, rol = $7,
         nutricionista_id = $8, password_hash = COALESCE($9, password_hash)
     WHERE id = $1
     RETURNING id, run, nombre, apellidos, correo, telefono, rol, activo, nutricionista_id, creado_en`,
    [id, run, nombre, apellidos, correo, telefono, rol, nutricionistaId ?? null, passwordHash],
  );
  return rows[0] ?? null;
}

// Cuántos administradores activos hay (para no borrar ni desactivar al único).
export async function contarAdmins() {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS total FROM usuarios WHERE rol = 'admin' AND activo");
  return rows[0].total;
}

// Perfil propio: la persona solo puede cambiar su nombre, apellidos, teléfono y contraseña.
export async function actualizarPerfil(id, { nombre, apellidos, telefono, passwordHash }) {
  const { rows } = await pool.query(
    `UPDATE usuarios
     SET nombre = $2, apellidos = $3, telefono = $4, password_hash = COALESCE($5, password_hash)
     WHERE id = $1
     RETURNING id, run, nombre, apellidos, correo, telefono, rol, activo, nutricionista_id, creado_en`,
    [id, nombre, apellidos, telefono, passwordHash],
  );
  return rows[0] ?? null;
}

// Activa o desactiva una cuenta. Una cuenta desactivada no puede iniciar sesión,
// pero sus citas e historial se conservan.
export async function cambiarEstado(id, activo) {
  const { rows } = await pool.query(
    `UPDATE usuarios SET activo = $2 WHERE id = $1 RETURNING id, run, nombre, apellidos, correo, telefono, rol, activo, nutricionista_id, creado_en`,
    [id, activo],
  );
  return rows[0] ?? null;
}

// Para el middleware: estado y rol actuales del usuario del token.
export async function buscarAcceso(id) {
  const { rows } = await pool.query('SELECT id, rol, activo FROM usuarios WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function eliminarUsuario(id) {
  await pool.query('DELETE FROM usuarios WHERE id = $1', [id]);
}
