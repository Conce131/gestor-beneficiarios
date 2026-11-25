import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetBytes } from './helpers/workbook.mjs';
import { readFile } from 'node:fs/promises';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { unzipSync, strFromU8 } from 'fflate';
import { iniciarSeguimiento, cambiarAlta, familiaEnMes, familiasRecuentoTrimestral, incorporarImportacion, activarAltas, guardarVersiones } from '../src/actividad.mjs';
import { erroresFamilia } from '../src/validacion.mjs';
import { estado } from '../src/estado-familia.mjs';
import { tareasListado } from '../src/tareas-listado.mjs';
import { crearMensual } from '../src/mensual.mjs';
import { buildWorkbook } from '../src/excel-workbook.mjs';
import { importWorkbook } from '../src/excel-import.mjs';

globalThis.DOMParser = DOMParser;
globalThis.XMLSerializer = XMLSerializer;
const hoy = new Date(2026, 9, 29, 12);
const persona = { id: 'p', titular: true, nombre: 'Ana', apellidos: 'Prueba', documento: 'DOC', nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia: '2027-01-01' };
const nueva = (numero = 1, cambios = {}, mes = '2026-07') => iniciarSeguimiento({ id: `f-${numero}`, numero, personas: [{ ...persona, id: `p-${numero}`, documento: `DOC-${numero}`, ...cambios }] }, mes);
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const doc = bytes => new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
const cells = document => new Map([...document.getElementsByTagNameNS(NS, 'c')].map(c => [c.getAttribute('r'), c]));

test('una baja prevalece sobre la vigencia y la cita, conserva identidad y deja de pedir renovación', () => {
  const baja = cambiarAlta(nueva(1, { vigencia: '', proximaCita: '2026-01-01' }), '2026-08', false);
  const version = familiaEnMes(baja, '2026-10');
  assert.deepEqual(estado(version, hoy), ['inactive', 'De baja']);
  assert.deepEqual(erroresFamilia(version, hoy), []);
  assert.deepEqual(tareasListado([version], {}, hoy), []);
  version.personas[0].documento = '';
  assert.ok(erroresFamilia(version, hoy).some(e => e.campo === 'documento'));
  assert.deepEqual(tareasListado([version], {}, hoy).map(t => t.tipo), ['datos']);
  const alta = familiaEnMes(cambiarAlta(baja, '2026-11', true), '2026-11');
  assert.ok(erroresFamilia(alta, hoy).some(e => e.campo === 'vigencia'));
});

test('el mes de baja respeta el periodo y las reactivaciones sin repetir el recuento', () => {
  const primera = cambiarAlta(nueva(), '2026-08', false);
  const otra = cambiarAlta(cambiarAlta(primera, '2026-10', true), '2026-11', false);
  assert.equal(familiaEnMes(otra, '2026-07').mesBaja, '');
  assert.equal(familiaEnMes(otra, '2026-09').mesBaja, '2026-08');
  assert.equal(familiaEnMes(otra, '2026-10').mesBaja, '');
  assert.equal(familiaEnMes(otra, '2026-12').mesBaja, '2026-11');
  const septiembre = familiasRecuentoTrimestral([otra], '2026-09');
  assert.equal(septiembre.length, 1);
  assert.equal(septiembre[0].deAlta, false);
  assert.equal(septiembre[0].mesBaja, '2026-08');
  assert.equal(familiasRecuentoTrimestral([primera], '2026-10').length, 0);
  assert.equal(activarAltas(crearMensual('2026-09'), [primera]).altas.length, 0);
});

test('la participación registrada de una baja sin vigencia cuenta en su trimestre y se archiva después', () => {
  const baja = cambiarAlta(nueva(1, { vigencia: '' }, '2026-10'), '2026-10', false);
  assert.equal(familiasRecuentoTrimestral([baja], '2026-12').length, 1);
  assert.equal(familiasRecuentoTrimestral([baja], '2027-01').length, 0);
  assert.equal(activarAltas(crearMensual('2026-10'), [baja]).altas.length, 0);
});

test('el Excel identifica todas las personas de baja, neutraliza J y conserva la baja al importarlo', async () => {
  const plantilla = await readFile(new URL('../Modelo  listado v(2.0).xlsx', import.meta.url));
  const f = nueva(1, { vigencia: '', proximaCita: '2026-01-01' }, '2026-10');
  f.personas.push({ ...persona, id: 'm', titular: false, nombre: 'Luis' });
  const [conMiembro] = guardarVersiones([], [f], '2026-10');
  const baja = cambiarAlta(conMiembro, '2026-10', false);
  const exportadas = familiasRecuentoTrimestral([baja, nueva(2, {}, '2026-10')], '2026-10');
  assert.deepEqual(erroresFamilia(exportadas[0], hoy), []);
  const bytes = buildWorkbook(plantilla, exportadas, undefined, { trimestre: '2026-10' });
  const files = unzipSync(bytes), listado = doc(files['xl/worksheets/sheet1.xml']), map = cells(listado);
  assert.equal(map.get('Q1').textContent, 'Situación');
  assert.equal(map.get('R1').textContent, 'Mes de baja');
  for (const fila of [3, 4]) {
    assert.equal(map.get(`Q${fila}`).textContent, 'De baja');
    assert.equal(map.get(`R${fila}`).textContent, 'octubre de 2026');
    assert.match(map.get(`J${fila}`).textContent, new RegExp(`IF\\(\\$Q${fila}="De baja","No aplica"`));
    assert.equal(map.get(`J${fila}`).getElementsByTagNameNS(NS, 'f')[0].hasAttribute('si'), false);
  }
  assert.equal(map.get('Q2').textContent, 'De alta');
  assert.equal(map.get('R2').textContent, '');
  const gray = [...listado.getElementsByTagNameNS(NS, 'cfRule')].find(r => r.getAttribute('priority') === '1');
  assert.equal(gray.textContent, '$Q2="De baja"');
  assert.equal(gray.getAttribute('stopIfTrue'), '1');
  const estilos = doc(files['xl/styles.xml']);
  const formatoBaja = estilos.getElementsByTagNameNS(NS, 'dxfs')[0].getElementsByTagNameNS(NS, 'dxf')[Number(gray.getAttribute('dxfId'))];
  const bordes = formatoBaja.getElementsByTagNameNS(NS, 'border')[0];
  for (const lado of ['left', 'right', 'top', 'bottom']) {
    const borde = bordes.getElementsByTagNameNS(NS, lado)[0];
    assert.equal(borde.getAttribute('style'), 'thin');
    assert.equal(borde.getElementsByTagNameNS(NS, 'color')[0].getAttribute('rgb'), 'FF9CAAB5');
  }
  for (const n of [17, 18]) assert.equal([...listado.getElementsByTagNameNS(NS, 'col')].find(c => c.getAttribute('min') === String(n)).getAttribute('hidden'), '0');
  const tabla = doc(files['xl/tables/table1.xml']);
  assert.equal(tabla.documentElement.getAttribute('ref'), 'A1:T2999');
  assert.equal(tabla.getElementsByTagNameNS(NS, 'tableColumn').length, 20);
  assert.equal(tabla.getElementsByTagNameNS(NS, 'autoFilter')[0].getAttribute('ref'), 'A1:T2999');
  const resumen = cells(doc(sheetBytes(files, 'Resumen')));
  assert.equal(resumen.get('Q2').textContent, 'IF(N2="",0,1)');
  const importadas = importWorkbook(bytes, { hoy });
  const importadaBaja = importadas.find(f => f.numero === 1);
  assert.equal(importadaBaja.deAlta, false);
  assert.equal(importadaBaja.mesBaja, '2026-10');
  assert.equal(importadaBaja.personas.length, 2);
  const recuperadas = incorporarImportacion([], importadas, '2026-10');
  assert.equal(familiaEnMes(recuperadas.find(f => f.numero === 1), '2026-12').deAlta, false);
  assert.equal(familiasRecuentoTrimestral(recuperadas, '2026-12').length, 2);
});

test('un Excel antiguo no reactiva bajas ni deshace una reactivación posterior', () => {
  const baja = cambiarAlta(nueva(), '2026-08', false);
  const antigua = { ...nueva(), id: 'excel', deAlta: false, mesBaja: '2026-08' };
  const reactivada = cambiarAlta(baja, '2026-10', true);
  const [conservada] = incorporarImportacion([reactivada], [antigua], '2026-10');
  assert.equal(familiaEnMes(conservada, '2026-10').deAlta, true);
  assert.equal(conservada.deAlta, true);
  const [sigueBaja] = incorporarImportacion([baja], [{ ...antigua, deAlta: true, mesBaja: '' }], '2026-10');
  assert.equal(sigueBaja.deAlta, false);
  assert.throws(() => incorporarImportacion([], [{ ...antigua, mesBaja: '2026-11' }], '2026-10'), /mes de carga/);
});

test('el Excel agrupa altas y bajas por la situación del mes, sin renumerar ni modificar familias', async () => {
  const plantilla = await readFile(new URL('../Modelo  listado v(2.0).xlsx', import.meta.url));
  const familias = [cambiarAlta(nueva(1), '2026-10', false), nueva(42), cambiarAlta(nueva(12), '2026-10', false), nueva(3), cambiarAlta(nueva(2), '2026-11', false)];
  const originales = structuredClone(familias);
  const bytes = buildWorkbook(plantilla, familias, undefined, { trimestre: '2026-10' });
  const map = cells(doc(unzipSync(bytes)['xl/worksheets/sheet1.xml']));
  assert.deepEqual([2, 3, 4, 5, 6].map(fila => Number(map.get(`A${fila}`).textContent)), [2, 3, 42, 1, 12]);
  assert.deepEqual([2, 3, 4, 5, 6].map(fila => map.get(`Q${fila}`).textContent), ['De alta', 'De alta', 'De alta', 'De baja', 'De baja']);
  assert.deepEqual([2, 3, 4, 5, 6].map(fila => Number(map.get(`B${fila}`).textContent)), [1, 2, 3, 4, 5]);
  assert.deepEqual(familias, originales);
});
