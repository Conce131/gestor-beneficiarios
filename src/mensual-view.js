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
  const guardados = Object.keys(meses).sort().reverse();
  return `<div class="monthly-period" aria-label="Periodo del resumen mensual">
    ${selectorMes(datos.mes)}
    ${guardados.length ? `<details class="month-history"><summary>Meses guardados <span>${guardados.length}</span></summary><div class="help-panel"><label>Abrir un mes guardado<select data-month-history><option value="">Seleccionar mes…</option>${guardados.map(mes => `<option value="${mes}" ${mes === datos.mes ? 'selected' : ''}>${esc(nombreMes(mes))}</option>`).join('')}</select></label><p>También puedes consultar cualquier mes con el selector de mes de cierre.</p></div></details>` : ''}
    ${exportar ? `<button class="primary" data-action="exportMonthly">${icon('excel')} Generar Excel mensual</button>` : ''}
  </div>`;
}

export function totalesMensuales(datos, bloque = 'estado') {
  if (bloque === 'estado') {
    return avisoMensual(datos);
  }
  const r = resumenMensual(datos);
  const porFamilias = bloque === 'familias';
  return `<div class="monthly-total-tile monthly-beneficiary-total" data-match="${r.coincide ? 'ok' : 'error'}" aria-label="Beneficiarios por ${porFamilias ? 'familias' : 'edades'}"><strong>${porFamilias ? r.personas : r.porEdad}</strong><span>Beneficiarios</span></div>${porFamilias ? `<div class="monthly-total-tile"><strong>${r.familias}</strong><span>Familias</span></div>` : ''}`;
}

export function paginaMensual(datos, meses, familias = []) {
  const input = (grupo, indice, label) => {
    const valor = datos[grupo][indice];
    const deshabilitarMenos = (datos.recuentoDesdeAtenciones || datos.recuentoDesdeAltas) || valor === '' || Number(valor) <= 0;
    const deshabilitarMas = (datos.recuentoDesdeAtenciones || datos.recuentoDesdeAltas) || Number(valor) >= 9999;
    return `<div class="monthly-number-control"><button type="button" tabindex="-1" class="monthly-step-button" data-month-adjust="-1" data-month-target="${grupo}:${indice}" aria-label="Disminuir ${esc(label)}" title="Disminuir" ${deshabilitarMenos ? 'disabled' : ''}>−</button><input type="number" inputmode="numeric" min="0" max="9999" step="1" autocomplete="off" data-month-count="${grupo}:${indice}" aria-label="${esc(label)}" value="${valor}" ${(datos.recuentoDesdeAtenciones || datos.recuentoDesdeAltas) ? 'readonly title="Calculado automáticamente"' : ''} data-select-on-focus><button type="button" tabindex="-1" class="monthly-step-button" data-month-adjust="1" data-month-target="${grupo}:${indice}" aria-label="Aumentar ${esc(label)}" title="Aumentar" ${deshabilitarMas ? 'disabled' : ''}>+</button></div>`;
  };
  return `<section class="card monthly-page ${(datos.recuentoDesdeAtenciones || datos.recuentoDesdeAltas) ? 'monthly-from-attendances' : ''}">
    <div class="monthly-heading monthly-section-heading"><div><p class="section-eyebrow">Mensual</p><h2>Resumen mensual <span class="monthly-heading-period monthly-section-period">· ${esc(nombreMes(datos.mes))}</span></h2><p>Genera el resumen y el reparto para el almacén: <a href="mailto:${CORREO_ALMACEN}">${CORREO_ALMACEN}</a>.</p></div><div class="monthly-share-actions monthly-section-actions" role="group" aria-label="Compartir resumen mensual"><button class="secondary" data-action="copyMonthlyImage">${icon('copy')} Copiar</button><button class="secondary" data-action="prepareMonthlyEmail">${icon('mail')} Preparar correo</button><button class="primary monthly-export" data-action="exportMonthly">${icon('excel')} Generar Excel mensual</button></div></div>
    <label class="monthly-entity">Entidad<input maxlength="200" data-month-entity value="${esc(datos.entidad)}" placeholder="Nombre de la entidad" autocomplete="organization" data-select-on-focus></label>
    <div class="monthly-period-actions"><div role="group" aria-label="Cambiar mes de trabajo"><button type="button" class="primary" data-action="nextMonthlyPeriod" ${datos.mes === '9999-12' ? 'disabled' : `title="Pasar el resumen y el mes de trabajo a ${esc(nombreMes(desplazarMes(datos.mes, 1)))}"`}>Resumen enviado / cambiar mes →</button><button type="button" class="secondary" data-action="previousMonthlyPeriod" ${datos.mes === '1900-01' ? 'disabled' : `title="Volver el resumen y el mes de trabajo a ${esc(nombreMes(desplazarMes(datos.mes, -1)))}"`}>← Volver al mes anterior</button></div><p>Avanza tras enviar el resumen. Cambia también el mes del listado; los meses guardados se conservan.</p></div>
    <div class="monthly-attendance-source"><p><strong>${datos.recuentoDesdeAltas ? 'Recuento automático' : datos.recuentoDesdeAtenciones ? 'Recuento desde atenciones' : 'Recuento manual'}</strong><span>${datos.recuentoDesdeAltas ? `${(datos.altas ?? []).length} familias al cierre, calculadas desde el listado.` : datos.recuentoDesdeAtenciones ? 'Calculado con las atenciones guardadas de este mes. Las altas y bajas no actualizan estas cifras.' : 'Introduce las cifras; ambos totales deben coincidir. Las altas y bajas no actualizan estas cifras.'}</span></p><div class="actions"><button type="button" class="secondary" data-action="section" data-view="atenciones">Altas y bajas</button><details class="count-settings"><summary>Opciones del recuento</summary><div class="help-panel"><p>${datos.recuentoDesdeAltas ? 'Las cifras se actualizan desde el listado. Para corregirlas, revisa los datos de las familias.' : 'Puedes contar automáticamente las familias de alta al cierre del mes. Se conservará una copia de las cifras actuales.'}</p><p>Cada mes nuevo empieza con recuento automático. Al abrir un mes guardado se recupera su modo de recuento.</p><div class="actions">${!datos.recuentoDesdeAltas ? '<button type="button" class="primary" data-action="useActiveFamilies">Usar recuento automático</button>' : ''}${datos.recuentoDesdeAltas || datos.recuentoDesdeAtenciones ? '<button type="button" class="secondary" data-action="useManualCounts">Editar cifras manualmente</button>' : ''}${datos.recuentoAnterior ? '<button type="button" class="secondary" data-action="restorePreviousCounts">Restaurar cifras anteriores</button>' : ''}</div></div></details></div></div>
    ${avisoAltasNoIncluidas(datos, familias)}
    <div class="monthly-review" data-month-totals="estado">${totalesMensuales(datos)}</div>
    <div class="monthly-layout"><div class="monthly-form">
      <div class="monthly-grid"><section><h3>Familias por miembros</h3><table class="monthly-counts"><thead><tr><th scope="col">Miembros</th><th scope="col">Familias</th></tr></thead><tbody>${datos.tamanos.map((n, i) => `<tr><th scope="row">${i + 1}</th><td>${input('tamanos', i, `Familias de ${i + 1} miembros`)}</td></tr>`).join('')}</tbody></table><div class="monthly-block-totals" data-month-totals="familias">${totalesMensuales(datos, 'familias')}</div></section>
      <section><h3>Beneficiarios por edad</h3><div class="monthly-age-fields"><table class="monthly-age-counts"><thead><tr><th scope="col">Rango de edad</th><th scope="col">Beneficiarios</th></tr></thead><tbody>${GRUPOS_MENSUALES.map((label, i) => `<tr><th scope="row">${label}</th><td>${input('edades', i + 1, label)}</td></tr>`).join('')}</tbody></table><details class="monthly-keyboard-help"><summary>Atajos de teclado</summary><span aria-label="Flechas arriba y abajo: cambiar campo"><img src="${keyArrowUp}" alt="" width="26" height="28"><img src="${keyArrowDown}" alt="" width="26" height="28"> Subir / Bajar</span><span aria-label="Flecha izquierda: restar"><img src="${keyArrowLeft}" alt="" width="26" height="28"> Restar</span><span aria-label="Flecha derecha: sumar"><img src="${keyArrowRight}" alt="" width="26" height="28"> Sumar</span></details></div><div class="monthly-block-totals" data-month-totals="edades">${totalesMensuales(datos, 'edades')}</div></section></div>
    </div></div>
  </section>`;
}
