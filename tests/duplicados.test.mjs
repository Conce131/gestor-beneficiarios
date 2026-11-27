import test from 'node:test';
import assert from 'node:assert/strict';
import { COINCIDENCIA_DOCUMENTO, COINCIDENCIA_NOMBRE, detectarDuplicados } from '../src/duplicados.mjs';

const ficha = (numero, datos = {}) => ({
  id: `familia-${numero}`, numero, personas: [{
    id: `persona-${numero}`, nombre: 'Ana María', apellidos: 'Pérez Díaz', ...datos,
  }],
});
const parejas = grupos => grupos.map(grupo => grupo.people.map(item => item.family.numero));

test('una confirmación por nombre solo resuelve esa pareja y persiste al cambiar el orden', () => {
  const a = ficha(12, { documento: '11111111A' });
  const b = ficha(34, { nombre: 'ANA  MARIA', documento: '22222222B' });
  const c = ficha(56, { documento: '33333333C' });
  const coincidencias = detectarDuplicados([a, b, c]);
  assert.deepEqual(parejas(coincidencias), [[12, 34], [12, 56], [34, 56]]);
  assert.ok(coincidencias.every(grupo => grupo.motivo === COINCIDENCIA_NOMBRE && grupo.revision));

  const guardadas = JSON.stringify([coincidencias[0].revision]);
  assert.deepEqual(parejas(detectarDuplicados([b, a, c], new Set(JSON.parse(guardadas)))), [[12, 56], [34, 56]]);
  assert.deepEqual(detectarDuplicados([a, b, c], new Set(coincidencias.map(grupo => grupo.revision))), []);
});

test('un documento repetido siempre requiere corrección, incluso después de una revisión por nombre', () => {
  const a = ficha(12, { documento: '11.111.111-A', nacimiento: '1980-01-01' });
  const b = ficha(34, { documento: '22222222B', nacimiento: '1981-01-01' });
  const revisadas = new Set([detectarDuplicados([a, b])[0].revision]);
  b.personas[0].documento = '33333333C';
  assert.ok(detectarDuplicados([a, b], revisadas)[0].revision);
  b.personas[0].documento = '11111111a';
  const c = ficha(56, { nombre: 'Otra persona', documento: '11111111-A' });
  const pendientes = detectarDuplicados([a, b, c], revisadas);
  assert.deepEqual(parejas(pendientes), [[12, 34, 56]]);
  assert.equal(pendientes[0].motivo, COINCIDENCIA_DOCUMENTO);
  assert.equal(pendientes[0].revision, undefined);
});

test('si falta un documento hacen falta dos fechas de nacimiento válidas y distintas', () => {
  const hoy = new Date(2026, 10, 25);
  const a = ficha(12, { nacimiento: '1980-01-01' });
  const b = ficha(34, { documento: '22222222B', nacimiento: '1981-01-01' });
  const [pendiente] = detectarDuplicados([a, b], new Set(), hoy);
  assert.ok(pendiente.revision);
  const revisadas = new Set([pendiente.revision]);
  assert.deepEqual(detectarDuplicados([a, b], revisadas, hoy), []);

  b.personas[0].nacimiento = '1981-01-02';
  assert.ok(detectarDuplicados([a, b], revisadas, hoy)[0].revision);
  for (const nacimiento of ['', '1980-01-01', '1980-02-31', '2027-01-01']) {
    b.personas[0].nacimiento = nacimiento;
    assert.equal(detectarDuplicados([a, b], revisadas, hoy)[0].revision, null);
  }
});
