// Formulario de contacto: cualquiera puede enviar un mensaje; solo el admin los lee.
import * as Contacto from '../repository/contacto.repository.js';
import { validarContacto, hayErrores } from '../validator/validaciones.js';

// POST /api/contacto (público): valida en el servidor y guarda el mensaje.
export async function enviar(req, res) {
  const errores = validarContacto(req.body);
  if (hayErrores(errores)) return res.status(400).json({ errores });

  const mensaje = await Contacto.crearMensaje({
    nombre: String(req.body.nombre).trim(),
    correo: String(req.body.correo).trim().toLowerCase(),
    asunto: req.body.asunto,
    mensaje: String(req.body.mensaje).trim(),
  });
  res.status(201).json({ ok: true, id: mensaje.id, creado_en: mensaje.creado_en });
}

// GET /api/contacto?pendientes=true (solo admin)
export async function listar(req, res) {
  res.json(await Contacto.listarMensajes({ soloNoLeidos: req.query.pendientes === 'true' }));
}

// PATCH /api/contacto/:id con { "leido": true } (solo admin)
export async function marcar(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(404).json({ error: 'El mensaje no existe.' });
  if (typeof req.body?.leido !== 'boolean') {
    return res.status(400).json({ errores: { leido: 'Indica true o false.' } });
  }
  const mensaje = await Contacto.marcarLeido(id, req.body.leido);
  if (!mensaje) return res.status(404).json({ error: 'El mensaje no existe.' });
  res.json(mensaje);
}
