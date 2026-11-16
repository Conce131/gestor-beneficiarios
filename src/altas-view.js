import { filasAltas, finMes, visibleEnTrimestre, altasNoIncluidas } from './actividad.mjs';
import { nombreMes } from './mensual.mjs';
import { miembrosContabilizados } from './reparto.mjs';
import { esc, fmt } from './utils.js';
import { icon } from './icons.js';

function situacionCierre(incluida, motivo, desconocida, mesBaja = '') {
  if (desconocida) return 'Sin historial';
  if (incluida) return 'Vigencia válida';
  if (motivo === 'De baja') return `De baja${mesBaja ? ` desde ${nombreMes(mesBaja)}` : ''}`;
  if (motivo?.includes('más de 90 días')) return 'Caducada > 90 días';
  if (motivo?.includes('cita')) return 'Sin cita válida';
  if (motivo === 'Sin miembros completos') return 'Datos incompletos';
  return 'Sin vigencia válida';
}

function accionesFamilia(f, mes, desconocida, cuadricula = false) {
  const accion = f.deAlta === false ? 'Dar de alta' : 'Dar de baja';
  const descripcion = `${accion} a la familia ${f.numero} desde ${nombreMes(mes)}`;
  return `<div class="active-family-actions">${desconocida ? '' : `<button type="button" class="${cuadricula || f.deAlta === false ? 'secondary' : 'danger'}" data-action="changeActiveFamily" data-id="${esc(f.id)}" data-next-active="${f.deAlta === false}" aria-label="${esc(descripcion)}" title="${esc(descripcion)}">${cuadricula ? icon(f.deAlta === false ? 'personAdd' : 'personRemove') : accion}</button>`}<button type="button" class="secondary" data-action="activeFamily" data-id="${esc(f.id)}" aria-label="Ver familia ${f.numero} en el listado" title="Ver familia ${f.numero} en el listado">${cuadricula ? icon('eye') : 'Ver listado'}</button></div>`;
}

function tarjetaFamilia({ familia: f, incluida, motivo, desconocida }, mes) {
  const t = f.personas.find(p => p.titular) ?? f.personas[0];
  const nombre = [t?.nombre, t?.apellidos].filter(Boolean).join(' ') || 'Titular sin nombre';
  const miembros = miembrosContabilizados(f);
  const razon = motivo || 'Vigencia válida';
  const cierre = situacionCierre(incluida, motivo, desconocida, f.mesBaja);
  const detalle = !incluida && !desconocida && f.deAlta !== false ? `De alta · ${cierre}` : cierre;
  return `<li class="active-family-card" data-active-row="${esc(f.id)}" data-included="${incluida}" data-status="${desconocida ? 'desconocida' : f.deAlta === false ? 'baja' : 'alta'}"><div class="active-card-heading"><strong class="active-card-number" aria-label="Familia ${f.numero}">#${f.numero}</strong><span class="active-card-inclusion" aria-label="${incluida ? 'Incluida' : 'No incluida'} en el recuento mensual">${incluida ? 'Incluida' : 'No incluida'}</span></div><strong class="active-card-holder">${esc(nombre)}</strong><div class="active-card-meta"><span aria-label="Documento: ${esc(t?.documento || 'Sin documento')}">${esc(t?.documento || 'Sin documento')}</span><span>${miembros} ${miembros === 1 ? 'miembro' : 'miembros'}</span></div><div class="active-card-footer"><p class="active-card-reason" title="${esc(razon)}">${esc(detalle)}</p>${accionesFamilia(f, mes, desconocida, true)}</div></li>`;
}

export function paginaAltas(datos, familias, consulta = '', filtro = '', { modo = 'tabla' } = {}) {
  const cuadricula = modo === 'cuadricula';
  const estados = filasAltas(familias, datos.mes).filter(f => miembrosContabilizados(f.familia) > 0);
  const registradas = estados.map(f => f.familia);
  const incluidas = estados.filter(f => f.incluida).length;
  const bajas = estados.filter(f => !f.desconocida && f.familia.deAlta === false).length;
  const altasFuera = altasNoIncluidas(familias, datos.mes).length;
  const fueraMensual = estados.filter(f => !f.incluida).length;
  const q = consulta.trim().toLocaleLowerCase('es');
  const numero = /^#\d+$/.test(q) ? Number(q.slice(1)) : null;
  const alcanceCompleto = ['registradas', 'altas', 'bajas', 'altas-no-incluidas', 'incluidas', 'excluidas'].includes(filtro);
  const filas = estados.filter(({ familia: f, incluida, desconocida }) => {
    if (!alcanceCompleto && !visibleEnTrimestre(f, datos.mes)) return false;
    const texto = `${f.numero} ${f.personas.map(p => `${p.nombre ?? ''} ${p.apellidos ?? ''} ${p.documento ?? ''}`).join(' ')}`.toLocaleLowerCase('es');
    const coincide = filtro === 'altas-no-incluidas' ? !desconocida && f.deAlta === true && !incluida : filtro === 'altas' ? !desconocida && f.deAlta === true : filtro === 'bajas' ? !desconocida && f.deAlta === false : !filtro || filtro === 'registradas' || incluida === (filtro === 'incluidas');
    return (!q || (numero !== null ? f.numero === numero : texto.includes(q))) && coincide;
  }).sort((a, b) => a.familia.numero - b.familia.numero);
  const vacio = `<div class="empty-state"><strong>${consulta || filtro ? 'No hay coincidencias' : 'No hay familias para este mes'}</strong><p>${consulta || filtro ? 'Prueba otra búsqueda o selecciona «Todas (incluye archivadas)» en Mostrar.' : 'Añade las familias o carga tu Excel desde el listado trimestral.'}</p>${!consulta && !filtro ? '<div class="actions"><button class="secondary" data-action="section" data-view="listado">Ir al listado</button></div>' : ''}</div>`;


  return `<section class="card attendance-page attendance-compact" data-active-view="${cuadricula ? 'cuadricula' : 'lista'}"><div class="attendance-heading monthly-section-heading"><div><p class="section-eyebrow">Mensual</p><h2>Altas y bajas <span class="attendance-heading-period monthly-section-period">· ${esc(nombreMes(datos.mes))}</span></h2><p>Recuento al ${fmt(finMes(datos.mes))} para prever el siguiente mes.</p></div><div class="monthly-section-actions"><button class="secondary" data-action="section" data-view="mensual">Resumen mensual</button></div></div>
  ${datos.recuentoDesdeAltas && datos.historialIncompleto ? '<p class="notice monthly-section-notice" data-tone="error">No hay historial suficiente para reconstruir este mes. El Excel automático queda pendiente; conserva las cifras anteriores o utiliza el recuento manual.</p>' : ''}
  ${!datos.recuentoDesdeAltas ? `<div class="notice monthly-section-notice" data-tone="info"><p>${datos.recuentoDesdeAtenciones ? 'Este mes cuenta las atenciones guardadas. Las altas y bajas no actualizan esas cifras.' : 'Este mes utiliza cifras manuales. Las altas y bajas no actualizan esas cifras.'}</p><button class="secondary" data-action="useActiveFamilies">Usar recuento automático</button></div>` : ''}
  <div class="attendance-summary"><div><strong>${incluidas}</strong><span>Familias incluidas de ${registradas.length} (total)</span></div><div><strong>${bajas}</strong><span>De baja</span></div><div><strong>${fueraMensual}</strong><span>Fuera del recuento mensual</span></div><button type="button" class="active-excluded-total" data-action="reviewExcludedActiveFamilies" data-warning="${altasFuera > 0}" aria-pressed="${filtro === 'altas-no-incluidas'}" aria-label="Altas no incluidas: ${altasFuera} familias. Filtrar para revisar."><strong>${altasFuera}</strong><span>${icon('edit')} Altas no incluidas</span>${altasFuera ? '<small>Revisar antes de enviar →</small>' : ''}</button></div>
  <div class="attendance-filters"><label>Buscar familia<span class="clearable-field"><input type="search" data-active-search value="${esc(consulta)}" placeholder="Número, nombre o documento"><button type="button" class="field-clear" data-clear-field aria-label="Limpiar búsqueda" ${consulta ? '' : 'hidden'}>×</button></span></label><label>Mostrar<select data-active-filter><option value="">Del trimestre</option><option value="registradas" ${filtro === 'registradas' ? 'selected' : ''}>Todas (incluye archivadas)</option><option value="altas" ${filtro === 'altas' ? 'selected' : ''}>De alta</option><option value="bajas" ${filtro === 'bajas' ? 'selected' : ''}>De baja (incluye archivadas)</option><option value="altas-no-incluidas" ${filtro === 'altas-no-incluidas' ? 'selected' : ''}>Altas no incluidas</option><option value="incluidas" ${filtro === 'incluidas' ? 'selected' : ''}>Incluidas en el mensual</option><option value="excluidas" ${filtro === 'excluidas' ? 'selected' : ''}>Fuera del mensual</option></select></label><button type="button" class="secondary active-list-action" data-action="openExcludedActiveListing" ${filtro === 'altas-no-incluidas' ? '' : 'disabled'} title="${filtro === 'altas-no-incluidas' ? `Abrir todas las altas no incluidas de ${esc(nombreMes(datos.mes))} en el listado` : 'Selecciona Altas no incluidas para abrirlas en el listado'}">${icon('edit')} Ver en listado</button><div class="active-view-switch" role="group" aria-label="Vista de familias"><button type="button" class="secondary" data-action="activeView" data-mode="tabla" aria-pressed="${!cuadricula}">${icon('list')} Lista</button><button type="button" class="secondary" data-action="activeView" data-mode="cuadricula" aria-pressed="${cuadricula}">${icon('grid')} Cuadrícula</button></div></div>
  <details class="attendance-help"><summary>Cómo se cuentan las familias</summary><p>Se incluyen las familias de alta con vigencia al día al cierre del mes. Si lleva entre 1 y 90 días caducada, necesitan una cita válida no anterior al cierre del mes ni posterior a vigencia + 90 días. Sin cita válida o desde el día 91 quedan excluidas. Las altas y bajas se aplican desde ${esc(nombreMes(datos.mes))} y conservan el histórico. «Altas no incluidas» compara las fechas con el cierre del mes; «Por revisar» comprueba los datos pendientes a día de hoy. Para abrir todas las altas no incluidas, selecciona ese filtro y pulsa «Ver en listado» en la barra. Para editar los datos, pulsa ${cuadricula ? 'el icono del ojo (Ver listado)' : '«Ver listado»'}.</p></details>
  ${cuadricula ? `<div class="attendance-table-wrap active-family-grid-wrap" tabindex="0" aria-label="Cuadrícula de familias del mes">${filas.length ? `<ul class="active-family-grid">${filas.map(fila => tarjetaFamilia(fila, datos.mes)).join('')}</ul>` : vacio}</div>` : `<div class="table-wrap attendance-table-wrap" tabindex="0" aria-label="Familias del mes"><table class="attendance-table active-families-table"><thead><tr><th>Familia</th><th>Titular</th><th>Recuento</th><th>Situación al cierre</th><th>Acciones</th></tr></thead><tbody>${filas.map(({ familia: f, incluida, motivo, desconocida }) => {
    const t = f.personas.find(p => p.titular) ?? f.personas[0];
    return `<tr data-active-row="${esc(f.id)}" data-status="${desconocida ? 'desconocida' : f.deAlta === false ? 'baja' : 'alta'}" class="${incluida ? 'attendance-marked' : ''}" data-included="${incluida}"><td class="attendance-family-number">#${f.numero}</td><td class="active-family-holder"><strong>${esc([t?.nombre, t?.apellidos].filter(Boolean).join(' ') || 'Titular sin nombre')}</strong><small>${t?.documento ? esc(t.documento) : 'Sin documento'}</small></td><td><span class="badge ${desconocida ? 'unknown' : f.deAlta === false ? 'inactive' : incluida ? 'ok' : 'warn'}">${incluida ? 'Incluida' : 'No incluida'}</span></td><td title="${esc(motivo || 'De alta y con vigencia válida')}">${esc(situacionCierre(incluida, motivo, desconocida, f.mesBaja))}</td><td>${accionesFamilia(f, datos.mes, desconocida)}</td></tr>`;
  }).join('') || `<tr><td colspan="5" class="empty">${vacio}</td></tr>`}</tbody></table></div>`}</section>`;
}
