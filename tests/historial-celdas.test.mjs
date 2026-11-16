import test from 'node:test';
import assert from 'node:assert/strict';
import { HistorialCeldas, mismaEstructura } from '../src/historial-celdas.mjs';
import { editarPersona, eliminarMiembro } from '../src/edicion-listado.mjs';
import { guardarVersiones, familiaEnMes } from '../src/actividad.mjs';
import { guardarCambiosPeriodo } from '../src/periodos-trabajo.mjs';

const hoy = new Date('2026-10-27T12:00:00');
const original = { id: 'f1', numero: 12, personas: [
  { id: 'p1', titular: true, nombre: 'Ana', apellidos: 'Prueba', documento: 'ABC', nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia: '2027-01-01', serviciosSociales: true },
  { id: 'p2', titular: false, menor: true, nacimiento: '2016-01-01', documento: '', derivacion: '2026-01-01', vigencia: '2027-01-01', serviciosSociales: true },
] };
const contexto = { mes: '2026-10', personaId: 'p1', campo: 'nombre' };
function aplicar(historial, familias, rehacer = false) {
  const operacion = historial.preparar(familias, '2026-10', rehacer);
  historial.confirmar(operacion);
  return operacion.familias;
}

test('deshace varias celdas en orden y las rehace sin cambiar otras familias', () => {
  const h = new HistorialCeldas();
  const otra = { id: 'f2', numero: 99, personas: [{ id: 'p3', nombre: 'Otra familia' }] };
  const a = editarPersona(original, 'p1', 'nombre', 'Ana nueva', hoy);
  const b = editarPersona(a, 'p1', 'apellidos', 'Otro apellido', hoy);
  h.registrar(original, a, contexto);
  h.registrar(a, b, { ...contexto, campo: 'apellidos' });
  let familias = aplicar(h, [b, otra]);
  assert.deepEqual(familias[0].personas, a.personas);
  familias = aplicar(h, familias);
  assert.deepEqual(familias[0].personas, original.personas);
  familias = aplicar(h, aplicar(h, familias, true), true);
  assert.deepEqual(familias[0].personas, b.personas);
  assert.equal(familias[1], otra);
  assert.equal(original.personas[0].nombre, 'Ana');
});

test('las fechas compartidas se recuperan juntas y conservan los meses anteriores', () => {
  const h = new HistorialCeldas();
  const septiembre = guardarVersiones([], [original], '2026-09');
  const renovada = editarPersona(septiembre[0], 'p1', 'vigencia', '2028-02-01', hoy);
  const octubre = guardarVersiones(septiembre, [renovada], '2026-10');
  h.registrar(septiembre[0], renovada, { ...contexto, campo: 'vigencia' });
  const recuperada = guardarVersiones(octubre, aplicar(h, octubre), '2026-10');
  assert.deepEqual(recuperada[0].personas.map(p => p.vigencia), ['2027-01-01', '2027-01-01']);
  assert.equal(familiaEnMes(recuperada[0], '2026-09').personas[0].vigencia, '2027-01-01');
  assert.equal(octubre[0].personas[0].vigencia, '2028-02-01');
});

test('recupera nacimiento y condición de menor sin exigir su documentación', () => {
  const h = new HistorialCeldas();
  const adulta = editarPersona(original, 'p2', 'nacimiento', '2000-01-01', hoy);
  h.registrar(original, adulta, { ...contexto, personaId: 'p2', campo: 'nacimiento' });
  const menor = aplicar(h, [adulta])[0].personas[1];
  assert.equal(menor.nacimiento, '2016-01-01');
  assert.equal(menor.menor, true);
  assert.equal(menor.documento, '');
});

test('el origen compartido y sus propiedades opcionales se restauran exactamente', () => {
  const h = new HistorialCeldas();
  const cambiada = editarPersona(original, 'p1', 'serviciosSociales', false, hoy);
  h.registrar(original, cambiada, { ...contexto, campo: 'serviciosSociales' });
  assert.deepEqual(aplicar(h, [cambiada])[0], original);
});

test('preparar no consume el historial hasta confirmar el guardado', () => {
  const h = new HistorialCeldas();
  const editada = editarPersona(original, 'p1', 'nombre', 'Nombre nuevo', hoy);
  h.registrar(original, editada, contexto);
  const intento = h.preparar([editada], '2026-10');
  assert.equal(h.atras.length, 1);
  assert.equal(h.adelante.length, 0);
  assert.deepEqual(h.preparar([editada], '2026-10'), intento);
  h.confirmar(intento);
  assert.equal(h.atras.length, 0);
  assert.equal(h.adelante.length, 1);
});

test('una nueva edición descarta rehacer y los cambios sin efecto no crean pasos', () => {
  const h = new HistorialCeldas();
  const editada = editarPersona(original, 'p1', 'nombre', 'Nombre nuevo', hoy);
  assert.equal(h.registrar(original, structuredClone(original), contexto), false);
  h.registrar(original, editada, contexto);
  const recuperada = aplicar(h, [editada])[0];
  const siguiente = editarPersona(recuperada, 'p1', 'nombre', 'Otro nombre', hoy);
  h.registrar(recuperada, siguiente, contexto);
  assert.equal(h.preparar([siguiente], '2026-10', true), null);
});

test('no sobrescribe datos modificados por otra operación ni reutiliza otro mes', () => {
  const h = new HistorialCeldas();
  const editada = editarPersona(original, 'p1', 'nombre', 'Nombre nuevo', hoy);
  h.registrar(original, editada, contexto);
  const otraEdicion = editarPersona(editada, 'p1', 'nombre', 'Valor posterior', hoy);
  assert.throws(() => h.preparar([otraEdicion], '2026-10'), /datos han cambiado/);
  assert.throws(() => h.preparar([], '2026-10'), /ya no existe/);
  assert.equal(h.preparar([editada], '2026-11'), null);
  assert.equal(h.atras.length, 0);
});

test('limita la memoria y detecta altas y borrados que invalidan el historial', () => {
  const h = new HistorialCeldas(2);
  let actual = original;
  for (const nombre of ['A', 'B', 'C']) {
    const siguiente = editarPersona(actual, 'p1', 'nombre', nombre, hoy);
    h.registrar(actual, siguiente, contexto);
    actual = siguiente;
  }
  assert.equal(h.atras.length, 2);
  assert.equal(mismaEstructura([original], [actual]), true);
  assert.equal(mismaEstructura([original], []), false);
  assert.equal(mismaEstructura([original], [{ ...original, personas: [original.personas[0]] }]), false);
});

test('deshace y rehace edición, borrado de miembro y borrado de familia en orden', () => {
  const h = new HistorialCeldas();
  const otra = { id: 'f2', numero: 30, personas: [{ id: 'p3', titular: true, nombre: 'Otra' }] };
  let actuales = guardarVersiones([], [structuredClone(original), otra], '2026-09');
  const iniciales = structuredClone(actuales);
  function guardar(antes, despues, personaId) {
    const siguientes = despues ? actuales.map(f => f.id === antes.id ? despues : f) : actuales.filter(f => f.id !== antes.id);
    actuales = guardarCambiosPeriodo(actuales, siguientes, contexto.mes);
    h.registrar(antes, despues, { ...contexto, personaId, indiceFamilia: 0 });
  }
  const editada = editarPersona(actuales[0], 'p2', 'nombre', 'Miembro editado', hoy);
  guardar(actuales[0], editada, 'p2');
  guardar(actuales[0], eliminarMiembro(actuales[0], 'p2'), 'p2');
  const borrada = structuredClone(actuales[0]);
  guardar(actuales[0], null);
  const recuperar = rehacer => {
    const op = h.preparar(actuales, contexto.mes, rehacer);
    actuales = guardarCambiosPeriodo(actuales, op.familias, contexto.mes);
    h.confirmar(op);
  };
  recuperar(false);
  assert.deepEqual(actuales[0], borrada);
  recuperar(false);
  assert.equal(actuales[0].personas[1].nombre, 'Miembro editado');
  recuperar(false);
  assert.deepEqual(actuales[0].personas, original.personas);
  assert.deepEqual(familiaEnMes(actuales[0], '2026-09').personas, original.personas);
  assert.deepEqual(actuales[1], iniciales[1]);
  recuperar(true);
  recuperar(true);
  recuperar(true);
  assert.deepEqual(actuales, [iniciales[1]]);
});

test('recupera todos los datos y la posición de miembros y familias sin duplicarlos', () => {
  const h = new HistorialCeldas();
  const conNotas = { ...structuredClone(original), observaciones: 'Teléfono: 600 123 456\nLlamada: 04/11 a las 10:30' };
  const copia = eliminarMiembro(conNotas, 'p2');
  h.registrar(conNotas, copia, { ...contexto, personaId: 'p2' });
  assert.deepEqual(aplicar(h, [copia])[0], conNotas);
  assert.throws(() => h.preparar([copia], contexto.mes, true), /datos han cambiado/);
  h.registrar(conNotas, null, { ...contexto, indiceFamilia: 0 });
  const otra = { ...structuredClone(original), id: 'otra', numero: 25 };
  assert.deepEqual(aplicar(h, [otra]), [conNotas, otra]);
});

test('un guardado fallido de recuperación no consume el borrado', () => {
  const h = new HistorialCeldas();
  h.registrar(original, null, contexto);
  const intento = h.preparar([], contexto.mes);
  assert.deepEqual(intento.familias, [original]);
  assert.equal(h.atras.length, 1);
  assert.equal(h.adelante.length, 0);
  assert.deepEqual(h.preparar([], contexto.mes), intento);
});

test('recuperar una familia con número ocupado usa un número libre y permite rehacer', () => {
  const h = new HistorialCeldas();
  h.registrar(original, null, contexto);
  const otra = { ...structuredClone(original), id: 'otra' };
  const op = h.preparar([otra], contexto.mes);
  assert.equal(op.numeroRestaurado, 1);
  h.confirmar(op);
  assert.deepEqual(aplicar(h, op.familias, true), [otra]);
  assert.throws(() => h.preparar([original], contexto.mes), /datos han cambiado/);
});

test('añadir una familia o miembros conserva los pasos anteriores y se puede rehacer', () => {
  const h = new HistorialCeldas();
  h.registrar(null, original, contexto);
  const conMiembros = { ...structuredClone(original), personas: [...original.personas, { id: 'p3', menor: true }, { id: 'p4', menor: true }] };
  h.registrar(original, conMiembros, { ...contexto, personaId: 'p3' });
  const sinMiembros = aplicar(h, [conMiembros]);
  assert.deepEqual(sinMiembros, [original]);
  const vacio = aplicar(h, sinMiembros);
  assert.deepEqual(vacio, []);
  assert.deepEqual(aplicar(h, aplicar(h, vacio, true), true), [conMiembros]);
});

test('las observaciones se deshacen sin sustituir personas ni su seguimiento', () => {
  const h = new HistorialCeldas();
  const conNotas = { ...structuredClone(original), observaciones: 'Cita: 05/11 a las 12:00\nTeléfono: 600123456' };
  h.registrar(original, conNotas, { ...contexto, campo: 'observaciones' });
  const actual = structuredClone(conNotas);
  actual.personas[0].nombre = 'Nombre actualizado fuera del historial';
  actual.seguimiento = { dato: 'Conservar' };
  const sinNotas = aplicar(h, [actual])[0];
  assert.equal(sinNotas.observaciones, undefined);
  assert.deepEqual(sinNotas.personas, actual.personas);
  assert.deepEqual(sinNotas.seguimiento, actual.seguimiento);
  assert.equal(aplicar(h, [sinNotas], true)[0].observaciones, conNotas.observaciones);
});
