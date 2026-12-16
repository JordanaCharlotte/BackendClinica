// Pruebas de las reglas de datos clínicos: cálculos, validaciones y permisos.
// Las consultas a la base se reemplazan por mocks, así que no se necesita PostgreSQL.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/repository/usuario.repository.js', () => ({ buscarPorId: vi.fn() }));
vi.mock('../src/repository/ficha.repository.js', () => ({ atiendeA: vi.fn() }));

import * as Usuario from '../src/repository/usuario.repository.js';
import * as Ficha from '../src/repository/ficha.repository.js';
import {
  aNumero, calcularImc, calcularProgreso, clasificarImc, revisarAcceso, validarMedicion, validarPlan, validarFicha,
} from '../src/service/ficha.service.js';

const camila = { id: 2, rol: 'cliente' };
const daniela = { id: 4, rol: 'nutricionista', nutricionista_id: 'NUT003' };

describe('cálculos', () => {
  it('calcula el IMC con un decimal y lo clasifica', () => {
    expect(calcularImc(78.4, 165)).toBe(28.8);
    expect(clasificarImc(28.8)).toBe('Sobrepeso');
    expect(clasificarImc(22)).toBe('Normal');
    expect(calcularImc(null, 165)).toBeNull();
  });

  it('acepta decimales con coma o punto', () => {
    expect(aNumero('72,5')).toBe(72.5);
    expect(aNumero('')).toBeNull();
    expect(aNumero('abc')).toBeNaN();
  });

  it('calcula el progreso entre la primera y la última medición', () => {
    const progreso = calcularProgreso([
      { peso_kg: 78.4, talla_cm: 165, cintura_cm: 92 },
      { peso_kg: 76.1, talla_cm: 165, cintura_cm: 89 },
    ]);
    expect(progreso).toMatchObject({ sesiones: 2, diferencia_peso: -2.3, diferencia_cintura: -3, imc_actual: 28 });
    expect(calcularProgreso([])).toBeNull();
  });
});

describe('validaciones', () => {
  it('rechaza mediciones futuras o fuera de rango', () => {
    const errores = validarMedicion({ fecha: '2030-01-01', pesoKg: 500, tallaCm: 20, cinturaCm: 10 }, '2026-12-16');
    expect(Object.keys(errores)).toEqual(['fecha', 'pesoKg', 'tallaCm', 'cinturaCm']);
  });

  it('acepta una medición válida sin cintura', () => {
    expect(validarMedicion({ fecha: '2026-12-01', pesoKg: '76,1', tallaCm: 165 }, '2026-12-16')).toEqual({});
  });

  it('exige objetivo e indicaciones en el plan y objetivo en la ficha', () => {
    expect(validarPlan({ objetivo: 'ok', indicaciones: 'corto' })).toHaveProperty('indicaciones');
    expect(validarFicha({ objetivo: '' })).toHaveProperty('objetivo');
  });
});

describe('permisos', () => {
  beforeEach(() => vi.clearAllMocks());

  it('el paciente ve su ficha pero no la puede editar', async () => {
    Usuario.buscarPorId.mockResolvedValue(camila);
    expect((await revisarAcceso(camila, 2)).ok).toBe(true);
    expect(await revisarAcceso(camila, 2, { editar: true })).toMatchObject({ ok: false, estado: 403 });
  });

  it('un paciente no puede ver la ficha de otro (403)', async () => {
    Usuario.buscarPorId.mockResolvedValue({ id: 37, rol: 'cliente' });
    expect(await revisarAcceso(camila, 37)).toMatchObject({ ok: false, estado: 403 });
  });

  it('el nutricionista solo accede a sus pacientes', async () => {
    Usuario.buscarPorId.mockImplementation(async (id) => (id === 4 ? daniela : { id, rol: 'cliente' }));
    Ficha.atiendeA.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect(await revisarAcceso(daniela, 2, { editar: true })).toMatchObject({ ok: true, nutricionistaId: 'NUT003' });
    expect(await revisarAcceso(daniela, 37)).toMatchObject({ ok: false, estado: 403 });
  });

  it('el administrador no ve datos clínicos', async () => {
    Usuario.buscarPorId.mockResolvedValue(camila);
    expect(await revisarAcceso({ id: 1, rol: 'admin' }, 2)).toMatchObject({ ok: false, estado: 403 });
  });

  it('responde 404 si el paciente no existe', async () => {
    Usuario.buscarPorId.mockResolvedValue(null);
    expect(await revisarAcceso(daniela, 999)).toMatchObject({ ok: false, estado: 404 });
  });
});
