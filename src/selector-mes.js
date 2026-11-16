import { nombreMes } from './mensual.mjs';
import { esc } from './utils.js';
import { icon } from './icons.js';

export function selectorMes(valor, { id = 'monthly-period', atributo = 'data-month-period', etiqueta = 'Mes de cierre', ocultarEtiqueta = false, comoBoton = false } = {}) {
  return `<div class="month-field"><label for="${esc(id)}"${ocultarEtiqueta ? ' class="visually-hidden"' : ''}>${esc(etiqueta)}</label><div class="month-entry"><input id="${esc(id)}"${comoBoton ? ' class="visually-hidden" tabindex="-1" aria-hidden="true"' : ''} type="month" min="1900-01" max="9999-12" value="${esc(valor)}" aria-label="${esc(`${etiqueta}: ${nombreMes(valor)}`)}" ${atributo}><details class="month-picker"><summary${comoBoton ? ' class="home-link"' : ''} aria-label="${esc(`Seleccionar mes: ${nombreMes(valor)}`)}" title="Abrir selector de mes">${comoBoton ? `<span>${esc(nombreMes(valor))}</span>` : ''}${icon('calendar')}</summary><div class="month-picker-panel" role="group" aria-label="Seleccionar mes"><label>Año<input type="number" min="1900" max="9999" step="1" value="${Number(valor.slice(0, 4))}" data-picker-year></label><div class="month-picker-grid">${Array.from({ length: 12 }, (_, i) => {
    const mes = String(i + 1).padStart(2, '0');
    return `<button type="button" data-pick-month="${mes}" aria-pressed="${mes === valor.slice(5)}">${esc(nombreMes(`2000-${mes}`).replace(/\s+de\s+2000|\s+2000/, ''))}</button>`;
  }).join('')}</div><button type="button" class="month-picker-today" data-pick-current-month>Este mes</button></div></details></div></div>`;
}

export function selectorTrimestre(valor) {
  const trimestre = Math.ceil(Number(valor.slice(5, 7)) / 3);
  const ano = Number(valor.slice(0, 4));
  return `<details class="quarter-picker" data-quarter-value="${esc(valor)}"><summary aria-label="Elegir trimestre y año">${trimestre}.º trimestre de ${ano}${icon('calendar')}</summary><div class="month-picker-panel" role="group" aria-label="Seleccionar trimestre"><label>Año<input type="number" min="1900" max="9999" step="1" value="${ano}" data-quarter-year></label><div class="month-picker-grid quarter-picker-grid">${[1, 2, 3, 4].map(n => `<button type="button" data-pick-quarter="${n}" aria-pressed="${n === trimestre}">${n}.º trimestre</button>`).join('')}</div><button type="button" class="month-picker-today" data-current-quarter>Este trimestre</button></div></details>`;
}
