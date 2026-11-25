import test from 'node:test';
import assert from 'node:assert/strict';
import { actualizarFichaUnica, iniciarSeguimiento, guardarVersiones, familiaEnMes, activarAltas, actualizarAltas, cambiarAlta, familiasRecuentoTrimestral } from '../src/actividad.mjs';
import { crearMensual, validarMensual } from '../src/mensual.mjs';
const base = () => iniciarSeguimiento({ id:'f', numero:3, personas:[{id:'p',titular:true,nombre:'Ana',nacimiento:'1980-01-01',vigencia:'2027-12-31'}] }, '2026-01');
test('la migración conserva las versiones y elige la más reciente una sola vez', () => {
 const f=base(); f.seguimiento.versiones.push({mes:'2026-03',numero:3,personas:[{...f.personas[0],nacimiento:''}]});
 const antes=structuredClone(f); const actual=actualizarFichaUnica(f);
 assert.equal(actual.fichaActual.personas[0].nacimiento,''); assert.equal(actual.revisarFichaMigrada,true);
 assert.deepEqual(actual.seguimiento,antes.seguimiento); assert.deepEqual(f,antes);
 assert.deepEqual(actualizarFichaUnica(actual),actual);
});
test('corregir un nacimiento en un mes anterior actualiza todas las consultas y el trimestral', () => {
 const original=actualizarFichaUnica(base());
 const copia=structuredClone(original); copia.personas[0].nacimiento='2000-01-01';
 const [guardada]=guardarVersiones([original],[copia],'2026-02');
 for(const mes of ['2026-01','2026-02','2026-12']) assert.equal(familiaEnMes(guardada,mes).personas[0].nacimiento,'2000-01-01');
 assert.equal(familiasRecuentoTrimestral([guardada],'2026-01')[0].personas[0].nacimiento,'2000-01-01');
 const baja=cambiarAlta(guardada,'2026-03',false);
 assert.equal(familiaEnMes(baja,'2026-02').deAlta,true); assert.equal(familiaEnMes(baja,'2026-03').deAlta,false);
});
test('un resumen conservado mantiene cifras al corregir la ficha y admite actualización explícita', () => {
 const f=actualizarFichaUnica(base());const abierto=activarAltas(crearMensual('2026-02','Entidad'),[f]);
 const cerrado=validarMensual({...abierto,cerrado:true});const antes=structuredClone(cerrado);
 const copia=structuredClone(f);copia.personas[0].nacimiento='2025-01-01';
 const [corregida]=guardarVersiones([f],[copia],'2026-02');
 assert.deepEqual(actualizarAltas(cerrado,[corregida]),antes);
 assert.deepEqual(validarMensual(cerrado),antes);
 const reabierto=actualizarAltas({...cerrado,cerrado:false},[corregida]);
 assert.equal(reabierto.edades[1],1);assert.equal(reabierto.edades[3],0);
});
