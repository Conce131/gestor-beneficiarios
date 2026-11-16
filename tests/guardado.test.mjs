import test from 'node:test';
import assert from 'node:assert/strict';
import { faltaEspacio, mensajeErrorGuardado, guardarConSincronizacion } from '../src/guardado.mjs';

test('distingue falta de espacio web y nativa de otros errores', () => {
  for (const error of [
    new DOMException('The quota has been exceeded.', 'QuotaExceededError'),
    new Error('No space left on device (os error 28)'),
    'There is not enough space on the disk. (os error 112)',
    new Error('Fallo al guardar', { cause: new Error('Sin espacio') }),
  ]) assert.equal(faltaEspacio(error), true);
  assert.equal(faltaEspacio(new Error('Permission denied')), false);
});

test('si falla el principal no se confirma la familia ni se intenta sincronizar', async () => {
  let sincronizaciones = 0;
  await assert.rejects(guardarConSincronizacion(
    async () => { throw new Error('Sin espacio'); },
    async () => { sincronizaciones++; },
  ), /Sin espacio/);
  assert.equal(sincronizaciones, 0);
  const mensaje = mensajeErrorGuardado(new Error('Sin espacio'), { destino: 'familias' });
  assert.match(mensaje, /No se han podido guardar los cambios de la familia/);
  assert.match(mensaje, /Libera espacio/);
  assert.doesNotMatch(mensaje, /familias ya están guardadas/);
});

test('un fallo del mensual conserva la confirmación de la familia y reintenta solo la sincronización', async () => {
  let familias = 0, mensuales = 0, pendiente = false, lleno = true;
  const sincronizar = async () => {
    mensuales++;
    pendiente = true;
    if (lleno) throw new Error('Sin espacio');
    pendiente = false;
  };
  const resultado = await guardarConSincronizacion(async () => { familias++; }, sincronizar);
  assert.equal(resultado.sincronizado, false);
  assert.equal(familias, 1);
  assert.equal(pendiente, true);
  const mensaje = mensajeErrorGuardado(resultado.error, { familiasGuardadas: true });
  assert.match(mensaje, /familias ya están guardadas/);
  assert.match(mensaje, /Falta guardar los resúmenes/);
  assert.match(mensaje, /Reintentar guardado/);
  lleno = false;
  await sincronizar();
  assert.equal(familias, 1);
  assert.equal(mensuales, 2);
  assert.equal(pendiente, false);
});

test('confirma ambas escrituras cuando no hay errores', async () => {
  const pasos = [];
  const resultado = await guardarConSincronizacion(
    async () => { pasos.push('familias'); }, async () => { pasos.push('mensuales'); },
  );
  assert.deepEqual(pasos, ['familias', 'mensuales']);
  assert.deepEqual(resultado, { sincronizado: true });
});
