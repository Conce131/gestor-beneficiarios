import test from 'node:test';
import assert from 'node:assert/strict';
import { editarPersona, eliminarMiembro, restaurarMiembro } from '../src/edicion-listado.mjs';
import { datosPendientesFamilia } from '../src/validacion.mjs';
import { tramoEdad } from '../src/edad.mjs';

const hoy = new Date('2026-10-07T12:00:00');
const familia = { id: 'f', numero: 42, personas: [
  { id: 'a', titular: true, nombre: 'Titular ficticio', apellidos: 'Prueba', documento: 'FICTICIO', nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia: '2027-01-01' },
  { id: 'b', titular: false, menor: true, nombre: '', apellidos: '', documento: '', nacimiento: '2020-01-01', derivacion: '2026-01-01', vigencia: '2027-01-01' },
] };

test('edita un dato y conserva la referencia y los datos originales', () => {
  const copia = editarPersona(familia, 'a', 'nombre', 'Otro nombre ficticio', hoy);
  assert.equal(copia.numero, 42);
  assert.equal(copia.personas[0].nombre, 'Otro nombre ficticio');
  assert.equal(familia.personas[0].nombre, 'Titular ficticio');
  assert.deepEqual(copia.personas[1], familia.personas[1]);
});

test('cambiar vigencia desde un miembro actualiza toda la familia', () => {
  const copia = editarPersona(familia, 'b', 'vigencia', '2028-02-01', hoy);
  assert.deepEqual(copia.personas.map(p => p.vigencia), ['2028-02-01', '2028-02-01']);
  assert.equal(familia.personas[0].vigencia, '2027-01-01');
});

test('guarda datos incompletos y mantiene la validación de fechas imposibles', () => {
  const incompleta = editarPersona(familia, 'a', 'documento', '', hoy);
  assert.equal(incompleta.personas[0].documento, '');
  assert.deepEqual(datosPendientesFamilia(incompleta, hoy)[0].campos, ['documento']);
  assert.equal(familia.personas[0].documento, 'FICTICIO');
  assert.throws(() => editarPersona(familia, 'a', 'nacimiento', '2026-02-30', hoy), /fecha válida/);
  assert.throws(() => editarPersona(familia, 'a', 'nacimiento', '2027-01-01', hoy), /futura/);
  const adulto = editarPersona(familia, 'b', 'nacimiento', '2000-01-01', hoy);
  assert.equal(adulto.personas[1].menor, false);
  assert.deepEqual(datosPendientesFamilia(adulto, hoy)[0].campos, ['nombre', 'apellidos', 'documento']);
  assert.throws(() => editarPersona(familia, 'a', 'numero', 1, hoy), /no se puede editar/);
  assert.equal(familia.numero, 42);
});

test('borrar un miembro conserva al titular y no permite borrarlo desde la fila', () => {
  const copia = eliminarMiembro(familia, 'b');
  assert.equal(copia.numero, 42);
  assert.deepEqual(copia.personas, [familia.personas[0]]);
  assert.equal(familia.personas.length, 2);
  assert.throws(() => eliminarMiembro(familia, 'a'), /titular/);
  assert.throws(() => eliminarMiembro(familia, 'inexistente'), /No se encontró/);
});

test('deshacer recupera solo el miembro y conserva las ediciones posteriores de la familia', () => {
  const sinMiembro = eliminarMiembro(familia, 'b');
  const editada = editarPersona(sinMiembro, 'a', 'nombre', 'Nombre actualizado', hoy);
  const recuperada = restaurarMiembro(editada, familia.personas[1], 1);
  assert.equal(recuperada.personas.length, 2);
  assert.equal(recuperada.personas[0].nombre, 'Nombre actualizado');
  assert.deepEqual(recuperada.personas[1], { ...familia.personas[1], serviciosSociales: true, serviciosSocialesConfigurado: true });
  assert.equal(editada.personas.length, 1);
  assert.throws(() => restaurarMiembro(recuperada, familia.personas[1], 1), /ya está/);
});

test('un identificador duplicado no permite borrar varias filas por accidente', () => {
  const duplicada = structuredClone(familia);
  duplicada.personas.push({ ...duplicada.personas[1] });
  assert.throws(() => eliminarMiembro(duplicada, 'b'), /duplicado/);
  assert.equal(duplicada.personas.length, 3);
});


test('la fecha activa menor automáticamente hasta el día anterior a cumplir 18', () => {
  const original = structuredClone(familia);
  original.personas[1].menor = false;
  const menor = editarPersona(original, 'b', 'nacimiento', '2008-10-08', hoy);
  assert.equal(menor.personas[1].menor, true);
  assert.equal(original.personas[1].menor, false);
  const adulto = editarPersona(menor, 'b', 'nacimiento', '2008-10-07', hoy);
  assert.equal(adulto.personas[1].menor, false);
  assert.throws(() => editarPersona(original, 'a', 'nacimiento', '2016-01-01', hoy), /titular debe tener 18 años o más/);
  assert.deepEqual(original.personas[0], familia.personas[0]);
});

test('confirmar un tramo conserva los meses anteriores y exige revisión al cambiar de trimestre', () => {
  const original = structuredClone(familia);
  original.personas[1].nacimiento = '';
  const lactante = editarPersona(original, 'b', 'tramosEdad', '0-2', hoy, '2026-10');
  const menor = editarPersona(lactante, 'b', 'tramosEdad', '3-17', new Date(2026, 10, 23), '2026-11');
  assert.equal(menor.personas[1].nacimiento, '');
  assert.deepEqual(menor.personas[1].tramosEdad[1], { mes: '2026-11', fecha: '2026-11-23', tramo: '3-17' });
  assert.equal(tramoEdad(menor.personas[1], '2026-10-31'), '0-2');
  assert.equal(tramoEdad(menor.personas[1], '2026-12-31'), '3-17');
  assert.equal(tramoEdad(menor.personas[1], '2027-01-01'), '');
  assert.deepEqual(datosPendientesFamilia(menor, hoy, { referenciaEdad: '2027-01-31' })[0].campos, ['nacimiento']);
  assert.throws(() => editarPersona(familia, 'b', 'tramosEdad', '0-2', hoy), /ya determina/);
  const sinFechaTitular = editarPersona(original, 'a', 'nacimiento', '', hoy);
  assert.throws(() => editarPersona(sinFechaTitular, 'a', 'tramosEdad', '0-2', hoy), /titular debe tener 18 años o más/);
  const adulto = editarPersona(sinFechaTitular, 'a', 'tramosEdad', '18+', hoy);
  assert.equal(tramoEdad(adulto.personas[0], '2026-10-31'), '18+');
  assert.equal(tramoEdad(adulto.personas[0], '2027-01-31'), '18+');
  const conocida = editarPersona(menor, 'b', 'nacimiento', '2025-05-01', hoy);
  assert.equal(tramoEdad(conocida.personas[1], '2026-12-31'), '0-2');
});

test('el titular solo admite una fecha de nacimiento adulta, incluida la fecha exacta de los 18 años', () => {
  assert.throws(() => editarPersona(familia, 'a', 'nacimiento', '2008-10-08', hoy), /18 años o más/);
  assert.equal(editarPersona(familia, 'a', 'nacimiento', '2008-10-07', hoy).personas[0].nacimiento, '2008-10-07');
  assert.throws(() => editarPersona(familia, 'a', 'menor', true, hoy), /titular no puede/);
  assert.equal(familia.personas[0].nacimiento, '1980-01-01');
});
