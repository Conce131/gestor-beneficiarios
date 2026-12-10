import { datosPendientesFamilia } from './validacion.mjs';
import { estado, descripcionEstado } from './estado-familia.mjs';
import { miembrosContabilizados } from './reparto.mjs';
import { vigenciaAplicada, diaFecha, diaHoy, errorProximaCita, tieneCitaValida, DIAS_PRORROGA } from './vigencia.mjs';
import { nombreMes } from './mensual.mjs';
import { filasAltas, finMes } from './actividad.mjs';
import { listCell, celdaOrigen, edadListado } from './listado-campos.js';
import { menorDeEdad } from './edad.mjs';
import { esc, fmt } from './utils.js';
import { icon } from './icons.js';
import { entradasObservaciones, tiposObservacion, textoObservaciones, contactoTelefono } from './observaciones-familia.mjs';
import { controlNumeroReparto } from './numero-reparto-view.js';
import { adjuntosDerivacion } from './adjuntos-derivacion.js';
import { atributosIndicadorFicha } from './indicador-ficha.js';

const nombrePersona = p => [p?.nombre, p?.apellidos].filter(Boolean).join(' ') || (p?.menor && !p?.titular ? 'Menor sin nombre' : 'Persona sin nombre');

function resumenObservacion(familia, entrada) {
  const { nombre, pendiente } = contactoTelefono(familia, entrada);
  const etiqueta = [nombre, entrada.etiqueta?.trim(), pendiente && 'Revisar contacto'].filter(Boolean).join(' · ')
    || tiposObservacion[entrada.tipo];
  const valor = entrada.tipo === 'fecha'
    ? `${fmt(entrada.valor)}${entrada.hora ? ` · ${entrada.hora}` : ''}`
    : entrada.valor || '—';
  return [etiqueta, valor];
}

export function actualizarResumenObservacion(campo, familia) {
  const fila = campo.closest('.record-note-entry');
  const entrada = entradasObservaciones(familia).find(entrada => entrada.id === campo.dataset.noteId);
  if (!fila || !entrada) return;
  const [etiqueta, valor] = resumenObservacion(familia, entrada);
  fila.querySelector('[data-note-summary-label]').textContent = etiqueta;
  fila.querySelector('[data-note-summary-value]').textContent = valor;
  if (campo.dataset.noteField === 'contacto') {
    const nombre = fila.querySelector('[data-note-field="nombreContacto"]');
    const contactoLibre = Boolean(entrada.contacto && !entrada.contacto.personaId);
    nombre.parentElement.hidden = !contactoLibre;
    nombre.value = contactoLibre ? entrada.contacto.nombre : '';
    const elegida = campo.value;
    for (const opcion of campo.options) opcion.defaultSelected = opcion.value === elegida;
    campo.value = elegida;
    if (!contactoTelefono(familia, entrada).pendiente) campo.querySelector('[data-contact-unavailable]')?.remove();
  }
}

function nombreOpcionContacto(persona, indice) {
  return `${nombrePersona(persona)} · ${persona.titular ? 'Titular' : `Miembro ${indice + 1}`}`;
}

export function actualizarContactosDeMiembro(ficha, familia, persona) {
  const indice = familia.personas.findIndex(p => p.id === persona.id);
  for (const selector of ficha.querySelectorAll('select[data-note-field="contacto"]')) {
    const opcion = selector.querySelector(`option[value="persona:${CSS.escape(persona.id)}"]`);
    if (!opcion) continue;
    opcion.textContent = nombreOpcionContacto(persona, indice);
    const telefono = selector.closest('.record-note-entry').querySelector('[data-note-field="valor"]');
    actualizarResumenObservacion(telefono, familia);
  }
  ficha.querySelector('[data-family-notes-print]').textContent = textoObservaciones(familia);
}

function camposContacto(familia, entrada, id, atributos) {
  const { nombre, pendiente } = contactoTelefono(familia, entrada);
  const personaId = entrada.contacto?.personaId;
  const contactoLibre = Boolean(entrada.contacto && !personaId);
  const opciones = familia.personas.map((persona, indice) => {
    if (!persona.id || familia.personas.filter(p => p.id === persona.id).length !== 1) return '';
    return `<option value="persona:${esc(persona.id)}" ${persona.id === personaId ? 'selected' : ''}>${esc(nombreOpcionContacto(persona, indice))}</option>`;
  }).join('');
  return `<div class="record-note-contact">
      <label for="${esc(id)}-contacto">Contacto</label>
      <select id="${esc(id)}-contacto" ${atributos} data-note-field="contacto">
        <option value="" ${entrada.contacto ? '' : 'selected'}>Sin asignar</option>
        ${pendiente ? `<option value="persona:${esc(personaId)}" data-contact-unavailable selected disabled>${esc(nombre || 'Miembro')} · Revisar contacto</option>` : ''}
        <optgroup label="Miembros de la familia">${opciones}</optgroup>
        <option value="otro" ${contactoLibre ? 'selected' : ''}>Otro contacto</option>
      </select>
    </div>
    <div class="record-note-contact-name" ${contactoLibre ? '' : 'hidden'}>
      <label for="${esc(id)}-nombreContacto">Nombre del contacto</label>
      <input id="${esc(id)}-nombreContacto" type="text" ${atributos} data-note-field="nombreContacto" value="${esc(contactoLibre ? nombre : '')}">
    </div>`;
}

export function observacionesFamilia(f, { soloLectura = false } = {}) {
  const entradas = entradasObservaciones(f).sort((a, b) => Number(b.tipo === 'telefono') - Number(a.tipo === 'telefono'));
  const desactivado = soloLectura ? 'disabled' : '';
  const filas = entradas.map((e, i) => {
    const id = `familyNote-${e.id}`;
    const atributos = `data-family-notes data-family-id="${esc(f.id)}" data-note-id="${esc(e.id)}" ${desactivado}`;
    const atributosValor = `${atributos} data-note-field="valor" aria-describedby="familyNotesHelp"`;
    const campo = e.tipo === 'observacion'
      ? `<textarea id="${esc(id)}" ${atributosValor} rows="2" placeholder="Escribe una observación…">${esc(e.valor)}</textarea>`
      : `<input id="${esc(id)}" type="${e.tipo === 'telefono' ? 'tel' : 'date'}" ${atributosValor} value="${esc(e.valor)}" ${e.tipo === 'telefono' ? 'placeholder="Número de teléfono" autocomplete="off"' : 'min="0001-01-01" max="9999-12-31"'}>`;
    const esTelefono = e.tipo === 'telefono';
    const [etiqueta, valor] = resumenObservacion(f, e);
    const etiquetaOpcional = `<div class="record-note-title"><label for="${esc(id)}-etiqueta">Etiqueta opcional</label><input id="${esc(id)}-etiqueta" type="text" ${atributos} data-note-field="etiqueta" value="${esc(e.etiqueta ?? '')}"></div>`;
    return `<details class="record-note-entry" id="${esc(id)}-editor" data-note-entry="${esc(e.id)}" data-note-type="${esc(e.tipo)}">
      <summary><span><strong data-note-summary-label>${esc(etiqueta)}</strong><span data-note-summary-value>${esc(valor)}</span></span>${icon(soloLectura ? 'eye' : 'edit')}</summary>
      <div class="record-note-fields">
        ${esTelefono ? '' : etiquetaOpcional}
        <div class="record-note-value"><label for="${esc(id)}">${tiposObservacion[e.tipo]}</label>${campo}</div>
        ${esTelefono ? `${camposContacto(f, e, id, atributos)}${etiquetaOpcional}` : ''}
        ${e.tipo === 'fecha' ? `<div class="record-note-time"><label for="${esc(id)}-hora">Hora (opcional)</label><input id="${esc(id)}-hora" type="time" ${atributos} data-note-field="hora" value="${esc(e.hora ?? '')}"></div>` : ''}
        <button type="button" class="danger record-note-remove" data-action="removeFamilyNote" data-id="${esc(f.id)}" data-note-id="${esc(e.id)}" aria-label="Quitar ${tiposObservacion[e.tipo].toLocaleLowerCase('es')} ${i + 1}" title="Quitar campo" ${desactivado}>${icon('trash')}</button>
      </div>
    </details>`;
  }).join('');
  return `<section class="record-notes-section" aria-labelledby="recordNotesTitle">
    <div class="record-notes-heading">
      <h3 id="recordNotesTitle">Teléfonos y observaciones</h3>
      <div class="record-notes-add" role="group" aria-label="Añadir un campo de observaciones">
        <button type="button" data-action="addFamilyNote" data-id="${esc(f.id)}" data-note-type="telefono" aria-label="Añadir teléfono" ${desactivado}>Teléfono</button>
        <button type="button" data-action="addFamilyNote" data-id="${esc(f.id)}" data-note-type="observacion" aria-label="Añadir observación" ${desactivado}>Observación</button>
        <button type="button" data-action="addFamilyNote" data-id="${esc(f.id)}" data-note-type="fecha" aria-label="Añadir fecha" ${desactivado}>Fecha</button>
      </div>
    </div>
    <p id="familyNotesHelp" class="visually-hidden">Puedes poner una etiqueta a cada anotación para identificarla.</p>
    <div class="record-notes-entries">${filas || '<p class="record-notes-empty">Aún no hay anotaciones.</p>'}</div>
    <div class="record-notes-print" data-family-notes-print>${esc(textoObservaciones(f))}</div>
  </section>`;
}

function resumenPersona(familia, persona, referenciaEdad) {
  const edad = edadListado(familia, persona, referenciaEdad, true);
  return {
    nombre: nombrePersona(persona),
    documento: persona.documento || 'Sin documento',
    edad: Number.isInteger(edad) ? `${edad} ${edad === 1 ? 'año' : 'años'}` : edad === '—' ? 'Edad sin indicar' : edad,
    nacimiento: persona.nacimiento ? `Nacimiento ${fmt(persona.nacimiento)}` : ''
  };
}

function datosPersonaPendientes(campos) {
  return ['nombre', 'apellidos', 'documento', 'nacimiento'].some(campo => campos.includes(campo));
}

export function actualizarResumenPersona(ficha, familia, persona, referenciaEdad, campos) {
  const fila = ficha.querySelector(`[data-row-person="${CSS.escape(persona.id)}"][data-record-person-card]`)?.closest('.record-person-entry');
  if (!fila) return;
  for (const [clave, valor] of Object.entries(resumenPersona(familia, persona, referenciaEdad))) {
    fila.querySelector(`[data-person-summary="${clave}"]`).textContent = valor;
  }
  fila.querySelector('[data-person-review]').hidden = !datosPersonaPendientes(campos);
}

export function botonFichaFamilia(f, p, opciones) {
  return `<button type="button" class="secondary family-open-record" data-action="openFamilyRecord" data-id="${esc(f.id)}" data-person-id="${esc(p.id)}" ${atributosIndicadorFicha(f, `Ver ficha y observaciones de la familia ${f.numero}`, opciones)}>${icon('fileText')}<span>Ver ficha</span></button>`;
}

export function selectorVistaListado(vista) {
  return `<div class="list-view-switch" role="group" aria-label="Vista del listado"><button type="button" class="secondary" data-action="listView" data-mode="tabla" aria-pressed="${vista === 'tabla'}">${icon('list')} Tabla</button><button type="button" class="secondary" data-action="listView" data-mode="ficha" aria-pressed="${vista === 'ficha'}">${icon('grid')} Familias</button></div>`;
}

export function columnasDirectorio(edicionReparto) {
  return [['numero', 'Familia'], ...(edicionReparto ? [['numeroReparto', 'N.º de reparto']] : []), ['nombre', 'Titular'], ['documento', 'Documento'], ['miembros', 'Miembros'], ['edad', 'Edad'], ['vigencia', 'Vigencia'], ['estado', 'Estado'], ['alta', 'Situación']];
}

export function directorioPersonas(familias, mes, { hoy = new Date(), coincide = () => false, orden = { columna: 'numero', direccion: 1 }, numeroDeReparto = null, soloLectura = false } = {}) {
  const cabecera = columnasDirectorio(Boolean(numeroDeReparto)).map(([campo, etiqueta]) => {
    if (campo === 'documento') return `<th scope="col" class="directory-print-document" data-list-col="${campo}">${etiqueta}</th>`;
    const activa = orden.columna === campo;
    return `<th scope="col" data-list-col="${campo}" aria-sort="${activa ? orden.direccion === 1 ? 'ascending' : 'descending' : 'none'}"><button type="button" class="column-sort" data-action="sortColumn" data-column="${campo}" aria-pressed="${activa}">${etiqueta} <span aria-hidden="true">${activa ? orden.direccion === 1 ? '↑' : '↓' : '↕'}</span></button></th>`;
  }).join('');
  const filas = filasAltas(familias, mes).map(({ familia: f, incluida, desconocida = false }) => {
    const titular = f.personas.find(p => p.titular) ?? f.personas[0];
    const p = titular;
    if (!p) return '';
    const coincidencias = f.personas.filter(coincide);
    const seleccionada = coincidencias.find(persona => persona.titular) ?? coincidencias[0] ?? titular;
    const otros = coincidencias.filter(persona => !persona.titular);
    const [clase, texto] = estado(f, hoy, { referenciaEdad: finMes(mes) });
    const miembros = miembrosContabilizados(f);
    const reparto = numeroDeReparto ? `<td class="distribution-number" data-list-col="numeroReparto">${numeroDeReparto(titular) ?? '—'}</td>` : '';
    const acceso = atributosIndicadorFicha(f, `Ver ficha de la familia ${f.numero}, ${nombrePersona(p)}`, { soloLectura, sinHistorial: desconocida });
    return `<tr class="directory-person ${incluida ? 'attendance-marked' : ''} ${coincidencias.length ? 'directory-match' : ''}" data-directory-person="${esc(seleccionada.id)}" data-directory-family="${esc(f.id)}" data-family-status="${f.deAlta === false ? 'baja' : 'alta'}" data-included="${incluida}" data-action="openFamilyRecord" data-id="${esc(f.id)}" data-person-id="${esc(seleccionada.id)}">
      <td class="attendance-family-number" data-list-col="numero">#${f.numero}</td>${reparto}
      <td class="directory-name active-family-holder" data-list-col="nombre"><strong>${esc(nombrePersona(p))}</strong><small class="directory-document-on-screen">${esc(p.documento || 'Sin documento')}</small>${otros.length ? `<small class="directory-match-note">Coincide con: ${otros.map(persona => esc(nombrePersona(persona))).join(', ')}</small>` : ''}</td>
      <td class="directory-print-document" data-list-col="documento">${esc(p.documento || '—')}</td>
      <td class="attendance-members" data-list-col="miembros" aria-label="${miembros} ${miembros === 1 ? 'miembro' : 'miembros'}">${miembros}</td>
      <td data-list-col="edad">${edadListado(f, p, finMes(mes), true)}</td>
      <td data-list-col="vigencia">${esc(fmt(vigenciaAplicada(titular)) || '—')}</td>
      <td data-list-col="estado"><span class="badge ${clase}" title="${esc(descripcionEstado(f, hoy))}">${texto}</span></td>
      <td data-list-col="alta"><span class="directory-situation" data-active="${!desconocida && f.deAlta !== false}" data-unknown="${desconocida}">${desconocida ? 'Sin historial' : f.deAlta === false ? `De baja${f.mesBaja ? ` · ${nombreMes(f.mesBaja)}` : ''}` : 'De alta'}</span></td>
      <td><button type="button" class="secondary directory-open" data-action="openFamilyRecord" data-id="${esc(f.id)}" data-person-id="${esc(seleccionada.id)}" ${acceso}>Ver ficha ${icon('back')}</button></td>
    </tr>`;
  }).join('');
  return `<table class="person-directory attendance-table active-families-table"><thead><tr>${cabecera}<th scope="col">Acciones</th></tr></thead><tbody>${filas}</tbody></table>`;
}

export function estadoDerivacion(f, hoy = new Date()) {
  if (f.deAlta === false) return ['inactive', 'De baja', `${f.mesBaja ? `Baja desde ${nombreMes(f.mesBaja)}. ` : ''}La vigencia y la cita se conservan como datos históricos y no requieren renovación.`];
  const titular = f.personas.find(p => p.titular) ?? f.personas[0];
  const derivacion = diaFecha(titular?.derivacion);
  const vence = diaFecha(vigenciaAplicada(titular));
  const restante = vence - diaHoy(hoy);
  if (!Number.isFinite(derivacion) || derivacion > diaHoy(hoy) || !Number.isFinite(vence)) return ['incomplete', 'Derivación por revisar', 'Completa una fecha de derivación y una vigencia válidas.'];
  if (restante < -DIAS_PRORROGA) return ['expired', 'Fuera de recuento', 'Han pasado más de 90 días desde el vencimiento. Actualiza la vigencia; una cita no amplía este plazo.'];
  const errorCita = errorProximaCita(titular, titular?.proximaCita, hoy);
  if (restante < 0 && tieneCitaValida(titular, hoy)) return ['warn', 'Caducada · Cita concertada', 'El titular tiene una cita válida dentro de los 90 días desde el vencimiento. Actualiza la vigencia cuando se renueve; una cita no amplía ese plazo.'];
  if (restante < 0) return ['expired', 'Vigencia caducada', `La familia solo puede contar durante los primeros 90 días si continúa de alta y tiene una cita válida del día de referencia o futura, no posterior a vigencia + 90 días. ${errorCita || 'Revisa la cita y la renovación de la vigencia.'}`];
  if (errorCita) return ['warn', 'Revisar próxima cita', errorCita];
  if (restante <= 60) return ['warn', 'Próxima a vencer', 'La vigencia vence en los próximos 60 días. Prepara su renovación.'];
  return ['ok', 'Vigencia vigente', 'La vigencia no vence en los próximos 60 días.'];
}

function estadoFicha(f, hoy, opciones) {
  const [clase, texto] = estado(f, hoy, opciones);
  const desde = f.deAlta === false && f.mesBaja ? `Baja desde ${nombreMes(f.mesBaja)}. ` : '';
  return [clase, texto, desde + descripcionEstado(f, hoy, opciones)];
}

function resumenEstado(etiqueta, titular, hoy) {
  if (etiqueta.startsWith('Próxima')) {
    const dias = diaFecha(vigenciaAplicada(titular)) - diaHoy(hoy);
    const plazo = dias === 0 ? 'Vence hoy.' : dias === 1 ? 'Queda 1 día.' : `Quedan ${dias} días.`;
    return `${plazo} ${etiqueta.includes('Cita') ? 'Ya hay una cita concertada.' : 'Prepara la renovación de la derivación.'}`;
  }
  return {
    'Correcta': 'La derivación está en vigor.',
    'Caducada · Cita concertada': 'Actualiza la vigencia cuando se renueve la derivación.',
    'Caducada': 'Revisa la renovación y la próxima cita.',
    'Fuera de plazo': 'Revisa la fecha de la próxima cita.',
    'Fuera de recuento': 'Han pasado más de 90 días desde el vencimiento.',
    'Sin completar': 'Revisa los datos pendientes de la ficha.',
    'De baja': 'Las fechas se conservan como parte del historial.',
    'Sin historial': 'Los datos se muestran como referencia.'
  }[etiqueta] ?? '';
}

function datosDerivacion(titular) {
  const vigencia = vigenciaAplicada(titular);
  return [
    ['derivacion', 'Fecha de derivación', titular?.derivacion ? fmt(titular.derivacion) : '', 'Sin fecha registrada'],
    ['vigencia', 'Vigencia hasta', vigencia ? fmt(vigencia) : '', 'Vigencia pendiente'],
    ['cita', 'Próxima cita', titular?.proximaCita ? fmt(titular.proximaCita) : '', 'Sin cita registrada'],
    ['origen', 'Origen', titular?.serviciosSociales === false ? 'Fuera de Servicios Sociales' : 'Servicios Sociales', '']
  ];
}

export function actualizarEstadoDerivacion(contenedor, f, hoy = new Date(), opciones) {
  const bloque = contenedor.querySelector('[data-referral-state]');
  if (!bloque) return;
  const [clase, texto, descripcion] = estadoFicha(f, hoy, opciones);
  bloque.dataset.referralState = clase;
  bloque.querySelector('[data-referral-label]').textContent = texto;
  bloque.querySelector('[data-referral-description]').textContent = descripcion;
  const titular = f.personas.find(p => p.titular) ?? f.personas[0];
  bloque.querySelector('[data-referral-summary]').textContent = resumenEstado(texto, titular, hoy);
  for (const [campo, , valor, vacio] of datosDerivacion(titular)) {
    const elemento = bloque.querySelector(`[data-referral-fact="${campo}"]`);
    elemento.textContent = valor || vacio;
    elemento.toggleAttribute('data-empty', !valor);
  }
  const archivos = contenedor.querySelector('[data-referral-files]');
  if (archivos) archivos.dataset.referralDate = titular?.derivacion ?? '';
}

export function fichaFamilia(f, mes, { soloLectura = false, sinHistorial = false, personaSeleccionada = null, hoy = new Date(), logo = '', trimestre = '', numeroDeReparto = null, adjuntosDisponibles = false, edicionDerivacion = false } = {}) {
  const titular = f.personas.find(p => p.titular) ?? f.personas[0];
  const referenciaEdad = finMes(mes);
  const pendientes = datosPendientesFamilia(f, hoy, { referenciaEdad });
  const opciones = { ficha: true, soloLectura, hoy, referenciaEdad };
  const camposTitular = pendientes.find(item => item.persona.id === titular?.id)?.campos ?? [];
  const comun = campo => listCell(f, titular, campo, camposTitular, opciones);
  const miembros = miembrosContabilizados(f);
  const accionSituacion = f.deAlta === false ? 'Dar de alta' : 'Dar de baja';
  const mesFicha = nombreMes(mes);
  const [estadoComun, etiquetaComun, descripcionComun] = sinHistorial
    ? ['unknown', 'Sin historial', 'No hay una versión guardada de esta familia para el mes consultado. Los datos se muestran solo como referencia.']
    : estadoFicha(f, hoy, { referenciaEdad });
  return `<section class="card list-print-card family-detail-page" data-record-family="${esc(f.id)}" aria-labelledby="familyDetailTitle">
    <div class="family-detail-heading">
      <button type="button" class="secondary record-back" data-action="backToDirectory">${icon('back')} Listado</button>
      <div class="family-detail-identity">
        <p class="record-context" id="familyDetailContext"><strong>Familia #${f.numero}</strong><span>${esc(mesFicha)}</span></p>
        <h2 id="familyDetailTitle" tabindex="-1" aria-describedby="familyDetailContext" data-record-holder>${esc(nombrePersona(titular))}</h2>
        <p class="record-meta">
          <span class="record-situation" data-active="${!sinHistorial && f.deAlta !== false}" data-unknown="${sinHistorial}">${sinHistorial ? 'Sin historial' : f.deAlta === false ? `De baja${f.mesBaja ? ` · ${nombreMes(f.mesBaja)}` : ''}` : 'De alta'}</span>
          <span data-record-members>${miembros} ${miembros === 1 ? 'miembro' : 'miembros'}</span>
        </p>
        ${numeroDeReparto ? `<dl class="record-reparto-overview">
          <div><dt>N.º de reparto</dt><dd class="record-distribution-number" data-distribution-number>${controlNumeroReparto(f, titular, numeroDeReparto(titular), soloLectura)}</dd></div>
          <div><dt>Documento del titular</dt><dd data-record-holder-document>${esc(titular?.documento || 'Sin documento')}</dd></div>
        </dl>` : ''}
      </div>
      <div class="family-detail-actions">
        ${sinHistorial ? '' : `<button type="button" class="secondary record-change-status" data-action="changeListedFamily" data-id="${esc(f.id)}" data-next-active="${f.deAlta === false}" aria-label="${accionSituacion} a la familia ${f.numero} desde ${esc(mesFicha)}" title="${accionSituacion} desde ${esc(mesFicha)}" ${soloLectura ? 'disabled' : ''}>${accionSituacion}</button>`}
        <button type="button" class="secondary" data-action="printListado" aria-label="Imprimir ficha">${icon('print')} Imprimir</button>
        <details class="action-menu">
          <summary aria-label="Más acciones de la familia ${f.numero}" title="Más acciones">${icon('more')}</summary>
          <div class="action-menu-panel">
            <button type="button" class="danger" data-action="deleteFamily" data-id="${esc(f.id)}" ${soloLectura ? 'disabled' : ''}>${icon('trash')} Borrar familia</button>
          </div>
        </details>
      </div>
      <span class="record-save-state" data-record-save-state role="status">Guardado automático</span>
    </div>
    ${soloLectura ? `<p class="notice family-detail-readonly">${sinHistorial ? 'No hay una versión de esta familia para este mes. Estos datos se muestran solo para consulta.' : 'Trimestre en consulta. Los datos de esta ficha son de solo lectura.'}</p>` : ''}
    <div class="list-print-heading">${logo ? `<img src="${esc(logo)}" alt="Banco de Alimentos de Tenerife">` : ''}<h2 id="listPrintTitle">Ficha de familia #${f.numero} · ${esc(trimestre)}</h2><p id="listPrintFilters"></p></div>
    <div class="table-wrap family-detail-content" id="beneficiaryTable" tabindex="0" aria-label="Datos de la familia ${f.numero}"><div class="family-record" data-open="true">

      <section class="record-shared-section" data-referral-state="${estadoComun}" aria-labelledby="recordSharedTitle">
          <div class="record-referral-heading"><h3 id="recordSharedTitle">Derivación y vigencia</h3></div>
          <div class="record-referral-banner" role="status" aria-atomic="true"><span data-referral-label>${etiquetaComun}</span><span data-referral-summary>${esc(resumenEstado(etiquetaComun, titular, hoy))}</span></div>
          <dl class="record-referral-facts">${datosDerivacion(titular).map(([campo, etiqueta, valor, vacio]) => `<div><dt>${etiqueta}</dt><dd data-referral-fact="${campo}" ${valor ? '' : 'data-empty="true"'}>${esc(valor || vacio)}</dd></div>`).join('')}</dl>
          <details class="record-referral-editor" ${edicionDerivacion && !soloLectura ? 'open="open"' : ''} ${soloLectura ? 'hidden="hidden"' : ''}>
            <summary>${icon('edit')} Editar derivación</summary>
            <table class="family-record-fields" role="presentation"><tbody>
              <tr class="record-person record-common" data-row-family="${esc(f.id)}" data-row-person="${esc(titular?.id)}">
                ${comun('derivacion')}${comun('vigencia')}${comun('proximaCita')}${celdaOrigen(f, titular, opciones)}
              </tr>
            </tbody></table>
          </details>
          <details class="record-referral-help">
            <summary>Ver detalle del estado</summary>
            <p data-referral-description aria-live="polite">${esc(descripcionComun)}</p>
          </details>
      </section>
      <div class="record-family-details">
      <section class="record-people-section" aria-labelledby="recordPeopleTitle"><div class="record-people-heading"><h3 id="recordPeopleTitle">Miembros de la familia</h3><button type="button" class="record-add-action" data-action="addFamilyPerson" data-id="${esc(f.id)}" ${soloLectura ? 'disabled' : ''}><span class="record-add-icon">${icon('add')}</span>Añadir miembro</button></div>
      <div class="record-person-list">${[...f.personas].sort((a, b) => Number(Boolean(b.titular)) - Number(Boolean(a.titular))).map((p, i) => {
        const campos = pendientes.find(item => item.persona.id === p.id)?.campos ?? [];
        const celda = campo => listCell(f, p, campo, campos, opciones);
        const seleccionada = p.id !== titular?.id && p.id === personaSeleccionada;
        const nota = p.titular ? 'Debe tener 18 años o más.' : menorDeEdad(p, referenciaEdad) ? 'Menor: indica la fecha de nacimiento o confirma el tramo. Nombre, apellidos y documento opcionales.' : 'Adulto: indica nombre, apellidos, documento y fecha de nacimiento o tramo de edad.';
        const resumen = resumenPersona(f, p, referenciaEdad);
        const rol = p.titular ? 'Titular' : `Miembro ${i + 1}`;
        return `<details class="record-person-entry" id="record-person-${esc(p.id)}" data-selected-person="${seleccionada}">
          <summary>
            <span class="record-person-identity"><strong data-person-summary="nombre">${esc(resumen.nombre)}</strong><small>${rol}${seleccionada ? '<span class="record-selected-label">Persona seleccionada</span>' : ''}</small><small class="record-person-review" data-person-review ${datosPersonaPendientes(campos) ? '' : 'hidden="hidden"'}>Datos por revisar</small></span>
            <span class="record-person-document" data-person-summary="documento">${esc(resumen.documento)}</span>
            <span class="record-person-age" data-person-summary="edad">${esc(resumen.edad)}</span>
            <span class="record-person-birth" data-person-summary="nacimiento">${esc(resumen.nacimiento)}</span>
            <span class="record-person-trigger">${icon(soloLectura ? 'eye' : 'edit')}<span>${soloLectura ? 'Ver datos' : 'Editar'}</span><span class="record-person-close">Cerrar</span></span>
          </summary>
          <table class="family-record-fields" role="presentation"><tbody>
            <tr data-row-family="${esc(f.id)}" data-row-person="${esc(p.id)}" data-record-person-card data-selected-person="${seleccionada}" class="record-person">
              ${celda('nombre')}${celda('apellidos')}${celda('documento')}${celda('nacimiento')}<td class="record-age"><span class="record-field-label">Edad</span><span class="age-cell">${edadListado(f, p, referenciaEdad, soloLectura)}</span></td>
              <td class="record-person-heading"><p data-record-person-note>${nota}</p>${!p.titular ? `<button type="button" class="danger" data-action="deleteMember" data-id="${esc(f.id)}" data-person-id="${esc(p.id)}" aria-label="Borrar miembro ${i + 1} de la familia ${f.numero}" title="Quitar miembro ${i + 1}" ${soloLectura ? 'disabled' : ''}>${icon('trash')} Quitar</button>` : ''}</td>
            </tr>
          </tbody></table>
        </details>`;
      }).join('')}</div></section>
      <aside class="family-followup" aria-label="Seguimiento de la familia">
        ${observacionesFamilia(f, { soloLectura })}
        ${adjuntosDerivacion(f, titular, { disponible: adjuntosDisponibles, soloLectura, sinHistorial })}
      </aside>
      </div>
    </div></div>
    <div class="list-bottom-bar family-detail-footer"><div class="list-edit-history" role="group" aria-label="Historial de edición"><button type="button" class="secondary" data-action="undoListEdit" disabled>↶ Deshacer</button><button type="button" class="secondary" data-action="redoListEdit" disabled>↷ Rehacer</button></div><button type="button" class="secondary" data-action="backToDirectory">Volver al listado</button></div>
  </section>`;
}
