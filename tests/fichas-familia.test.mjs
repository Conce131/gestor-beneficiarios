import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { DOMParser } from '@xmldom/xmldom';
import { iniciarSeguimiento, cambiarAlta, activarAltas } from '../src/actividad.mjs';
import { agregarObservacion, editarObservacion } from '../src/observaciones-familia.mjs';

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
after(() => server.close());
const { selectorVistaListado, directorioPersonas, fichaFamilia, estadoDerivacion, actualizarEstadoDerivacion, botonFichaFamilia } = await server.ssrLoadModule('/src/fichas-familia.js');
const { actualizarIndicadoresFicha } = await server.ssrLoadModule('/src/indicador-ficha.js');
const { listCell } = await server.ssrLoadModule('/src/listado-campos.js');
const { herramientasListado } = await server.ssrLoadModule('/src/listado-herramientas.js');
const hoy = new Date(2026, 9, 29, 12);
const familia = { id: 'f1', numero: 12, deAlta: true, personas: [
  { id: 'p1', titular: true, nombre: 'Alba', apellidos: 'Ensayo', documento: 'PRUEBA', nacimiento: '1985-04-10', derivacion: '2026-10-01', vigencia: '2027-12-31', serviciosSociales: true },
  { id: 'p2', titular: false, menor: true, nombre: '', nacimiento: '2018-06-15', derivacion: '2026-10-01', vigencia: '2027-12-31' },
] };
const otra = { ...familia, id: 'f2', numero: 25, deAlta: false, personas: [{ ...familia.personas[0], id: 'p3', nombre: 'Carla' }] };
const documento = html => new DOMParser().parseFromString(`<html><body>${html}</body></html>`, 'text/html');
const elementos = (doc, tag, atributo) => [...doc.getElementsByTagName(tag)].filter(el => el.hasAttribute(atributo));

test('la edición de reparto ofrece el número del titular en su ficha y en el directorio', () => {
  const f = { ...familia, personas: [{ ...familia.personas[0], documento: '00123456A' }, familia.personas[1]] };
  const opciones = { hoy, numeroDeReparto: p => p.titular ? 104 : undefined };
  assert.match(directorioPersonas([f], '2026-10', opciones), /<td class="distribution-number" data-list-col="numeroReparto">104<\/td>/);
  assert.doesNotMatch(directorioPersonas([f], '2026-10', { hoy }), /N\.º de reparto/);
  const ficha = fichaFamilia(f, '2026-10', opciones);
  assert.match(ficha, /data-action="editDistributionNumber"[^>]*>104<\/button>/);
  assert.match(ficha, /<dt>Documento del titular<\/dt><dd data-record-holder-document>00123456A<\/dd>/);
  assert.doesNotMatch(fichaFamilia(f, '2026-10', { hoy }), /data-record-holder-document/);
  const historica = fichaFamilia(f, '2026-10', { ...opciones, soloLectura: true });
  assert.match(historica, /class="distribution-number"[^>]*>104<\/span>/);
  assert.doesNotMatch(historica, /data-action="editDistributionNumber"/);
});

test('la cabecera permite dar de baja y de alta desde un botón visible', () => {
  for (const [f, etiqueta] of [[familia, 'Dar de baja'], [otra, 'Dar de alta']]) {
    const doc = documento(fichaFamilia(f, '2026-10', { hoy }));
    const boton = elementos(doc, 'button', 'data-next-active')[0];
    assert.equal(boton.parentNode.getAttribute('class'), 'family-detail-actions');
    assert.equal(boton.textContent, etiqueta);
    assert.equal(boton.getAttribute('data-next-active'), String(f.deAlta === false));
    assert.match(boton.getAttribute('title'), /desde octubre de 2026/);
  }
});

test('el selector ofrece dos vistas y marca la activa', () => {
  for (const modo of ['tabla', 'ficha']) {
    const botones = elementos(documento(selectorVistaListado(modo)), 'button', 'data-mode');
    assert.equal(botones.length, 2);
    assert.deepEqual(botones.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.getAttribute('data-mode')), [modo]);
    assert.ok(botones.every(b => b.getAttribute('data-action') === 'listView'));
  }
});

test('la barra muestra las acciones seguidas y conserva la búsqueda y los filtros', () => {
  const doc = documento(herramientasListado({ trimestre: '4.º trimestre 2026', mes: '2026-11', numero: 3, consulta: '#12', bajasAnteriores: 2 }));
  const busquedas = elementos(doc, 'input', 'data-search');
  assert.equal(busquedas.length, 1);
  assert.equal(busquedas[0].getAttribute('value'), '#12');
  assert.equal(doc.getElementById('familyNumber'), null);
  const botones = elementos(doc, 'button', 'data-action');
  assert.equal(botones.filter(b => b.getAttribute('class').split(' ').includes('primary')).length, 1);
  const menu = [...doc.getElementsByTagName('details')].find(d => d.getAttribute('class') === 'action-menu');
  assert.equal(menu, undefined);
  const acciones = [...doc.getElementsByTagName('div')].find(d => d.getAttribute('class') === 'list-workspace-action-buttons');
  assert.deepEqual(elementos(acciones, 'button', 'data-action').map(b => b.getAttribute('data-action')), ['newFamily', 'exportExcel', 'printListado', 'reviewQuarterCleanup']);
  assert.ok([...acciones.getElementsByTagName('details')].some(d => d.getAttribute('class') === 'status-legend'));
  const filtros = elementos(doc, 'button', 'data-quick-filter').map(b => b.getAttribute('data-quick-filter'));
  assert.ok(filtros.includes('altas-no-incluidas'));
  assert.ok(filtros.includes('upcomingAppointment'));
  assert.equal(elementos(doc, 'input', 'data-show-archived').length, 1);
  assert.ok(doc.getElementById('pendingActions'));
});

test('la barra en consulta impide añadir familias y conserva los filtros elegidos', () => {
  const doc = documento(herramientasListado({ trimestre: '3.º trimestre 2026', mes: '2026-09', numero: 3, soloLectura: true, verArchivadas: true, ocultarBajas: true }));
  const botones = elementos(doc, 'button', 'data-action');
  assert.ok(botones.find(b => b.getAttribute('data-action') === 'newFamily').hasAttribute('disabled'));
  assert.ok(botones.find(b => b.getAttribute('data-action') === 'activateWorkingQuarter'));
  assert.ok(elementos(doc, 'input', 'data-show-archived')[0].hasAttribute('checked'));
  assert.equal(botones.find(b => b.getAttribute('data-action') === 'toggleInactiveMode').getAttribute('aria-pressed'), 'true');
  assert.ok(!botones.find(b => b.getAttribute('data-action') === 'exportExcel').hasAttribute('disabled'));
});

test('el acceso desde la tabla abre la ficha de la familia y conserva la persona de referencia', () => {
  const doc = documento(botonFichaFamilia(familia, familia.personas[0]));
  const boton = doc.getElementsByTagName('button')[0];
  assert.equal(boton.getAttribute('data-action'), 'openFamilyRecord');
  assert.equal(boton.getAttribute('data-id'), familia.id);
  assert.equal(boton.getAttribute('data-person-id'), familia.personas[0].id);
  assert.match(boton.getAttribute('aria-label'), /ficha y observaciones/);
  assert.equal(boton.hasAttribute('disabled'), false);
});

test('el indicador resume datos existentes y cuenta los adjuntos de la derivación consultada', () => {
  const f = { ...familia, observaciones: [
    { tipo: 'telefono', valor: '600 000 000' },
    { tipo: 'observacion', etiqueta: 'Etiqueta sin contenido', valor: '   ' },
    { tipo: 'fecha', valor: '2026-10-25' }
  ] };
  const markup = documento(botonFichaFamilia(f, f.personas[0], { soloLectura: true }));
  const acceso = markup.getElementsByTagName('button')[0];
  assert.equal(acceso.getAttribute('data-ficha-notas'), 'teléfono,fecha anotada');
  assert.equal(acceso.getAttribute('data-ficha-derivacion'), '2026-10-01');
  assert.doesNotMatch(acceso.toString(), /600 000 000|Etiqueta sin contenido/);
  const boton = {
    dataset: { id: f.id, fichaAccion: 'Ver ficha', fichaNotas: 'teléfono,fecha anotada', fichaDerivacion: '2026-10-01' },
    setAttribute: (atributo, valor) => acceso.setAttribute(atributo, valor),
    removeAttribute: atributo => acceso.removeAttribute(atributo)
  };
  const adjuntos = new Map([[f.id, { total: 3, porFecha: { '2026-10-01': 1, '2026-09-01': 2 } }]]);
  const contenedor = { querySelectorAll: () => [boton] };
  actualizarIndicadoresFicha(contenedor, adjuntos);
  assert.equal(boton.dataset.fichaResumen, 'Teléfono, fecha anotada y 1 archivo adjunto');
  assert.match(acceso.getAttribute('aria-label'), /1 archivo adjunto/);
  delete boton.dataset.fichaDerivacion;
  actualizarIndicadoresFicha(contenedor, adjuntos);
  assert.match(boton.dataset.fichaResumen, /3 archivos adjuntos/);
  boton.dataset.fichaSinHistorial = 'true';
  boton.dataset.fichaNotas = '';
  actualizarIndicadoresFicha(contenedor, adjuntos);
  assert.equal(boton.dataset.fichaResumen, undefined);
  assert.equal(acceso.getAttribute('aria-label'), 'Ver ficha');
});

test('las observaciones anteriores se muestran en una entrada compacta, escapada y consultable', () => {
  const notas = 'Teléfono: 600 123 456\nCita: 06/11, 10:30\n</textarea><script>alert(1)</script>';
  const conNotas = { ...familia, observaciones: notas };
  for (const soloLectura of [false, true]) {
    const doc = documento(fichaFamilia(conNotas, '2026-10', { hoy, soloLectura }));
    const campos = elementos(doc, 'textarea', 'data-family-notes');
    assert.equal(campos.length, 1);
    const campo = campos[0];
    assert.equal(campo.textContent, notas);
    assert.equal(campo.getAttribute('data-family-id'), familia.id);
    assert.equal(campo.hasAttribute('disabled'), soloLectura);
    assert.equal(doc.getElementsByTagName('script').length, 0);
    assert.equal(campo.getAttribute('rows'), '2');
    assert.equal(elementos(doc, 'div', 'data-family-notes-print')[0].textContent, `Observación: ${notas}`);
    assert.ok(doc.getElementById(campo.getAttribute('aria-describedby')));
  }
  const doc = documento(fichaFamilia(familia, '2026-10', { hoy }));
  assert.equal(elementos(doc, 'textarea', 'data-family-notes').length, 0);
  assert.equal(elementos(doc, 'button', 'data-note-type').length, 3);
});

test('la ficha ofrece los tres tipos de campo, varios teléfonos y fecha con hora opcional', () => {
  let f = agregarObservacion(familia, 'telefono', 't1');
  f = agregarObservacion(f, 'telefono', 't2');
  f = agregarObservacion(f, 'observacion', 'o1');
  f = agregarObservacion(f, 'fecha', 'd1');
  f = editarObservacion(f, 't1', 'valor', '+34 600123456');
  f = editarObservacion(f, 't1', 'contacto', 'persona:p1');
  f = editarObservacion(f, 't2', 'contacto', 'otro');
  f = editarObservacion(f, 't2', 'nombreContacto', 'Carmen, vecina');
  f = editarObservacion(f, 'd1', 'valor', '2026-11-05');
  f = editarObservacion(f, 'd1', 'hora', '10:30');
  for (const soloLectura of [false, true]) {
    const doc = documento(fichaFamilia(f, '2026-10', { hoy, soloLectura }));
    const botones = elementos(doc, 'button', 'data-action');
    const altas = botones.filter(b => b.getAttribute('data-action') === 'addFamilyNote');
    assert.deepEqual(altas.map(b => b.getAttribute('data-note-type')), ['telefono', 'observacion', 'fecha']);
    assert.equal(botones.filter(b => b.getAttribute('data-action') === 'removeFamilyNote').length, 4);
    const contactos = elementos(doc, 'select', 'data-family-notes');
    const campos = [...elementos(doc, 'input', 'data-family-notes'), ...elementos(doc, 'textarea', 'data-family-notes'), ...contactos];
    assert.equal(campos.length, 13);
    const valorSeleccionado = select => elementos(select, 'option', 'selected')[0].getAttribute('value');
    assert.deepEqual(contactos.map(valorSeleccionado), ['persona:p1', 'otro']);
    const nombresLibres = campos.filter(c => c.getAttribute('data-note-field') === 'nombreContacto');
    assert.ok(nombresLibres[0].parentNode.hasAttribute('hidden'));
    assert.ok(!nombresLibres[1].parentNode.hasAttribute('hidden'));
    assert.equal(nombresLibres[1].getAttribute('value'), 'Carmen, vecina');
    assert.deepEqual(campos.filter(c => c.getAttribute('type') === 'tel').map(c => c.getAttribute('data-note-id')), ['t1', 't2']);
    assert.equal(campos.find(c => c.getAttribute('type') === 'date').getAttribute('value'), '2026-11-05');
    const hora = campos.find(c => c.getAttribute('type') === 'time');
    assert.equal(hora.getAttribute('data-note-id'), 'd1');
    assert.equal(hora.getAttribute('data-note-field'), 'hora');
    assert.equal(hora.getAttribute('value'), '10:30');
    assert.ok(campos.every(c => c.hasAttribute('disabled') === soloLectura));
    assert.ok(botones.filter(b => ['addFamilyNote', 'removeFamilyNote'].includes(b.getAttribute('data-action'))).every(b => b.hasAttribute('disabled') === soloLectura));
    assert.ok(campos.every(c => [...doc.getElementsByTagName('label')].some(l => l.getAttribute('for') === c.getAttribute('id'))));
    assert.equal(new Set(campos.map(c => c.getAttribute('id'))).size, campos.length);
    assert.match(elementos(doc, 'div', 'data-family-notes-print')[0].textContent, /N.º de teléfono \(Alba Ensayo\): \+34 600123456/);
    assert.match(elementos(doc, 'div', 'data-family-notes-print')[0].textContent, /Fecha: 05\/11\/2026 · 10:30/);
  }
});

test('la ficha muestra el requisito del documento después de la casilla', () => {
  const doc = documento(fichaFamilia(familia, '2026-10', { hoy }));
  const campos = elementos(doc, 'input', 'data-list-field').filter(el => el.getAttribute('data-list-field') === 'documento');
  assert.equal(campos.length, 2);
  for (const [indice, campo] of campos.entries()) {
    const hijos = [...campo.parentNode.childNodes].filter(el => el.nodeType === 1);
    const ayuda = hijos[hijos.indexOf(campo) + 1];
    assert.equal(hijos[0].textContent, 'Documento');
    assert.equal(ayuda.textContent, indice === 0 ? '(obligatorio)' : '(opcional)');
    assert.ok(campo.getAttribute('aria-describedby').split(' ').includes(ayuda.getAttribute('id')));
  }
});

test('el directorio muestra una fila por titular y el número de miembros', () => {
  const originales = structuredClone([familia, otra]);
  const doc = documento(directorioPersonas(originales, '2026-10', { hoy }));
  assert.equal(doc.getElementsByTagName('input').length, 0);
  const filas = elementos(doc, 'tr', 'data-directory-person');
  assert.equal(filas.length, 2);
  assert.deepEqual(filas.map(fila => [fila.getAttribute('data-id'), fila.getAttribute('data-person-id')]), [['f1', 'p1'], ['f2', 'p3']]);
  assert.ok(filas.every(fila => fila.getAttribute('data-action') === 'openFamilyRecord'));
  const celdas = elementos(filas[0], 'td', 'data-list-col');
  assert.equal(celdas.find(td => td.getAttribute('data-list-col') === 'miembros').getAttribute('aria-label'), '2 miembros');
  assert.equal(celdas.find(td => td.getAttribute('data-list-col') === 'nombre').getElementsByTagName('small')[0].textContent, 'PRUEBA');
  const botones = elementos(doc, 'button', 'data-person-id');
  assert.equal(botones.length, 2);
  assert.ok(botones.every(b => b.textContent.includes('Ver ficha')));
  assert.deepEqual(originales, [familia, otra]);
});

test('la pantalla de ficha muestra una sola familia, datos comunes una vez y señala a la persona elegida', () => {
  const doc = documento(fichaFamilia(familia, '2026-10', { hoy, personaSeleccionada: 'p2' }));
  assert.equal(elementos(doc, 'section', 'data-record-family').length, 1);
  assert.equal(elementos(doc, 'input', 'data-list-field').length, 11);
  assert.ok(elementos(doc, 'input', 'data-list-field').every(el => el.getAttribute('data-family-id') === 'f1'));
  assert.equal(elementos(doc, 'input', 'data-list-origin').length, 1);
  assert.equal(elementos(doc, 'input', 'data-list-minor').length, 0);
  assert.equal(elementos(doc, 'select', 'data-list-tramo').length, 0);
  assert.equal(elementos(doc, 'input', 'data-list-field').filter(el => el.getAttribute('data-list-field') === 'derivacion').length, 1);
  assert.deepEqual(elementos(doc, 'tr', 'data-record-person-card').filter(el => el.getAttribute('data-selected-person') === 'true').map(el => el.getAttribute('data-row-person')), ['p2']);
  assert.match(doc.documentElement.textContent, /Debe tener 18 años o más/);
  assert.match(doc.documentElement.textContent, /Persona seleccionada/);
  assert.equal(elementos(doc, 'button', 'data-action').filter(el => el.getAttribute('data-action') === 'backToDirectory').length, 2);
  const desdeListado = documento(fichaFamilia(familia, '2026-10', { hoy, personaSeleccionada: 'p1' }));
  assert.doesNotMatch(desdeListado.documentElement.textContent, /Persona seleccionada/);
  assert.ok(elementos(desdeListado, 'tr', 'data-record-person-card').every(el => el.getAttribute('data-selected-person') === 'false'));
});

test('los tramos se eligen en Edad cuando falta Nacimiento, con solo el tramo adulto en el titular', () => {
  const sinFechas = structuredClone(familia);
  for (const p of sinFechas.personas) p.nacimiento = '';
  sinFechas.personas[1].tramosEdad = [{ tramo: '0-2', mes: '2026-10', fecha: '2026-10-23' }];
  const doc = documento(fichaFamilia(sinFechas, '2026-10', { hoy }));
  const [titular, miembro] = elementos(doc, 'select', 'data-list-tramo');
  assert.match(miembro.parentNode.getAttribute('class'), /age-cell/);
  assert.deepEqual([...titular.getElementsByTagName('option')].map(el => el.getAttribute('value')), ['', '18+']);
  const opciones = [...miembro.getElementsByTagName('option')];
  assert.deepEqual(opciones.map(el => el.getAttribute('value')), ['', '0-2', '3-17', '18+']);
  assert.equal(opciones.find(el => el.hasAttribute('selected')).getAttribute('value'), '0-2');
  const historica = documento(fichaFamilia(sinFechas, '2026-10', { hoy, soloLectura: true }));
  assert.equal(elementos(historica, 'select', 'data-list-tramo').length, 0);
  assert.match(historica.documentElement.textContent, /0–2 años/);
});

test('tabla y ficha editan los mismos campos y valores con etiquetas accesibles', () => {
  for (const campo of ['nombre', 'documento', 'nacimiento', 'vigencia', 'proximaCita']) {
    const tabla = documento(`<table><tbody><tr>${listCell(familia, familia.personas[0], campo, [], { hoy })}</tr></tbody></table>`);
    const ficha = documento(`<table><tbody><tr>${listCell(familia, familia.personas[0], campo, [], { hoy, ficha: true })}</tr></tbody></table>`);
    const t = elementos(tabla, 'input', 'data-list-field')[0];
    const f = elementos(ficha, 'input', 'data-list-field')[0];
    for (const atributo of ['data-list-field', 'data-family-id', 'data-person-id', 'value']) assert.equal(t.getAttribute(atributo), f.getAttribute(atributo));
    assert.ok([...ficha.getElementsByTagName('label')].some(label => label.getAttribute('for') === f.getAttribute('id')));
    const descripciones = f.getAttribute('aria-describedby').split(' ');
    assert.ok(descripciones.every(id => ficha.getElementById(id)));
  }
});

test('tabla y ficha destacan nacimiento vacío de menores y cita pendiente antes de vencer este mes', () => {
  const f = structuredClone(familia);
  f.personas[0].vigencia = '2026-10-31';
  f.personas[0].proximaCita = '';
  f.personas[1].nacimiento = '';
  for (const ficha of [false, true]) {
    for (const [persona, campo] of [[f.personas[0], 'proximaCita'], [f.personas[1], 'nacimiento']]) {
      const doc = documento(`<table><tr>${listCell(f, persona, campo, [], { hoy, ficha })}</tr></table>`);
      const celda = doc.getElementsByTagName('td')[0];
      assert.match(celda.getAttribute('class'), /cell-missing/);
      assert.match(celda.getAttribute('title'), campo === 'nacimiento' ? /fecha de nacimiento/ : /vence este mes/);
    }
    f.personas[0].proximaCita = '2026-10-30';
    const conCita = documento(`<table><tr>${listCell(f, f.personas[0], 'proximaCita', [], { hoy, ficha })}</tr></table>`);
    assert.doesNotMatch(conCita.getElementsByTagName('td')[0].getAttribute('class'), /cell-missing/);
    f.personas[0].proximaCita = '';
  }
});

test('la consulta histórica desactiva ediciones y acciones, conservando la navegación', () => {
  const doc = documento(fichaFamilia(familia, '2026-10', { hoy, soloLectura: true }));
  assert.ok([...doc.getElementsByTagName('input')].every(el => el.hasAttribute('disabled')));
  const botones = elementos(doc, 'button', 'data-action');
  assert.ok(botones.filter(b => !['backToDirectory', 'printListado'].includes(b.getAttribute('data-action'))).every(b => b.hasAttribute('disabled')));
  assert.ok(botones.filter(b => ['backToDirectory', 'printListado'].includes(b.getAttribute('data-action'))).every(b => !b.hasAttribute('disabled')));
});

test('una ficha sin historial no presenta los datos de referencia como un alta correcta', () => {
  const doc = documento(fichaFamilia(familia, '2026-07', { hoy, soloLectura: true, sinHistorial: true }));
  assert.equal(elementos(doc, 'section', 'data-referral-state')[0].getAttribute('data-referral-state'), 'unknown');
  assert.equal(elementos(doc, 'span', 'data-referral-label')[0].textContent, 'Sin historial');
  const situacion = elementos(doc, 'span', 'data-unknown').find(el => el.getAttribute('class') === 'record-situation');
  assert.equal(situacion.getAttribute('data-active'), 'false');
  assert.equal(situacion.getAttribute('data-unknown'), 'true');
});

test('actualizar el estado de una baja conserva el mes efectivo en la descripción', () => {
  const campos = new Map();
  const bloque = { dataset: {}, querySelector(selector) {
    if (!campos.has(selector)) campos.set(selector, { toggleAttribute() {} });
    return campos.get(selector);
  } };
  const archivos = { dataset: {} };
  actualizarEstadoDerivacion({ querySelector: selector => selector === '[data-referral-state]' ? bloque : archivos }, { ...familia, deAlta: false, mesBaja: '2026-08' }, hoy);
  assert.equal(bloque.dataset.referralState, 'inactive');
  assert.equal(campos.get('[data-referral-label]').textContent, 'De baja');
  assert.match(campos.get('[data-referral-description]').textContent, /Baja desde agosto de 2026/);
  assert.equal(campos.get('[data-referral-fact="derivacion"]').textContent, '01/10/2026');
  assert.equal(campos.get('[data-referral-fact="cita"]').textContent, 'Sin cita registrada');
  assert.equal(archivos.dataset.referralDate, '2026-10-01');
});

test('la ficha muestra el resumen antes del editor y solo permite adjuntar en el periodo de trabajo de escritorio', () => {
  for (const [adjuntosDisponibles, soloLectura, permiteAdjuntar] of [[true, false, true], [true, true, false], [false, false, false]]) {
    const doc = documento(fichaFamilia(familia, '2026-10', { hoy, adjuntosDisponibles, soloLectura }));
    assert.deepEqual(elementos(doc, 'dd', 'data-referral-fact').map(el => el.textContent), ['01/10/2026', '31/12/2027', 'Sin cita registrada', 'Servicios Sociales']);
    assert.equal(elementos(doc, 'button', 'data-action').some(el => el.getAttribute('data-action') === 'addReferralFile'), permiteAdjuntar);
    const archivos = elementos(doc, 'section', 'data-referral-files')[0];
    assert.equal(archivos?.getAttribute('data-referral-date'), adjuntosDisponibles ? '2026-10-01' : undefined);
    const editor = [...doc.getElementsByTagName('details')].find(el => el.getAttribute('class') === 'record-referral-editor');
    assert.equal(editor.hasAttribute('hidden'), soloLectura);
    const hermanos = [...editor.parentNode.childNodes].filter(el => el.nodeType === 1);
    assert.equal(hermanos[hermanos.indexOf(editor) - 1].tagName, 'dl');
  }
});

test('el bloque inferior presenta los miembros y las anotaciones resumidos antes de editar', () => {
  let f = agregarObservacion(familia, 'fecha', 'cita');
  f = editarObservacion(f, 'cita', 'etiqueta', 'Cita con la entidad');
  f = editarObservacion(f, 'cita', 'valor', '2026-11-06');
  f = editarObservacion(f, 'cita', 'hora', '10:30');
  const doc = documento(fichaFamilia(f, '2026-10', { hoy, adjuntosDisponibles: true }));
  const titular = doc.getElementById('record-person-p1');
  const resumen = titular.getElementsByTagName('summary')[0];
  assert.equal(titular.hasAttribute('open'), false);
  assert.match(resumen.textContent, /Alba Ensayo[\s\S]*Titular[\s\S]*PRUEBA[\s\S]*41 años/);
  const cita = doc.getElementById('familyNote-cita-editor');
  assert.equal(cita.hasAttribute('open'), false);
  assert.match(cita.getElementsByTagName('summary')[0].textContent, /Cita con la entidad06\/11\/2026 · 10:30/);
  const sinFecha = documento(fichaFamilia(editarObservacion(f, 'cita', 'valor', ''), '2026-10', { hoy }));
  assert.match(sinFecha.getElementById('familyNote-cita-editor').getElementsByTagName('summary')[0].textContent, /— · 10:30/);
  const lateral = doc.getElementsByTagName('aside')[0];
  assert.deepEqual([...lateral.getElementsByTagName('h3')].map(el => el.textContent), ['Teléfonos y observaciones', 'Archivos de derivación']);
});

test('la ficha identifica errores de edad y escapa los datos introducidos', () => {
  const invalida = structuredClone(familia);
  invalida.personas[0].nombre = '<img src=x onerror=alert(1)>';
  invalida.personas[0].nacimiento = '2016-01-01';
  const html = fichaFamilia(invalida, '2026-10', { hoy });
  assert.match(html, /titular debe tener 18 años o más/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img|type="file"|data-upload/);
});

test('el directorio destaca a quien coincide con la búsqueda sin editar ni excluir a sus familiares', () => {
  const doc = documento(directorioPersonas([familia], '2026-10', { hoy, coincide: p => p.id === 'p2' }));
  const filas = elementos(doc, 'tr', 'data-directory-person');
  assert.equal(filas.length, 1);
  assert.match(filas[0].textContent, /Alba Ensayo.*PRUEBA.*Coincide con: Menor sin nombre/);
  assert.deepEqual(filas.filter(fila => fila.getAttribute('class').includes('directory-match')).map(fila => fila.getAttribute('data-person-id')), ['p2']);
});

test('el directorio alinea las columnas seleccionables e imprime el documento separado del titular', () => {
  for (const opciones of [{ hoy }, { hoy, numeroDeReparto: () => 104 }]) {
    const doc = documento(directorioPersonas([familia], '2026-10', opciones));
    const cabeceras = elementos(doc, 'th', 'data-list-col').map(celda => celda.getAttribute('data-list-col'));
    const celdas = elementos(doc, 'td', 'data-list-col');
    assert.deepEqual(celdas.map(celda => celda.getAttribute('data-list-col')), cabeceras);
    const nombre = celdas.find(celda => celda.getAttribute('data-list-col') === 'nombre');
    assert.equal(nombre.getElementsByTagName('strong')[0].textContent, 'Alba Ensayo');
    assert.equal(nombre.getElementsByTagName('small')[0].getAttribute('class'), 'directory-document-on-screen');
    const documentoImpreso = celdas.find(celda => celda.getAttribute('data-list-col') === 'documento');
    assert.equal(documentoImpreso.getAttribute('class'), 'directory-print-document');
    assert.equal(documentoImpreso.textContent, 'PRUEBA');
  }
});

test('el estado de derivación depende de sus fechas, sin mezclar datos personales pendientes', () => {
  const comprobar = (vigencia, esperado) => {
    const f = structuredClone(familia);
    f.personas[0].vigencia = vigencia;
    f.personas[0].documento = '';
    assert.equal(estadoDerivacion(f, hoy)[1], esperado);
  };
  comprobar('2027-12-31', 'Vigencia vigente');
  comprobar('2026-12-28', 'Próxima a vencer');
  comprobar('2026-07-31', 'Vigencia caducada');
  comprobar('2026-07-30', 'Fuera de recuento');
  comprobar('', 'Derivación por revisar');
  const f = structuredClone(familia);
  f.personas[0].proximaCita = '2026-10-01';
  assert.equal(estadoDerivacion(f, hoy)[1], 'Revisar próxima cita');
});

test('los colores del directorio siguen el mismo recuento mensual, también en el límite de 90 días', async () => {
  const { paginaAltas } = await server.ssrLoadModule('/src/altas-view.js');
  const { crearMensual } = await import('../src/mensual.mjs');
  const nueva = (id, numero, vigencia) => iniciarSeguimiento({ ...structuredClone(familia), id, numero, personas: familia.personas.map(p => ({ ...p, vigencia })) }, '2026-07');
  const dia90 = nueva('dia90', 2, '2026-08-02');
  dia90.seguimiento.versiones[0].personas[0].proximaCita = '2026-10-31';
  const familias = [nueva('vigente', 1, '2027-12-31'), dia90, nueva('dia91', 3, '2026-08-01'), cambiarAlta(nueva('baja', 4, '2027-12-31'), '2026-10', false)];
  const directorio = elementos(documento(directorioPersonas(familias, '2026-10', { hoy })), 'tr', 'data-directory-family');
  const mensual = elementos(documento(paginaAltas(activarAltas(crearMensual('2026-10'), familias), familias)), 'tr', 'data-active-row');
  const incluidos = filas => filas.map(fila => fila.getAttribute('data-included'));
  assert.deepEqual(incluidos(directorio), ['true', 'true', 'false', 'false']);
  assert.deepEqual(incluidos(directorio), incluidos(mensual));
  assert.deepEqual(directorio.filter(fila => fila.getAttribute('class').includes('attendance-marked')).map(fila => fila.getAttribute('data-directory-family')), ['vigente', 'dia90']);
});

test('la ficha de baja muestra el mes y concentra el estado en derivación', () => {
  const baja = { ...structuredClone(familia), deAlta: false, mesBaja: '2026-10' };
  baja.personas[0].vigencia = '';
  baja.personas[0].proximaCita = '2026-01-01';
  const doc = documento(fichaFamilia(baja, '2026-10', { hoy }));
  assert.equal(elementos(doc, 'section', 'data-referral-state')[0].getAttribute('data-referral-state'), 'inactive');
  assert.match(doc.documentElement.textContent, /Baja desde octubre de 2026/);
  assert.equal(elementos(doc, 'span', 'data-referral-label')[0].textContent, 'De baja');
  const tarjetas = elementos(doc, 'tr', 'data-record-person-card');
  assert.equal(elementos(doc, 'td', 'data-person-status').length, 0);
  assert.match(doc.documentElement.textContent, /No aplica · de baja/);
  for (const campo of ['vigencia', 'proximaCita']) {
    const input = elementos(doc, 'input', 'data-list-field').find(e => e.getAttribute('data-list-field') === campo);
    assert.doesNotMatch(input.parentNode.getAttribute('class'), /cell-missing|cell-expired|cell-current/);
  }
});

