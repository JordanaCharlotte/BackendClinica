// Arma los reportes a partir de las consultas. Los porcentajes se calculan aquí.
import * as Reporte from '../repository/reporte.repository.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Revisa los filtros que llegan por la URL (?desde=2026-12-01&hasta=2026-12-31&nutricionistaId=NUT001).
export function validarFiltros({ desde, hasta, nutricionistaId } = {}) {
  const errores = {};
  if (desde && !FECHA.test(desde)) errores.desde = 'La fecha "desde" debe tener el formato AAAA-MM-DD.';
  if (hasta && !FECHA.test(hasta)) errores.hasta = 'La fecha "hasta" debe tener el formato AAAA-MM-DD.';
  if (desde && hasta && FECHA.test(desde) && FECHA.test(hasta) && desde > hasta) {
    errores.hasta = 'La fecha "hasta" no puede ser anterior a "desde".';
  }
  return { errores, filtros: { desde: desde || null, hasta: hasta || null, nutricionistaId: nutricionistaId || null } };
}

// Agrega el porcentaje de cada fila respecto del total.
function conPorcentaje(filas, total) {
  return filas.map((f) => ({ ...f, porcentaje: total ? Math.round((f.cantidad / total) * 100) : 0 }));
}

export async function obtenerResumen() {
  const [totales, ultimas] = await Promise.all([Reporte.resumen(), Reporte.ultimasCitas(5)]);
  return { ...totales, ultimas_citas: ultimas };
}

export async function obtenerReporteCitas(filtros) {
  const [porEstado, porNutricionista, porMes, porServicio, detalle] = await Promise.all([
    Reporte.citasPorEstado(filtros),
    Reporte.citasPorNutricionista(filtros),
    Reporte.citasPorMes(filtros),
    Reporte.ingresosPorServicio(filtros),
    Reporte.detalleCitas(filtros),
  ]);
  const total = detalle.length;
  const inasistencias = porEstado.find((f) => f.etiqueta === 'inasistencia')?.cantidad ?? 0;
  const ingresos = porServicio.reduce((suma, f) => suma + f.monto, 0);
  return {
    filtros,
    total_citas: total,
    ingresos,
    inasistencias,
    tasa_inasistencia: total ? Math.round((inasistencias / total) * 1000) / 10 : 0,
    por_estado: conPorcentaje(porEstado, total),
    por_nutricionista: porNutricionista.map((f) => ({
      ...f,
      tasa_inasistencia: f.cantidad ? Math.round((f.inasistencias / f.cantidad) * 1000) / 10 : 0,
    })),
    por_mes: porMes,
    ingresos_por_servicio: porServicio,
    citas: detalle,
  };
}
