// Reglas de los datos clínicos (ficha, mediciones y plan alimenticio).
// Privacidad: solo los ven el propio paciente y el nutricionista que lo atiende.
// El paciente solo puede leer; el nutricionista puede registrar y editar.
// El administrador no ve datos clínicos (los reportes administrativos no los incluyen).
import * as Ficha from '../repository/ficha.repository.js';
import * as Usuario from '../repository/usuario.repository.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Fecha de hoy en Chile, en formato AAAA-MM-DD.
function hoyEnChile() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
}

function texto(valor) {
  return String(valor ?? '').trim();
}

// Número con decimales; acepta coma o punto ("72,5" o "72.5"). Vacío = null.
export function aNumero(valor) {
  if (valor === null || valor === undefined || String(valor).trim() === '') return null;
  const numero = Number(String(valor).replace(',', '.'));
  return Number.isFinite(numero) ? numero : NaN;
}

// IMC = peso (kg) / talla (m) al cuadrado, con un decimal.
export function calcularImc(pesoKg, tallaCm) {
  if (!pesoKg || !tallaCm) return null;
  const metros = tallaCm / 100;
  return Math.round((pesoKg / (metros * metros)) * 10) / 10;
}

// Clasificación del IMC según la OMS.
export function clasificarImc(imc) {
  if (imc === null || imc === undefined) return null;
  if (imc < 18.5) return 'Bajo peso';
  if (imc < 25) return 'Normal';
  if (imc < 30) return 'Sobrepeso';
  return 'Obesidad';
}

// Progreso entre la primera y la última medición.
export function calcularProgreso(mediciones) {
  if (!mediciones.length) return null;
  const primera = mediciones[0];
  const ultima = mediciones[mediciones.length - 1];
  const imc = calcularImc(ultima.peso_kg, ultima.talla_cm);
  const redondear = (n) => Math.round(n * 10) / 10;
  return {
    sesiones: mediciones.length,
    peso_inicial: primera.peso_kg,
    peso_actual: ultima.peso_kg,
    diferencia_peso: redondear(ultima.peso_kg - primera.peso_kg),
    cintura_inicial: primera.cintura_cm,
    cintura_actual: ultima.cintura_cm,
    diferencia_cintura:
      primera.cintura_cm && ultima.cintura_cm ? redondear(ultima.cintura_cm - primera.cintura_cm) : null,
    imc_actual: imc,
    clasificacion_imc: clasificarImc(imc),
  };
}

// ---------- Validaciones (devuelven un objeto { campo: mensaje }) ----------

export function validarFicha(datos = {}) {
  const errores = {};
  const objetivo = texto(datos.objetivo);
  if (objetivo.length < 3 || objetivo.length > 120) errores.objetivo = 'El objetivo debe tener entre 3 y 120 caracteres.';
  if (texto(datos.antecedentes).length > 1000) errores.antecedentes = 'Los antecedentes pueden tener hasta 1000 caracteres.';
  if (texto(datos.observaciones).length > 1000) errores.observaciones = 'Las observaciones pueden tener hasta 1000 caracteres.';
  return errores;
}

export function validarMedicion(datos = {}, hoy = hoyEnChile()) {
  const errores = {};
  const fecha = texto(datos.fecha);
  if (!FECHA.test(fecha)) errores.fecha = 'La fecha es obligatoria (AAAA-MM-DD).';
  else if (fecha > hoy) errores.fecha = 'No se puede registrar una medición en una fecha futura.';

  const peso = aNumero(datos.pesoKg);
  if (peso === null || Number.isNaN(peso) || peso < 2 || peso > 400) errores.pesoKg = 'El peso debe estar entre 2 y 400 kg.';

  const talla = aNumero(datos.tallaCm);
  if (talla === null || Number.isNaN(talla) || talla < 40 || talla > 250) errores.tallaCm = 'La talla debe estar entre 40 y 250 cm.';

  const cintura = aNumero(datos.cinturaCm);
  if (cintura !== null && (Number.isNaN(cintura) || cintura < 30 || cintura > 250)) {
    errores.cinturaCm = 'La cintura debe estar entre 30 y 250 cm.';
  }
  if (texto(datos.notas).length > 300) errores.notas = 'Las notas pueden tener hasta 300 caracteres.';
  return errores;
}

export function validarPlan(datos = {}) {
  const errores = {};
  const objetivo = texto(datos.objetivo);
  if (objetivo.length < 3 || objetivo.length > 120) errores.objetivo = 'El objetivo debe tener entre 3 y 120 caracteres.';
  const indicaciones = texto(datos.indicaciones);
  if (indicaciones.length < 10 || indicaciones.length > 2000) {
    errores.indicaciones = 'Las indicaciones deben tener entre 10 y 2000 caracteres.';
  }
  if (datos.vigenteDesde && !FECHA.test(texto(datos.vigenteDesde))) {
    errores.vigenteDesde = 'La fecha debe tener el formato AAAA-MM-DD.';
  }
  return errores;
}

// ---------- Permisos ----------

// Revisa si el usuario de la sesión puede ver (o editar) los datos clínicos del paciente.
// Devuelve { ok: true, nutricionistaId } o { ok: false, estado, error }.
export async function revisarAcceso(sesion, pacienteId, { editar = false } = {}) {
  const paciente = await Usuario.buscarPorId(pacienteId);
  if (!paciente || paciente.rol !== 'cliente') {
    return { ok: false, estado: 404, error: 'El paciente no existe.' };
  }

  if (sesion.rol === 'cliente') {
    if (sesion.id !== pacienteId) {
      return { ok: false, estado: 403, error: 'Solo puedes ver tu propia ficha.' };
    }
    if (editar) {
      return { ok: false, estado: 403, error: 'Tu ficha la actualiza tu nutricionista.' };
    }
    return { ok: true, paciente, nutricionistaId: null };
  }

  if (sesion.rol === 'nutricionista') {
    const cuenta = await Usuario.buscarPorId(sesion.id);
    if (!cuenta?.nutricionista_id) {
      return { ok: false, estado: 403, error: 'Tu cuenta no está vinculada a un profesional.' };
    }
    if (!(await Ficha.atiendeA(cuenta.nutricionista_id, pacienteId))) {
      return { ok: false, estado: 403, error: 'Solo puedes ver las fichas de tus pacientes.' };
    }
    return { ok: true, paciente, nutricionistaId: cuenta.nutricionista_id };
  }

  return { ok: false, estado: 403, error: 'Los datos clínicos solo los ven el paciente y su nutricionista.' };
}

// ---------- Casos de uso ----------

// Lista de pacientes del nutricionista de la sesión.
export async function listarMisPacientes(sesion) {
  const cuenta = await Usuario.buscarPorId(sesion.id);
  if (!cuenta?.nutricionista_id) {
    return { ok: false, estado: 403, error: 'Tu cuenta no está vinculada a un profesional.' };
  }
  return { ok: true, pacientes: await Ficha.pacientesDeNutricionista(cuenta.nutricionista_id) };
}

// Todo lo clínico de un paciente en una sola respuesta: ficha, mediciones, plan vigente,
// planes anteriores y el progreso calculado.
export async function obtenerFichaCompleta(sesion, pacienteId) {
  const acceso = await revisarAcceso(sesion, pacienteId);
  if (!acceso.ok) return acceso;

  const [ficha, mediciones, planes] = await Promise.all([
    Ficha.buscarFicha(pacienteId),
    Ficha.listarMediciones(pacienteId),
    Ficha.listarPlanes(pacienteId),
  ]);
  const { id, nombre, apellidos, correo, telefono } = acceso.paciente;
  return {
    ok: true,
    datos: {
      paciente: { id, nombre, apellidos, correo, telefono },
      ficha,
      mediciones: mediciones.map((m) => ({ ...m, imc: calcularImc(m.peso_kg, m.talla_cm) })),
      plan_vigente: planes[0] ?? null,
      planes_anteriores: planes.slice(1),
      progreso: calcularProgreso(mediciones),
    },
  };
}

export async function guardarFicha(sesion, pacienteId, datos) {
  const acceso = await revisarAcceso(sesion, pacienteId, { editar: true });
  if (!acceso.ok) return acceso;
  const ficha = await Ficha.guardarFicha(pacienteId, acceso.nutricionistaId, {
    objetivo: texto(datos.objetivo),
    antecedentes: texto(datos.antecedentes),
    observaciones: texto(datos.observaciones),
  });
  return { ok: true, estado: 200, ficha };
}

export async function registrarMedicion(sesion, pacienteId, datos) {
  const acceso = await revisarAcceso(sesion, pacienteId, { editar: true });
  if (!acceso.ok) return acceso;
  const medicion = await Ficha.crearMedicion(pacienteId, acceso.nutricionistaId, {
    fecha: texto(datos.fecha),
    pesoKg: aNumero(datos.pesoKg),
    tallaCm: aNumero(datos.tallaCm),
    cinturaCm: aNumero(datos.cinturaCm),
    notas: texto(datos.notas),
  });
  return { ok: true, estado: 201, medicion: { ...medicion, imc: calcularImc(medicion.peso_kg, medicion.talla_cm) } };
}

export async function registrarPlan(sesion, pacienteId, datos) {
  const acceso = await revisarAcceso(sesion, pacienteId, { editar: true });
  if (!acceso.ok) return acceso;
  const plan = await Ficha.crearPlan(pacienteId, acceso.nutricionistaId, {
    objetivo: texto(datos.objetivo),
    indicaciones: texto(datos.indicaciones),
    vigenteDesde: texto(datos.vigenteDesde) || null,
  });
  return { ok: true, estado: 201, plan };
}
