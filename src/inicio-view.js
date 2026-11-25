import { familiaEnMes, filasAltasMensuales, esAltaNoIncluida } from './actividad.mjs';
import { nombreMes, resumenMensual, erroresExportacionMensual } from './mensual.mjs';
import { miembrosContabilizados } from './reparto.mjs';
import { esc } from './utils.js';
import { icon } from './icons.js';
import { selectorMes } from './selector-mes.js';
import { obtenerPaletaInicio, estiloPaletaInicio } from './paletas-inicio.mjs';
import { familiasPendientesDeCita, idsFamiliasPorRevisar } from './tareas-listado.mjs';
import { avisoMensual } from './mensual-aviso.js';

export function resumenInicio(familias, mensual, pendientes = [], duplicados = []) {
  const registradas = familias.filter(f => miembrosContabilizados(f) > 0);
  const actuales = registradas.map(f => familiaEnMes(f, mensual.mes)).filter(Boolean);
  const idsPendientes = idsFamiliasPorRevisar(pendientes, duplicados);
  return {
    familias: registradas.length,
    beneficiarios: registradas.reduce((total, f) => total + miembrosContabilizados(f), 0),
    altas: actuales.filter(f => f.deAlta).length,
    bajas: actuales.filter(f => !f.deAlta).length,
    altasNoIncluidas: mensual.recuentoDesdeAltas || mensual.recuentoDesdeAtenciones
      ? filasAltasMensuales(mensual, familias).filter(esAltaNoIncluida).length : null,
    pendientes: idsPendientes.size,
    datosPendientes: new Set(pendientes.filter(p => p.tipo === 'datos').map(p => p.family.id)).size,
    duplicados: duplicados.length,
    mensual: resumenMensual(mensual),
    erroresMensual: erroresExportacionMensual(mensual),
  };
}

export function paginaInicio(familias, mensual, pendientes, duplicados, { caducadas = 0, citas = 0, citasProximas = 0, mesTrabajo = mensual.mes, hoy = new Date() } = {}) {
  const r = resumenInicio(familias, mensual, pendientes, duplicados);
  const proximas = familiasPendientesDeCita(familias, hoy).length;
  const elegida = obtenerPaletaInicio('intensa');
  const trimestre = Math.ceil(Number(mesTrabajo.slice(5, 7)) / 3);
  const enlace = (texto, vista, filtro = '', clase = '', etiqueta = '') => `<button type="button" class="home-link ${clase}" data-action="openHomeSection" data-view="${vista}" ${filtro ? `data-home-filter="${filtro}"` : ''} ${etiqueta ? `aria-label="${esc(etiqueta)}"` : ''}>${texto}<span class="home-link-arrow" aria-hidden="true">→</span></button>`;
  const fila = (cantidad, texto, filtro) => {
    const unidad = filtro === 'duplicates' ? (cantidad === 1 ? 'coincidencia' : 'coincidencias') : (cantidad === 1 ? 'familia' : 'familias');
    return `<li>${enlace(`<span>${texto}</span><strong>${cantidad}</strong>`, 'listado', filtro, '', `${texto}: ${cantidad} ${unidad}. ${filtro === 'upcomingAppointment' ? 'Citas de hoy y los próximos 7 días.' : 'Revisar en el listado.'}`)}</li>`;
  };
  const cifra = (valor, texto) => `<div><dt>${texto}</dt><dd>${valor}</dd></div>`;
  const situacion = (valor, texto, filtro) => enlace(`<span class="home-metric-label">${texto}</span><strong>${valor}</strong>`, 'atenciones', filtro, `home-status-tile home-status-${filtro}`, `Ver familias ${texto.toLowerCase()}: ${valor}`);
  const pendientesPrincipal = r.pendientes
    ? enlace(`<strong>${r.pendientes}</strong><span>${r.pendientes === 1 ? 'Familia por revisar' : 'Familias por revisar'}</span>`, 'listado', 'pending', 'home-main-value', `Ver ${r.pendientes} ${r.pendientes === 1 ? 'familia por revisar' : 'familias por revisar'} en el listado`)
    : `<div class="home-main-value">${icon('check')}<span>Familias del listado correctas</span></div>`;
  return `<div class="home-page" data-home-palette="${elegida.id}" style="${estiloPaletaInicio(elegida.id)}">
    <div class="home-heading"><h2>Inicio</h2><div class="home-period"><button type="button" class="home-link home-quarter" data-action="openWorkingQuarter" title="Abrir el trimestre de trabajo"><span>${trimestre}.º trimestre de ${esc(mesTrabajo.slice(0, 4))}</span>${icon('calendar')}</button><div class="monthly-period home-month-selector">${selectorMes(mensual.mes, { id: 'home-month', atributo: 'data-home-month', ocultarEtiqueta: true, comoBoton: true })}</div></div></div>
    <section class="home-register" aria-label="Registros guardados"><dl class="home-register-totals">${cifra(r.familias, 'Familias registradas')}${cifra(r.beneficiarios, 'Beneficiarios registrados')}</dl><div class="home-register-link"><span>Incluye bajas y archivadas.</span>${enlace('Abrir listado', 'listado', 'registradas')}</div></section>
    ${!r.familias ? `<div class="home-welcome"><strong>Empieza con tu listado</strong><div class="actions">${enlace('Añadir familia', 'listado', 'nueva')}${enlace('Cargar Excel', 'importar')}</div></div>` : ''}
    ${proximas ? `<section class="home-renewal-notice" aria-labelledby="homeRenewalTitle">${icon('calendar')}<div><h3 id="homeRenewalTitle">${proximas === 1 ? '1 familia con vigencia próxima a vencer' : `${proximas} familias con vigencia próxima a vencer`} sin cita concertada</h3><p>Vencen en los próximos 30 días desde hoy. Pide a las familias que soliciten cita para la renovación. El listado muestra todas las próximas a vencer, también las que ya tienen cita.</p></div>${enlace('Ver familias', 'listado', 'upcoming', '', `Ver ${proximas} ${proximas === 1 ? 'familia cuya vigencia vence' : 'familias cuyas vigencias vencen'} en los próximos 30 días`)}</section>` : ''}
    <div class="home-panels">
      <section class="home-panel home-panel-pending" data-clear="${r.pendientes === 0}" aria-labelledby="homePendingTitle"><div class="home-panel-heading">${icon('list')}<h3 id="homePendingTitle">Pendientes del listado</h3></div>${pendientesPrincipal}<ul class="home-task-list">${fila(caducadas, 'Vigencias caducadas', 'overdue')}${fila(citas, 'Citas vencidas', 'pastAppointment')}${fila(citasProximas, 'Citas próximas', 'upcomingAppointment')}${fila(r.datosPendientes, 'Datos incompletos', 'incomplete')}${r.duplicados ? fila(r.duplicados, 'Posibles duplicados', 'duplicates') : ''}</ul>${r.pendientes ? '<p class="home-panel-note">Cada familia cuenta una vez, aunque tenga varias tareas.</p>' : ''}${enlace('Ver listado completo', 'listado', '', 'home-panel-footer')}</section>
      <section class="home-panel home-panel-active" aria-labelledby="homeActiveTitle"><div class="home-panel-heading">${icon('switch')}<h3 id="homeActiveTitle">Altas y bajas</h3></div><div class="home-pair" role="group" aria-label="Situación de las familias">${situacion(r.altas, 'De alta', 'altas')}${situacion(r.bajas, 'De baja', 'bajas')}${r.altasNoIncluidas === null ? '' : situacion(r.altasNoIncluidas, 'Altas no incluidas', 'altas-no-incluidas')}</div>${enlace('Gestionar altas y bajas', 'atenciones', '', 'home-panel-footer')}</section>
      <section class="home-panel home-panel-monthly" aria-labelledby="homeMonthlyTitle"><div class="home-panel-heading">${icon('calendar')}<h3 id="homeMonthlyTitle">Resumen mensual</h3></div><dl class="home-pair">${cifra(r.mensual.familias, 'Familias')}${cifra(r.mensual.personas, 'Beneficiarios')}</dl><p class="home-panel-note">${mensual.cerrado ? 'Cifras conservadas.' : mensual.recuentoDesdeAltas ? 'Recuento automático al cierre.' : mensual.recuentoDesdeAtenciones ? 'Recuento desde atenciones.' : 'Recuento manual guardado.'}</p>${r.erroresMensual.length ? avisoMensual(mensual) : ''}${enlace('Abrir resumen mensual', 'mensual', '', 'home-panel-footer')}</section>
    </div>
    <nav class="home-shortcuts" aria-label="Accesos directos">${enlace(`${icon('list')} Listado trimestral`, 'listado')}${enlace(`${icon('grid')} Resumen trimestral`, 'resumen')}${enlace(`${icon('excel')} Cargar Excel`, 'importar')}${enlace(`${icon('switch')} Reparto de alimentos`, 'reparto')}</nav>
  </div>`;
}
