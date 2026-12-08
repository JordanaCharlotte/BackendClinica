// Lógica de registro, login y usuario autenticado.
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import * as Usuario from '../repository/usuario.repository.js';
import { formatearRun } from '../validator/validaciones.js';

// Limpia los datos antes de guardar, igual que en el frontend.
function normalizar(datos) {
  return {
    run: formatearRun(datos.run ?? ''),
    nombre: String(datos.nombre ?? '').trim(),
    apellidos: String(datos.apellidos ?? '').trim(),
    correo: String(datos.correo ?? '').trim().toLowerCase(),
    telefono: String(datos.telefono ?? '').replace(/\s/g, ''),
  };
}

// El token lleva solo el id y el rol.
function crearToken(usuario) {
  return jwt.sign({ sub: String(usuario.id), rol: usuario.rol }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
}

// Registro público: siempre crea clientes.
export async function registrarUsuario(datos) {
  const nuevo = normalizar(datos);
  if (await Usuario.existeCorreo(nuevo.correo)) {
    return { ok: false, error: 'Ya existe una cuenta con ese correo.', campo: 'correo' };
  }
  if (await Usuario.existeRun(nuevo.run)) {
    return { ok: false, error: 'Ya existe una cuenta con ese RUN.', campo: 'run' };
  }
  const passwordHash = await bcrypt.hash(datos.password, 10);
  const usuario = await Usuario.crearUsuario({ ...nuevo, passwordHash, rol: 'cliente' });
  return { ok: true, usuario, token: crearToken(usuario) };
}

// Mismo mensaje si el correo no existe o la contraseña es incorrecta.
export async function iniciarSesion(correo, password) {
  const buscado = String(correo ?? '').trim().toLowerCase();
  const usuario = await Usuario.buscarPorCorreo(buscado);
  if (!usuario || !(await bcrypt.compare(password, usuario.password_hash))) {
    return { ok: false, error: 'Correo o contraseña incorrectos.' };
  }
  // La contraseña es correcta, pero la cuenta fue desactivada por un administrador.
  if (!usuario.activo) {
    return { ok: false, estado: 403, error: 'Tu cuenta está desactivada. Contacta a la clínica.' };
  }
  const { password_hash: _omitida, ...sinPassword } = usuario;
  return { ok: true, usuario: sinPassword, token: crearToken(sinPassword) };
}

export async function obtenerUsuarioActual(id) {
  return Usuario.buscarPorId(id);
}

// Renueva el token de una sesión válida (el frontend lo pide antes de que venza).
// Se vuelve a leer el usuario, así el token nuevo lleva el rol actual.
export async function renovarToken(id) {
  const usuario = await Usuario.buscarPorId(id);
  if (!usuario || !usuario.activo) return { ok: false, error: 'La sesión ya no es válida.' };
  return { ok: true, usuario, token: crearToken(usuario) };
}

// Perfil propio: nombre, apellidos, teléfono y contraseña. El RUN, el correo y el rol
// no se cambian aquí (eso lo hace un administrador).
export async function actualizarPerfil(id, datos) {
  const passwordHash = datos.password ? await bcrypt.hash(datos.password, 10) : null;
  const usuario = await Usuario.actualizarPerfil(id, {
    nombre: String(datos.nombre ?? '').trim(),
    apellidos: String(datos.apellidos ?? '').trim(),
    telefono: String(datos.telefono ?? '').replace(/\s/g, ''),
    passwordHash,
  });
  if (!usuario) return { ok: false, estado: 404, error: 'El usuario no existe.' };
  return { ok: true, estado: 200, usuario };
}
