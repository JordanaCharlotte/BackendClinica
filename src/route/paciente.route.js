// URL de datos clínicos: /api/pacientes/...
// Leer: el propio paciente o su nutricionista. Registrar y editar: solo su nutricionista.
// El permiso fino (que sea SU paciente) se revisa en ficha.service.js.
import { Router } from 'express';
import { misPacientes, obtenerFicha, guardarFicha, registrarMedicion, registrarPlan } from '../controller/ficha.controller.js';
import { verificarToken, permitirRoles } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', verificarToken, permitirRoles('nutricionista'), misPacientes); // GET /api/pacientes
router.get('/:id/ficha', verificarToken, permitirRoles('cliente', 'nutricionista'), obtenerFicha); // GET /api/pacientes/:id/ficha
router.put('/:id/ficha', verificarToken, permitirRoles('nutricionista'), guardarFicha); // PUT /api/pacientes/:id/ficha
router.post('/:id/mediciones', verificarToken, permitirRoles('nutricionista'), registrarMedicion); // POST /api/pacientes/:id/mediciones
router.post('/:id/plan', verificarToken, permitirRoles('nutricionista'), registrarPlan); // POST /api/pacientes/:id/plan

export default router;
