import test from 'node:test';
import assert from 'node:assert/strict';
import { asignarNumeroReparto, documentoReparto, numeroRepartoValido, registroReparto } from '../src/numeros-reparto.mjs';

test('normaliza el documento del titular y los ceros iniciales del número', () => {
  const registro = asignarNumeroReparto(registroReparto(), ' 00123456-a ', '00104');
  assert.equal(registro.porDocumento.get(documentoReparto('00123456 A')), 104);
  assert.equal(asignarNumeroReparto(registro, '00123456A', 104, 104), registro);
  assert.equal(numeroRepartoValido('1e2'), null);
  assert.throws(() => asignarNumeroReparto(registro, 'Sin documento', '2'), /Guarda primero/);
  assert.throws(() => asignarNumeroReparto(registro, '99999999Z', '0'), /entero mayor que cero/);
});

test('conserva las reservas después de corregir el número y recargar el registro', () => {
  const inicial = asignarNumeroReparto(registroReparto(), '00123456A', '104');
  const corregido = asignarNumeroReparto(inicial, '00123456A', '107', 104);
  const despues = registroReparto(JSON.parse(JSON.stringify(corregido.historial)));
  assert.equal(despues.porDocumento.get('00123456A'), 107);
  assert.throws(() => asignarNumeroReparto(despues, '88888888B', '104'), /reservado/);
  assert.throws(() => asignarNumeroReparto(despues, '88888888B', '107'), /reservado/);
  assert.equal(asignarNumeroReparto(despues, '00123456A', '104', 107).porDocumento.get('00123456A'), 104);
});

test('rechaza los cambios hechos sobre una asignación anterior y los registros inconsistentes', () => {
  const registro = asignarNumeroReparto(registroReparto(), '00123456A', '104');
  assert.throws(() => asignarNumeroReparto(registro, '00123456A', '107'), /ha cambiado/);
  assert.throws(() => registroReparto([...registro.historial, { documento: '88888888B', numero: 104 }]), /dañado/);
  assert.throws(() => registroReparto([{ documento: '00123456A', numero: null }]), /dañado/);
});
