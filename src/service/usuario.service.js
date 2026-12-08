// Lógica para que el administrador liste, modifique y elimine usuarios.
// Mismos nombres, reglas y mensajes que authService.js del frontend.
import bcrypt from 'bcrypt';
import * as Usuario from '../repository/usuario.repository.js';
import * as Cita from '../repository/cita.repository.js';
import * as Nutricionista from '../repository/nutricionista.repository.js';
import { formatearRun, ROLES } from '../validator/validaciones.js';

export async function listarUsuarios() {
  return Usuario.listarUsuarios();
}

// Un usuario por id (sin contraseña).
export async function obtenerUsuario(id) {
  const usuario = await Usuario.buscarPorId(id);
  if (!usuario) return { ok: false, estado: 404, error: 'El usuario no existe.' };
  return { ok: true, estado: 200, usuario };
}

// Historial de citas de un usuario, de la más reciente a la más antigua.
export async function historialCitas(id) {
  if (!(await Usuario.buscarPorId(id))) return { ok: false, estado: 404, error: 'El usuario no existe.' };
  return { ok: true, estado: 200, citas: await Cita.buscarCitasPorUsuario(id) };
}

// Activa o desactiva una cuenta. El admin no puede desactivarse a sí mismo
// ni dejar a la clínica sin administradores activos.
export async function cambiarEstadoUsuario(id, activo, idAdmin) {
  const usuario = await Usuario.buscarPorId(id);
  if (!usuario) return { ok: false, estado: 404, error: 'El usuario no existe.' };
  if (!activo && id === idAdmin) {
    return { ok: false, estado: 409, error: 'No puedes desactivar tu propia cuenta.' };
  }
  if (!activo && usuario.rol === 'admin' && usuario.activo && (await Usuario.contarAdmins()) === 1) {
    return { ok: false, estado: 409, error: 'No puedes desactivar al único administrador activo.' };
  }
  const actualizado = await Usuario.cambiarEstado(id, activo);
  return { ok: true, estado: 200, usuario: actualizado };
}

// Edita un usuario existente.
export async function actualizarUsuario(id, cambios) {
  const actual = await Usuario.buscarPorId(id);
  if (!actual) return { ok: false, estado: 404, error: 'El usuario no existe.' };

  const datos = {
    run: formatearRun(cambios.run),
    nombre: cambios.nombre.trim(),
    apellidos: cambios.apellidos.trim(),
    correo: cambios.correo.trim().toLowerCase(),
    telefono: String(cambios.telefono ?? '').replace(/\s/g, ''),
    rol: ROLES.includes(cambios.rol) ? cambios.rol : 'cliente',
    // Solo una cuenta de nutricionista queda vinculada a un profesional.
    nutricionistaId: cambios.rol === 'nutricionista' ? cambios.nutricionistaId : null,
    // Contraseña vacía = mantener la actual.
    passwordHash: cambios.password ? await bcrypt.hash(cambios.password, 10) : null,
  };

  if (await Usuario.existeCorreo(datos.correo, id)) {
    return { ok: false, estado: 409, error: 'Ya existe una cuenta con ese correo.', campo: 'correo' };
  }
  if (await Usuario.existeRun(datos.run, id)) {
    return { ok: false, estado: 409, error: 'Ya existe una cuenta con ese RUN.', campo: 'run' };
  }

  if (datos.nutricionistaId && !(await Nutricionista.buscarNutricionistaPorId(datos.nutricionistaId))) {
    return { ok: false, estado: 404, error: 'El nutricionista elegido no existe.', campo: 'nutricionistaId' };
  }

  // No dejar a la clínica sin administradores.
  if (actual.rol === 'admin' && datos.rol !== 'admin' && (await Usuario.contarAdmins()) === 1) {
    return { ok: false, estado: 409, error: 'No puedes quitarle el rol al único administrador.' };
  }

  const usuario = await Usuario.actualizarUsuario(id, datos);
  return { ok: true, estado: 200, usuario };
}

// Borra un usuario, pero no deja borrar al único administrador.
export async function eliminarUsuario(id) {
  const usuario = await Usuario.buscarPorId(id);
  if (!usuario) return { ok: false, estado: 404, error: 'El usuario no existe.' };

  if (usuario.rol === 'admin' && (await Usuario.contarAdmins()) === 1) {
    return { ok: false, estado: 409, error: 'No puedes eliminar al único administrador.' };
  }

  try {
    await Usuario.eliminarUsuario(id);
  } catch (error) {
    // La tabla citas no deja borrar a alguien que tiene citas (ON DELETE RESTRICT en schema.sql).
    // PostgreSQL avisa eso con el código '23503'.
    if (error.code === '23503') {
      return { ok: false, estado: 409, error: 'No se puede eliminar: el usuario tiene citas registradas.' };
    }
    throw error;
  }
  return { ok: true, estado: 200 };
}
