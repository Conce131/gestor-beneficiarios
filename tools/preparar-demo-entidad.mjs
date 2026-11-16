import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { buildWorkbook } from '../src/excel-workbook.mjs';
import { importWorkbook } from '../src/excel-import.mjs';
import { erroresFamilia } from '../src/validacion.mjs';
import { iniciarSeguimiento, activarAltas, cambiarAlta, resumenTrimestral, finMes } from '../src/actividad.mjs';
import { crearMensual, resumenMensual, mesValido } from '../src/mensual.mjs';
import { envases } from '../src/reparto.mjs';

globalThis.DOMParser = DOMParser;
globalThis.XMLSerializer = XMLSerializer;
const directorio = new URL('../docs/sesion-entidad/', import.meta.url);
const familias = JSON.parse(await readFile(new URL('familias-ficticias.json', directorio), 'utf8'));
const mesPrueba = process.argv[2] ?? '2026-10';
assert.ok(mesValido(mesPrueba), 'Indica el mes de la prueba como AAAA-MM.');
const siguiente = new Date(Date.UTC(Number(mesPrueba.slice(0, 4)), Number(mesPrueba.slice(5)), 1)).toISOString().slice(0, 7);
const referencia = new Date(`${finMes(mesPrueba)}T12:00:00`);
const ajusteAno = Number(mesPrueba.slice(0, 4)) - 2026;
for (const familia of familias) for (const persona of familia.personas) {
  persona.nacimiento = `${Number(persona.nacimiento.slice(0, 4)) + ajusteAno}${persona.nacimiento.slice(4)}`;
  persona.derivacion = `${mesPrueba}-01`;
  persona.vigencia = `${Number(mesPrueba.slice(0, 4)) + 1}-12-31`;
}
for (const familia of familias) assert.deepEqual(erroresFamilia(familia, referencia), []);
const plantilla = await readFile(new URL('../Modelo  listado v(2.0).xlsx', import.meta.url));
const bytes = buildWorkbook(plantilla, familias, undefined, { trimestre: mesPrueba });
const importadas = importWorkbook(bytes, { hoy: referencia });
assert.deepEqual(importadas.issues, []);
assert.deepEqual(importadas.warnings, []);
assert.deepEqual(importadas.map(f => f.personas.length), [2, 3, 1]);
let seguidas = importadas.map(f => iniciarSeguimiento(f, mesPrueba, 'importacion'));
const recuento = mes => activarAltas(crearMensual(mes, 'ENTIDAD DE PRUEBA'), seguidas);
assert.equal(resumenMensual(recuento(mesPrueba)).familias, 3);
assert.equal(resumenMensual(recuento(mesPrueba)).personas, 6);
assert.deepEqual(recuento(mesPrueba).edades, [0, 1, 1, 4]);
seguidas = seguidas.map(f => f.numero === 3 ? cambiarAlta(f, mesPrueba, false) : f);
for (const mes of [mesPrueba, siguiente]) {
  assert.equal(resumenMensual(recuento(mes)).familias, 2);
  assert.equal(resumenMensual(recuento(mes)).personas, 5);
}
assert.deepEqual(recuento(mesPrueba).edades, [0, 1, 1, 3]);
assert.equal(resumenTrimestral(seguidas, mesPrueba).personas, 6);
assert.equal(envases(10, 2, 1, 5), 4);
assert.equal(envases(10, 3, 1, 5), 6);
seguidas = seguidas.map(f => f.numero === 3 ? cambiarAlta(f, siguiente, true) : f);
assert.equal(resumenMensual(recuento(siguiente)).personas, 6);
assert.equal(resumenMensual(recuento(mesPrueba)).personas, 5);
await writeFile(new URL('familias-ficticias.xlsx', directorio), bytes);
console.log(`Listado ficticio generado para ${mesPrueba}, con reactivación en ${siguiente}: 3 familias, 6 personas. Importación, edades, continuidad, trimestre y reparto verificados.`);
