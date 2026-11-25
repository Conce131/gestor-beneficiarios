import { erroresFamilia } from './validacion.mjs';
import { numeroLibre } from './numeracion.mjs';
import { edadCumplida, fechaLocal } from './edad.mjs';

// Construye la siguiente base sin modificar los registros guardados.
export function incorporarAlta(familias, alta, hoy = new Date(), opciones = {}) {
  const nueva = structuredClone(alta.persona);
  const original = alta.familiaId ? familias.find(f => f.id === alta.familiaId) : null;
  if (alta.familiaId && !original) throw new Error('La familia ya no existe.');
  const copia = original ? structuredClone(original) : { id: alta.id, numero: numeroLibre(familias), personas: [] };
  if (copia.personas.some(p => p.id === nueva.id)) throw new Error('Esta persona ya se ha añadido.');
  // Las fechas compartidas se toman del titular actual, sin sobrescribir otras ediciones.
  if (original) {
    const titular = copia.personas.find(p => p.titular) ?? copia.personas[0];
    nueva.titular = false;
    nueva.derivacion = titular.derivacion;
    nueva.vigencia = titular.vigencia;
    nueva.serviciosSociales = titular.serviciosSociales !== false;
    nueva.serviciosSocialesConfigurado = true;
  } else nueva.titular = true;
  const edad = edadCumplida(nueva.nacimiento, fechaLocal(hoy));
  if (edad !== null) nueva.menor = !nueva.titular && edad < 18;
  copia.personas.push(nueva);
  const errores = erroresFamilia(copia, hoy, opciones);
  if (errores.length) {
    const error = new Error(errores.map(e => e.mensaje).join(' '));
    error.campos = errores.filter(e => e.indice === copia.personas.length - 1).map(e => e.campo);
    throw error;
  }
  return original ? familias.map(f => f.id === copia.id ? copia : f) : [...familias, copia].sort((a, b) => a.numero - b.numero);
}
