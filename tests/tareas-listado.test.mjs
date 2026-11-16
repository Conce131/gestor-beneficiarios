import test from 'node:test';
import assert from 'node:assert/strict';
import { tareasListado, idsFamiliasPorRevisar, familiasProximasARenovar, familiasPendientesDeCita, tieneCitaProxima } from '../src/tareas-listado.mjs';
import { iniciarSeguimiento, cambiarAlta, guardarVersiones } from '../src/actividad.mjs';
import { erroresFamilia } from '../src/validacion.mjs';
import { citaVencida, vigenciaFueraDePlazo } from '../src/vigencia.mjs';

const dia90 = new Date(2026, 9, 19, 23, 50);
const dia91 = new Date(2026, 9, 20, 0, 1);
const etiquetas = { documento: 'Documento', proximaCita: 'Próxima cita' };
const familia = cambios => ({ id: 'f', numero: 1, personas: [{
  id: 't', titular: true, nombre: 'Ana', apellidos: 'Prueba', documento: 'DOC',
  nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia: '2026-07-21', ...cambios,
}] });

test('el día 90 pide una sola tarea de cita; el día 91 pide actualizar la vigencia', () => {
  const f = familia({ proximaCita: '' });
  const antes = tareasListado([f], etiquetas, dia90);
  assert.deepEqual(antes.map(t => t.tipo), ['cita']);
  assert.ok(erroresFamilia(f, dia90).some(e => e.campo === 'proximaCita'));
  const despues = tareasListado([f], etiquetas, dia91);
  assert.deepEqual(despues.map(t => t.tipo), ['vigencia']);
  assert.match(despues[0].message, /más de 90 días.*actualiza la vigencia/);
  assert.ok(!erroresFamilia(f, dia91).some(e => e.campo === 'proximaCita'));
});

test('fuera de los 90 días la cita pasada o futura no añade tareas', () => {
  for (const proximaCita of ['', '2026-10-18', '2026-10-21', '2026-02-30']) {
    const f = familia({ proximaCita });
    assert.deepEqual(tareasListado([f], etiquetas, dia91).map(t => t.tipo), ['vigencia']);
    assert.equal(citaVencida(f.personas[0], dia91), false);
  }
});

test('una cita vencida dentro del margen genera un solo aviso', () => {
  const f = familia({ proximaCita: '2026-10-18' });
  const tareas = tareasListado([f], etiquetas, dia90);
  assert.equal(citaVencida(f.personas[0], dia90), true);
  assert.equal(tareas.length, 1);
  assert.match(tareas[0].message, /18\/10\/2026.*ya pasó/);
});

test('conserva las tareas de otros datos cuando la vigencia supera los 90 días', () => {
  const f = familia({ documento: '', proximaCita: '' });
  const tareas = tareasListado([f], etiquetas, dia91);
  assert.deepEqual(tareas.map(t => t.tipo), ['vigencia', 'datos']);
  assert.equal(tareas[1].campo, 'documento');
  assert.match(tareas[1].message, /Documento/);
  assert.doesNotMatch(tareas[1].message, /cita/);
});

test('la vigencia automática usa el mismo límite de 90 días', () => {
  const f = familia({ serviciosSociales: false, derivacion: '2026-04-21', vigencia: '2027-01-01' });
  assert.equal(vigenciaFueraDePlazo(f.personas[0], dia90), false);
  assert.equal(vigenciaFueraDePlazo(f.personas[0], dia91), true);
  assert.deepEqual(tareasListado([f], etiquetas, dia90).map(t => t.tipo), ['cita']);
  assert.deepEqual(tareasListado([f], etiquetas, dia91).map(t => t.tipo), ['vigencia']);
});

test('las citas con fecha no válida se siguen revisando durante el margen', () => {
  const f = familia({ proximaCita: '2026-02-30' });
  const tareas = tareasListado([f], etiquetas, dia90);
  assert.deepEqual(tareas.map(t => [t.tipo, t.campo]), [['datos', 'proximaCita']]);
});

test('una vigencia caducada con cita válida dentro de los 90 días no requiere revisión', () => {
  for (const hoy of [new Date(2026, 9, 1, 12), dia90]) {
    const f = familia({ proximaCita: '2026-10-19' });
    assert.deepEqual(erroresFamilia(f, hoy), []);
    assert.deepEqual(tareasListado([f], etiquetas, hoy), []);
    assert.equal(idsFamiliasPorRevisar(tareasListado([f], etiquetas, hoy)).size, 0);
  }
});

test('una cita concertada no oculta otros datos pendientes ni citas fuera de plazo', () => {
  const f = familia({ documento: '', proximaCita: '2026-10-19' });
  assert.deepEqual(tareasListado([f], etiquetas, dia90).map(t => [t.tipo, t.campo]), [['datos', 'documento']]);
  const fuera = familia({ proximaCita: '2026-10-20' });
  assert.ok(tareasListado([fuera], etiquetas, dia90).length > 0);
  assert.ok(idsFamiliasPorRevisar([], [{ people: [{ family: f }] }]).has(f.id));
});

test('la revisión cuenta familias únicas e incluye las que solo tienen posibles duplicados', () => {
  const incompleta = familia({ documento: '' });
  const duplicada = { ...familia({ vigencia: '2027-01-01' }), id: 'duplicada', numero: 2 };
  const tareas = tareasListado([incompleta, duplicada], etiquetas, dia91);
  assert.equal(tareas.length, 2); // Documento y vigencia de la misma familia.
  const grupos = [{ people: [{ family: incompleta }, { family: duplicada }] }];
  assert.deepEqual([...idsFamiliasPorRevisar(tareas, grupos)], ['f', 'duplicada']);
  assert.deepEqual([...idsFamiliasPorRevisar([], grupos)], ['f', 'duplicada']);
  assert.equal(idsFamiliasPorRevisar([]).size, 0);
});


test('las próximas renovaciones incluyen hoy y los próximos 30 días con la vigencia aplicada', () => {
  const hoy = new Date(2026, 9, 30, 23, 59);
  const nueva = (id, vigencia, cambios = {}) => iniciarSeguimiento({
    ...familia({ vigencia, ...cambios }), id, numero: Number(id),
  }, '2026-10');
  const familias = [
    nueva('1', '2026-10-30'), nueva('2', '2026-10-31'), nueva('3', '2026-11-29'),
    nueva('4', '2026-11-30'), nueva('5', '2026-10-29'), nueva('6', ''), nueva('7', '2026-02-30'),
    nueva('8', '2027-01-01', { serviciosSociales: false, derivacion: '2026-08-10' }),
    nueva('9', '2026-11-05', { proximaCita: '2026-11-01' }),
  ];
  const originales = structuredClone(familias);
  assert.deepEqual(familiasProximasARenovar(familias, hoy).map(f => f.id), ['1', '2', '3', '8', '9']);
  assert.deepEqual(familias, originales);
});

test('el aviso de renovación usa las altas y los datos de hoy aunque haya cambios futuros', () => {
  const hoy = new Date(2026, 9, 30, 12);
  const base = (id, inicio = '2026-10') => iniciarSeguimiento({ ...familia({ vigencia: '2026-11-15' }), id }, inicio);
  const baja = cambiarAlta(base('baja'), '2026-10', false);
  const futura = base('futura', '2026-11');
  const bajaFutura = cambiarAlta(base('baja-futura'), '2026-11', false);
  const renovada = base('renovada');
  const versionFutura = structuredClone(renovada);
  versionFutura.personas[0].vigencia = '2027-12-31';
  const [conHistorial] = guardarVersiones([renovada], [versionFutura], '2026-11');
  const vacia = iniciarSeguimiento({ id: 'vacia', numero: 5, personas: [{ titular: true, vigencia: '2026-11-15' }] }, '2026-10');
  assert.deepEqual(familiasProximasARenovar([baja, futura, bajaFutura, conHistorial, vacia], hoy).map(f => f.id), ['baja-futura', 'renovada']);
});

test('la cita válida retira el aviso de Inicio y conserva la familia entre las próximas', () => {
  const hoy = new Date(2026, 9, 30, 12);
  for (const [proximaCita, pendiente] of [
    ['', true], [' ', true], ['2026-10-29', true], ['2026-02-30', true],
    ['2027-02-14', true], // Un día después del límite vigencia + 90.
    ['2026-10-30', false], ['2026-11-01', false], ['2027-02-13', false],
  ]) {
    const f = familia({ vigencia: '2026-11-15', proximaCita });
    assert.equal(familiasPendientesDeCita([f], hoy).length, Number(pendiente), proximaCita);
    assert.equal(familiasProximasARenovar([f], hoy).length, 1, proximaCita);
  }
  const f = familia({ vigencia: '2026-11-15', proximaCita: '2026-10-30' });
  assert.equal(familiasPendientesDeCita([f], new Date(2026, 9, 31)).length, 1);
  f.personas[0].proximaCita = '';
  f.personas.push({ menor: true, proximaCita: '2026-11-01' });
  assert.equal(familiasPendientesDeCita([f], hoy).length, 1); // Solo vale la cita del titular.
});

test('una cita concertada no oculta otros datos por revisar ni una cita futura en el historial', () => {
  const hoy = new Date(2026, 9, 30, 12);
  const f = iniciarSeguimiento(familia({ vigencia: '2026-11-15', documento: '' }), '2026-10');
  const siguiente = structuredClone(f);
  siguiente.personas[0].proximaCita = '2026-11-10';
  const [conCitaFutura] = guardarVersiones([f], [siguiente], '2026-11');
  assert.equal(familiasPendientesDeCita([conCitaFutura], hoy).length, 1);
  const actual = familia({ vigencia: '2026-11-15', proximaCita: '2026-11-10', documento: '' });
  assert.equal(familiasPendientesDeCita([actual], hoy).length, 0);
  assert.ok(idsFamiliasPorRevisar(tareasListado([actual], etiquetas, hoy)).has(actual.id));
});

test('las vigencias que vencen este mes piden cita antes de caducar, sin duplicar tareas', () => {
  const hoy = new Date(2026, 10, 9, 12);
  for (const vigencia of ['2026-11-09', '2026-11-30']) {
    const f = familia({ vigencia });
    const tareas = tareasListado([f], etiquetas, hoy);
    assert.deepEqual(tareas.map(t => [t.tipo, t.campo]), [['datos', 'proximaCita']]);
    assert.ok(idsFamiliasPorRevisar(tareas).has(f.id));
    f.personas[0].proximaCita = '2026-11-10';
    assert.deepEqual(tareasListado([f], etiquetas, hoy), []);
  }
  assert.deepEqual(tareasListado([familia({ vigencia: '2026-12-01' })], etiquetas, hoy), []);
  assert.deepEqual(tareasListado([{ ...familia({ vigencia: '2026-11-30' }), deAlta: false }], etiquetas, hoy), []);
  const invalida = familia({ vigencia: '2026-11-30', proximaCita: '2027-03-01' });
  assert.equal(tareasListado([invalida], etiquetas, hoy).length, 1);
  const automatica = familia({ serviciosSociales: false, derivacion: '2026-08-30', vigencia: '2027-01-01' });
  assert.equal(tareasListado([automatica], etiquetas, hoy)[0].campo, 'proximaCita');
});

test('las citas próximas incluyen hoy y siete días, cruzan de año y excluyen bajas y fechas inválidas', () => {
  const hoy = new Date(2026, 11, 29, 23, 59);
  for (const [proximaCita, incluida] of [
    ['2026-12-28', false], ['2026-12-29', true], ['2027-01-01', true],
    ['2027-01-05', true], ['2027-01-06', false], ['', false], ['2026-02-30', false],
  ]) {
    const f = familia({ vigencia: '2027-01-31', proximaCita });
    const original = structuredClone(f);
    assert.equal(tieneCitaProxima(f, hoy), incluida, proximaCita);
    assert.equal(tieneCitaProxima({ ...f, deAlta: false }, hoy), false);
    assert.deepEqual(f, original);
  }
  assert.equal(tieneCitaProxima({ personas: [] }, hoy), false);
  const f = familia({ proximaCita: '' });
  f.personas.push({ proximaCita: '2027-01-01' });
  assert.equal(tieneCitaProxima(f, hoy), false, 'usa la cita del titular');
});
