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
import { entradasObservaciones, tiposObservacion, textoObservaciones } from './observaciones-familia.mjs';
import { controlNumeroReparto } from './numero-reparto-view.js';

const nombrePersona = p => [p?.nombre, p?.apellidos].filter(Boolean).join(' ') || (p?.menor && !p?.titular ? 'Menor sin nombre' : 'Persona sin nombre');

export function observacionesFamilia(f, { soloLectura = false } = {}) {
  const entradas = entradasObservaciones(f).sort((a, b) => Number(b.tipo === 'telefono') - Number(a.tipo === 'telefono'));
  const desactivado = soloLectura ? 'disabled' : '';
  const filas = entradas.map((e, i) => {
    const id = `familyNote-${e.id}`;
    const atributos = `data-family-notes data-family-id="${esc(f.id)}" data-note-id="${esc(e.id)}" data-note-field="valor" aria-describedby="familyNotesHelp" ${desactivado}`;
    const campo = e.tipo === 'observacion'
      ? `<textarea id="${esc(id)}" ${atributos} rows="2" placeholder="Escribe una observación…">${esc(e.valor)}</textarea>`
      : `<input id="${esc(id)}" type="${e.tipo === 'telefono' ? 'tel' : 'date'}" ${atributos} value="${esc(e.valor)}" ${e.tipo === 'telefono' ? 'placeholder="Número de teléfono" autocomplete="off"' : 'min="0001-01-01" max="9999-12-31"'}>`;
    return `<div class="record-note-entry" data-note-entry="${esc(e.id)}" data-note-type="${esc(e.tipo)}"><div class="record-note-title"><label class="visually-hidden" for="${esc(id)}-etiqueta">Etiqueta opcional de ${tiposObservacion[e.tipo].toLocaleLowerCase('es')} ${i + 1}</label><input id="${esc(id)}-etiqueta" type="text" class="record-note-label-input" data-family-notes data-family-id="${esc(f.id)}" data-note-id="${esc(e.id)}" data-note-field="etiqueta" value="${esc(e.etiqueta ?? '')}" placeholder="${e.tipo === 'telefono' ? 'Ej.: teléfono de la madre' : e.tipo === 'fecha' ? 'Ej.: cita con la entidad' : 'Título opcional'}" ${desactivado}></div><div class="record-note-value"><label for="${esc(id)}">${tiposObservacion[e.tipo]}</label>${campo}</div>${e.tipo === 'fecha' ? `<div class="record-note-time"><label for="${esc(id)}-hora">Hora (opcional)</label><input id="${esc(id)}-hora" type="time" data-family-notes data-family-id="${esc(f.id)}" data-note-id="${esc(e.id)}" data-note-field="hora" value="${esc(e.hora ?? '')}" ${desactivado}></div>` : ''}<button type="button" class="danger record-note-remove" data-action="removeFamilyNote" data-id="${esc(f.id)}" data-note-id="${esc(e.id)}" aria-label="Quitar ${tiposObservacion[e.tipo].toLocaleLowerCase('es')} ${i + 1}" title="Quitar campo" ${desactivado}>${icon('trash')}</button></div>`;
  }).join('');
  return `<section class="record-notes-section" aria-labelledby="recordNotesTitle"><div class="record-notes-heading"><h3 id="recordNotesTitle">Teléfonos y observaciones</h3><div class="record-notes-add" role="group" aria-label="Añadir un campo de observaciones"><button type="button" class="secondary" data-action="addFamilyNote" data-id="${esc(f.id)}" data-note-type="telefono" ${desactivado}>${icon('add')} Teléfono</button><button type="button" class="secondary" data-action="addFamilyNote" data-id="${esc(f.id)}" data-note-type="observacion" ${desactivado}>${icon('add')} Observación</button><button type="button" class="secondary" data-action="addFamilyNote" data-id="${esc(f.id)}" data-note-type="fecha" ${desactivado}>${icon('add')} Fecha</button></div></div><p id="familyNotesHelp">Puedes poner una etiqueta a cada anotación para identificarla.</p><div class="record-notes-entries">${filas || '<p class="record-notes-empty">Aún no hay anotaciones.</p>'}</div><div class="record-notes-print" data-family-notes-print>${esc(textoObservaciones(f))}</div></section>`;
}

export function botonFichaFamilia(f, p) {
  return `<button type="button" class="secondary family-open-record" data-action="openFamilyRecord" data-id="${esc(f.id)}" data-person-id="${esc(p.id)}" aria-label="Ver ficha y observaciones de la familia ${f.numero}" title="Ver ficha y observaciones de la familia ${f.numero}">${icon('fileText')}<span>Ver ficha</span></button>`;
}

export function selectorVistaListado(vista) {
  return `<div class="list-view-switch" role="group" aria-label="Vista del listado"><button type="button" class="secondary" data-action="listView" data-mode="tabla" aria-pressed="${vista === 'tabla'}">${icon('list')} Tabla</button><button type="button" class="secondary" data-action="listView" data-mode="ficha" aria-pressed="${vista === 'ficha'}">${icon('grid')} Familias</button></div>`;
}

export function directorioPersonas(familias, mes, { hoy = new Date(), coincide = () => false, orden = { columna: 'numero', direccion: 1 }, numeroDeReparto = null } = {}) {
  const columnas = [['numero', 'Familia'], ...(numeroDeReparto ? [['numeroReparto', 'N.º de reparto']] : []), ['nombre', 'Titular'], ['miembros', 'Miembros'], ['edad', 'Edad'], ['vigencia', 'Vigencia'], ['estado', 'Estado'], ['alta', 'Situación']];
  const cabecera = columnas.map(([campo, etiqueta]) => {
    const activa = campo && orden.columna === campo;
    return `<th scope="col" ${campo ? `aria-sort="${activa ? orden.direccion === 1 ? 'ascending' : 'descending' : 'none'}"` : ''}>${campo ? `<button type="button" class="column-sort" data-action="sortColumn" data-column="${campo}" aria-pressed="${Boolean(activa)}">${etiqueta} <span aria-hidden="true">${activa ? orden.direccion === 1 ? '↑' : '↓' : '↕'}</span></button>` : etiqueta}</th>`;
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
    const reparto = numeroDeReparto ? `<td class="distribution-number">${numeroDeReparto(titular) ?? '—'}</td>` : '';
    return `<tr class="directory-person ${incluida ? 'attendance-marked' : ''} ${coincidencias.length ? 'directory-match' : ''}" data-directory-person="${esc(seleccionada.id)}" data-directory-family="${esc(f.id)}" data-family-status="${f.deAlta === false ? 'baja' : 'alta'}" data-included="${incluida}" data-action="openFamilyRecord" data-id="${esc(f.id)}" data-person-id="${esc(seleccionada.id)}"><td class="attendance-family-number">#${f.numero}</td>${reparto}<td class="directory-name active-family-holder"><strong>${esc(nombrePersona(p))}</strong><small>${esc(p.documento || 'Sin documento')}</small>${otros.length ? `<small class="directory-match-note">Coincide con: ${otros.map(persona => esc(nombrePersona(persona))).join(', ')}</small>` : ''}</td><td class="attendance-members" aria-label="${miembros} ${miembros === 1 ? 'miembro' : 'miembros'}">${miembros}</td><td>${edadListado(f, p, finMes(mes), true)}</td><td>${esc(fmt(vigenciaAplicada(titular)) || '—')}</td><td><span class="badge ${clase}" title="${esc(descripcionEstado(f, hoy))}">${texto}</span></td><td><span class="directory-situation" data-active="${!desconocida && f.deAlta !== false}" data-unknown="${desconocida}">${desconocida ? 'Sin historial' : f.deAlta === false ? `De baja${f.mesBaja ? ` · ${nombreMes(f.mesBaja)}` : ''}` : 'De alta'}</span></td><td><button type="button" class="secondary directory-open" data-action="openFamilyRecord" data-id="${esc(f.id)}" data-person-id="${esc(seleccionada.id)}" aria-label="Ver ficha de la familia ${f.numero}, ${esc(nombrePersona(p))}">Ver ficha ${icon('back')}</button></td></tr>`;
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

export function actualizarEstadoDerivacion(contenedor, f, hoy = new Date(), opciones) {
  const bloque = contenedor.querySelector('[data-referral-state]');
  if (!bloque) return;
  const [clase, texto, descripcion] = estadoFicha(f, hoy, opciones);
  bloque.dataset.referralState = clase;
  bloque.querySelector('[data-referral-label]').textContent = texto;
  bloque.querySelector('[data-referral-description]').textContent = descripcion;
}

export function fichaFamilia(f, mes, { soloLectura = false, sinHistorial = false, personaSeleccionada = null, hoy = new Date(), logo = '', trimestre = '', numeroDeReparto = null } = {}) {
  const titular = f.personas.find(p => p.titular) ?? f.personas[0];
  const referenciaEdad = finMes(mes);
  const pendientes = datosPendientesFamilia(f, hoy, { referenciaEdad });
  const opciones = { ficha: true, soloLectura, hoy, referenciaEdad };
  const camposTitular = pendientes.find(item => item.persona.id === titular?.id)?.campos ?? [];
  const comun = campo => listCell(f, titular, campo, camposTitular, opciones);
  const miembros = miembrosContabilizados(f);
  const [estadoComun, etiquetaComun, descripcionComun] = sinHistorial
    ? ['unknown', 'Sin historial', 'No hay una versión guardada de esta familia para el mes consultado. Los datos se muestran solo como referencia.']
    : estadoFicha(f, hoy, { referenciaEdad });
  return `<section class="card list-print-card family-detail-page" data-record-family="${esc(f.id)}" aria-labelledby="familyDetailTitle">
    <div class="family-detail-heading">
      <button type="button" class="secondary record-back" data-action="backToDirectory">${icon('back')} Listado</button>
      <div class="family-detail-identity">
        <p class="record-context" id="familyDetailContext"><strong>Familia #${f.numero}</strong><span>${esc(nombreMes(mes))}</span></p>
        <h2 id="familyDetailTitle" tabindex="-1" aria-describedby="familyDetailContext" data-record-holder>${esc(nombrePersona(titular))}</h2>
        <p class="record-meta">
          <span class="record-situation" data-active="${!sinHistorial && f.deAlta !== false}" data-unknown="${sinHistorial}">${sinHistorial ? 'Sin historial' : f.deAlta === false ? `De baja${f.mesBaja ? ` · ${nombreMes(f.mesBaja)}` : ''}` : 'De alta'}</span>
          <span data-record-members>${miembros} ${miembros === 1 ? 'miembro' : 'miembros'}</span>
          ${numeroDeReparto ? `<span class="record-distribution-number">N.º de reparto <span data-distribution-number>${controlNumeroReparto(f, titular, numeroDeReparto(titular), soloLectura)}</span></span>` : ''}
        </p>
      </div>
      <div class="family-detail-actions">
        <button type="button" class="secondary" data-action="printListado" aria-label="Imprimir ficha">${icon('print')} Imprimir</button>
        <details class="action-menu">
          <summary aria-label="Más acciones de la familia ${f.numero}" title="Más acciones">${icon('more')}</summary>
          <div class="action-menu-panel">
            ${sinHistorial ? '' : `<button type="button" class="secondary" data-action="changeListedFamily" data-id="${esc(f.id)}" data-next-active="${f.deAlta === false}" ${soloLectura ? 'disabled' : ''}>${icon('switch')} ${f.deAlta === false ? 'Dar de alta' : 'Dar de baja'} desde ${esc(nombreMes(mes))}</button><p>Dar de baja conserva el historial familiar.</p><div class="action-menu-divider"></div>`}
            <button type="button" class="danger" data-action="deleteFamily" data-id="${esc(f.id)}" ${soloLectura ? 'disabled' : ''}>${icon('trash')} Borrar familia</button>
          </div>
        </details>
      </div>
      <span class="record-save-state" data-record-save-state role="status">Guardado automático</span>
    </div>
    ${soloLectura ? `<p class="notice family-detail-readonly">${sinHistorial ? 'No hay una versión de esta familia para este mes. Estos datos se muestran solo para consulta.' : 'Trimestre en consulta. Los datos de esta ficha son de solo lectura.'}</p>` : ''}
    <div class="list-print-heading">${logo ? `<img src="${esc(logo)}" alt="Banco de Alimentos de Tenerife">` : ''}<h2 id="listPrintTitle">Ficha de familia #${f.numero} · ${esc(trimestre)}</h2><p id="listPrintFilters"></p></div>
    <div class="table-wrap family-detail-content" id="beneficiaryTable" tabindex="0" aria-label="Datos de la familia ${f.numero}"><div class="family-record" data-open="true">

      <aside class="family-followup" aria-label="Seguimiento de la familia">
        <section class="record-shared-section" data-referral-state="${estadoComun}" aria-labelledby="recordSharedTitle">
          <div class="record-referral-heading"><h3 id="recordSharedTitle">Derivación y vigencia</h3><span class="record-referral-status" data-referral-label>${etiquetaComun}</span></div>
          <details class="record-referral-help">
            <summary>Ver detalle del estado</summary>
            <p data-referral-description aria-live="polite">${esc(descripcionComun)}</p>
          </details>
          <table class="family-record-fields" role="presentation"><tbody>
            <tr class="record-person record-common" data-row-family="${esc(f.id)}" data-row-person="${esc(titular?.id)}">
              ${comun('derivacion')}${comun('vigencia')}${comun('proximaCita')}${celdaOrigen(f, titular, opciones)}
            </tr>
          </tbody></table>
        </section>
        ${observacionesFamilia(f, { soloLectura })}
      </aside>
      <section class="record-people-section" aria-labelledby="recordPeopleTitle"><div class="record-people-heading"><h3 id="recordPeopleTitle">Miembros de la familia</h3><button type="button" class="secondary" data-action="addFamilyPerson" data-id="${esc(f.id)}" ${soloLectura ? 'disabled' : ''}>${icon('personAdd')} Añadir miembro</button></div>
      <table class="family-record-fields" role="presentation"><tbody>${[...f.personas].sort((a, b) => Number(Boolean(b.titular)) - Number(Boolean(a.titular))).map((p, i) => {
        const campos = pendientes.find(item => item.persona.id === p.id)?.campos ?? [];
        const celda = campo => listCell(f, p, campo, campos, opciones);
        const seleccionada = p.id !== titular?.id && p.id === personaSeleccionada;
        const nota = p.titular ? 'Debe tener 18 años o más.' : menorDeEdad(p, referenciaEdad) ? 'Menor: indica la fecha de nacimiento o confirma el tramo. Nombre, apellidos y documento opcionales.' : 'Adulto: indica nombre, apellidos, documento y fecha de nacimiento o tramo de edad.';
        return `<tr data-row-family="${esc(f.id)}" data-row-person="${esc(p.id)}" data-record-person-card data-selected-person="${seleccionada}" class="record-person ${p.titular ? 'record-holder-person' : ''}"><td class="record-person-heading"><div><h4 tabindex="-1">${p.titular ? 'Titular' : `Miembro ${i + 1}`}${seleccionada ? '<span class="record-selected-label">Persona seleccionada</span>' : ''}</h4></div><div class="record-person-tools"><details class="record-person-help"><summary aria-label="Requisitos de ${p.titular ? 'la persona titular' : `miembro ${i + 1}`}" title="Requisitos de los datos">?</summary><p data-record-person-note>${nota}</p></details>${!p.titular ? `<button type="button" class="danger" data-action="deleteMember" data-id="${esc(f.id)}" data-person-id="${esc(p.id)}" aria-label="Borrar miembro ${i + 1} de la familia ${f.numero}" title="Quitar miembro ${i + 1}" ${soloLectura ? 'disabled' : ''}>${icon('trash')}</button>` : ''}</div></td>${celda('nombre')}${celda('apellidos')}${celda('documento')}${celda('nacimiento')}<td class="record-age"><span class="record-field-label">Edad</span><span class="age-cell">${edadListado(f, p, referenciaEdad, soloLectura)}</span></td></tr>`;
      }).join('')}</tbody></table></section>
    </div></div>
    <div class="list-bottom-bar family-detail-footer"><div class="list-edit-history" role="group" aria-label="Historial de edición"><button type="button" class="secondary" data-action="undoListEdit" disabled>↶ Deshacer</button><button type="button" class="secondary" data-action="redoListEdit" disabled>↷ Rehacer</button></div><button type="button" class="secondary" data-action="backToDirectory">Volver al listado</button></div>
  </section>`;
}
