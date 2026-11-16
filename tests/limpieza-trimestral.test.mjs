import test from 'node:test';
import assert from 'node:assert/strict';
import { iniciarSeguimiento, cambiarAlta, activarAltas, actualizarAltas } from '../src/actividad.mjs';
import { crearMensual, validarMensuales, resumenMensual } from '../src/mensual.mjs';
import { registrarAtencion } from '../src/atenciones.mjs';
import { bajasTrimestreAnterior, prepararLimpiezaTrimestral } from '../src/limpieza-trimestral.mjs';

const familia = (id, numero, inicio = '2026-01') => iniciarSeguimiento({ id, numero, personas: [{
  id: `${id}-titular`, titular: true, nombre: id, apellidos: 'Prueba', documento: `DOC${numero}`,
  nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia: '2027-12-31',
}] }, inicio);

test('solo selecciona bajas del trimestre anterior que ya no participan en el actual', () => {
  const baja = cambiarAlta(familia('baja', 1), '2026-08', false);
  const alta = familia('alta', 2);
  const bajaActual = cambiarAlta(familia('baja-actual', 3), '2026-10', false);
  const bajaAntigua = cambiarAlta(familia('baja-antigua', 4), '2026-04', false);
  const reactivada = cambiarAlta(cambiarAlta(familia('reactivada', 5), '2026-09', false), '2026-10', true);
  const altaFutura = cambiarAlta(cambiarAlta(familia('alta-futura', 6), '2026-08', false), '2027-01', true);
  const sinSeguimiento = { id: 'sin-historial', numero: 7, personas: [] };
  const familias = [altaFutura, sinSeguimiento, bajaAntigua, reactivada, bajaActual, alta, baja];
  const original = structuredClone(familias);
  assert.deepEqual(bajasTrimestreAnterior(familias, '2026-10').map(f => f.id), ['baja']);
  assert.deepEqual(familias, original);
});

test('el cambio de año y los meses intermedios usan el trimestre anterior completo', () => {
  const baja = cambiarAlta(familia('baja', 1), '2026-12', false);
  for (const mes of ['2026-10', '2026-11', '2026-12']) assert.deepEqual(bajasTrimestreAnterior([baja], mes), [], 'no anticipa la salida dentro del mismo trimestre');
  assert.deepEqual(bajasTrimestreAnterior([baja], '2027-01').map(f => f.id), ['baja']);
  assert.deepEqual(bajasTrimestreAnterior([baja], '2027-02').map(f => f.id), ['baja']);
  assert.deepEqual(bajasTrimestreAnterior([baja], '2027-04'), []);
});

test('conserva las cifras guardadas al retirar las fichas de sus meses automáticos', () => {
  const baja = cambiarAlta(familia('baja', 1), '2026-08', false);
  const alta = familia('alta', 2);
  const familias = [baja, alta];
  const meses = {
    '2026-07': activarAltas(crearMensual('2026-07', 'Entidad'), familias),
    '2026-10': activarAltas(crearMensual('2026-10', 'Entidad'), familias),
  };
  const original = structuredClone({ familias, meses });
  const plan = prepararLimpiezaTrimestral(familias, meses, '2026-10');
  assert.deepEqual(plan.familias.map(f => f.id), ['alta']);
  assert.deepEqual(plan.mesesConservados, ['2026-07']);
  const historico = plan.mensuales['2026-07'];
  assert.equal(historico.recuentoDesdeAltas, false);
  assert.equal(historico.recuentoDesdeAtenciones, false);
  assert.deepEqual(historico.altas.map(f => f.familiaId), ['alta']);
  assert.deepEqual(resumenMensual(historico), resumenMensual(meses['2026-07']));
  assert.deepEqual(actualizarAltas(historico, plan.familias), historico);
  assert.equal(plan.mensuales['2026-10'].recuentoDesdeAltas, true);
  assert.deepEqual(validarMensuales(plan.mensuales), plan.mensuales);
  assert.deepEqual({ familias, meses }, original);
});

test('los meses desde atenciones también mantienen cifras sin guardar los datos de las bajas', () => {
  const baja = cambiarAlta(familia('baja', 1), '2026-08', false);
  const mes = registrarAtencion({ ...crearMensual('2026-07', 'Entidad'), recuentoDesdeAtenciones: true, atenciones: [] }, baja, '2026-07-15');
  const meses = validarMensuales({ '2026-07': mes });
  const plan = prepararLimpiezaTrimestral([baja], meses, '2026-10');
  assert.deepEqual(plan.familias, []);
  assert.deepEqual(plan.mensuales['2026-07'].atenciones, []);
  assert.equal(plan.mensuales['2026-07'].recuentoDesdeAtenciones, false);
  assert.deepEqual(resumenMensual(plan.mensuales['2026-07']), resumenMensual(meses['2026-07']));
});

test('sin bajas elegibles no cambia las familias ni el origen de los recuentos', () => {
  const alta = familia('alta', 1);
  const meses = validarMensuales({ '2026-10': activarAltas(crearMensual('2026-10', 'Entidad'), [alta]) });
  const plan = prepararLimpiezaTrimestral([alta], meses, '2026-10');
  assert.deepEqual(plan.bajas, []);
  assert.deepEqual(plan.familias, [alta]);
  assert.deepEqual(plan.mensuales, meses);
});
