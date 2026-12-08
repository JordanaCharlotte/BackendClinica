// URL de reportes: /api/reportes/... (solo administradores)
import { Router } from 'express';
import { resumen, citas } from '../controller/reporte.controller.js';
import { verificarToken, permitirRoles } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/resumen', verificarToken, permitirRoles('admin'), resumen); // GET /api/reportes/resumen
router.get('/citas', verificarToken, permitirRoles('admin'), citas); // GET /api/reportes/citas

export default router;
