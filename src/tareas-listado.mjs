import { datosPendientesFamilia } from './validacion.mjs';
import { familiaEnMes } from './actividad.mjs';
import { miembrosContabilizados } from './reparto.mjs';
import { vigenciaProxima, vigenciaAplicada, motivoExclusion, vigenciaFueraDePlazo, citaVencida, diaFecha, diaHoy, tieneCitaValida } from './vigencia.mjs';

export function tareasListado(familias, etiquetas, hoy = new Date(), opciones) {
  const tareas = [];
  for (const family of familias) {
    const titular = family.personas.find(p => p.titular) ?? family.personas[0];
    const name = `${titular?.nombre ?? ''} ${titular?.apellidos ?? ''}`.trim();
    const exclusion = motivoExclusion(family, hoy);
    const fueraDePlazo = vigenciaFueraDePlazo(titular, hoy);
    const vencida = diaFecha(vigenciaAplicada(titular)) < diaHoy(hoy);
    const citaPasada = citaVencida(titular, hoy);
    const faltaCita = !fueraDePlazo && vencida && !String(titular?.proximaCita ?? '').trim();
    for (const pendiente of datosPendientesFamilia(family, hoy, opciones)) {
      // La cita del titular tiene su propia tarea; no repetirla como dato incompleto.
      const campos = pendiente.campos.filter(campo => campo !== 'proximaCita'
        || (!fueraDePlazo && !(pendiente.persona === titular && (faltaCita || citaPasada))));
      if (!campos.length) continue;
      const etiqueta = pendiente.persona.titular ? 'Titular' : `${pendiente.persona.nombre || 'Miembro'} ${pendiente.persona.apellidos || ''}`.trim();
      tareas.push({ tipo: 'datos', family, name, personId: pendiente.persona.id, campo: campos[0], message: `${etiqueta}: completar o revisar ${campos.map(campo => etiquetas[campo] ?? campo).join(', ')}.` });
    }
    if (family.deAlta === false) continue;
    if (exclusion && (!vencida || fueraDePlazo)) tareas.push({ tipo: 'vigencia', family, name, message: exclusion });
    if (faltaCita) tareas.push({ tipo: 'cita', family, name, message: 'Fuera del recuento por vigencia caducada sin cita: anota una próxima cita válida dentro de los 90 días desde el vencimiento.' });
    if (!fueraDePlazo && citaPasada) {
      tareas.push({ tipo: 'vigencia', family, name, message: `La cita del ${titular.proximaCita.split('-').reverse().join('/')} ya pasó: revisa y actualiza la vigencia.` });
    }

  }
  const prioridad = { vigencia: 0, cita: 1, datos: 2 };
  return tareas.sort((a, b) => prioridad[a.tipo] - prioridad[b.tipo] || a.family.numero - b.family.numero);
}

export function idsFamiliasPorRevisar(tareas, duplicados = []) {
  return new Set([
    ...tareas.map(tarea => tarea.family.id),
    ...duplicados.flatMap(grupo => grupo.people.map(persona => persona.family.id)),
  ]);
}


export function familiasProximasARenovar(familias, hoy = new Date()) {
  const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  return familias.map(f => familiaEnMes(f, mesActual)).filter(f => {
    if (!f || f.deAlta === false || !miembrosContabilizados(f)) return false;
    const titular = f.personas.find(p => p.titular) ?? f.personas[0];
    return vigenciaProxima(titular, hoy);
  });
}

// El aviso de Inicio pide gestionar la cita; el filtro por vencimiento conserva
// todas las próximas, incluidas aquellas que ya tienen la cita concertada.
export function familiasPendientesDeCita(familias, hoy = new Date()) {
  return familiasProximasARenovar(familias, hoy).filter(f => {
    const titular = f.personas.find(p => p.titular) ?? f.personas[0];
    return !tieneCitaValida(titular, hoy);
  });
}

// Recordatorio por fecha de cita, independiente del mes de cierre mensual.
export function tieneCitaProxima(familia, hoy = new Date()) {
  if (familia.deAlta === false || !miembrosContabilizados(familia)) return false;
  const titular = familia.personas.find(p => p.titular) ?? familia.personas[0];
  const dias = diaFecha(titular?.proximaCita) - diaHoy(hoy);
  return dias >= 0 && dias <= 7;
}
