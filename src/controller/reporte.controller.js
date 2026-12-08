// Reportes del panel de administración (solo admin).
import * as reporteService from '../service/reporte.service.js';
import { hayErrores } from '../validator/validaciones.js';

// GET /api/reportes/resumen: números del Dashboard y últimas solicitudes.
export async function resumen(req, res) {
  res.json(await reporteService.obtenerResumen());
}

// GET /api/reportes/citas?desde=&hasta=&nutricionistaId=
export async function citas(req, res) {
  const { errores, filtros } = reporteService.validarFiltros(req.query);
  if (hayErrores(errores)) return res.status(400).json({ errores });
  res.json(await reporteService.obtenerReporteCitas(filtros));
}
