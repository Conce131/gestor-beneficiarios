import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coincideNumeroFamilia, analizarBusquedaListado, coincideBusquedaEstado } from '../src/busqueda.mjs';

test('Buscar familia 12 excluye 120 y 112', () => {
  assert.deepEqual([12, 120, 112].filter(n => coincideNumeroFamilia(n, '12')), [12]);
  assert.equal(coincideNumeroFamilia(120, '120'), true);
  assert.deepEqual([12, 120, 112].filter(n => coincideNumeroFamilia(n, '#12')), [12]);
});

test('El filtro vacío incluye todas y acepta espacios y ceros iniciales', () => {
  assert.equal(coincideNumeroFamilia(12, ''), true);
  assert.equal(coincideNumeroFamilia(12, ' 012 '), true);
  for (const consulta of ['12a', '1.2', '-12', '1e2', '#', '##12']) {
    assert.equal(coincideNumeroFamilia(12, consulta), false);
  }
});

test('la búsqueda única distingue #familia de nombres y documentos numéricos', () => {
  assert.deepEqual(analizarBusquedaListado(' #012 '), { numero: '#012', texto: '' });
  assert.deepEqual(analizarBusquedaListado(' 12345678 '), { numero: '', texto: '12345678' });
  assert.deepEqual(analizarBusquedaListado('Ana Pérez'), { numero: '', texto: 'Ana Pérez' });
  assert.deepEqual(analizarBusquedaListado('menores'), { numero: '', texto: 'menores' });
  assert.deepEqual(analizarBusquedaListado('#'), { numero: '', texto: '#' });
  assert.deepEqual(analizarBusquedaListado(''), { numero: '', texto: '' });
  const { numero } = analizarBusquedaListado('#12');
  assert.deepEqual([12, 120, 112].filter(n => coincideNumeroFamilia(n, numero)), [12]);
});

test('encuentra estados por palabras y admite mayúsculas, tildes y el separador del listado', () => {
  assert.equal(coincideBusquedaEstado('Próxima · Cita concertada', ' PROXIMA    cita '), true);
  assert.equal(coincideBusquedaEstado('Caducada · Cita concertada', 'cita concertada'), true);
  assert.equal(coincideBusquedaEstado('Sin completar', 'complet'), true);
  assert.equal(coincideBusquedaEstado('De baja', 'baja'), true);
  assert.equal(coincideBusquedaEstado('Fuera de recuento', 'fuera de plazo'), false);
  assert.equal(coincideBusquedaEstado('Caducada', 'ada'), false);
});
