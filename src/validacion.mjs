import { vigenciaAplicada, errorProximaCita, diaFecha, diaHoy, vigenciaFueraDePlazo, citaPendienteEsteMes } from './vigencia.mjs';
import { edadCumplida, fechaLocal, menorDeEdad, tramoEdad } from './edad.mjs';

export function erroresFamilia(familia, hoy = new Date(), { permitirIncompletos = false, referenciaEdad = fechaLocal(hoy) } = {}) {
  const errores = [];
  const deBaja = familia.deAlta === false;
  const personas = familia.personas ?? [];
  const fechaHoy = fechaLocal(hoy);
  const fueraDePlazo = vigenciaFueraDePlazo(personas.find(p => p.titular), hoy);
  if (!personas.length || personas.filter(p => p.titular).length !== 1) {
    return [{ indice: 0, campo: 'nombre', mensaje: 'La familia debe tener una persona titular.' }];
  }
  for (const [indice, persona] of personas.entries()) {
    const error = (campo, mensaje) => errores.push({ indice, campo, mensaje });
    const menor = menorDeEdad(persona, referenciaEdad) && !persona.titular;
    const tramo = tramoEdad(persona, referenciaEdad);
    if (!permitirIncompletos && !menor) {
      for (const [campo, etiqueta] of [['nombre', 'nombre'], ['apellidos', 'apellidos'], ['documento', 'documento']]) {
        if (!String(persona[campo] ?? '').trim()) error(campo, `Completa ${etiqueta} de ${persona.titular ? 'la persona titular' : `la persona ${indice + 1}`}.`);
      }
    }
    if (!permitirIncompletos && !tramo && !String(persona.nacimiento ?? '').trim()) {
      error('nacimiento', `Completa la fecha de nacimiento o confirma el tramo de edad de ${persona.titular ? 'la persona titular' : `la persona ${indice + 1}`}.`);
    }
    if (!permitirIncompletos && persona.titular && !String(persona.derivacion ?? '').trim()) {
      error('derivacion', 'Completa la fecha de derivación de la persona titular.');
    }
    if (!deBaja && !permitirIncompletos && persona.titular && !String(vigenciaAplicada(persona)).trim()) {
      error('vigencia', 'Completa la fecha de vigencia de la persona titular.');
    }
    if (!deBaja && !permitirIncompletos && persona.titular && citaPendienteEsteMes(persona, hoy) && !String(persona.proximaCita ?? '').trim()) {
      error('proximaCita', 'La vigencia vence este mes. Anota una próxima cita válida para preparar la renovación.');
    }
    if (!deBaja && !permitirIncompletos && !fueraDePlazo && persona.titular && diaFecha(vigenciaAplicada(persona)) < diaHoy(hoy)) {
      const cita = persona.proximaCita;
      const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
      if (!String(cita ?? '').trim()) error('proximaCita', 'La vigencia está caducada. Completa la próxima cita.');
      else if (new Date(`${cita}T00:00:00`) < inicioHoy) error('proximaCita', 'La cita ya pasó. Anota una próxima cita vigente.');
    }
    if (!deBaja && !permitirIncompletos && !fueraDePlazo && persona.proximaCita) {
      const mensaje = errorProximaCita(personas.find(p => p.titular), persona.proximaCita, hoy);
      if (mensaje && !errores.some(e => e.indice === indice && e.campo === 'proximaCita')) error('proximaCita', mensaje);
    }
    for (const campo of ['nacimiento', 'derivacion', 'vigencia', 'proximaCita']) {
      const valor = persona[campo];
      if (!valor) continue;
      const fecha = new Date(`${valor}T00:00:00`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(fecha.getTime()) || fecha.getFullYear() < 1900
        || fecha.getFullYear() !== Number(valor.slice(0, 4)) || fecha.getMonth() + 1 !== Number(valor.slice(5, 7)) || fecha.getDate() !== Number(valor.slice(8, 10))) {
        if (!errores.some(e => e.indice === indice && e.campo === campo)) error(campo, 'Indica una fecha válida.');
        continue;
      }
      if (campo === 'nacimiento') {
        if (fecha > hoy) error(campo, 'La fecha de nacimiento no puede ser futura.');
        else if (!permitirIncompletos && valor > referenciaEdad) error(campo, 'El nacimiento es posterior al periodo del recuento.');
        const edad = edadCumplida(valor, fechaHoy);
        if (persona.titular && fecha <= hoy && edad < 18) error(campo, 'La persona titular debe tener 18 años o más. Revisa su fecha de nacimiento.');
      }
      if (campo === 'derivacion' && fecha > hoy) error(campo, 'La fecha de derivación no puede ser futura.');
    }
    if (persona.titular && !persona.nacimiento && menorDeEdad(persona, referenciaEdad)
      && !errores.some(e => e.indice === indice && e.campo === 'nacimiento')) {
      error('nacimiento', 'La persona titular debe tener 18 años o más. Revisa su fecha de nacimiento.');
    }
  }
  return errores;
}

export function errorFamilia(familia, hoy = new Date()) {
  return erroresFamilia(familia, hoy)[0] ?? null;
}

export function datosPendientesFamilia(familia, hoy = new Date(), opciones) {
  const grupos = new Map();
  for (const error of erroresFamilia(familia, hoy, opciones)) {
    const persona = familia.personas[error.indice];
    if (!persona) continue;
    if (!grupos.has(persona.id)) grupos.set(persona.id, { persona, campos: [], mensajes: [] });
    const grupo = grupos.get(persona.id);
    if (!grupo.campos.includes(error.campo)) grupo.campos.push(error.campo);
    grupo.mensajes.push(error.mensaje);
  }
  return [...grupos.values()];
}
