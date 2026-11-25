import test from 'node:test';
import assert from 'node:assert/strict';
import { periodosIniciales, mismoTrimestre, mesReferenciaTrimestre, familiasDelPeriodo, guardarCambiosPeriodo, desplazarMes } from '../src/periodos-trabajo.mjs';
import { iniciarSeguimiento, familiaEnMes, cambiarAlta, activarAltas, actualizarAltas, incorporarImportacion } from '../src/actividad.mjs';
import { crearMensual } from '../src/mensual.mjs';
import { agregarObservacion, editarObservacion } from '../src/observaciones-familia.mjs';

const familia = () => iniciarSeguimiento({ id: 'f', numero: 1, personas: [{
  id: 't', titular: true, nombre: 'Ana', apellidos: 'Prueba', documento: 'DOC',
  nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia: '2027-12-31',
}] }, '2026-12');

test('mantiene el trimestre de trabajo y el cierre mensual elegidos al cambiar la fecha real', () => {
  const guardados = { mesTrabajo: '2027-01', mesListado: '2027-01', mesMensual: '2026-12' };
  assert.deepEqual(periodosIniciales(guardados, '2026-12'), guardados);
  assert.deepEqual(periodosIniciales(guardados, '2027-02'), guardados);
  assert.deepEqual(periodosIniciales(null, '2026-12'), { mesTrabajo: '2026-12', mesListado: '2026-12', mesMensual: '2026-12' });
  assert.deepEqual(periodosIniciales({ mesTrabajo: '2026-99', mesMensual: '' }, '2026-12'), { mesTrabajo: '2026-12', mesListado: '2026-12', mesMensual: '2026-12' });
});

test('avanzar y volver desplaza un mes del resumen, incluido el cambio de año', () => {
  for (const [anterior, siguiente] of [['2026-10', '2026-11'], ['2026-12', '2027-01'], ['2024-02', '2024-03']]) {
    assert.equal(desplazarMes(anterior, 1), siguiente);
    assert.equal(desplazarMes(siguiente, -1), anterior);
  }
  assert.throws(() => desplazarMes('1900-01', -1), /otro mes/);
  assert.throws(() => desplazarMes('9999-12', 1), /otro mes/);
  assert.throws(() => desplazarMes('2026-13', 1), /válidos/);
  assert.throws(() => desplazarMes('2026-10', 0), /válidos/);
});

test('se pueden registrar altas tardías de octubre en noviembre antes de avanzar manualmente el mes', () => {
  const periodos = periodosIniciales({ mesTrabajo: '2026-10', mesListado: '2026-10', mesMensual: '2026-10' }, '2026-11');
  const nueva = (id, numero) => ({ id, numero, personas: [{
    id: `${id}-t`, titular: true, nombre: 'Titular ficticio', nacimiento: '1980-01-01', vigencia: '2027-12-31',
  }] });
  const octubre = guardarCambiosPeriodo([], [nueva('tardia', 1)], periodos.mesTrabajo);
  const noviembre = guardarCambiosPeriodo(octubre, [...octubre, nueva('noviembre', 2)], '2026-11');
  assert.equal(familiaEnMes(noviembre[0], '2026-10').deAlta, true);
  assert.equal(familiaEnMes(noviembre[1], '2026-10'), null);
  assert.equal(activarAltas(crearMensual(periodos.mesMensual), noviembre).altas.length, 1);
  assert.equal(activarAltas(crearMensual('2026-11'), noviembre).altas.length, 2);
  assert.equal(periodos.mesMensual, '2026-10');
});

test('las observaciones se conservan entre periodos y al actualizar los datos desde Excel', () => {
  const anteriores = [familia()];
  const notas = 'Teléfono: 600123456\nLlamada: 04/11 a las 11:00';
  const editadas = anteriores.map(f => ({ ...f, observaciones: notas }));
  const guardadas = guardarCambiosPeriodo(anteriores, editadas, '2027-01');
  assert.equal(guardadas[0].observaciones, notas);
  assert.deepEqual(guardadas[0].seguimiento, anteriores[0].seguimiento);
  assert.equal(familiasDelPeriodo(guardadas, '2026-12')[0].observaciones, notas);
  assert.equal(familiasDelPeriodo(guardadas, '2027-04')[0].observaciones, notas);
  const importada = { id: 'excel', numero: 1, personas: structuredClone(anteriores[0].personas) };
  const actualizadas = incorporarImportacion(guardadas, [importada], '2027-01');
  assert.equal(actualizadas[0].observaciones, notas);
  assert.equal(actualizadas[0].id, anteriores[0].id);
});

test('los campos de teléfono, observación y fecha se guardan y conservan al importar Excel y cambiar trimestre', () => {
  const inicial = familia();
  let editada = agregarObservacion(inicial, 'telefono', 't1');
  editada = editarObservacion(editada, 't1', 'valor', '+34 600123456');
  editada = agregarObservacion(editada, 'observacion', 'o1');
  editada = editarObservacion(editada, 'o1', 'valor', 'Pendiente de llamada');
  editada = agregarObservacion(editada, 'fecha', 'd1');
  editada = editarObservacion(editada, 'd1', 'valor', '2027-01-05');
  editada = editarObservacion(editada, 'd1', 'hora', '12:00');
  const guardadas = JSON.parse(JSON.stringify(guardarCambiosPeriodo([inicial], [editada], '2027-01')));
  assert.deepEqual(guardadas[0].seguimiento, inicial.seguimiento);
  const importada = { id: 'excel', numero: 1, personas: structuredClone(inicial.personas) };
  const actualizadas = incorporarImportacion(guardadas, [importada], '2027-01');
  for (const mes of ['2026-12', '2027-01', '2027-04']) {
    assert.deepEqual(familiasDelPeriodo(actualizadas, mes)[0].observaciones, editada.observaciones);
  }
});

test('el trimestre activo se identifica por año y trimestre, no por el calendario del ordenador', () => {
  assert.equal(mismoTrimestre('2027-01', '2027-03'), true);
  assert.equal(mismoTrimestre('2027-01', '2026-12'), false);
  assert.equal(mismoTrimestre('2027-01', '2026-01'), false);
  assert.equal(mismoTrimestre('2027-03', '2027-04'), false);
  assert.equal(mismoTrimestre('', '2027-01'), false);
});

test('preparar enero en diciembre guarda los datos de enero y conserva el cierre de diciembre', () => {
  const anteriores = [familia()];
  const diciembre = { ...activarAltas(crearMensual('2026-12', 'Entidad'), anteriores), cerrado: true };
  const enero = familiasDelPeriodo(anteriores, '2027-01');
  const cambios = structuredClone(enero);
  cambios[0].personas[0].nombre = 'Ana enero';
  cambios[0].personas.push({ id: 'm', menor: true });
  const guardadas = guardarCambiosPeriodo(enero, cambios, '2027-01');
  assert.equal(familiaEnMes(guardadas[0], '2026-12').personas[0].nombre, 'Ana enero');
  assert.equal(familiaEnMes(guardadas[0], '2026-12').personas.length, 2);
  assert.equal(familiaEnMes(guardadas[0], '2027-01').personas[0].nombre, 'Ana enero');
  assert.equal(familiaEnMes(guardadas[0], '2027-01').personas.length, 2);
  assert.deepEqual(actualizarAltas(diciembre, guardadas), diciembre);
});

test('corregir en diciembre actualiza también la ficha consultada en enero', () => {
  const original = [familia()];
  const siguiente = structuredClone(original);
  siguiente[0].personas[0].nombre = 'Ana enero';
  const enero = guardarCambiosPeriodo(original, siguiente, '2027-01');
  const diciembre = familiasDelPeriodo(enero, '2026-12');
  const editadas = structuredClone(diciembre);
  editadas[0].personas[0].nombre = 'Ana diciembre corregida';
  const guardadas = guardarCambiosPeriodo(diciembre, editadas, '2026-12');
  assert.equal(familiaEnMes(guardadas[0], '2026-12').personas[0].nombre, 'Ana diciembre corregida');
  assert.equal(familiaEnMes(guardadas[0], '2027-01').personas[0].nombre, 'Ana diciembre corregida');
});

test('cambiar una baja conserva la ficha actual compartida entre periodos', () => {
  const original = [familia()];
  const editadas = structuredClone(original);
  editadas[0].personas[0].nombre = 'Ana enero';
  const enero = guardarCambiosPeriodo(original, editadas, '2027-01');
  const cambiadas = [cambiarAlta(enero[0], '2026-12', false)];
  const guardadas = guardarCambiosPeriodo(enero, cambiadas, '2026-12', { compararPeriodo: false });
  assert.equal(familiaEnMes(guardadas[0], '2026-12').personas[0].nombre, 'Ana enero');
  assert.equal(familiaEnMes(guardadas[0], '2027-01').personas[0].nombre, 'Ana enero');
});

test('las familias nuevas de enero no aparecen en diciembre y las antiguas sin cambios no reciben versiones nuevas', () => {
  const anteriores = [familia()];
  const nueva = { id: 'nueva', numero: 2, personas: [{ id: 'nt', titular: true, nombre: 'Nueva' }] };
  const guardadas = guardarCambiosPeriodo(anteriores, [...anteriores, nueva], '2027-01');
  assert.equal(familiaEnMes(guardadas[1], '2026-12'), null);
  assert.equal(familiaEnMes(guardadas[1], '2027-01').personas[0].nombre, 'Nueva');
  assert.deepEqual(guardadas[0], anteriores[0]);
});

test('una normalización que modifica la misma referencia también se guarda en el periodo activo', () => {
  const familias = [familia()];
  familias[0].personas[0].nombre = 'Ana normalizada';
  const guardadas = guardarCambiosPeriodo(familias, familias, '2027-01');
  assert.equal(familiaEnMes(guardadas[0], '2026-12').personas[0].nombre, 'Ana normalizada');
  assert.equal(familiaEnMes(guardadas[0], '2027-01').personas[0].nombre, 'Ana normalizada');
});


test('elegir trimestre fija una referencia adecuada sin cambiar el cierre mensual', () => {
  assert.equal(mesReferenciaTrimestre(2027, 1, '2026-12', '2026-12'), '2027-01');
  assert.equal(mesReferenciaTrimestre(2026, 4, '2027-01', '2027-01'), '2026-12');
  assert.equal(mesReferenciaTrimestre(2026, 4, '2026-12', '2027-01'), '2026-12');
  assert.equal(mesReferenciaTrimestre(2026, 4, '2026-12', '2026-11'), '2026-11');
  assert.throws(() => mesReferenciaTrimestre(2027, 5, '2026-12', '2026-12'), /válidos/);
  assert.throws(() => mesReferenciaTrimestre(1899, 1, '2026-12', '2026-12'), /válidos/);
});
