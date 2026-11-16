import { erroresFamilia } from './validacion.mjs';
import { vigenciaAplicada, vigenciaProxima, vigenciaFueraDePlazo, citaVencida, diaFecha, diaHoy, citaPendienteEsteMes } from './vigencia.mjs';
import { esc, fmt } from './utils.js';

export const etiquetasListado = { nombre: 'Nombre', apellidos: 'Apellidos', documento: 'Documento', nacimiento: 'Nacimiento', derivacion: 'Derivación', vigencia: 'Vigencia', proximaCita: 'Próxima cita' };
const fechas = new Set(['nacimiento', 'derivacion', 'vigencia', 'proximaCita']);

export function diasVigencia(fecha, hoy = new Date(), deBaja = false) {
  if (deBaja) return '<span class="validity-days inactive">No aplica · de baja</span>';
  const dias = diaFecha(fecha) - diaHoy(hoy);
  if (!Number.isFinite(dias)) return '<span class="validity-days" hidden></span>';
  const texto = dias < 0 ? `Hace ${Math.abs(dias)} ${dias === -1 ? 'día' : 'días'}` : dias === 0 ? 'Vence hoy' : `${dias} ${dias === 1 ? 'día' : 'días'}`;
  const titulo = dias < 0 ? `Caducada desde hace ${Math.abs(dias)} días` : dias === 0 ? 'La vigencia vence hoy' : `Quedan ${dias} días de vigencia`;
  return `<span class="validity-days ${dias < 0 ? 'expired' : dias <= 60 ? 'warn' : 'ok'}" title="${titulo}" aria-label="${titulo}">${texto}</span>`;
}

export function celdaOrigen(f, p, { ficha = false, soloLectura = false } = {}) {
  if (!p.titular) return '<td class="shared-date-empty" aria-hidden="true"></td>';
  return `<td class="services-origin-cell">${ficha ? `<span class="record-field-label">Servicios sociales</span><span class="cell-print">${p.serviciosSociales === false ? 'No procede de Servicios Sociales' : 'Procede de Servicios Sociales'}</span>` : ''}<label class="list-minor-toggle"><input type="checkbox" data-list-origin data-family-id="${esc(f.id)}" data-person-id="${esc(p.id)}" ${p.serviciosSociales === false ? 'checked' : ''} ${soloLectura ? 'disabled' : ''} aria-label="No procede de Servicios Sociales, familia ${f.numero}" title="Marca si no procede de Servicios Sociales">${ficha ? 'No procede de Servicios Sociales' : 'No'}</label></td>`;
}

export function listCell(f, p, campo, pendientes = [], { ficha = false, soloLectura = false, hoy = new Date(), accionesVigencia = '' } = {}) {
  if (!p.titular && ['derivacion', 'vigencia', 'proximaCita'].includes(campo)) return '<td class="shared-date-empty" aria-hidden="true"></td>';
  const fechaVigencia = vigenciaAplicada(p);
  const dato = campo === 'vigencia' ? fechaVigencia : p[campo];
  const valor = fechas.has(campo) ? (dato ? fmt(dato) : '') : dato ?? '';
  const deBaja = f.deAlta === false;
  const caducada = !deBaja && diaFecha(fechaVigencia) < diaHoy(hoy);
  const proximaAVencer = ficha && campo === 'vigencia' && !deBaja && vigenciaProxima(p, hoy);
  const pendiente = pendientes.includes(campo)
    || (campo === 'nacimiento' && !String(p.nacimiento ?? '').trim())
    || (!deBaja && p.titular && campo === 'vigencia' && !String(fechaVigencia).trim())
    || (!deBaja && p.titular && campo === 'proximaCita' && !vigenciaFueraDePlazo(p, hoy) && ((!p.proximaCita && caducada) || citaVencida(p, hoy) || citaPendienteEsteMes(p, hoy)))
    || (campo === 'documento' && !p.titular && !p.menor && !String(p.documento ?? '').trim());
  const mensaje = erroresFamilia(f, hoy).find(error => f.personas[error.indice]?.id === p.id && error.campo === campo)?.mensaje || '';
  const aviso = mensaje || (pendiente ? 'Dato pendiente de completar' : proximaAVencer ? 'La vigencia vence en los próximos 30 días. Prepara y actualiza la renovación.' : '');
  const id = `record-${p.id}-${campo}`;
  const etiqueta = `${etiquetasListado[campo]}${ficha && campo === 'documento' ? (p.menor && !p.titular ? ' (opcional)' : ' (obligatorio)') : ''}`;
  return `<td ${aviso ? `title="${esc(aviso)}"` : ''} class="editable-cell ${ficha ? `record-field-${campo}` : ''} ${campo === 'vigencia' ? `cell-validity ${!deBaja && dato && !caducada ? 'cell-current' : ''}` : ''} ${pendiente ? 'cell-missing' : ''} ${proximaAVencer ? 'cell-upcoming' : ''} ${(campo === 'vigencia' && caducada) || (!deBaja && campo === 'proximaCita' && citaVencida(p, hoy)) ? 'cell-expired' : ''}">${accionesVigencia ? '<div class="table-validity-layout"><div class="table-validity-data">' : ''}${ficha ? `<label class="record-field-label" data-field-label="${campo}" for="${esc(id)}">${etiqueta}</label>` : ''}<span class="cell-print">${esc(valor || (campo === 'nombre' && p.menor ? 'MENOR' : '—'))}</span><input type="text" ${ficha ? `id="${esc(id)}" aria-describedby="${esc(id)}-message"` : ''} ${campo === 'vigencia' && p.serviciosSociales === false ? 'readonly' : ''} ${soloLectura ? 'disabled' : ''} value="${esc(valor)}" data-list-field="${campo}" data-family-id="${esc(f.id)}" data-person-id="${esc(p.id)}" aria-label="${etiquetasListado[campo]}, familia ${f.numero}, ${esc(p.nombre || 'persona')}${p.titular ? ', titular' : ''}${pendiente ? ', dato pendiente' : ''}" ${aviso ? `title="${esc(aviso)}"` : ''} ${campo === 'nombre' && p.menor ? 'placeholder="MENOR"' : ''} ${fechas.has(campo) ? 'placeholder="dd/mm/aaaa" inputmode="numeric"' : ''}>${campo === 'vigencia' ? diasVigencia(fechaVigencia, hoy, deBaja) : ''}${campo === 'nacimiento' && !p.titular ? `<label class="list-minor-toggle"><input type="checkbox" data-list-minor data-family-id="${esc(f.id)}" data-person-id="${esc(p.id)}" ${p.menor ? 'checked' : ''} ${soloLectura ? 'disabled' : ''} aria-label="Menor de edad, familia ${f.numero}">Menor${ficha ? ' de edad' : ''}</label>` : ''}${accionesVigencia ? `</div>${accionesVigencia}</div>` : ''}${ficha ? `<small id="${esc(id)}-message" class="record-field-message" data-field-message ${aviso ? '' : 'hidden'}>${esc(aviso)}</small>` : ''}</td>`;
}
