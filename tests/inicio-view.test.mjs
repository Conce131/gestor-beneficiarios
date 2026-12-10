import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { DOMParser } from '@xmldom/xmldom';
import { crearMensual } from '../src/mensual.mjs';
import { iniciarSeguimiento, cambiarAlta, activarAltas } from '../src/actividad.mjs';

const familia = (id, numero, inicio = '2026-07') => iniciarSeguimiento({ id, numero, personas: [
  { id: `${id}-titular`, titular: true, nombre: `Titular ${numero}`, nacimiento: '1980-01-01', vigencia: '2027-01-01' },
  { id: `${id}-menor`, titular: false, menor: true },
  { id: `${id}-vacio`, titular: false, nombre: '' },
] }, inicio);

test('Inicio muestra enero como trimestre de trabajo y diciembre como cierre mensual', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const html = paginaInicio([], crearMensual('2026-12', 'Entidad'), [], [], { mesTrabajo: '2027-01' });
    assert.match(html, /data-action="openWorkingQuarter"/);
    assert.doesNotMatch(html, /<span>Trimestre de trabajo<\/span>/);
    assert.match(html, /<label for="home-month" class="visually-hidden">Mes de cierre<\/label>/);
    assert.match(html, /1\.º trimestre de 2027/);
    assert.match(html, /Mes de cierre: diciembre de 2026/);
    assert.match(html, /data-home-month/);
    assert.match(html, /value="grafico" data-home-movements checked/);
    assert.equal([...html.matchAll(/class="home-movement-ring" aria-hidden="true" data-empty/g)].length, 2);
    const enero = familia('enero', 1, '2027-01');
    const diciembre = cambiarAlta(familia('diciembre', 2, '2026-11'), '2026-12', false);
    const febrero = cambiarAlta(familia('febrero', 3, '2026-12'), '2027-02', false);
    const inicio = paginaInicio([enero, diciembre, febrero], crearMensual('2026-12', 'Entidad'), [], [], { mesTrabajo: '2027-01' });
    const secciones = [...new DOMParser().parseFromString(inicio, 'text/html').getElementsByTagName('section')];
    const recuento = titulo => {
      const seccion = secciones.find(s => s.getAttribute('aria-labelledby') === titulo);
      const etiquetas = [...seccion.getElementsByTagName('dt')].map(dt => dt.textContent);
      assert.deepEqual(etiquetas, ['Familias', 'Beneficiarios', 'Altas', 'Bajas']);
      const recuento = [...seccion.getElementsByTagName('dl')].find(dl => dl.getAttribute('class') === 'home-counts');
      const movimientos = [...seccion.getElementsByTagName('dl')].find(dl => dl.getAttribute('class') === 'home-movement-legend');
      assert.deepEqual([...recuento.getElementsByTagName('dt')].map(dt => dt.textContent), ['Familias', 'Beneficiarios']);
      assert.deepEqual([...movimientos.getElementsByTagName('dt')].map(dt => dt.textContent), ['Altas', 'Bajas']);
      const anillo = [...seccion.getElementsByTagName('div')].find(div => div.getAttribute('class') === 'home-movement-ring');
      assert.equal(anillo.getAttribute('style'), '--proporcion-altas:50%');
      assert.equal(anillo.getElementsByTagName('strong')[0].textContent, '2');
      return [...seccion.getElementsByTagName('dd')].map(dd => dd.textContent);
    };
    assert.deepEqual(recuento('homeMonthlyTitle'), ['0', '0', '1', '1']);
    assert.deepEqual(recuento('homeQuarterTitle'), ['2', '4', '1', '1']);
    assert.match(inicio, /data-view="resumen"[^>]*>Ver resumen trimestral/);
    const conCitas = paginaInicio([], crearMensual('2026-12', 'Entidad'), [], [], { citasProximas: 3 });
    assert.match(conCitas, /data-home-filter="upcomingAppointment"[^>]*>[\s\S]*?<span>Citas próximas<\/span><strong>3<\/strong>/);
    assert.match(conCitas, /Citas de hoy y los próximos 7 días/);
    assert.doesNotMatch(conCitas, /data-home-filter="(?:overdue|pastAppointment|incomplete|altas-no-incluidas)"/);
    assert.match(paginaInicio([], crearMensual('2026-12', 'Entidad'), [], [], { mostrarGrafico: false }), /value="cifras" data-home-movements checked/);

    assert.match(html, /class="month-picker"/);
  } finally { await server.close(); }
});

test('inicio separa registros, situación actual y recuento mensual sin contar filas vacías', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { resumenInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const alta = familia('alta', 1);
    const baja = cambiarAlta(familia('baja', 2), '2026-08', false);
    const futura = familia('futura', 3, '2026-11');
    const vacia = { id: 'vacia', numero: 4, personas: [{ titular: true, vigencia: '2027-01-01' }] };
    const familias = [alta, baja, futura, vacia];
    const mes = activarAltas(crearMensual('2026-10', 'Entidad'), familias);
    const original = structuredClone({ familias, mes });
    const pendientes = [{ tipo: 'datos', family: alta }, { tipo: 'cita', family: alta }];
    const duplicados = [{ people: [{ family: alta }, { family: baja }] }];
    const r = resumenInicio(familias, mes, pendientes, duplicados);
    assert.equal(r.familias, 3);
    assert.equal(r.beneficiarios, 6); // Incluye menores declarados; excluye las casillas vacías.
    assert.equal(r.altas, 1);
    assert.equal(r.bajas, 1); // Incluye una baja archivada del trimestre anterior.
    assert.equal(r.mensual.familias, 1);
    assert.equal(r.mensual.personas, 2);
    assert.equal(r.pendientes, 2); // Cada familia cuenta una sola vez.
    assert.equal(r.datosPendientes, 1);
    assert.equal(r.duplicados, 1);
    assert.deepEqual({ familias, mes }, original);
  } finally { await server.close(); }
});

test('inicio respeta las cifras manuales y muestra los problemas que impiden generar el mensual', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { resumenInicio, paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const mes = crearMensual('2026-10', 'Entidad');
    mes.tamanos[1] = 3;
    mes.edades[3] = 5;
    const r = resumenInicio([], mes);
    assert.equal(r.mensual.familias, 3);
    assert.equal(r.mensual.personas, 6);
    assert.equal(r.mensual.coincide, false);
    assert.ok(r.erroresMensual.some(e => e.includes('debe coincidir')));
    const html = paginaInicio([], mes, [], []);
    assert.match(html, /Por revisar/);
    assert.match(html, /Recuento manual guardado/);
    assert.match(html, /data-home-filter="nueva"/);
    assert.match(html, /data-view="mensual"/);
    assert.doesNotMatch(html, /data-view="reparto"/);
    assert.match(html, /octubre de 2026/);
    mes.edades[3] = 6;
    assert.doesNotMatch(paginaInicio([], mes, [], []), /Listo para generar Excel|Sin beneficiarios este mes/);
  } finally { await server.close(); }
});

test('inicio no indica que un mes automático está listo si hay historial incompleto', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const mes = activarAltas(crearMensual('2026-10', 'Entidad'), []);
    mes.historialIncompleto = true;
    const html = paginaInicio([], mes, [], []);
    assert.match(html, /Por revisar/);
    assert.match(html, /No hay historial suficiente/);
    assert.doesNotMatch(html, /Listo para generar Excel/);
  } finally { await server.close(); }
});

test('la cifra de familias por revisar abre el filtro del listado y el pie permite ver el listado completo', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const f = familia('pendiente', 1);
    const mes = crearMensual('2026-10', 'Entidad');
    const pendientes = [{ tipo: 'datos', family: f }, { tipo: 'datos', family: f }, { tipo: 'vigencia', family: f }];
    const documento = new DOMParser().parseFromString(paginaInicio([f], mes, pendientes, []), 'text/html');
    const botones = [...documento.getElementsByTagName('button')];
    const acceso = botones.find(boton => (boton.getAttribute('class') ?? '').split(' ').includes('home-main-value'));
    assert.equal(acceso.getAttribute('type'), 'button');
    assert.equal(acceso.getAttribute('data-action'), 'openHomeSection');
    assert.equal(acceso.getAttribute('data-view'), 'listado');
    assert.equal(acceso.getAttribute('data-home-filter'), 'pending');
    assert.match(acceso.textContent, /1Familia por revisar/);
    const completo = botones.find(boton => boton.textContent.includes('Ver listado completo'));
    assert.equal(completo.getAttribute('data-view'), 'listado');
    assert.ok(!completo.getAttribute('data-home-filter'));
    assert.match(documento.toString(), /data-home-filter="incomplete"[^>]*><span>Datos incompletos<\/span><strong>1<\/strong>/);
    const sinCoincidencias = paginaInicio([f], mes, [], [], { hoy: new Date(2026, 9, 1) });
    assert.doesNotMatch(sinCoincidencias, /data-home-filter="(?:pending|incomplete)"/);
    assert.match(sinCoincidencias, /Sin familias por revisar/);
  } finally { await server.close(); }
});

test('Inicio muestra todos los motivos de revisión mensual, incluidos entidad y descuadre', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const mes = crearMensual('2026-10');
    mes.tamanos[0] = 1;
    const html = paginaInicio([], mes, [], []);
    assert.match(html, /Escribe el nombre de la entidad/);
    assert.match(html, /debe coincidir con el total por edades/);
  } finally { await server.close(); }
});

test('los accesos a altas y bajas muestran la situación, incluidas bajas archivadas', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
    const { resumenInicio, paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const alta = familia('alta', 1);
    const caducada = familia('caducada', 2);
    caducada.seguimiento.versiones[0].personas[0].vigencia = '2025-01-01';
    const baja = cambiarAlta(familia('baja', 3), '2026-08', false);
    const futura = familia('futura', 4, '2026-11');
    const familias = [alta, caducada, baja, futura];
    const mes = activarAltas(crearMensual('2026-10', 'Entidad'), familias);
    const ids = html => [...html.matchAll(/data-active-row="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(ids(paginaAltas(mes, familias, '', 'altas')), ['alta', 'caducada']);
    assert.deepEqual(ids(paginaAltas(mes, familias, '', 'bajas')), ['baja']);
    assert.deepEqual(ids(paginaAltas(mes, familias, '', 'incluidas')), ['alta']);
    assert.deepEqual(ids(paginaAltas(mes, familias, '', 'altas-no-incluidas')), ['caducada']);
    assert.equal(resumenInicio(familias, mes).altasNoIncluidas, 1);
    const inicio = paginaInicio(familias, mes, [], []);
    assert.match(inicio, /1 familia de alta fuera del resumen mensual[\s\S]*data-home-filter="altas-no-incluidas"[\s\S]*Pendientes del listado/);
    assert.doesNotMatch(paginaAltas(mes, familias), /Edades por revisar|<span>Beneficiarios<\/span>/);
    assert.deepEqual(ids(paginaAltas(mes, familias, '', 'bajas', { modo: 'cuadricula' })), ['baja']);
  } finally { await server.close(); }
});


test('Inicio avisa de las renovaciones desde hoy con acceso al listado aunque el mensual sea otro', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const hoy = new Date(2026, 9, 30, 12);
    const f = familia('renovacion', 1);
    f.seguimiento.versiones[0].personas[0].vigencia = '2026-11-15';
    const mes = crearMensual('2026-12', 'Entidad');
    const html = paginaInicio([f], mes, [], [], { hoy, mesTrabajo: '2027-01' });
    const doc = new DOMParser().parseFromString(html, 'text/html');
    assert.match(html, /Vigencias sin cita en los próximos 30 días<\/span><strong>1<\/strong>/);
    const boton = [...doc.getElementsByTagName('button')].find(b => b.getAttribute('data-home-filter') === 'upcoming');
    assert.equal(boton.getAttribute('data-action'), 'openHomeSection');
    assert.equal(boton.getAttribute('data-view'), 'listado');
    const otra = { ...structuredClone(f), id: 'otra' };
    assert.match(paginaInicio([f, otra], mes, [], [], { hoy }), /Vigencias sin cita en los próximos 30 días<\/span><strong>2<\/strong>/);
    const conCita = structuredClone(otra);
    conCita.seguimiento.versiones[0].personas[0].proximaCita = '2026-11-10';
    assert.doesNotMatch(paginaInicio([conCita], mes, [], [], { hoy }), /data-home-filter="upcoming"/);
    assert.match(paginaInicio([f, conCita], mes, [], [], { hoy }), /Vigencias sin cita en los próximos 30 días<\/span><strong>1<\/strong>/);
    const baja = cambiarAlta(f, '2026-10', false);
    for (const familias of [[], [baja]]) {
      assert.doesNotMatch(paginaInicio(familias, mes, [], [], { hoy }), /data-home-filter="upcoming"/);
    }
  } finally { await server.close(); }
});

test('el aviso de Inicio comparte el acceso a las familias que impiden completar el mensual', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaInicio } = await server.ssrLoadModule('/src/inicio-view.js');
    const { paginaMensual } = await server.ssrLoadModule('/src/mensual-view.js');
    const f = familia('pendiente', 1);
    const mes = activarAltas(crearMensual('2026-10', 'Entidad'), [f]);
    for (const html of [paginaInicio([f], mes, [], []), paginaMensual(mes, {})]) {
      assert.match(html, /data-action="reviewMonthlyFamilies" aria-describedby="monthlyStatusNotice">.*Revisar en el listado/);
      assert.match(html, /class="monthly-status-details"><summary>Detalles<\/summary>/);
      assert.match(html, /fecha de nacimiento válida/);
    }
    // Las cifras manuales no permiten atribuir el descuadre a una familia.
    const manual = crearMensual('2026-10', 'Entidad');
    manual.tamanos[0] = 2; manual.edades[3] = 1;
    assert.doesNotMatch(paginaInicio([f], manual, [], []), /data-action="reviewMonthlyFamilies"/);
    const corregida = structuredClone(f);
    corregida.personas[1].nacimiento = '2025-01-01';
    // La instantánea de altas incorpora el nacimiento corregido.
    corregida.seguimiento.versiones[0].personas[1].nacimiento = '2025-01-01';
    const correcto = activarAltas(crearMensual('2026-10', 'Entidad'), [corregida]);
    assert.doesNotMatch(paginaInicio([corregida], correcto, [], []), /data-action="reviewMonthlyFamilies"/);
  } finally { await server.close(); }
});
