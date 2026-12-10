import { estadoMensual, resumenMensual, familiasRevisionMensual } from './mensual.mjs';
import { esc } from './utils.js';
import { icon } from './icons.js';
import { altasNoIncluidas } from './actividad.mjs';

function botonRevisarListado(accion, aviso) {
  return `<button type="button" class="secondary" data-action="${accion}" aria-describedby="${aviso}">${icon('list')} Revisar en el listado</button>`;
}

export function avisoAltasNoIncluidas(datos, familias) {
  if (datos.cerrado || !datos.recuentoDesdeAltas) return '';
  const cantidad = altasNoIncluidas(familias, datos.mes).length;
  if (!cantidad) return '';
  return `<div class="monthly-status monthly-excluded-notice" data-check="warn" role="status">
    ${icon('warning')}<p id="monthlyExcludedNotice" class="monthly-status-copy"><strong>${cantidad === 1 ? '1 familia de alta fuera del recuento.' : `${cantidad} familias de alta fuera del recuento.`}</strong> Revisa su situación antes de enviar.</p>
    <div class="monthly-status-actions">${botonRevisarListado('openExcludedActiveListing', 'monthlyExcludedNotice')}</div>
  </div>`;
}

// Inicio y Resumen mensual comparten el aviso y la acción de revisión.
export function avisoMensual(datos, familias = [], { enResumen = false } = {}) {
  const estado = estadoMensual(datos);
  // El aviso ámbar ya pide revisar estas altas; no mostrar a la vez un «listo».
  if (estado.tipo !== 'error' && datos.recuentoDesdeAltas && !datos.cerrado && altasNoIncluidas(familias, datos.mes).length) return '';
  const pendientes = familiasRevisionMensual(datos);
  const error = estado.tipo === 'error';
  const guardado = enResumen && datos.cerrado && !error;
  let texto = estado.texto;
  if (error) {
    if (pendientes.length) texto = `Datos pendientes en ${pendientes.length === 1 ? '1 familia' : `${pendientes.length} familias`}.`;
    else if (!datos.entidad.trim()) texto = 'Escribe el nombre de la entidad.';
    else if (!resumenMensual(datos).coincide) texto = 'Los totales no coinciden.';
    else texto = 'Revisa el recuento antes de enviar.';
  } else if (guardado) texto = 'Se muestran las cifras del cierre de este mes.';
  else if (estado.tipo === 'ok') texto = enResumen ? 'Listo para generar el Excel.' : 'Recuento correcto. Listo para generar el Excel.';
  const r = resumenMensual(datos);
  if (!r.coincide) texto += ` ${r.personas} personas por familias y ${r.porEdad} por edades (diferencia: ${Math.abs(r.diferencia)}).`;
  const titulo = error ? 'Por revisar' : guardado ? 'Cifras guardadas.' : enResumen && estado.tipo === 'ok' ? 'Los recuentos coinciden.' : '';
  return `<div class="monthly-status" data-check="${guardado ? 'saved' : estado.tipo}" role="status">
    ${icon(error ? 'warning' : 'check')}<p id="monthlyStatusNotice" class="monthly-status-copy">${titulo ? `<strong>${titulo}</strong> ` : ''}${esc(texto)}</p>
    <div class="monthly-status-actions">${pendientes.length ? botonRevisarListado('reviewMonthlyFamilies', 'monthlyStatusNotice') : enResumen && !r.coincide ? '<a href="#monthlyCountTitle">Revisar cifras</a>' : ''}${error ? `<details class="monthly-status-details"><summary>Detalles</summary><div class="help-panel"><p>${esc(estado.texto)}</p></div></details>` : ''}</div>
  </div>`;
}
