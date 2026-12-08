// URL del formulario de contacto: /api/contacto
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { enviar, listar, marcar } from '../controller/contacto.controller.js';
import { verificarToken, permitirRoles } from '../middleware/auth.middleware.js';

const router = Router();

// Máximo 5 mensajes cada 15 minutos por IP, para evitar spam.
const limiteMensajes = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { error: 'Enviaste demasiados mensajes. Espera unos minutos y vuelve a intentar.' },
});

router.post('/', limiteMensajes, enviar); // POST /api/contacto (público)
router.get('/', verificarToken, permitirRoles('admin'), listar); // GET /api/contacto (admin)
router.patch('/:id', verificarToken, permitirRoles('admin'), marcar); // PATCH /api/contacto/:id (admin)

export default router;
