import { GRUPOS_MENSUALES, resumenMensual, nombreMes } from './mensual.mjs';
import { avisoMensual, avisoAltasNoIncluidas } from './mensual-aviso.js';
import { esc } from './utils.js';
import { icon } from './icons.js';
import { selectorMes } from './selector-mes.js';
import { CORREO_ALMACEN } from './mensual-envio.js';
import { desplazarMes } from './periodos-trabajo.mjs';
import keyArrowUp from './assets/key-arrow-up.svg';
import keyArrowDown from './assets/key-arrow-down.svg';
import keyArrowLeft from './assets/key-arrow-left.svg';
import keyArrowRight from './assets/key-arrow-right.svg';

export function barraMensual(datos, meses, { exportar = false } = {}) {
  return `<div class="monthly-period" aria-label="Periodo del resumen mensual">
    ${selectorMes(datos.mes)}
    ${historialMensual(datos.mes, meses)}
    ${exportar ? `<button class="primary" data-action="exportMonthly">${icon('excel')} Generar Excel mensual</button>` : ''}
  </div>`;
}

function historialMensual(mesActual, meses) {
  const guardados = Object.keys(meses).sort().reverse();
  return `<details class="month-history"${guardados.length ? '' : ' hidden'}>
    <summary>Meses guardados <span>${guardados.length}</span></summary>
    <div class="help-panel">
      <label>Abrir un mes guardado<select data-month-history>${opcionesHistorialMensual(guardados, mesActual)}</select></label>
      <p>También puedes consultar cualquier mes con el selector de mes de cierre.</p>
    </div>
  </details>`;
}

export function opcionesHistorialMensual(guardados, mesActual) {
  return '<option value="">Seleccionar mes…</option>' + guardados.map(mes =>
    `<option value="${mes}" ${mes === mesActual ? 'selected' : ''}>${esc(nombreMes(mes))}</option>`).join('');
}

export function totalesMensuales(datos, bloque = 'estado', familias = []) {
  if (bloque === 'estado') {
    return avisoMensual(datos, familias, { enResumen: true });
  }
  const r = resumenMensual(datos);
  const porFamilias = bloque === 'familias';
  const grupo = porFamilias ? 'familias' : 'edades';
  return `${porFamilias ? `<div class="monthly-total-tile"><span>Familias</span><strong>${r.familias}</strong></div>` : ''}
    <div class="monthly-total-tile monthly-beneficiary-total" data-match="${r.coincide ? 'ok' : 'error'}"><span>Beneficiarios por ${grupo}</span><strong>${porFamilias ? r.personas : r.porEdad}</strong></div>`;
}

export function paginaMensual(datos, meses, familias = []) {
  const automatico = datos.recuentoDesdeAtenciones || datos.recuentoDesdeAltas;
  const input = (grupo, indice, label) => {
    const valor = datos[grupo][indice];
    const campo = `<input type="number" inputmode="numeric" min="0" max="9999" step="1" autocomplete="off" data-month-count="${grupo}:${indice}" aria-label="${esc(label)}" value="${valor}" ${automatico ? 'readonly title="Calculado automáticamente" tabindex="-1"' : ''} data-select-on-focus>`;
    if (automatico) return `<div class="monthly-number-control">${campo}</div>`;
    return `<div class="monthly-number-control">
      <button type="button" tabindex="-1" class="monthly-step-button" data-month-adjust="-1" data-month-target="${grupo}:${indice}" aria-label="Disminuir ${esc(label)}" title="Disminuir" ${Number(valor) <= 0 ? 'disabled' : ''}>−</button>
      ${campo}
      <button type="button" tabindex="-1" class="monthly-step-button" data-month-adjust="1" data-month-target="${grupo}:${indice}" aria-label="Aumentar ${esc(label)}" title="Aumentar" ${Number(valor) >= 9999 ? 'disabled' : ''}>+</button>
    </div>`;
  };

  const filasFamilias = datos.tamanos.map((n, i) => automatico && Number(n) === 0 ? '' :
    `<tr><th scope="row">${i + 1}</th><td>${input('tamanos', i, `Familias de ${i + 1} miembros`)}</td></tr>`).join('');
  const filasEdades = GRUPOS_MENSUALES.map((label, i) =>
    `<tr><th scope="row">${label}</th><td>${input('edades', i + 1, label)}</td></tr>`).join('');
  const descripcion = datos.cerrado ? 'Cifras conservadas al cierre del mes.' : datos.recuentoDesdeAltas ? 'Calculado desde el listado al cierre del mes.' : datos.recuentoDesdeAtenciones ? 'Calculado con las atenciones de este mes.' : 'Introduce las cifras. Los dos totales de beneficiarios deben coincidir.';
  const ayuda = datos.cerrado ? `Puedes recalcular las cifras de ${esc(nombreMes(datos.mes))} con las fichas actuales.` : datos.recuentoDesdeAltas ? 'Las cifras se actualizan desde el listado. Para corregirlas, revisa los datos de las familias.' : 'Puedes contar automáticamente las familias de alta al cierre del mes. Se conservará una copia de las cifras actuales.';
  const mesSiguiente = datos.mes === '9999-12' ? '' : esc(nombreMes(desplazarMes(datos.mes, 1)));

  return `<section class="monthly-page" aria-labelledby="monthlyTitle">
    <div class="monthly-heading">
      <h2 id="monthlyTitle" tabindex="-1">Resumen mensual <span class="monthly-heading-period">${esc(nombreMes(datos.mes))}</span></h2>
      <label class="monthly-entity">Entidad <input maxlength="200" data-month-entity value="${esc(datos.entidad)}" placeholder="Nombre de la entidad" autocomplete="organization" data-select-on-focus></label>
      ${barraMensual(datos, meses)}
    </div>
    <div class="monthly-totals" role="group" aria-label="Totales del mes">
      <div data-month-totals="familias">${totalesMensuales(datos, 'familias')}</div>
      <div data-month-totals="edades">${totalesMensuales(datos, 'edades')}</div>
    </div>
    <div class="monthly-review">
      <div data-month-totals="estado">${totalesMensuales(datos, 'estado', familias)}</div>
      ${avisoAltasNoIncluidas(datos, familias)}
    </div>
    <div class="monthly-layout">
      <section class="monthly-counting-panel" aria-labelledby="monthlyCountTitle">
        <h3 id="monthlyCountTitle" tabindex="-1">Desglose del recuento</h3>
        <div class="monthly-attendance-source">
          <p>${descripcion}</p>
          <div class="actions">
            <button type="button" class="secondary" data-action="section" data-view="atenciones">Ver altas y bajas</button>
            <details class="count-settings">
              <summary>Opciones del recuento</summary>
              <div class="help-panel">
                <p${datos.cerrado ? ' id="monthlyRecalculationDescription"' : ''}>${ayuda}</p>
                <p>Cada mes nuevo empieza con recuento automático. Al abrir un mes guardado se recupera su modo de recuento.</p>
                <div class="actions">
                  ${datos.cerrado ? '<button type="button" class="primary" data-action="useActiveFamilies" aria-describedby="monthlyRecalculationDescription">Recalcular cifras</button>' :
                    !datos.recuentoDesdeAltas ? '<button type="button" class="primary" data-action="useActiveFamilies">Usar recuento automático</button>' : ''}
                  ${automatico ? '<button type="button" class="secondary" data-action="useManualCounts">Editar cifras manualmente</button>' : ''}
                  ${datos.recuentoAnterior ? '<button type="button" class="secondary" data-action="restorePreviousCounts">Restaurar cifras anteriores</button>' : ''}
                </div>
              </div>
            </details>
          </div>
        </div>
        <div class="monthly-grid">
          <section class="monthly-panel" aria-labelledby="monthlyFamiliesTitle">
            <h4 id="monthlyFamiliesTitle">Familias por tamaño</h4>
            <table class="monthly-counts" aria-labelledby="monthlyFamiliesTitle">
              <thead><tr><th scope="col">Miembros</th><th scope="col">Familias</th></tr></thead>
              <tbody>${filasFamilias || '<tr><td colspan="2" class="monthly-empty">No hay familias en el recuento.</td></tr>'}</tbody>
            </table>
          </section>
          <section class="monthly-panel" aria-labelledby="monthlyAgesTitle">
            <h4 id="monthlyAgesTitle">Beneficiarios por edad</h4>
            <table class="monthly-counts" aria-labelledby="monthlyAgesTitle">
              <thead><tr><th scope="col">Rango de edad</th><th scope="col">Personas</th></tr></thead>
              <tbody>${filasEdades}</tbody>
            </table>
            ${automatico ? '' : `<details class="monthly-keyboard-help">
              <summary>Atajos de teclado</summary>
              <span aria-label="Flechas arriba y abajo: cambiar campo"><img src="${keyArrowUp}" alt="" width="22" height="24"><img src="${keyArrowDown}" alt="" width="22" height="24"> Cambiar campo</span>
              <span aria-label="Flecha izquierda: restar"><img src="${keyArrowLeft}" alt="" width="22" height="24"> Restar</span>
              <span aria-label="Flecha derecha: sumar"><img src="${keyArrowRight}" alt="" width="22" height="24"> Sumar</span>
            </details>`}
          </section>
        </div>
      </section>
      <aside class="monthly-actions-panel" aria-label="Envío y cierre">
        <section class="monthly-panel" aria-labelledby="monthlyShareTitle">
          <h3 id="monthlyShareTitle">Enviar al almacén</h3>
          <p><a href="mailto:${CORREO_ALMACEN}">${CORREO_ALMACEN}</a></p>
          <div class="monthly-share-actions">
            <button type="button" class="primary" data-action="exportMonthly">${icon('excel')} Generar Excel mensual</button>
            <button type="button" class="secondary" data-action="copyMonthlyImage">${icon('copy')} Copiar imagen</button>
            <button type="button" class="secondary" data-action="prepareMonthlyEmail">${icon('mail')} Preparar correo</button>
          </div>
          <div data-month-feedback></div>
        </section>
        <section class="monthly-panel monthly-period-actions" aria-labelledby="monthlyWorkPeriodTitle">
          <h3 id="monthlyWorkPeriodTitle">Fin de mes</h3>
          <p>Cuando hayas enviado el resumen al almacén, pasa al siguiente mes de trabajo.</p>
          <div>
            <button type="button" class="primary monthly-finish-button" data-action="nextMonthlyPeriod" ${mesSiguiente ? `title="Pasar el resumen y el mes de trabajo a ${mesSiguiente}"` : 'disabled'}>
              ${icon('check')}
              <span><strong>Resumen enviado</strong><span>Pasar ${mesSiguiente ? `a ${mesSiguiente}` : 'al mes siguiente'}</span></span>
            </button>
            <button type="button" class="secondary" data-action="previousMonthlyPeriod" ${datos.mes === '1900-01' ? 'disabled' : `title="Volver el resumen y el mes de trabajo a ${esc(nombreMes(desplazarMes(datos.mes, -1)))}"`}>${icon('back')} Volver al mes anterior</button>
          </div>
        </section>
      </aside>
    </div>
  </section>`;
}
