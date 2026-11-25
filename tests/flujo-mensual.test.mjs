import test from 'node:test';
import assert from 'node:assert/strict';
import { prepararPasoResumen, guardarPasoResumen } from '../src/flujo-mensual.mjs';
import { crearMensual } from '../src/mensual.mjs';
import { actualizarFichaUnica, iniciarSeguimiento, activarAltas, actualizarAltas } from '../src/actividad.mjs';

const familia = () => actualizarFichaUnica(iniciarSeguimiento({ id: 'f', numero: 12,
  personas: [{ id: 'p', titular: true, nombre: 'Ana', nacimiento: '1980-01-01', vigencia: '2027-12-31' }],
}, '2026-01'));
const noviembre = () => activarAltas(crearMensual('2026-11', 'Entidad'), [familia()]);

test('confirmar resumen enviado conserva noviembre y prepara diciembre sin modificar las entradas', () => {
  const datos = noviembre();
  datos.reparto[0].cantidad = 20;
  const originales = structuredClone(datos);
  const meses = {};
  const plan = prepararPasoResumen(datos, meses, [familia()], 1);
  assert.equal(plan.mes, '2026-12');
  assert.equal(plan.resumen.mes, '2026-12');
  assert.equal(plan.resumen.cerrado, undefined);
  assert.deepEqual(plan.meses['2026-11'], { ...originales, cerrado: true });
  assert.equal(plan.resumen.reparto[0].cantidad, '');
  assert.deepEqual(datos, originales);
  assert.deepEqual(meses, {});
});

test('al consultar noviembre se conserva la previsión enviada aunque cambien las fichas', () => {
  const plan = prepararPasoResumen(noviembre(), {}, [familia()], 1);
  const cambios = familia();
  cambios.fichaActual.personas[0].nacimiento = '2025-01-01';
  const vuelta = prepararPasoResumen(plan.resumen, plan.meses, [cambios], -1);
  assert.deepEqual(vuelta.resumen, plan.meses['2026-11']);
  assert.equal(vuelta.conservar, false);
  assert.equal(vuelta.meses['2026-12'], undefined);
  assert.deepEqual(actualizarAltas(vuelta.resumen, [cambios]), plan.meses['2026-11']);
});

test('pasar a un mes ya guardado recupera sus cifras y reparto sin sobrescribirlo', () => {
  const diciembre = { ...crearMensual('2026-12', 'Otra entidad'), cerrado: true };
  diciembre.tamanos[1] = 2; diciembre.edades[3] = 4;
  diciembre.reparto[0].cantidad = 37;
  const plan = prepararPasoResumen(noviembre(), { '2026-12': diciembre }, [], 1);
  assert.deepEqual(plan.resumen, diciembre);
  assert.notEqual(plan.resumen, diciembre);
});

test('un resumen con errores y el límite de calendario no permiten avanzar', () => {
  const datos = noviembre(); datos.entidad = '';
  assert.throws(() => prepararPasoResumen(datos, {}, [], 1), /nombre de la entidad/);
  assert.throws(() => prepararPasoResumen(crearMensual('9999-12', 'Entidad'), {}, [], 1), /No hay otro mes/);
});

test('se guardan las cifras antes de cambiar los tres periodos', async () => {
  const plan = prepararPasoResumen(noviembre(), {}, [familia()], 1);
  const llamadas = [];
  await guardarPasoResumen(plan, async datos => llamadas.push(datos), async datos => llamadas.push(datos));
  assert.deepEqual(llamadas, [plan.meses, { mesTrabajo: '2026-12', mesListado: '2026-12', mesMensual: '2026-12' }]);
});

test('un fallo de guardado impide el avance y restaura el resumen si falla la selección', async () => {
  const plan = prepararPasoResumen(noviembre(), {}, [familia()], 1);
  let seleccionada = false;
  await assert.rejects(guardarPasoResumen(plan, async () => { throw new Error('Disco lleno'); }, async () => { seleccionada = true; }), /Disco lleno/);
  assert.equal(seleccionada, false);
  const escrituras = [];
  await assert.rejects(guardarPasoResumen(plan, async datos => escrituras.push(datos), async () => { throw new Error('Fallo de selección'); }), /Fallo de selección/);
  assert.deepEqual(escrituras, [plan.meses, plan.anteriores]);
  await assert.rejects(guardarPasoResumen(plan, async datos => { if (datos === plan.anteriores) throw new Error('Fallo al restaurar'); }, async () => { throw new Error('Fallo de selección'); }), /no se pudo restaurar/);
});


test('la previsión de diciembre se conserva al empezar enero del año siguiente', async () => {
  const datos = activarAltas(crearMensual('2026-12', 'Entidad'), [familia()]);
  const plan = prepararPasoResumen(datos, {}, [familia()], 1);
  assert.equal(plan.mes, '2027-01');
  assert.equal(plan.meses['2026-12'].cerrado, true);
  assert.equal(plan.resumen.mes, '2027-01');
  const vuelta = prepararPasoResumen(plan.resumen, plan.meses, [], -1);
  let guardaCifras = false;
  await guardarPasoResumen(vuelta, async () => { guardaCifras = true; }, async periodos => {
    assert.equal(periodos.mesTrabajo, '2026-12');
  });
  assert.equal(guardaCifras, false);
});
