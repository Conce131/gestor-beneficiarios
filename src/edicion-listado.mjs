import { erroresFamilia } from './validacion.mjs';
import { errorProximaCita } from './vigencia.mjs';
import { actualizarTramoEdad, edadCumplida, fechaLocal } from './edad.mjs';
import { observacionesConNombresActuales } from './observaciones-familia.mjs';

export function editarPersona(familia, personaId, campo, valor, hoy = new Date(), mes = fechaLocal(hoy).slice(0, 7)) {
  if (!['nombre', 'apellidos', 'documento', 'nacimiento', 'derivacion', 'vigencia', 'proximaCita', 'tramosEdad', 'menor', 'serviciosSociales'].includes(campo)) {
    throw new Error('Este dato no se puede editar en el listado.');
  }
  const copia = structuredClone(familia);
  const persona = copia.personas.find(p => p.id === personaId);
  if (!persona) throw new Error('No se encontró la persona.');
  if (campo === 'menor' && persona.titular) throw new Error('El titular no puede marcarse como menor.');
  if (campo === 'menor' && valor && edadCumplida(persona.nacimiento, fechaLocal(hoy)) >= 18) throw new Error('Esta persona es mayor de edad. Completa sus datos como adulto.');
  if (campo === 'vigencia' && persona.serviciosSociales === false) throw new Error('Desmarca No para editar la vigencia original.');
  if (campo === 'serviciosSociales' && !persona.titular) throw new Error('El origen de la derivación se indica en el titular.');
  if (campo === 'serviciosSociales' && typeof valor !== 'boolean') throw new Error('El origen de la derivación debe ser Sí o No.');
  if (campo === 'tramosEdad') actualizarTramoEdad(persona, valor, mes, fechaLocal(hoy));
  else persona[campo] = valor;
  if (['derivacion', 'vigencia', 'serviciosSociales'].includes(campo)) copia.personas.forEach(p => {
    p[campo] = valor;
    if (campo === 'serviciosSociales') p.serviciosSocialesConfigurado = true;
  });
  if (campo === 'proximaCita' && copia.deAlta !== false) {
    const mensaje = errorProximaCita(copia.personas.find(p => p.titular), valor, hoy);
    if (mensaje) throw new Error(mensaje);
  }
  if (campo === 'nacimiento') {
    const edad = edadCumplida(valor, fechaLocal(hoy));
    if (edad !== null) persona.menor = !persona.titular && edad < 18;
  }
  const errores = erroresFamilia(copia, hoy, { permitirIncompletos: true, referenciaEdad: `${mes}-01` });
  if (errores.length) throw new Error(errores[0].mensaje);
  return copia;
}

export function eliminarMiembro(familia, personaId) {
  const indice = familia.personas.findIndex(p => p.id === personaId);
  const persona = familia.personas[indice];
  if (!persona) throw new Error('No se encontró la persona.');
  if (familia.personas.filter(p => p.id === personaId).length !== 1) throw new Error('La persona tiene un identificador duplicado. No se ha borrado ningún dato.');
  if (persona.titular) throw new Error('No se puede borrar al titular desde su fila.');
  const copia = structuredClone(familia);
  if (Array.isArray(copia.observaciones)) copia.observaciones = observacionesConNombresActuales(copia, personaId);
  copia.personas.splice(indice, 1);
  return copia;
}

export function restaurarMiembro(familia, persona, indice) {
  if (familia.personas.some(p => p.id === persona.id)) throw new Error('Esta persona ya está en la familia.');
  if (persona.titular) throw new Error('No se puede restaurar otro titular como miembro.');
  const copia = structuredClone(familia);
  const titular = copia.personas.find(p => p.titular);
  if (!titular) throw new Error('La familia no tiene titular.');
  const restaurada = structuredClone(persona);
  for (const campo of ['derivacion', 'vigencia', 'serviciosSociales']) {
    if (campo === 'serviciosSociales') restaurada[campo] = titular[campo] !== false;
    else if (titular[campo] !== undefined) restaurada[campo] = titular[campo];
  }
  restaurada.serviciosSocialesConfigurado = true;
  copia.personas.splice(Math.max(1, Math.min(indice, copia.personas.length)), 0, restaurada);
  return copia;
}
