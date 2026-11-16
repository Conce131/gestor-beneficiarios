import test from 'node:test';
import assert from 'node:assert/strict';
import { estado, descripcionEstado } from '../src/estado-familia.mjs';
import { erroresFamilia } from '../src/validacion.mjs';
import { editarPersona } from '../src/edicion-listado.mjs';

const hoy = new Date(2026, 9, 14, 12);
const titular = { id: 't', titular: true, nombre: 'Ana', apellidos: 'Prueba', documento: 'DOC', nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia: '2027-01-01' };
const familia = cambios => ({ personas: [{ ...titular, ...cambios }] });

test('Los documentos de adultos y las fechas compartidas son obligatorios', () => {
  for (const campo of ['documento', 'derivacion', 'vigencia']) {
    const f = familia({ [campo]: ' ' });
    assert.equal(estado(f, hoy)[0], 'incomplete');
    assert.ok(erroresFamilia(f, hoy).some(error => error.campo === campo));
  }
  const f = familia({});
  f.personas.push({ id: 'm', nombre: 'Luis', apellidos: 'Prueba', documento: '' });
  assert.equal(estado(f, hoy)[0], 'incomplete');
  f.personas[1].menor = true;
  assert.equal(estado(f, hoy)[0], 'incomplete'); // También necesita nacimiento si es menor.
  f.personas[1].nacimiento = '2020-01-01';
  assert.equal(estado(f, hoy)[0], 'ok');
});

test('La vigencia caducada distingue si tiene una próxima cita válida', () => {
  for (const proximaCita of ['', '2026-10-13', '2026-02-30']) {
    const f = familia({ vigencia: '2026-10-01', proximaCita });
    assert.equal(estado(f, hoy)[0], 'expired');
    assert.ok(erroresFamilia(f, hoy).some(error => error.campo === 'proximaCita'));
  }
  for (const proximaCita of ['2026-10-14', '2026-10-15']) {
    const f = familia({ vigencia: '2026-10-01', proximaCita });
    assert.deepEqual(estado(f, hoy), ['warn', 'Caducada · Cita concertada']);
    assert.match(descripcionEstado(f, hoy), /No requiere revisión por este motivo/);
    assert.deepEqual(erroresFamilia(f, hoy), []);
  }
});

test('Servicios sociales No utiliza la vigencia automática para el estado', () => {
  const f = familia({ serviciosSociales: false, derivacion: '2026-07-01', vigencia: '2027-01-01' });
  assert.deepEqual(estado(f, hoy), ['expired', 'Caducada']);
  assert.match(descripcionEstado(f, hoy), /continúa de alta.*puede contar en el mensual.*con una cita válida/);
  assert.deepEqual(estado(familia({ serviciosSociales: false, derivacion: '2026-10-01' }), hoy), ['ok', 'Correcta']);
  const antigua = familia({ serviciosSociales: false, derivacion: '2026-01-01' });
  assert.deepEqual(estado(antigua, hoy), ['expired', 'Fuera de recuento']);
  assert.match(descripcionEstado(antigua, hoy), /más de 90 días/);
});

test('Fuera de plazo identifica las citas no válidas y explica qué corregir', () => {
  for (const proximaCita of ['2026-10-13', '2026-02-30', '2027-01-01']) {
    const f = familia({ vigencia: '2026-10-01', proximaCita });
    assert.deepEqual(estado(f, hoy), ['expired', 'Fuera de plazo']);
    assert.match(descripcionEstado(f, hoy), /Corrige la cita/);
  }
});

test('Una cita no oculta documentos o fechas obligatorias que falten', () => {
  for (const campo of ['documento', 'derivacion']) {
    assert.equal(estado(familia({ vigencia: '2026-10-01', proximaCita: '2026-10-15', [campo]: '' }), hoy)[0], 'incomplete');
  }
});

test('Mantiene el aviso de 60 días y permite completar datos casilla a casilla', () => {
  assert.equal(estado(familia({ vigencia: '2026-12-13' }), hoy)[0], 'warn');
  assert.equal(estado(familia({ vigencia: '2026-12-14' }), hoy)[0], 'ok');
  assert.equal(estado(familia({ vigencia: '2026-10-14' }), hoy)[0], 'warn');
  const f = familia({ vigencia: '2026-10-01' });
  const editada = editarPersona(f, 't', 'nombre', 'Ana María', hoy);
  assert.equal(estado(editada, hoy)[0], 'expired');
  const completada = editarPersona(editada, 't', 'proximaCita', '2026-10-15', hoy);
  assert.deepEqual(estado(completada, hoy), ['warn', 'Caducada · Cita concertada']);
});

test('la vigencia próxima indica cita concertada solo con una cita válida del titular', () => {
  for (const vigencia of ['2026-10-14', '2026-11-01', '2026-12-13']) {
    const f = familia({ vigencia, proximaCita: '2026-10-14' });
    assert.deepEqual(estado(f, hoy), ['warn', 'Próxima · Cita concertada']);
    assert.match(descripcionEstado(f, hoy), /titular ya tiene una cita válida/);
    assert.equal(estado(f, new Date(2026, 9, 15))[1], 'Fuera de plazo');
  }
  assert.deepEqual(estado(familia({ vigencia: '2026-11-01', proximaCita: '' }), hoy), ['warn', 'Próxima']);
  assert.equal(estado(familia({ vigencia: '2026-11-01', proximaCita: '2026-10-15', documento: '' }), hoy)[1], 'Sin completar');
  assert.equal(estado({ ...familia({ vigencia: '2026-11-01', proximaCita: '2026-10-15' }), deAlta: false }, hoy)[1], 'De baja');
});

test('la cita concertada caducada respeta el día 90 y deja de aplicarse al pasar la cita o el plazo', () => {
  const f = familia({ vigencia: '2026-07-21', proximaCita: '2026-10-19' });
  assert.deepEqual(estado(f, new Date(2026, 9, 19)), ['warn', 'Caducada · Cita concertada']);
  assert.deepEqual(estado(f, new Date(2026, 9, 20)), ['expired', 'Fuera de recuento']);
  const pasada = familia({ vigencia: '2026-10-01', proximaCita: '2026-10-14' });
  assert.deepEqual(estado(pasada, new Date(2026, 9, 15)), ['expired', 'Fuera de plazo']);
});
