// Datos clínicos de los pacientes: ficha, mediciones y plan alimenticio.
import * as fichaService from '../service/ficha.service.js';
import { hayErrores } from '../validator/validaciones.js';

// Id del paciente que viene en la URL (/api/pacientes/:id/...). null si no es un número válido.
function leerPaciente(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Responde el error de permisos (403) o de paciente inexistente (404).
function responderError(res, resultado) {
  return res.status(resultado.estado).json({ error: resultado.error });
}

// GET /api/pacientes: pacientes del nutricionista de la sesión.
export async function misPacientes(req, res) {
  const resultado = await fichaService.listarMisPacientes(req.usuario);
  if (!resultado.ok) return responderError(res, resultado);
  res.json(resultado.pacientes);
}

// GET /api/pacientes/:id/ficha: ficha, mediciones, plan y progreso.
export async function obtenerFicha(req, res) {
  const id = leerPaciente(req);
  if (!id) return res.status(404).json({ error: 'El paciente no existe.' });
  const resultado = await fichaService.obtenerFichaCompleta(req.usuario, id);
  if (!resultado.ok) return responderError(res, resultado);
  res.json(resultado.datos);
}

// PUT /api/pacientes/:id/ficha: crea o actualiza la ficha (solo su nutricionista).
export async function guardarFicha(req, res) {
  const id = leerPaciente(req);
  if (!id) return res.status(404).json({ error: 'El paciente no existe.' });
  const errores = fichaService.validarFicha(req.body);
  if (hayErrores(errores)) return res.status(400).json({ errores });
  const resultado = await fichaService.guardarFicha(req.usuario, id, req.body);
  if (!resultado.ok) return responderError(res, resultado);
  res.json(resultado.ficha);
}

// POST /api/pacientes/:id/mediciones: nueva medición de la sesión.
export async function registrarMedicion(req, res) {
  const id = leerPaciente(req);
  if (!id) return res.status(404).json({ error: 'El paciente no existe.' });
  const errores = fichaService.validarMedicion(req.body);
  if (hayErrores(errores)) return res.status(400).json({ errores });
  const resultado = await fichaService.registrarMedicion(req.usuario, id, req.body);
  if (!resultado.ok) return responderError(res, resultado);
  res.status(201).json(resultado.medicion);
}

// POST /api/pacientes/:id/plan: nuevo plan alimenticio (pasa a ser el vigente).
export async function registrarPlan(req, res) {
  const id = leerPaciente(req);
  if (!id) return res.status(404).json({ error: 'El paciente no existe.' });
  const errores = fichaService.validarPlan(req.body);
  if (hayErrores(errores)) return res.status(400).json({ errores });
  const resultado = await fichaService.registrarPlan(req.usuario, id, req.body);
  if (!resultado.ok) return responderError(res, resultado);
  res.status(201).json(resultado.plan);
}
