import { filasAltasMensuales, finMes, visibleEnTrimestre, esAltaNoIncluida } from './actividad.mjs';
import { nombreMes, resumenMensual } from './mensual.mjs';
import { miembrosContabilizados } from './reparto.mjs';
import { numeroRepartoValido } from './numeros-reparto.mjs';
import { esc, fmt } from './utils.js';
import { desplazarMes } from './periodos-trabajo.mjs';
import { icon } from './icons.js';
import { barraMensual } from './mensual-view.js';

function situacionCierre({ familia, incluida, motivo, desconocida, fueraDeModelo }, automatico) {
  if (!familia) return 'Ficha no disponible';
  if (desconocida) return 'Sin historial';
  if (familia.deAlta === false) return `De baja${familia.mesBaja ? ` desde ${nombreMes(familia.mesBaja)}` : ''}`;
  if (fueraDeModelo) return 'Más de 10 miembros';
  if (!automatico) return 'De alta';
  if (incluida) return 'Vigencia válida';
  if (motivo?.includes('más de 90 días')) return 'Caducada > 90 días';
  if (motivo?.includes('cita')) return 'Sin cita válida';
  if (motivo === 'Sin miembros completos') return 'Datos incompletos';
  return 'Sin vigencia válida';
}

function accionesFamilia(f, mes, desconocida) {
  if (!f) return '';
  const alta = f.deAlta === false;
  const accion = alta ? 'Dar de alta' : 'Dar de baja';
  const descripcion = `${accion} a la familia ${f.numero} desde ${nombreMes(mes)}`;
  const cambiar = desconocida ? '' : `<button type="button" class="${alta ? 'secondary' : 'danger'}" data-action="changeActiveFamily" data-id="${esc(f.id)}" data-next-active="${alta}" aria-label="${esc(descripcion)}" title="${esc(descripcion)}">${accion}</button>`;
  const ver = `<button type="button" class="secondary" data-action="activeFamily" data-id="${esc(f.id)}" aria-label="Ver familia ${f.numero} en el listado" title="Ver familia ${f.numero} en el listado">Ver listado</button>`;
  return `<div class="active-family-actions">${cambiar}${ver}</div>`;
}

function prepararFila(fila, automatico, numeroDeReparto) {
  const { familia, registro, incluida, desconocida } = fila;
  const t = familia?.personas.find(p => p.titular) ?? familia?.personas[0];
  const titular = [t?.nombre, t?.apellidos].filter(Boolean).join(' ').trim() || 'Titular sin nombre';
  const documento = !registro || registro.titular === titular ? t?.documento : '';
  const situacion = situacionCierre(fila, automatico);
  return { ...fila,
    id: familia?.id ?? registro.familiaId, numero: registro?.numero ?? familia.numero,
    nombre: registro?.titular ?? titular,
    documento, reparto: documento ? numeroDeReparto?.(t) : undefined,
    miembros: registro?.personas.length ?? miembrosContabilizados(familia),
    estado: desconocida ? 'desconocida' : familia.deAlta === false ? 'baja' : 'alta',
    situacion, detalle: (automatico || desconocida) && fila.motivo ? fila.motivo : situacion,
    etiquetaRecuento: incluida ? 'Incluida' : fila.fueraDeModelo ? 'Fuera del modelo' : 'No incluida',
  };
}

function tarjetaFamilia(fila, mes, automatico) {
  const { familia, id, numero, nombre, documento, reparto, miembros, incluida, desconocida, estado, situacion, detalle } = fila;
  let etiqueta = fila.etiquetaRecuento;
  if (!incluida && !fila.fueraDeModelo) {
    if (desconocida) etiqueta = 'Sin historial';
    else if (estado === 'baja') etiqueta = 'De baja';
    else if (automatico || incluida === null) etiqueta = situacion;
  }
  const personas = `${miembros} ${miembros === 1 ? 'miembro' : 'miembros'}`;
  return `<li class="active-family-card" data-active-row="${esc(id)}" data-included="${incluida}" data-status="${estado}">
    <div class="active-card-heading"><span class="active-card-number">Familia #${numero}</span><span class="active-card-inclusion" title="${esc(detalle)}">${esc(etiqueta)}</span></div>
    <div class="active-card-identity"><strong class="active-card-holder">${esc(nombre)}</strong><div class="active-card-document"><span>Documento</span><span>${esc(documento || '—')}</span>${reparto ? `<span class="active-card-distribution">Reparto <strong>${esc(reparto)}</strong></span>` : ''}</div></div>
    <div class="active-card-footer"><span class="active-card-members">${personas}</span>${accionesFamilia(familia, mes, desconocida)}</div>
  </li>`;
}

function botonRecuento(total, etiqueta, valor, filtro) {
  return `<button type="button" class="monthly-total-tile" data-action="filterActiveFamilies" data-filter="${valor}" aria-pressed="${filtro === valor}"><span>${etiqueta}</span><strong>${total}</strong></button>`;
}

export function paginaAltas(datos, familias, consulta = '', filtro = '', { modo = 'tabla', soloResultados = false, numeroDeReparto = null, meses = {} } = {}) {
  const cuadricula = modo === 'cuadricula';
  const tieneDetalle = datos.recuentoDesdeAltas || datos.recuentoDesdeAtenciones;
  const automatico = datos.recuentoDesdeAltas && !datos.cerrado;
  const estados = filasAltasMensuales(datos, familias).map(fila => prepararFila(fila, automatico, numeroDeReparto));
  if (!tieneDetalle && ['incluidas', 'excluidas', 'altas-no-incluidas'].includes(filtro)) filtro = '';
  const q = consulta.trim().toLocaleLowerCase('es');
  const numero = /^#\d+$/.test(q) ? Number(q.slice(1)) : null;
  const buscarSoloReparto = numeroDeReparto && /^@\d+$/.test(q);
  const repartoBuscado = numeroDeReparto ? numeroRepartoValido(buscarSoloReparto ? q.slice(1) : q) : null;
  const alcanceCompleto = ['registradas', 'altas', 'bajas', 'altas-no-incluidas', 'incluidas', 'excluidas'].includes(filtro);
  const coincideFiltro = {
    'altas-no-incluidas': esAltaNoIncluida,
    altas: fila => fila.estado === 'alta',
    bajas: fila => fila.estado === 'baja',
    incluidas: fila => fila.incluida === true,
    excluidas: fila => fila.incluida === false,
  }[filtro];
  const filas = estados.filter(fila => {
    const { familia, registro, nombre, numero: numeroFila } = fila;
    if (!alcanceCompleto && !registro && !visibleEnTrimestre(familia, datos.mes)) return false;
    if (coincideFiltro && !coincideFiltro(fila)) return false;
    const coincideReparto = repartoBuscado !== null && fila.reparto === repartoBuscado;
    if (buscarSoloReparto) return coincideReparto;
    if (numero !== null) return numeroFila === numero;
    if (!q || coincideReparto) return true;
    const personas = familia?.personas.map(p => `${p.nombre ?? ''} ${p.apellidos ?? ''} ${p.documento ?? ''}`).join(' ') ?? '';
    const texto = `${numeroFila} ${nombre} ${personas}`.toLocaleLowerCase('es');
    return texto.includes(q);
  }).sort((a, b) => a.numero - b.numero);
  const vacio = `<div class="empty-state"><strong>${consulta || filtro ? 'No hay coincidencias' : 'No hay familias para este mes'}</strong><p>${consulta || filtro ? 'Prueba otra búsqueda o selecciona «Todas (incluye archivadas)» en Mostrar.' : 'Añade las familias o carga tu Excel desde el listado trimestral.'}</p>${!consulta && !filtro ? '<div class="actions"><button class="secondary" data-action="section" data-view="listado">Ir al listado</button></div>' : ''}</div>`;
  const columnas = 4 + (tieneDetalle ? 1 : 0) + (numeroDeReparto ? 1 : 0);
  const resultados = cuadricula
    ? (filas.length ? `<ul class="active-family-grid" role="list">${filas.map(fila => tarjetaFamilia(fila, datos.mes, automatico)).join('')}</ul>` : vacio)
    : `<table class="attendance-table active-families-table"${numeroDeReparto ? ' data-distribution' : ''}><thead><tr><th>Familia</th><th>Titular</th>${tieneDetalle ? '<th>Recuento</th>' : ''}<th>Situación al cierre</th>${numeroDeReparto ? '<th class="active-family-distribution" scope="col">N.º de reparto</th>' : ''}<th>Acciones</th></tr></thead><tbody>${filas.map(({ familia, id, numero, nombre, documento, reparto, incluida, desconocida, estado, situacion, detalle, etiquetaRecuento }) => {
      const tono = incluida ? 'ok' : desconocida ? 'unknown' : estado === 'baja' ? 'inactive' : 'warn';
      const celdaReparto = numeroDeReparto ? `<td class="active-family-distribution distribution-number">${esc(reparto ?? '—')}</td>` : '';
      return `<tr data-active-row="${esc(id)}" data-status="${estado}" class="${incluida ? 'attendance-marked' : ''}" data-included="${incluida}"><td class="attendance-family-number">#${numero}</td><td class="active-family-holder"><strong>${esc(nombre)}</strong>${documento ? `<small>${esc(documento)}</small>` : ''}</td>${tieneDetalle ? `<td class="active-family-count"><span class="badge ${tono}">${etiquetaRecuento}</span></td>` : ''}<td class="active-family-situation" title="${esc(detalle)}">${esc(situacion)}</td>${celdaReparto}<td>${accionesFamilia(familia, datos.mes, desconocida)}</td></tr>`;
    }).join('') || `<tr><td colspan="${columnas}" class="empty">${vacio}</td></tr>`}</tbody></table>`;
  if (soloResultados) return resultados;

  const prevision = datos.mes === '9999-12' ? '' : nombreMes(desplazarMes(datos.mes, 1));
  const incluidas = resumenMensual(datos).familias;
  const bajas = estados.filter(f => f.estado === 'baja').length;
  const altasFuera = estados.filter(esAltaNoIncluida).length;
  const fueraMensual = estados.filter(f => f.incluida === false).length;
  let avisoOrigen = '';
  if (!tieneDetalle) avisoOrigen = 'Este mes utiliza cifras manuales por tamaño de familia.';
  else if (datos.recuentoDesdeAtenciones) avisoOrigen = 'Este mes cuenta las atenciones guardadas. Las altas y bajas no actualizan esas cifras.';
  else if (datos.cerrado) avisoOrigen = 'El resumen y el reparto usan las familias y los miembros conservados al guardar este mes.';
  const abrirListado = filtro === 'altas-no-incluidas';


  return `<section class="card attendance-page attendance-compact" data-active-view="${cuadricula ? 'cuadricula' : 'lista'}" aria-labelledby="activeFamiliesTitle">
  <div class="monthly-heading active-heading">
    <div><h2 id="activeFamiliesTitle" tabindex="-1">Altas y bajas <span class="monthly-heading-period">${esc(nombreMes(datos.mes))}</span></h2>
    <p>Recuento al ${fmt(finMes(datos.mes))}${prevision ? ` para prever los alimentos de ${esc(prevision)}` : ''}.</p></div>
    ${barraMensual(datos, meses)}
  </div>
  <div class="monthly-totals active-counts" data-count-source="${tieneDetalle ? 'detalle' : 'manual'}" role="group" aria-label="Recuentos de familias">
    ${tieneDetalle ? botonRecuento(incluidas, 'Familias incluidas', 'incluidas', filtro) : `<div class="monthly-total-tile"><span>Familias en el resumen</span><strong>${incluidas}</strong></div>`}
    ${botonRecuento(estados.length, 'Total de familias', 'registradas', filtro)}
    ${botonRecuento(bajas, 'De baja', 'bajas', filtro)}
    ${tieneDetalle ? `${botonRecuento(fueraMensual, 'Fuera del mensual', 'excluidas', filtro)}
    <button type="button" class="monthly-total-tile" data-action="reviewExcludedActiveFamilies" data-warning="${altasFuera > 0}" aria-pressed="${filtro === 'altas-no-incluidas'}" aria-label="Altas no incluidas: ${altasFuera} familias. Filtrar para revisar."><span>Altas no incluidas</span><strong>${altasFuera}</strong></button>` : ''}
  </div>
  <div class="active-workspace">
  ${datos.recuentoDesdeAltas && datos.historialIncompleto ? '<p class="notice monthly-section-notice" data-tone="error">No hay historial suficiente para reconstruir este mes. El Excel automático queda pendiente; conserva las cifras anteriores o utiliza el recuento manual.</p>' : ''}
  ${avisoOrigen ? `<div class="notice monthly-section-notice" data-tone="info"><p>${avisoOrigen}</p>${!datos.recuentoDesdeAltas ? '<button class="secondary" data-action="useActiveFamilies">Usar recuento automático</button>' : ''}</div>` : ''}
  <div class="attendance-filters">
    <label>Buscar familia<span class="clearable-field"><input type="search" data-active-search value="${esc(consulta)}" ${numeroDeReparto ? 'placeholder="Familia, @reparto, nombre o documento" title="Ejemplo de búsqueda por número de reparto: @104"' : 'placeholder="Número, nombre o documento"'}><button type="button" class="field-clear" data-clear-field aria-label="Limpiar búsqueda" ${consulta ? '' : 'hidden'}>×</button></span></label>
    <label>Mostrar<select data-active-filter><option value="">Del trimestre</option><option value="registradas" ${filtro === 'registradas' ? 'selected' : ''}>Todas (incluye archivadas)</option><option value="altas" ${filtro === 'altas' ? 'selected' : ''}>De alta</option><option value="bajas" ${filtro === 'bajas' ? 'selected' : ''}>De baja (incluye archivadas)</option>${tieneDetalle ? `<option value="altas-no-incluidas" ${filtro === 'altas-no-incluidas' ? 'selected' : ''}>Altas no incluidas</option><option value="incluidas" ${filtro === 'incluidas' ? 'selected' : ''}>Incluidas en el mensual</option><option value="excluidas" ${filtro === 'excluidas' ? 'selected' : ''}>Fuera del mensual</option>` : ''}</select></label>
    ${tieneDetalle ? `<button type="button" class="secondary active-list-action" data-action="openExcludedActiveListing" ${abrirListado ? '' : 'disabled'} title="${abrirListado ? `Abrir todas las altas no incluidas de ${esc(nombreMes(datos.mes))} en el listado` : 'Selecciona Altas no incluidas para abrirlas en el listado'}">${icon('edit')} Ver en listado</button>` : ''}
    <div class="active-view-switch" role="group" aria-label="Vista de familias"><button type="button" class="secondary" data-action="activeView" data-mode="tabla" aria-pressed="${!cuadricula}">${icon('list')} Lista</button><button type="button" class="secondary" data-action="activeView" data-mode="cuadricula" aria-pressed="${cuadricula}">${icon('grid')} Cuadrícula</button></div>
  </div>
  <div class="active-workspace-actions">
    <details class="attendance-help"><summary>Cómo se cuentan las familias</summary><p>El recuento automático incluye las familias de alta con vigencia válida al cierre del mes. Entre el día 1 y el 90 de caducidad hace falta una cita entre el cierre y el último día de ese plazo. Las altas y bajas se aplican desde ${esc(nombreMes(datos.mes))}.</p></details>
    <button type="button" class="secondary" data-action="section" data-view="mensual" aria-label="Ver resumen mensual">Ver resumen</button>
  </div>
  <div class="table-wrap attendance-table-wrap active-family-results" tabindex="0" aria-label="Familias del mes">${resultados}</div>
  </div></section>`;
}
