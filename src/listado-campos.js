import { erroresFamilia } from './validacion.mjs';
import { vigenciaAplicada, vigenciaProxima, vigenciaFueraDePlazo, citaVencida, diaFecha, diaHoy, citaPendienteEsteMes } from './vigencia.mjs';
import { esc, fmt } from './utils.js';
import { confirmacionTramo, edadCumplida, fechaLocal, menorDeEdad, tramoEdad, TRAMOS_EDAD } from './edad.mjs';

export const etiquetasListado = { nombre: 'Nombre', apellidos: 'Apellidos', documento: 'Documento', nacimiento: 'Nacimiento', derivacion: 'Derivación', vigencia: 'Vigencia', proximaCita: 'Próxima cita' };
const fechas = new Set(['nacimiento', 'derivacion', 'vigencia', 'proximaCita']);

export function controlEdad(p, { referencia, atributos, soloLectura = false }) {
  if (p.nacimiento) return edadCumplida(p.nacimiento, referencia) ?? '—';
  const tramo = tramoEdad(p, referencia);
  if (soloLectura) return TRAMOS_EDAD[tramo] ?? '—';
  const confirmacion = confirmacionTramo(p, referencia);
  const pendiente = !confirmacion && (p.menor || p.tramosEdad?.some(entrada => entrada.tramo));
  const opciones = Object.entries(TRAMOS_EDAD).filter(([valor]) => !p.titular || valor === '18+');
  return `<span class="cell-print">${TRAMOS_EDAD[tramo] ?? '—'}</span><select class="list-age-select" ${atributos} aria-label="Tramo de edad de ${esc(p.nombre || (p.titular ? 'la persona titular' : 'la persona'))}" title="${esc(tramo ? TRAMOS_EDAD[tramo] : 'Confirma el tramo de edad si falta la fecha de nacimiento')}"><option value="">${pendiente ? 'Revisar' : 'Tramo…'}</option>${opciones.map(([valor, etiqueta]) => `<option value="${valor}" aria-label="${etiqueta}" ${valor === tramo ? 'selected' : ''}>${valor.replace('-', '–')}</option>`).join('')}</select>`;
}

export function edadListado(f, p, referencia, soloLectura) {
  return controlEdad(p, { referencia, soloLectura,
    atributos: `data-list-tramo data-family-id="${esc(f.id)}" data-person-id="${esc(p.id)}"` });
}

export function diasVigencia(fecha, hoy = new Date(), deBaja = false) {
  if (deBaja) return '<span class="validity-days inactive" title="No aplica · de baja" aria-label="No aplica · de baja"><span class="validity-full">No aplica · de baja</span><span class="validity-short">Baja</span></span>';
  const dias = diaFecha(fecha) - diaHoy(hoy);
  if (!Number.isFinite(dias)) return '<span class="validity-days" hidden></span>';
  const unidad = Math.abs(dias) === 1 ? 'día' : 'días';
  const sufijo = ` <span class="validity-unit">${unidad}</span>`;
  const texto = dias < 0 ? `Hace ${Math.abs(dias)}${sufijo}` : dias === 0 ? 'Vence hoy' : `${dias}${sufijo}`;
  const titulo = dias < 0 ? `Caducada desde hace ${Math.abs(dias)} ${unidad}` : dias === 0 ? 'La vigencia vence hoy' : `${dias === 1 ? 'Queda' : 'Quedan'} ${dias} ${unidad} de vigencia`;
  return `<span class="validity-days ${dias < 0 ? 'expired' : dias <= 60 ? 'warn' : 'ok'}" title="${titulo}" aria-label="${titulo}">${texto}</span>`;
}

export function celdaOrigen(f, p, { ficha = false, soloLectura = false } = {}) {
  if (!p.titular) return '<td class="shared-date-empty" data-list-col="serviciosSociales" aria-hidden="true"></td>';
  const texto = ficha
    ? (p.serviciosSociales === false ? 'No procede de Servicios Sociales' : 'Procede de Servicios Sociales')
    : (p.serviciosSociales === false ? 'No' : 'Sí');
  return `<td class="services-origin-cell" data-list-col="serviciosSociales">${ficha ? '<span class="record-field-label">Servicios sociales</span>' : ''}<span class="cell-print">${texto}</span><label class="list-minor-toggle"><input type="checkbox" data-list-origin data-family-id="${esc(f.id)}" data-person-id="${esc(p.id)}" ${p.serviciosSociales === false ? 'checked' : ''} ${soloLectura ? 'disabled' : ''} aria-label="No procede de Servicios Sociales, familia ${f.numero}" title="Marca si no procede de Servicios Sociales">${ficha ? 'No procede de Servicios Sociales' : 'No'}</label></td>`;
}

export function listCell(f, p, campo, pendientes = [], { ficha = false, soloLectura = false, hoy = new Date(), referenciaEdad = fechaLocal(hoy), accionesVigencia = '' } = {}) {
  if (!p.titular && ['derivacion', 'vigencia', 'proximaCita'].includes(campo)) return `<td class="shared-date-empty" data-list-col="${campo}" aria-hidden="true"></td>`;
  const fechaVigencia = vigenciaAplicada(p);
  const dato = campo === 'vigencia' ? fechaVigencia : p[campo];
  const valor = fechas.has(campo) ? (dato ? fmt(dato) : '') : dato ?? '';
  const deBaja = f.deAlta === false;
  const caducada = !deBaja && diaFecha(fechaVigencia) < diaHoy(hoy);
  const proximaAVencer = ficha && campo === 'vigencia' && !deBaja && vigenciaProxima(p, hoy);
  const menor = !p.titular && menorDeEdad(p, referenciaEdad);
  const pendiente = pendientes.includes(campo)
    || (campo === 'nacimiento' && !tramoEdad(p, referenciaEdad))
    || (!deBaja && p.titular && campo === 'vigencia' && !String(fechaVigencia).trim())
    || (!deBaja && p.titular && campo === 'proximaCita' && !vigenciaFueraDePlazo(p, hoy) && ((!p.proximaCita && caducada) || citaVencida(p, hoy) || citaPendienteEsteMes(p, hoy)))
    || (campo === 'documento' && !p.titular && !menor && !String(p.documento ?? '').trim());
  const mensaje = erroresFamilia(f, hoy, { referenciaEdad }).find(error => f.personas[error.indice]?.id === p.id && error.campo === campo)?.mensaje || '';
  const aviso = mensaje || (pendiente ? 'Dato pendiente de completar' : proximaAVencer ? 'La vigencia vence en los próximos 30 días. Prepara y actualiza la renovación.' : '');
  const id = `record-${p.id}-${campo}`;
  const requisitoDocumento = ficha && campo === 'documento';
  const ayuda = requisitoDocumento ? `${id}-requisito ${id}-message` : `${id}-message`;
  return `<td data-list-col="${campo}" ${aviso ? `title="${esc(aviso)}"` : ''} class="editable-cell ${ficha ? `record-field-${campo}` : ''} ${campo === 'vigencia' ? `cell-validity ${!deBaja && dato && !caducada ? 'cell-current' : ''}` : ''} ${pendiente ? 'cell-missing' : ''} ${proximaAVencer ? 'cell-upcoming' : ''} ${(campo === 'vigencia' && caducada) || (!deBaja && campo === 'proximaCita' && citaVencida(p, hoy)) ? 'cell-expired' : ''}">
    ${accionesVigencia ? '<div class="table-validity-layout"><div class="table-validity-data">' : ''}
    ${ficha ? `<label class="record-field-label" for="${esc(id)}">${etiquetasListado[campo]}</label>` : ''}
    <span class="cell-print">${esc(valor || (campo === 'nombre' && menor ? 'MENOR' : '—'))}</span>
    <input type="text" ${ficha ? `id="${esc(id)}" aria-describedby="${esc(ayuda)}"` : ''} ${campo === 'vigencia' && p.serviciosSociales === false ? 'readonly' : ''} ${soloLectura ? 'disabled' : ''} value="${esc(valor)}" data-list-field="${campo}" data-family-id="${esc(f.id)}" data-person-id="${esc(p.id)}" aria-label="${etiquetasListado[campo]}, familia ${f.numero}, ${esc(p.nombre || 'persona')}${p.titular ? ', titular' : ''}${pendiente ? ', dato pendiente' : ''}" ${aviso ? `title="${esc(aviso)}"` : ''} ${campo === 'nombre' && menor ? 'placeholder="MENOR"' : ''} ${fechas.has(campo) ? 'placeholder="dd/mm/aaaa" inputmode="numeric"' : ''}>
    ${requisitoDocumento ? `<small id="${esc(id)}-requisito" class="record-field-hint" data-document-requirement>${menor ? '(opcional)' : '(obligatorio)'}</small>` : ''}
    ${campo === 'vigencia' ? diasVigencia(fechaVigencia, hoy, deBaja) : ''}
    ${accionesVigencia ? `</div>${accionesVigencia}</div>` : ''}
    ${ficha ? `<small id="${esc(id)}-message" class="record-field-message" data-field-message ${aviso ? '' : 'hidden'}>${esc(aviso)}</small>` : ''}
  </td>`;
}
