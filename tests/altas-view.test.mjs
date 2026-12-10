import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { crearMensual, resumenMensual, validarMensual } from '../src/mensual.mjs';
import { iniciarSeguimiento, cambiarAlta, activarAltas, guardarVersiones } from '../src/actividad.mjs';
import { cambiarOrigenRecuento, registrarAtencion } from '../src/atenciones.mjs';

test('las altas abiertas usan la ficha actual y omiten una ficha que ha quedado vacía', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const original = iniciarSeguimiento({ id: 'historica', numero: 1, personas: [{ titular: true, nombre: 'Ana', nacimiento: '1980-01-01', vigencia: '2027-01-01' }] }, '2026-07');
    const [actual] = guardarVersiones([original], [{ ...original, personas: [{ titular: true }] }], '2026-11');
    const datos = activarAltas(crearMensual('2026-10'), [actual]);
    assert.equal(datos.altas.length, 0);
    for (const modo of ['tabla', 'cuadricula']) {
      const html = paginaAltas(datos, [actual], '', '', { modo });
      assert.match(html, /class="monthly-total-tile"[^>]*data-filter="incluidas" aria-pressed="false"><span>Familias incluidas<\/span><strong>0<\/strong>/);
      assert.match(html, /data-filter="registradas" aria-pressed="false"><span>Total de familias<\/span><strong>0<\/strong>/);
      assert.doesNotMatch(html, /data-active-row="historica"/);
      assert.doesNotMatch(html, /Ana/);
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
      assert.match(html, /data-filter="excluidas" aria-pressed="true"><span>Fuera del mensual<\/span><strong>2<\/strong>/);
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
    const html = paginaAltas(datos, [baja], '', '', { meses: { [datos.mes]: datos } });
    assert.match(html, /class="monthly-totals active-counts"/);
    assert.match(html, /data-month-period/);
    assert.match(html, /data-month-history><option[^]*?<option value="2026-08" selected/);
    assert.match(html, /31\/08\/2026/);
    assert.match(html, /prever los alimentos de septiembre de 2026/);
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
    assert.match(primera, /data-action="activeFamily" data-id="f-1" aria-label="Ver familia 1 en el listado"/);
    assert.match(primera, /data-status="baja"/);
    assert.match(primera, /class="active-card-holder">Titular 1 Prueba<\/strong>/);
    assert.match(primera, /class="active-card-document"><span>Documento<\/span><span>DOC1<\/span>/);
    assert.match(primera, /class="active-card-members">1 miembro<\/span>/);
    assert.match(primera, /class="active-card-inclusion"[^>]*>De baja<\/span>/);
    assert.match(primera, /class="active-card-inclusion"[^>]*>Incluida<\/span>/);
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
    const resultados = paginaAltas(datos, familias, '#125', 'incluidas', { modo: 'cuadricula', soloResultados: true });
    assert.deepEqual(ids(resultados), [125]);
    assert.doesNotMatch(resultados, /data-active-search|active-counts|attendance-heading/);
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
    assert.match(html, /data-filter="bajas" aria-pressed="false"><span>De baja<\/span><strong>1<\/strong>/);
    assert.match(paginaAltas(datos, familias, '', 'bajas'), /data-filter="bajas" aria-pressed="true"/);
    const acceso = vista => vista.match(/<button\b[^>]*data-action="openExcludedActiveListing"[^>]*>/)?.[0];
    assert.match(acceso(html), /disabled/);
    for (const filtro of ['', 'altas', 'bajas', 'incluidas', 'registradas']) {
      assert.match(acceso(paginaAltas(datos, familias, '', filtro)), /disabled/);
    }

    assert.match(html, /data-action="reviewExcludedActiveFamilies" data-warning="true"[^>]*><span>Altas no incluidas<\/span><strong>1<\/strong>/);
    for (const modo of ['tabla', 'cuadricula']) {
      const filtrado = paginaAltas(datos, familias, '', 'altas-no-incluidas', { modo });
      assert.ok(acceso(filtrado));
      assert.doesNotMatch(acceso(filtrado), /disabled/);
      assert.match(acceso(filtrado), /octubre de 2026/);

      assert.match(filtrado, /data-active-row="fuera"/);
      assert.doesNotMatch(filtrado, /data-active-row="incluida"|data-active-row="baja"/);
    }
    assert.match(paginaMensual(datos, {}, familias), /1 familia de alta fuera del recuento/);
    assert.match(paginaMensual(datos, {}, familias), /data-action="openExcludedActiveListing" aria-describedby="monthlyExcludedNotice">.*Revisar en el listado/);
    assert.doesNotMatch(paginaMensual(datos, {}, [familias[1]]), /data-action="openExcludedActiveListing"/);
    const manual = crearMensual('2026-10', 'Entidad');
    assert.doesNotMatch(paginaMensual(manual, {}, familias), /familias? de alta fuera del recuento|data-action="openExcludedActiveListing"/);
  } finally { await server.close(); }
});

test('un mes conservado muestra las familias y miembros que figuran en su resumen', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const { paginaMensual } = await server.ssrLoadModule('/src/mensual-view.js');
    const { resumenInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const persona = { titular: true, nombre: 'Ana', nacimiento: '1980-01-01', vigencia: '2027-01-01' };
    const crear = (id, numero, personas) => iniciarSeguimiento({ id, numero, personas }, '2026-10');
    const incluida = crear('incluida', 1, [persona, { nombre: 'Miembro', nacimiento: '2023-01-01' }]);
    const caducada = crear('renovada', 2, [{ ...persona, vigencia: '2026-01-01' }]);
    const eliminada = crear('eliminada', 3, [{ ...persona, nombre: 'Titular conservado' }]);
    const datos = validarMensual({ ...activarAltas(crearMensual('2026-10', 'Entidad'), [incluida, caducada, eliminada]), cerrado: true });
    const [renovada] = guardarVersiones([caducada], [{ ...caducada, personas: [persona] }], '2026-11');
    const [baja] = guardarVersiones([incluida], [cambiarAlta({ ...incluida, personas: [persona] }, '2026-10', false)], '2026-11');
    const familias = [baja, renovada];

    assert.deepEqual([resumenMensual(datos).familias, resumenMensual(datos).personas], [2, 3]);
    assert.match(paginaMensual(datos, {}, familias), /<span>Familias<\/span><strong>2<\/strong>/);
    assert.equal(resumenInicio(familias, datos).altasNoIncluidas, 1);
    for (const modo of ['tabla', 'cuadricula']) {
      const incluidas = paginaAltas(datos, familias, '', 'incluidas', { modo });
      assert.match(incluidas, /<span>Familias incluidas<\/span><strong>2<\/strong>/);
      assert.match(incluidas, /data-active-row="incluida"[^>]+data-status="baja"[^>]*>/);
      assert.match(incluidas, /data-active-row="eliminada"/);
      assert.match(incluidas, /Titular conservado/);
      assert.doesNotMatch(incluidas, /data-id="eliminada"|data-active-row="renovada"/);
      assert.match(paginaAltas(datos, familias, '', 'altas-no-incluidas', { modo }), /data-active-row="renovada"/);
    }
    const tarjeta = paginaAltas(datos, familias, '#1', 'incluidas', { modo: 'cuadricula' });
    assert.match(tarjeta, /class="active-card-members">2 miembros<\/span>/);
  } finally { await server.close(); }
});

test('Altas y bajas respeta las atenciones guardadas y los totales manuales', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const crear = numero => iniciarSeguimiento({ id: `f-${numero}`, numero, personas: [
      { titular: true, nombre: 'Ana', nacimiento: '1980-01-01', vigencia: '2027-01-01' },
    ] }, '2026-10');
    const marcada = crear(1);
    const familias = [marcada, crear(2)];
    const mes = crearMensual('2026-10', 'Entidad');
    const atenciones = registrarAtencion(cambiarOrigenRecuento(mes, true), marcada, '2026-10-15');
    const html = paginaAltas(atenciones, familias, '', 'incluidas');
    assert.match(html, /<span>Familias incluidas<\/span><strong>1<\/strong>/);
    assert.match(html, /data-active-row="f-1"/);
    assert.doesNotMatch(html, /data-active-row="f-2"/);

    const manual = cambiarOrigenRecuento(atenciones, false);
    manual.tamanos[0] = 3;
    manual.edades[3] = 3;
    const manualHtml = paginaAltas(manual, familias, '', 'incluidas');
    assert.match(manualHtml, /<span>Familias en el resumen<\/span><strong>3<\/strong>/);
    assert.match(manualHtml, /data-active-row="f-1"[\s\S]*data-active-row="f-2"/);
    assert.doesNotMatch(manualHtml, /<th>Recuento<\/th>|data-included="(?:true|false)"|data-filter="incluidas"/);

    const grande = iniciarSeguimiento({ id: 'f-3', numero: 3, personas: [
      ...marcada.personas,
      ...Array.from({ length: 10 }, (_, i) => ({ nombre: `Miembro ${i}`, nacimiento: '1980-01-01' })),
    ] }, '2026-10');
    const automatico = activarAltas(mes, [marcada, grande]);
    const excluidas = paginaAltas(automatico, [marcada, grande], '', 'altas-no-incluidas');
    assert.match(excluidas, /<span>Familias incluidas<\/span><strong>1<\/strong>/);
    assert.match(excluidas, /data-active-row="f-3"/);
    assert.match(excluidas, /Fuera del modelo/);
    assert.equal(resumenMensual(automatico).puedeRepartir, false);
  } finally { await server.close(); }
});

test('la edición Reparto muestra el número después de la situación y permite buscarlo en ambas vistas', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const crear = (id, numero, documento) => iniciarSeguimiento({ id, numero, personas: [
      { titular: true, nombre: 'Ana', documento, nacimiento: '1980-01-01', vigencia: '2027-01-01' },
    ] }, '2026-10');
    const familias = [cambiarAlta(crear('con-reparto', 1, 'AA123456'), '2026-11', false), crear('sin-reparto', 104, 'BB123456')];
    const datos = activarAltas(crearMensual('2026-11'), familias);
    const numeroDeReparto = persona => persona.documento === 'AA123456' ? 104 : undefined;
    const opciones = { numeroDeReparto };
    const lista = paginaAltas(datos, familias, '', '', opciones);
    assert.match(lista, /<th>Situación al cierre<\/th><th[^>]*>N.º de reparto<\/th><th>Acciones<\/th>/);
    assert.match(lista, /data-active-row="con-reparto"[^>]+data-status="baja".*>104<\/td><td>/);
    assert.match(lista, /data-active-row="sin-reparto".*>—<\/td><td>/);
    assert.match(paginaAltas(datos, familias, '@999', '', opciones), /colspan="6"/);
    assert.match(paginaAltas(crearMensual('2026-11'), [], '', '', opciones), /colspan="5"/);
    assert.doesNotMatch(paginaAltas(datos, familias), /N.º de reparto|active-family-distribution/);

    for (const modo of ['tabla', 'cuadricula']) {
      const ver = consulta => paginaAltas(datos, familias, consulta, '', { ...opciones, modo, soloResultados: true });
      assert.match(ver('00104'), /data-active-row="con-reparto"/);
      assert.match(ver('104'), /data-active-row="sin-reparto"/);
      assert.match(ver('@104'), /data-active-row="con-reparto"/);
      assert.doesNotMatch(ver('@104'), /data-active-row="sin-reparto"/);
      assert.match(ver('#104'), /data-active-row="sin-reparto"/);
      assert.doesNotMatch(ver('#104'), /data-active-row="con-reparto"/);
      assert.doesNotMatch(ver('@10'), /data-active-row=/);
    }
    assert.match(paginaAltas(datos, familias, '@104', 'bajas', { ...opciones, modo: 'cuadricula' }), /Reparto <strong>104<\/strong>/);
  } finally { await server.close(); }
});
