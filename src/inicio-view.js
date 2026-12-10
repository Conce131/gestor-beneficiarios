import { familiaEnMes, filasAltasMensuales, esAltaNoIncluida, mesesTrimestre, movimientosFamiliasPorMes, resumenTrimestral } from './actividad.mjs';
import { nombreMes, resumenMensual, erroresExportacionMensual } from './mensual.mjs';
import { miembrosContabilizados } from './reparto.mjs';
import { esc } from './utils.js';
import { icon } from './icons.js';
import { selectorMes } from './selector-mes.js';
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

function indicadoresPeriodo({ familias, personas }, { altas, bajas }) {
  const total = altas + bajas;
  const proporcion = total ? (100 * altas / total) : 0;
  return `<div class="home-report-indicators">
    <div class="home-recount">
      <h4>Recuento</h4>
      <dl class="home-counts">
        <div class="monthly-total-tile"><dt>Familias</dt><dd>${familias}</dd></div>
        <div class="monthly-total-tile"><dt>Beneficiarios</dt><dd>${personas}</dd></div>
      </dl>
    </div>
    <div class="home-movements">
      <h4>Altas y bajas</h4>
      <div class="home-movement-body">
        <div class="home-movement-ring" aria-hidden="true" ${total ? `style="--proporcion-altas:${proporcion}%"` : 'data-empty'}>
          <div class="home-movement-ring-core"><strong>${total}</strong><span>total</span></div>
        </div>
        <dl class="home-movement-legend">
          <div><dt><span class="home-movement-marker" aria-hidden="true"></span>Altas</dt><dd>${altas}</dd></div>
          <div><dt><span class="home-movement-marker home-movement-marker-baja" aria-hidden="true"></span>Bajas</dt><dd>${bajas}</dd></div>
        </dl>
      </div>
    </div>
  </div>`;
}

export function paginaInicio(familias, mensual, pendientes, duplicados, { caducadas = 0, citas = 0, citasProximas = 0, mesTrabajo = mensual.mes, hoy = new Date(), mostrarGrafico = true } = {}) {
  const r = resumenInicio(familias, mensual, pendientes, duplicados);
  const trimestral = resumenTrimestral(familias, mesTrabajo);
  const movimientos = movimientosFamiliasPorMes(familias);
  const movimientosDelMes = mes => movimientos.get(mes) ?? { altas: 0, bajas: 0 };
  const movimientosTrimestrales = mesesTrimestre(mesTrabajo).reduce((total, mes) => {
    const { altas, bajas } = movimientosDelMes(mes);
    return { altas: total.altas + altas, bajas: total.bajas + bajas };
  }, { altas: 0, bajas: 0 });
  const proximas = familiasPendientesDeCita(familias, hoy).length;
  const trimestre = `${Math.ceil(Number(mesTrabajo.slice(5, 7)) / 3)}.º trimestre de ${esc(mesTrabajo.slice(0, 4))}`;
  const enlace = (texto, vista, filtro = '', clase = 'home-secondary-link', etiqueta = '') => `<button type="button" class="home-link ${clase}" data-action="openHomeSection" data-view="${vista}" ${filtro ? `data-home-filter="${filtro}"` : ''} ${etiqueta ? `aria-label="${esc(etiqueta)}"` : ''}>${texto}</button>`;
  const tareas = [
    [proximas, 'Vigencias sin cita en los próximos 30 días', 'upcoming'],
    [caducadas, 'Vigencias caducadas', 'overdue'],
    [citas, 'Citas vencidas', 'pastAppointment'],
    [citasProximas, 'Citas próximas', 'upcomingAppointment'],
    [r.datosPendientes, 'Datos incompletos', 'incomplete'],
    [r.duplicados, 'Posibles duplicados', 'duplicates'],
  ].filter(([cantidad]) => cantidad > 0);
  const estadoPendientes = r.familias
    ? `<p class="home-clear">${icon('check')} Sin familias por revisar</p>`
    : '<p class="home-panel-note">Añade una familia o carga el listado desde Excel.</p>';
  const estadoMensual = mensual.cerrado ? 'Cifras conservadas.' : mensual.recuentoDesdeAltas ? 'Recuento automático al cierre.' : mensual.recuentoDesdeAtenciones ? 'Recuento desde atenciones.' : 'Recuento manual guardado.';
  return `<div class="home-page">
    <div class="home-heading">
      <h2>Inicio</h2>
      <div class="home-period">
        <button type="button" class="home-quarter" data-action="openWorkingQuarter" title="Abrir el trimestre de trabajo"><span>${trimestre}</span>${icon('calendar')}</button>
        <div class="monthly-period home-month-selector">${selectorMes(mensual.mes, { id: 'home-month', atributo: 'data-home-month', ocultarEtiqueta: true, comoBoton: true })}</div>
        <fieldset class="home-movement-mode">
          <legend class="visually-hidden">Presentación de altas y bajas</legend>
          <label><input class="visually-hidden" type="radio" name="home-movements" value="grafico" data-home-movements ${mostrarGrafico ? 'checked' : ''}>Con gráfico</label>
          <label><input class="visually-hidden" type="radio" name="home-movements" value="cifras" data-home-movements ${mostrarGrafico ? '' : 'checked'}>Solo cifras</label>
        </fieldset>
      </div>
    </div>
    <div class="home-panels">
      ${r.altasNoIncluidas > 0 ? `<section class="home-excluded-notice" aria-labelledby="homeExcludedTitle">
        ${icon('warning')}
        <h3 id="homeExcludedTitle">${r.altasNoIncluidas === 1 ? '1 familia de alta fuera del resumen mensual' : `${r.altasNoIncluidas} familias de alta fuera del resumen mensual`}</h3>
        ${enlace(`Revisar altas no incluidas${icon('back')}`, 'atenciones', 'altas-no-incluidas', 'home-excluded-link')}
      </section>` : ''}
      <section class="home-panel" aria-labelledby="homePendingTitle">
        <h3 id="homePendingTitle">Pendientes del listado</h3>
        ${r.pendientes ? enlace(`<strong>${r.pendientes}</strong><span>${r.pendientes === 1 ? 'Familia por revisar' : 'Familias por revisar'}</span>${icon('back')}`, 'listado', 'pending', 'home-main-value') : ''}
        ${!r.pendientes && !tareas.length ? estadoPendientes : ''}
        ${tareas.length ? `<ul class="home-task-list">${tareas.map(([cantidad, texto, filtro]) => {
          const etiqueta = filtro === 'upcomingAppointment' ? `${texto}: ${cantidad}. Citas de hoy y los próximos 7 días.` : '';
          return `<li>${enlace(`<span>${texto}</span><strong>${cantidad}</strong>${icon('back')}`, 'listado', filtro, 'home-task-link', etiqueta)}</li>`;
        }).join('')}</ul>` : ''}
        <div class="home-panel-actions">
          ${r.familias ? enlace('Ver listado completo', 'listado') : enlace('Añadir familia', 'listado', 'nueva', 'primary')}
          ${r.familias ? '' : enlace('Cargar Excel', 'importar')}
        </div>
      </section>
      <div class="home-reports">
        <section class="home-panel home-panel-monthly" aria-labelledby="homeMonthlyTitle">
          <div class="home-report-heading">
            <h3 id="homeMonthlyTitle">Resumen mensual</h3>
            <p class="home-panel-note">${esc(nombreMes(mensual.mes))}</p>
          </div>
          ${indicadoresPeriodo(r.mensual, movimientosDelMes(mensual.mes))}
          <p class="home-panel-note">${estadoMensual}</p>
          ${r.erroresMensual.length ? avisoMensual(mensual) : ''}
          <div class="home-panel-actions">
            ${enlace('Abrir resumen mensual', 'mensual', '', 'primary')}
            ${enlace('Altas y bajas', 'atenciones')}
          </div>
        </section>
        <section class="home-panel home-panel-quarterly" aria-labelledby="homeQuarterTitle">
          <div class="home-report-heading">
            <h3 id="homeQuarterTitle">Recuento trimestral</h3>
            <p class="home-panel-note">${trimestre}</p>
          </div>
          ${indicadoresPeriodo(trimestral, movimientosTrimestrales)}
          <div class="home-panel-actions">${enlace('Ver resumen trimestral', 'resumen')}</div>
        </section>
      </div>
    </div>
  </div>`;
}
