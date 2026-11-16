import test from 'node:test';
import assert from 'node:assert/strict';
import { crearMensual, validarMensual, validarMensuales, resumenMensual, estadoMensual, familiasRevisionMensual, erroresRecuentoMensual, erroresExportacionMensual, mesValido } from '../src/mensual.mjs';
import { envases } from '../src/reparto.mjs';
import { activarAltas, iniciarSeguimiento } from '../src/actividad.mjs';

test('las casillas vacías suman cero y pueden generar el resumen si los totales coinciden', () => {
  const m = crearMensual('2026-10');
  assert.deepEqual(validarMensual(m), m);
  assert.equal(resumenMensual(m).personas, 0);
  assert.equal(resumenMensual(m).porEdad, 0);
  assert.equal(resumenMensual(m).coincide, true);
  assert.equal(resumenMensual(m).puedeRepartir, false);
  assert.deepEqual(erroresExportacionMensual(m), ['Escribe el nombre de la entidad.']);
  m.entidad = 'Entidad';
  assert.deepEqual(erroresExportacionMensual(m), []);
  m.tamanos.fill(0); m.edades.fill(0);
  assert.equal(resumenMensual(m).coincide, true);
  assert.equal(resumenMensual(m).puedeRepartir, false);
  assert.equal(estadoMensual(m).tipo, 'empty');
});

test('reparte según los recuentos mensuales y comprueba los tres grupos de edad conocida', () => {
  const m = crearMensual('2026-10', 'Entidad');
  m.tamanos.fill(0); m.tamanos[1] = 1; m.tamanos[2] = 1;
  m.edades = [0, 1, 2, 2];
  const r = resumenMensual(m);
  assert.equal(r.familias, 2); assert.equal(r.personas, 5); assert.equal(r.porEdad, 5);
  assert.equal(r.puedeRepartir, true);
  assert.equal(estadoMensual(m).tipo, 'ok');
  assert.equal(envases(10, 2, m.tamanos[1], r.personas), 4);
  assert.deepEqual(erroresExportacionMensual(m), []);
  m.edades[1] = 0;
  assert.equal(resumenMensual(m).diferencia, -1);
  assert.equal(resumenMensual(m).puedeRepartir, false);
  assert.equal(estadoMensual(m).tipo, 'error');
});

test('cada mes conserva cifras independientes; el nuevo conserva solo entidad y nombres de alimentos', () => {
  const octubre = crearMensual('2026-10', 'Entidad');
  octubre.tamanos[0] = 10;
  octubre.reparto = [{ nombre: 'Arroz', cantidad: 30 }];
  const noviembre = crearMensual('2026-11', octubre.entidad, octubre.reparto);
  assert.equal(noviembre.entidad, 'Entidad');
  assert.deepEqual(noviembre.reparto, [{ nombre: 'Arroz', cantidad: '' }]);
  assert.ok(noviembre.tamanos.every(n => n === ''));
  assert.ok(noviembre.edades.every(n => n === ''));
  const meses = validarMensuales({ '2026-10': octubre, '2026-11': noviembre });
  meses['2026-10'].tamanos[0] = 12;
  assert.equal(octubre.tamanos[0], 10);
  assert.equal(meses['2026-11'].tamanos[0], '');
});

test('rechaza recuentos negativos, decimales, textos, edades ausentes, meses incorrectos y alimentos inválidos', () => {
  for (const valor of [-1, 1.5, '3', null, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    const m = crearMensual('2026-10'); m.edades[0] = valor;
    assert.throws(() => validarMensual(m), /no es válido/);
  }
  const m = crearMensual('2026-10');
  assert.throws(() => validarMensual({ ...m, edades: [0, 1, 2] }));
  assert.throws(() => validarMensual({ ...m, reparto: [{ nombre: 'Arroz', cantidad: -2 }] }));
  assert.throws(() => validarMensuales({ '2026-11': m }), /no coincide/);
  for (const mes of ['', '2026-00', '2026-13', '2026-1', '2026-10-01', '0000-01', null]) assert.equal(mesValido(mes), false);
  assert.throws(() => crearMensual('2026-99'));
});

test('el estado mensual avisa de la entidad ausente aunque las cifras coincidan', () => {
  const datos = crearMensual('2026-10');
  datos.tamanos[0] = 1;
  datos.edades[3] = 1;
  assert.equal(resumenMensual(datos).puedeRepartir, true);
  assert.deepEqual(erroresRecuentoMensual(datos), []); // La entidad no afecta a las cantidades del reparto.
  assert.equal(estadoMensual(datos).tipo, 'error');
  assert.match(estadoMensual(datos).texto, /Escribe el nombre de la entidad/);
  assert.doesNotMatch(estadoMensual(datos).texto, /Ya puedes generar/);
});

test('el reparto explica el historial incompleto aunque el mes no tenga beneficiarios', () => {
  const datos = activarAltas(crearMensual('2026-10', 'Entidad'), []);
  datos.historialIncompleto = true;
  assert.equal(resumenMensual(datos).personas, 0);
  assert.equal(resumenMensual(datos).puedeRepartir, false);
  assert.equal(estadoMensual(datos).tipo, 'error');
  assert.match(erroresRecuentoMensual(datos).join(' '), /No hay historial suficiente/);
  assert.doesNotMatch(estadoMensual(datos).texto, /Ya puedes generar/);
});

test('el estado y el bloqueo del reparto explican nacimientos pendientes y familias de más de diez miembros', () => {
  const f = iniciarSeguimiento({ id: 'grande', numero: 12, personas: Array.from({ length: 11 }, (_, i) => ({
    id: `p${i}`, titular: i === 0, nombre: `Persona ${i}`, nacimiento: i ? '2000-01-01' : '', vigencia: '2027-01-01',
  })) }, '2026-10');
  const datos = activarAltas(crearMensual('2026-10', 'Entidad'), [f]);
  assert.equal(resumenMensual(datos).puedeRepartir, false);
  const errores = erroresRecuentoMensual(datos);
  assert.ok(errores.some(error => error.includes('fecha de nacimiento válida')));
  assert.ok(errores.some(error => error.includes('más de 10 miembros')));
  for (const error of errores) assert.ok(estadoMensual(datos).texto.includes(error));
});

test('los recuentos antiguos con menores sin edad requieren corrección', () => {
  const m = crearMensual('2026-10', 'Entidad');
  m.tamanos[0] = 1; m.edades = [1, 0, 0, 0];
  assert.ok(erroresExportacionMensual(m).some(e => e.includes('menores sin edad')));
  assert.equal(resumenMensual(m).puedeRepartir, false);
  assert.equal(validarMensual(m).edades[0], 1);
});

test('un menor sin nacimiento en las altas bloquea el mensual hasta corregirlo', () => {
  const crear = nacimiento => iniciarSeguimiento({ id: 'familia', numero: 1, personas: [
    { titular: true, nombre: 'Ana', nacimiento: '1980-01-01', vigencia: '2027-01-01' },
    { menor: true, nacimiento },
  ] }, '2026-10');
  const pendiente = activarAltas(crearMensual('2026-10', 'Entidad'), [crear('')]);
  assert.equal(resumenMensual(pendiente).personas, 2);
  assert.equal(resumenMensual(pendiente).puedeRepartir, false);
  assert.ok(erroresExportacionMensual(pendiente).some(e => e.includes('fecha de nacimiento')));
  const corregido = activarAltas(crearMensual('2026-10', 'Entidad'), [crear('2025-01-01')]);
  assert.deepEqual(corregido.edades, [0, 1, 0, 1]);
  assert.deepEqual(erroresExportacionMensual(corregido), []);
});

test('la revisión identifica las familias con errores del mensual y no incluye las correctas', () => {
  const atenciones = [
    { familiaId: 'correcta', numero: 1, fecha: '2026-10-31', personas: [{ nacimiento: '1980-01-01' }] },
    { familiaId: 'pendiente', numero: 2, fecha: '2026-10-31', personas: [{ nacimiento: '', menor: true }, { nacimiento: '' }] },
    { familiaId: 'grande', numero: 3, fecha: '2026-10-31', personas: Array.from({ length: 11 }, () => ({ nacimiento: '1980-01-01' })) },
  ];
  for (const datos of [{ recuentoDesdeAltas: true, altas: atenciones }, { recuentoDesdeAtenciones: true, atenciones }]) {
    assert.deepEqual(familiasRevisionMensual(datos).map(f => f.familiaId), ['pendiente', 'grande']);
  }
  assert.deepEqual(familiasRevisionMensual({ atenciones }), []);
});
