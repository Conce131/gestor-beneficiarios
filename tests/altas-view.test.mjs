import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { crearMensual } from '../src/mensual.mjs';
import { iniciarSeguimiento, cambiarAlta, activarAltas, guardarVersiones } from '../src/actividad.mjs';

test('el resumen y las filas usan los miembros del mes consultado aunque la ficha actual esté vacía', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const original = iniciarSeguimiento({ id: 'historica', numero: 1, personas: [{ titular: true, nombre: 'Ana', nacimiento: '1980-01-01', vigencia: '2027-01-01' }] }, '2026-07');
    const [actual] = guardarVersiones([original], [{ ...original, personas: [{ titular: true }] }], '2026-11');
    const datos = activarAltas(crearMensual('2026-10'), [actual]);
    assert.equal(datos.altas.length, 1);
    for (const modo of ['tabla', 'cuadricula']) {
      const html = paginaAltas(datos, [actual], '', '', { modo });
      assert.match(html, /<strong>1<\/strong><span>Familias incluidas de 1/);
      assert.match(html, /data-active-row="historica"/);
      assert.match(html, /Ana/);
    }
  } finally { await server.close(); }
});

test('las excluidas incluyen archivadas, omiten fichas vacías y distinguen familias sin historial', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const persona = { titular: true, nombre: 'Ana', nacimiento: '1980-01-01', vigencia: '2027-01-01' };
    const alta = iniciarSeguimiento({ id: 'alta', numero: 1, personas: [persona] }, '2026-07');
    const baja = cambiarAlta(iniciarSeguimiento({ id: 'archivada', numero: 2, personas: [persona] }, '2026-07'), '2026-08', false);
    const futura = iniciarSeguimiento({ id: 'futura', numero: 3, personas: [persona] }, '2027-01');
    const vacia = { id: 'vacia', numero: 4, personas: [{ titular: true }] };
    const familias = [alta, baja, futura, vacia];
    const datos = activarAltas(crearMensual('2026-10'), familias);
    for (const modo of ['tabla', 'cuadricula']) {
      const html = paginaAltas(datos, familias, '', 'excluidas', { modo });
      assert.match(html, /<strong>2<\/strong><span>Fuera del recuento mensual/);
      assert.match(html, /data-active-row="archivada"/);
      assert.match(html, /data-active-row="futura" data-status="desconocida"|data-active-row="futura"[^>]*data-status="desconocida"/);
      assert.doesNotMatch(html, /data-active-row="alta"|data-active-row="vacia"/);
      assert.doesNotMatch(paginaAltas(datos, familias, '', 'altas', { modo }), /data-active-row="futura"/);
      assert.doesNotMatch(paginaAltas(datos, familias, '', '', { modo }), /data-active-row="archivada"/);
      assert.match(paginaAltas(datos, familias, '', 'registradas', { modo }), /data-active-row="archivada"/);
    }
  } finally { await server.close(); }
});

test('la pantalla explica las altas al cierre, identifica las cifras manuales y escapa nombres', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const f = iniciarSeguimiento({ id: 'f-1', numero: 1, personas: [{ titular: true, nombre: '<img src=x>', nacimiento: '1980-01-01', vigencia: '2027-01-01' }] }, '2026-07');
    const baja = cambiarAlta(f, '2026-08', false);
    const datos = activarAltas(crearMensual('2026-08'), [baja]);
    const html = paginaAltas(datos, [baja]);
    assert.match(html, /31\/08\/2026/);
    assert.match(html, /siguiente mes/);
    assert.match(html, /No incluida/);
    assert.match(html, /De baja/);
    assert.match(html, /data-action="changeActiveFamily" data-id="f-1" data-next-active="true"/);
    assert.match(html, /Dar de alta a la familia 1 desde agosto de 2026/);
    assert.match(html, /&lt;img src=x&gt;/);
    assert.doesNotMatch(html, /<img src=x>|data-attendance-family|data-attendance-row-date/);
    assert.match(paginaAltas(crearMensual('2026-08'), [baja]), /Este mes utiliza cifras manuales/);
    const atenciones = { ...crearMensual('2026-08'), recuentoDesdeAtenciones: true, atenciones: [] };
    assert.match(paginaAltas(atenciones, [baja]), /Este mes cuenta las atenciones guardadas/);
    assert.match(paginaAltas(atenciones, [baja]), /Las altas y bajas no actualizan esas cifras/);
    assert.doesNotMatch(html, /criterio anterior|Usar recuento automático/);
    assert.doesNotMatch(paginaAltas(activarAltas(crearMensual('2026-10'), [baja]), [baja]), /&lt;img/);
    assert.doesNotMatch(paginaAltas(datos, [baja], '', 'incluidas'), /&lt;img/);
    const alta = paginaAltas(activarAltas(crearMensual('2026-08'), [f]), [f]);
    assert.match(alta, /data-action="changeActiveFamily" data-id="f-1" data-next-active="false"/);
    assert.match(alta, /Dar de baja a la familia 1 desde agosto de 2026/);
    const futura = iniciarSeguimiento({ id: 'f-futura', numero: 2, personas: f.personas }, '2026-09');
    const sinHistorial = paginaAltas(activarAltas(crearMensual('2026-08'), [futura]), [futura]);
    assert.match(sinHistorial, /Sin historial para este mes/);
    assert.doesNotMatch(sinHistorial, /data-action="changeActiveFamily"/);
  } finally { await server.close(); }
});

test('la cuadrícula muestra todas las coincidencias sin páginas y conserva acciones y criterios del mensual', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const familias = Array.from({ length: 125 }, (_, i) => iniciarSeguimiento({
      id: `f-${i + 1}`, numero: i + 1, personas: [{ id: `p-${i + 1}`, titular: true, nombre: `Titular ${i + 1}`, apellidos: 'Prueba', documento: `DOC${i + 1}`, nacimiento: '1980-01-01', vigencia: '2027-01-01' }],
    }, '2026-07'));
    familias[0] = cambiarAlta(familias[0], '2026-08', false);
    const datos = activarAltas(crearMensual('2026-08'), familias);
    const ids = html => [...html.matchAll(/data-active-row="f-(\d+)"/g)].map(m => Number(m[1]));
    const cuadricula = (consulta = '', filtro = '') => paginaAltas(datos, [...familias].reverse(), consulta, filtro, { modo: 'cuadricula' });
    const primera = cuadricula();
    assert.equal(ids(primera).length, 125);
    assert.deepEqual(ids(primera), Array.from({ length: 125 }, (_, i) => i + 1));
    assert.doesNotMatch(primera, /active-grid-pagination|activeGridPage|data-active-page/);
    assert.match(primera, /data-mode="cuadricula" aria-pressed="true"/);
    assert.match(primera, /data-action="changeActiveFamily" data-id="f-1" data-next-active="true"/);
    assert.match(primera, /data-action="changeActiveFamily" data-id="f-2" data-next-active="false"/);
    assert.match(primera, /data-action="activeFamily" data-id="f-1"/);
    assert.match(primera, /data-status="baja"/);
    assert.match(primera, /1 miembro/);
    // Búsqueda y filtros alcanzan cualquier familia de la colección completa.
    assert.deepEqual(ids(cuadricula('#125')), [125]);
    assert.deepEqual(ids(cuadricula('DOC125')), [125]);
    assert.deepEqual(ids(cuadricula('25')), [25, 125]);
    assert.deepEqual(ids(cuadricula('', 'excluidas')), [1]);
    assert.doesNotMatch(cuadricula('', 'incluidas'), /data-active-row="f-1"/);
    const vacia = cuadricula('inexistente');
    assert.deepEqual(ids(vacia), []);
    assert.match(vacia, /No hay coincidencias/);
    assert.doesNotMatch(vacia, /class="active-grid-pagination"/);
    // Ambas vistas contienen las mismas familias y conservan el recuento mensual.
    const lista = paginaAltas(datos, familias);
    assert.equal(ids(lista).length, 125);
    assert.deepEqual(ids(lista), ids(primera));
    assert.match(lista, /data-mode="tabla" aria-pressed="true"/);
    assert.deepEqual(datos.altas.length, 124);
  } finally { await server.close(); }
});

test('las tarjetas escapan texto y bloquean el cambio cuando no hay historial', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const familia = iniciarSeguimiento({ id: 'f-segura', numero: 7, personas: [{ titular: true, nombre: '<img src=x>', apellidos: '" onclick="alert(1)', documento: '<script>', nacimiento: '1980-01-01', vigencia: '2027-01-01' }] }, '2026-09');
    const datos = crearMensual('2026-08');
    const html = paginaAltas(datos, [familia], '', '', { modo: 'cuadricula' });
    assert.match(html, /data-status="desconocida"/);
    assert.match(html, /Sin historial para este mes/);
    assert.match(html, /&lt;img src=x&gt;/);
    assert.match(html, /&quot; onclick=&quot;/);
    assert.match(html, /&lt;script&gt;/);
    assert.doesNotMatch(html, /<img src=x>|<script>|data-action="changeActiveFamily"/);
    assert.match(html, /data-action="activeFamily" data-id="f-segura"/);
  } finally { await server.close(); }
});

test('pasar al recuento manual retira el aviso de bloqueo por falta de historial', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const datos = activarAltas(crearMensual('2026-10', 'Entidad'), []);
    datos.historialIncompleto = true;
    assert.match(paginaAltas(datos, []), /El Excel automático queda pendiente/);
    const manual = { ...datos, recuentoDesdeAltas: false };
    assert.doesNotMatch(paginaAltas(manual, []), /El Excel automático queda pendiente|No hay historial suficiente/);
  } finally { await server.close(); }
});


test('el mensual muestra la exclusión por cita ausente o fuera del margen en tabla y tarjetas', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const familias = ['', '2026-10-30', '2026-11-01', '2026-10-31'].map((proximaCita, i) => iniciarSeguimiento({
      id: `cita-${i}`, numero: i + 1, personas: [{ titular: true, nombre: 'Prueba', nacimiento: '1980-01-01', vigencia: '2026-08-02', proximaCita }],
    }, '2026-10'));
    const datos = activarAltas(crearMensual('2026-10'), familias);
    assert.equal(datos.altas.length, 1);
    for (const modo of ['tabla', 'cuadricula']) {
      const html = paginaAltas(datos, familias, '', 'altas-no-incluidas', { modo });
      assert.match(html, /Sin cita válida/);
      assert.match(html, /falta una próxima cita válida/);
      assert.match(html, /no puede superar los 90 días/);
      assert.doesNotMatch(html, /data-active-row="cita-3"/);
    }
  } finally { await server.close(); }
});

test('el contador y el aviso mensual permiten abrir las altas excluidas del mes', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const { paginaMensual } = await server.ssrLoadModule('/src/mensual-view.js');
    const crear = (id, numero, vigencia) => iniciarSeguimiento({ id, numero, personas: [
      { titular: true, nombre: 'Ana', nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia },
    ] }, '2026-10');
    const familias = [crear('fuera', 1, '2026-10-01'), crear('incluida', 2, '2027-01-01'), cambiarAlta(crear('baja', 3, '2026-10-01'), '2026-10', false)];
    const datos = activarAltas(crearMensual('2026-10', 'Entidad'), familias);
    const html = paginaAltas(datos, familias);
    assert.doesNotMatch(html, /data-action="reviewExcludedPendingFamilies"/);
    const acceso = vista => vista.match(/<button\b[^>]*data-action="openExcludedActiveListing"[^>]*>/)?.[0];
    assert.match(acceso(html), /disabled/);
    for (const filtro of ['', 'altas', 'bajas', 'incluidas', 'registradas']) {
      assert.match(acceso(paginaAltas(datos, familias, '', filtro)), /disabled/);
    }

    assert.match(html, /data-action="reviewExcludedActiveFamilies" data-warning="true"[^>]*><strong>1<\/strong>/);
    for (const modo of ['tabla', 'cuadricula']) {
      const filtrado = paginaAltas(datos, familias, '', 'altas-no-incluidas', { modo });
      assert.ok(acceso(filtrado));
      assert.doesNotMatch(acceso(filtrado), /disabled/);
      assert.match(acceso(filtrado), /octubre de 2026/);

      assert.match(filtrado, /data-active-row="fuera"/);
      assert.doesNotMatch(filtrado, /data-active-row="incluida"|data-active-row="baja"/);
    }
    assert.match(paginaMensual(datos, {}, familias), /1 familia de alta fuera del recuento/);
    assert.match(paginaMensual(datos, {}, familias), /data-action="reviewExcludedActiveFamilies"/);
    assert.doesNotMatch(paginaMensual(datos, {}, [familias[1]]), /data-action="reviewExcludedActiveFamilies"/);
    const manual = crearMensual('2026-10', 'Entidad');
    assert.match(paginaMensual(manual, {}, familias), /recuento independiente de las altas y bajas/);
  } finally { await server.close(); }
});
