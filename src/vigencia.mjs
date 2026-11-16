/**
 * Reglas de fechas del recuento. No escriben datos ni modifican personas.
 * Fechas: AAAA-MM-DD o ''; una fecha inválida se expresa como NaN en diaFecha.
 * La fecha manual y la aplicada son distintas: véase docs/CODIGO-Y-DATOS.md.
 */
export const DIAS_PRORROGA = 90;
const DIA = 86400000;

// Días de calendario en UTC: los cambios de hora no alteran el plazo.
export function diaFecha(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor ?? '')) return NaN;
  const [ano, mes, dia] = valor.split('-').map(Number);
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  return ano >= 1900 && fecha.getUTCFullYear() === ano && fecha.getUTCMonth() === mes - 1
    && fecha.getUTCDate() === dia ? fecha.getTime() / DIA : NaN;
}

export function diaHoy(hoy = new Date()) {
  return Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) / DIA;
}

/** Devuelve la fecha efectiva sin sobrescribir persona.vigencia (fecha manual). */
export function vigenciaAplicada(persona) {
  if (persona?.serviciosSociales !== false) return persona?.vigencia ?? '';
  const dia = diaFecha(persona.derivacion);
  if (!Number.isFinite(dia)) return '';
  const origen = new Date(dia * DIA);
  const ultimo = new Date(Date.UTC(origen.getUTCFullYear(), origen.getUTCMonth() + 4, 0));
  const fecha = new Date(Date.UTC(ultimo.getUTCFullYear(), ultimo.getUTCMonth(),
    Math.min(origen.getUTCDate(), ultimo.getUTCDate())));
  if (fecha.getUTCFullYear() > 9999) return '';
  const manual = diaFecha(persona.vigencia);
  if (String(persona.vigencia ?? '').trim() && !Number.isFinite(manual)) return '';
  return Number.isFinite(manual) && manual < fecha.getTime() / DIA
    ? persona.vigencia : fecha.toISOString().slice(0, 10);
}

// Renovaciones próximas desde hoy, independientes del mes de cierre mensual.
export function vigenciaProxima(titular, hoy = new Date()) {
  const restantes = diaFecha(vigenciaAplicada(titular)) - diaHoy(hoy);
  return restantes >= 0 && restantes <= 30;
}

export function errorProximaCita(titular, cita, hoy = new Date()) {
  if (!String(cita ?? '').trim()) return '';
  const dia = diaFecha(cita);
  if (!Number.isFinite(dia)) return 'Indica una fecha válida para la próxima cita.';
  const vence = diaFecha(vigenciaAplicada(titular));
  if (!Number.isFinite(vence)) return 'Completa la vigencia antes de indicar la próxima cita.';
  if (dia < diaHoy(hoy)) return 'La cita ya pasó. Anota una próxima cita vigente.';
  if (dia > vence + DIAS_PRORROGA) return 'La próxima cita no puede superar los 90 días desde el vencimiento de la vigencia.';
  return '';
}

// Una cita vacía no da error de formato, pero tampoco significa cita concertada.
export function tieneCitaValida(titular, hoy = new Date()) {
  return Boolean(String(titular?.proximaCita ?? '').trim())
    && !errorProximaCita(titular, titular.proximaCita, hoy);
}

// Renovaciones pendientes antes de cerrar el mes actual, independientes del
// periodo seleccionado en el listado o en el resumen mensual.
export function citaPendienteEsteMes(titular, hoy = new Date()) {
  const vigencia = vigenciaAplicada(titular);
  const vence = diaFecha(vigencia);
  const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  return Number.isFinite(vence) && vence >= diaHoy(hoy)
    && vigencia.slice(0, 7) === mesActual && !tieneCitaValida(titular, hoy);
}

export function vigenciaFueraDePlazo(titular, hoy = new Date()) {
  const vence = diaFecha(vigenciaAplicada(titular));
  return Number.isFinite(vence) && diaHoy(hoy) > vence + DIAS_PRORROGA;
}

export function citaVencida(titular, hoy = new Date()) {
  return !vigenciaFueraDePlazo(titular, hoy) && diaFecha(titular?.proximaCita) < diaHoy(hoy);
}

/**
 * Devuelve '' si las fechas permiten contar, o el motivo de exclusión familiar.
 * Usa el titular; el alta/baja y la existencia de miembros se revisan fuera.
 * Durante la caducidad exige cita válida, hasta el día 90 inclusive.
 */
export function motivoExclusion(familia, hoy = new Date()) {
  const titular = familia.personas.find(p => p.titular) ?? familia.personas[0];
  const vence = diaFecha(vigenciaAplicada(titular));
  if (!Number.isFinite(vence)) return 'Falta una vigencia válida para el recuento.';
  if (vigenciaFueraDePlazo(titular, hoy)) return 'Fuera del recuento: han pasado más de 90 días desde el vencimiento. Revisa y actualiza la vigencia.';
  if (vence < diaHoy(hoy)) {
    if (!String(titular?.proximaCita ?? '').trim()) return 'Fuera del recuento: la vigencia está caducada y falta una próxima cita válida dentro de los 90 días desde el vencimiento.';
    const errorCita = errorProximaCita(titular, titular.proximaCita, hoy);
    if (errorCita) return `Fuera del recuento: ${errorCita}`;
  }
  return '';
}
