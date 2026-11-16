import test from 'node:test';
import assert from 'node:assert/strict';
import { entradasObservaciones, agregarObservacion, editarObservacion, quitarObservacion, textoObservaciones } from '../src/observaciones-familia.mjs';
import { HistorialCeldas } from '../src/historial-celdas.mjs';

const familia = () => ({ id: 'f1', numero: 1, personas: [{ id: 'p1', titular: true, nombre: 'Ana' }] });

test('conserva el texto anterior como una observación al añadir campos nuevos', () => {
  const anterior = { ...familia(), observaciones: 'Llamada a las 10:30\nPendiente de cita' };
  const copia = structuredClone(anterior);
  const conTelefono = agregarObservacion(anterior, 'telefono', 't1');
  assert.deepEqual(entradasObservaciones(anterior), [{ id: 'observacion-inicial', tipo: 'observacion', valor: anterior.observaciones }]);
  assert.equal(conTelefono.observaciones[0].valor, anterior.observaciones);
  assert.deepEqual(conTelefono.observaciones[1], { id: 't1', tipo: 'telefono', valor: '' });
  assert.deepEqual(anterior, copia);
  assert.deepEqual(entradasObservaciones(familia()), []);
  assert.deepEqual(entradasObservaciones({ observaciones: '' }), []);
});

test('permite varios campos del mismo tipo, editarlos y quitar solo el elegido', () => {
  let f = agregarObservacion(familia(), 'telefono', 't1');
  f = agregarObservacion(f, 'telefono', 't2');
  f = agregarObservacion(f, 'observacion', 'o1');
  const antes = structuredClone(f);
  f = editarObservacion(f, 't1', 'valor', '+34 600 123 456');
  f = editarObservacion(f, 't2', 'valor', '922 123 456 ext. 3');
  f = editarObservacion(f, 'o1', 'valor', 'Avisar por la mañana\nPedir documentación');
  const sinPrimero = quitarObservacion(f, 't1');
  assert.deepEqual(sinPrimero.observaciones.map(e => e.id), ['t2', 'o1']);
  assert.equal(sinPrimero.observaciones[0].valor, '922 123 456 ext. 3');
  assert.equal(f.observaciones.length, 3);
  assert.ok(antes.observaciones.every(e => e.valor === ''));
  assert.equal(textoObservaciones(sinPrimero), 'N.º de teléfono: 922 123 456 ext. 3\nObservación: Avisar por la mañana\nPedir documentación');
  assert.throws(() => agregarObservacion(f, 'telefono', 't2'), /ya existe/);
  assert.throws(() => agregarObservacion(f, 'otro', 'x'), /Selecciona/);
  assert.throws(() => editarObservacion(f, 'inexistente', 'valor', 'x'), /No se encontró/);
  assert.throws(() => quitarObservacion(f, 'inexistente'), /No se encontró/);
});

test('las fechas admiten hora opcional, validan el calendario y se imprimen con sus etiquetas', () => {
  let f = agregarObservacion(familia(), 'fecha', 'd1');
  f = editarObservacion(f, 'd1', 'valor', '2028-02-29');
  assert.equal(textoObservaciones(f), 'Fecha: 29/02/2028');
  f = editarObservacion(f, 'd1', 'hora', '10:30');
  assert.equal(textoObservaciones(f), 'Fecha: 29/02/2028 · 10:30');
  for (const fecha of ['2027-02-29', '2026-04-31', '2026-13-01', '04/11/2026']) assert.throws(() => editarObservacion(f, 'd1', 'valor', fecha), /fecha válida/);
  for (const hora of ['25:00', '12:60', 'texto']) assert.throws(() => editarObservacion(f, 'd1', 'hora', hora), /hora válida/);
  f = editarObservacion(f, 'd1', 'hora', '');
  f = editarObservacion(f, 'd1', 'valor', '');
  assert.equal(textoObservaciones(f), 'Fecha: —');
  assert.equal(textoObservaciones(quitarObservacion(f, 'd1')), 'Sin observaciones.');
  const telefono = agregarObservacion(familia(), 'telefono', 't1');
  assert.throws(() => editarObservacion(telefono, 't1', 'hora', '10:30'), /no se puede editar/);
});

test('deshace y rehace campos añadidos, editados y borrados tras clonar los datos para guardar', () => {
  const inicial = { ...familia(), observaciones: 'Nota anterior' };
  let actual = structuredClone(inicial);
  const h = new HistorialCeldas();
  const contexto = { mes: '2026-11', campo: 'observaciones' };
  const guardar = siguiente => {
    h.registrar(actual, siguiente, contexto);
    actual = structuredClone(siguiente);
  };
  guardar(agregarObservacion(actual, 'telefono', 't1'));
  guardar(editarObservacion(actual, 't1', 'valor', '600123456'));
  guardar(agregarObservacion(actual, 'fecha', 'd1'));
  guardar(editarObservacion(actual, 'd1', 'valor', '2026-11-05'));
  guardar(quitarObservacion(actual, 'observacion-inicial'));
  const final = structuredClone(actual);
  const recuperar = rehacer => {
    const op = h.preparar([actual], contexto.mes, rehacer);
    actual = structuredClone(op.familias[0]);
    h.confirmar(op);
  };
  for (let i = 0; i < 5; i++) recuperar(false);
  assert.deepEqual(actual, inicial);
  for (let i = 0; i < 5; i++) recuperar(true);
  assert.deepEqual(actual, final);
  const editada = structuredClone(final);
  editada.personas[0].nombre = 'Otro nombre';
  assert.equal(h.registrar(final, editada, { ...contexto, campo: 'nombre', personaId: 'p1' }), true);
  assert.deepEqual(h.atras.at(-1).cambios.map(c => c.campo), ['nombre']);
  assert.equal(h.registrar(final, structuredClone(final), contexto), false);
});

test('los pasos de deshacer no comparten las referencias de las observaciones editables', () => {
  const antes = agregarObservacion(familia(), 'observacion', 'o1');
  const despues = editarObservacion(antes, 'o1', 'valor', 'Guardada');
  const actual = structuredClone(despues);
  const h = new HistorialCeldas();
  h.registrar(antes, despues, { mes: '2026-11', campo: 'observaciones' });
  antes.observaciones[0].valor = 'Mutación externa';
  despues.observaciones[0].valor = 'Otra mutación';
  const op = h.preparar([actual], '2026-11');
  assert.equal(op.familias[0].observaciones[0].valor, '');
  op.familias[0].observaciones[0].valor = 'Edición sin confirmar';
  assert.equal(h.preparar([actual], '2026-11').familias[0].observaciones[0].valor, '');
});

test('las etiquetas opcionales se guardan, se imprimen y se pueden deshacer', () => {
  const antes = editarObservacion(agregarObservacion(familia(), 'telefono', 't1'), 't1', 'valor', '600123456');
  const despues = editarObservacion(antes, 't1', 'etiqueta', 'Teléfono de la madre');
  assert.equal(textoObservaciones(despues), 'N.º de teléfono (Teléfono de la madre): 600123456');
  assert.equal(antes.observaciones[0].etiqueta, undefined);
  const h = new HistorialCeldas();
  h.registrar(antes, despues, { mes: '2026-11', campo: 'observaciones' });
  const op = h.preparar([structuredClone(despues)], '2026-11');
  assert.deepEqual(op.familias[0], antes);
  h.confirmar(op);
  assert.deepEqual(h.preparar(op.familias, '2026-11', true).familias[0], despues);
});
