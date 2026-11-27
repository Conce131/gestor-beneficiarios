import { documentoReparto } from './numeros-reparto.mjs';
import { esc } from './utils.js';

export function controlNumeroReparto(f, titular, numero, soloLectura = false) {
  const valor = numero || '—';
  if (soloLectura || !documentoReparto(titular?.documento)) {
    return `<span class="distribution-number" ${soloLectura ? '' : 'title="Guarda primero el documento de la persona titular"'}>${valor}</span>`;
  }
  const etiqueta = `${numero ? 'Cambiar' : 'Asignar'} número de reparto, familia ${f.numero}`;
  return `<span class="cell-print">${valor}</span><button type="button" class="secondary distribution-number-button" data-action="editDistributionNumber" data-id="${esc(f.id)}" title="${etiqueta}" aria-label="${etiqueta}${numero ? `, ${numero}` : ''}">${numero || 'Asignar'}</button>`;
}
