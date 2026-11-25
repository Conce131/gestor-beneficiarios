import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { crearMensual } from '../src/mensual.mjs';
import { registrarAtencion, cambiarOrigenRecuento } from '../src/atenciones.mjs';

test('las pantallas conservan atenciones históricas, escapan nombres y distinguen cifras automáticas de manuales', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAtenciones } = await server.ssrLoadModule('/src/atenciones-view.js');
    const { paginaMensual } = await server.ssrLoadModule('/src/mensual-view.js');
    const manual = crearMensual('2026-10', 'Entidad');
    const datos = registrarAtencion(cambiarOrigenRecuento(manual, true), {
      id: 'f-42', numero: 42, personas: [{ titular: true, nombre: '<img src=x onerror=alert(1)>', nacimiento: '' }],
    }, '2026-10-05');
    const html = paginaAtenciones(datos, { '2026-10': datos }, [], { fecha: '2026-10-22' });
    assert.match(html, /data-attendance-family="42" checked/);
    assert.match(html, /Conservada del listado anterior/);
    assert.match(html, /data-attendance-row-date="42"/);
    assert.match(html, /value="2026-10-05"/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(html, /<img src=x/);
    assert.match(html, /Revisa nacimiento/);
    assert.match(html, /data-clear-field aria-label="Limpiar búsqueda de familias"/);
    assert.doesNotMatch(html, /toggleAttendanceView/);
    assert.match(html, /attendance-page attendance-compact/);
    assert.match(html, /data-attendance-quick-status role="status"/);
    assert.doesNotMatch(html, /data-action="refreshAttendance"/);
    assert.match(paginaMensual(datos, {}), /data-month-count="tamanos:0"[^>]*readonly/);
    assert.match(paginaMensual(datos, {}), /Falta una fecha de nacimiento válida/);
    assert.doesNotMatch(paginaMensual(manual, {}), /readonly/);
    assert.match(paginaAtenciones(manual, {}, [], { fecha: '2026-10-22' }), /Contar desde las atenciones/);
  } finally { await server.close(); }
});

test('el resumen mensual muestra todos los bloqueos y solo indica listo cuando se resuelven', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { totalesMensuales } = await server.ssrLoadModule('/src/mensual-view.js');
    const datos = crearMensual('2026-10');
    datos.tamanos[0] = 1;
    const errores = totalesMensuales(datos);
    assert.match(errores, /data-check="error"/);
    assert.match(errores, /Escribe el nombre de la entidad/);
    assert.match(errores, /debe coincidir con el total por edades/);
    datos.edades[3] = 1;
    assert.match(totalesMensuales(datos), /data-check="error"/);
    datos.entidad = 'Entidad';
    assert.match(totalesMensuales(datos), /data-check="ok"/);
    assert.match(totalesMensuales(datos), /Listo para generar el Excel/);
  } finally { await server.close(); }
});
