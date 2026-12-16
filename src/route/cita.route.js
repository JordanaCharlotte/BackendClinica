import { Router } from 'express';
import {
  crearCita,
  obtenerCitas,
  obtenerCita,
  cambiarEstadoCita,
  reprogramarCita,
  cancelarCita,
} from '../controller/cita.controller.js';
import {
  verificarToken,
  permitirRoles,
} from '../middleware/auth.middleware.js';

const router = Router();

router.post('/', verificarToken, crearCita);

router.get('/', verificarToken, obtenerCitas);

router.patch('/:id/estado', verificarToken, permitirRoles('admin', 'nutricionista'), cambiarEstadoCita,);

router.get('/:id', verificarToken, obtenerCita);

router.patch(
  '/:id/reprogramar',
  verificarToken,
  permitirRoles('admin', 'cliente'),
  reprogramarCita,
);

router.delete(
  '/:id',
  verificarToken,
  permitirRoles('admin', 'cliente'),
  cancelarCita,
);

export default router;
