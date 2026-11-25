import { erroresFamilia } from './validacion.mjs';
import { vigenciaAplicada, diaFecha, diaHoy, DIAS_PRORROGA, errorProximaCita, tieneCitaValida } from './vigencia.mjs';

export function estado(f, hoy = new Date(), opciones) {
  if (f.deAlta === false) return ['inactive', 'De baja'];
  const errores = erroresFamilia(f, hoy, opciones);
  if (errores.some(error => error.campo !== 'proximaCita')) return ['incomplete', 'Sin completar'];
  const titular = f.personas.find(p => p.titular);
  const vigencia = vigenciaAplicada(titular);
  if (diaHoy(hoy) > diaFecha(vigencia) + DIAS_PRORROGA) return ['expired', 'Fuera de recuento'];
  if (f.personas.some(p => errorProximaCita(titular, p.proximaCita, hoy))) return ['expired', 'Fuera de plazo'];
  if (diaFecha(vigencia) < diaHoy(hoy)) return tieneCitaValida(titular, hoy)
    ? ['warn', 'Caducada · Cita concertada'] : ['expired', 'Caducada'];
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const limite = new Date(inicioHoy);
  limite.setDate(limite.getDate() + 60);
  if (new Date(`${vigencia}T00:00:00`) <= limite) return ['warn', tieneCitaValida(titular, hoy) ? 'Próxima · Cita concertada' : 'Próxima'];
  return ['ok', 'Correcta'];
}

export function descripcionEstado(f, hoy = new Date(), opciones) {
  const [, etiqueta] = estado(f, hoy, opciones);
  if (etiqueta === 'De baja') return 'Familia de baja. La vigencia y la próxima cita se conservan como datos históricos y no requieren renovación. Su participación en el trimestre se conserva.';
  if (etiqueta === 'Sin completar') return 'Completa los datos resaltados para poder revisar la situación de la familia.';
  const titular = f.personas.find(p => p.titular);
  if (etiqueta === 'Fuera de recuento') {
    return 'Han pasado más de 90 días desde el vencimiento de la vigencia. Esta familia queda fuera del mensual si mantiene esa vigencia al cierre del mes. Su participación anterior en el trimestre se conserva. Revisa y actualiza la vigencia; una cita no amplía este plazo.';
  }
  if (etiqueta === 'Fuera de plazo') {
    const persona = f.personas.find(p => errorProximaCita(titular, p.proximaCita, hoy));
    return `${errorProximaCita(titular, persona?.proximaCita, hoy)} Corrige la cita o revisa la vigencia. Si la vigencia está caducada, una cita pasada, inválida o posterior a vigencia + 90 días excluye a la familia del mensual.`;
  }
  if (etiqueta === 'Caducada · Cita concertada') {
    return 'La vigencia ha vencido y el titular tiene una cita válida dentro de los 90 días desde el vencimiento. No requiere revisión por este motivo mientras la cita siga vigente y no se supere ese plazo. Actualiza la vigencia cuando se renueve. El mensual comprueba estas condiciones al cierre del mes.';
  }
  if (etiqueta === 'Caducada') {
    return 'La vigencia ha vencido y si continúa de alta, la familia solo puede contar en el mensual durante los primeros 90 días, incluido el día 90, con una cita válida del día de referencia o futura y no posterior a vigencia + 90 días. Revisa la próxima cita y la renovación de la vigencia.';
  }
  if (etiqueta === 'Próxima · Cita concertada') return 'La vigencia vence en los próximos 60 días y el titular ya tiene una cita válida para la renovación. Actualiza la vigencia cuando se renueve. La familia sigue visible en «Vencen en 30 días» cuando corresponda.';
  if (etiqueta === 'Próxima') return 'La vigencia vence en los próximos 60 días. Revisa cuándo corresponde renovarla.';
  return 'Los datos están completos y la vigencia no vence en los próximos 60 días.';
}
