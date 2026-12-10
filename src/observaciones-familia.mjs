export const tiposObservacion = { telefono: 'N.º de teléfono', observacion: 'Observación', fecha: 'Fecha' };

// El texto de la versión anterior se conserva como una observación editable.
export function entradasObservaciones(familia) {
  const datos = familia?.observaciones;
  if (Array.isArray(datos)) return structuredClone(datos);
  return typeof datos === 'string' && datos ? [{ id: 'observacion-inicial', tipo: 'observacion', valor: datos }] : [];
}

export function agregarObservacion(familia, tipo, id = crypto.randomUUID()) {
  if (!Object.hasOwn(tiposObservacion, tipo)) throw new Error('Selecciona teléfono, observación o fecha.');
  const entradas = entradasObservaciones(familia);
  if (entradas.some(e => e.id === id)) throw new Error('Este campo ya existe.');
  return { ...familia, observaciones: [...entradas, { id, tipo, valor: '', ...(tipo === 'fecha' ? { hora: '' } : {}) }] };
}

export function contactoTelefono(familia, entrada) {
  const contacto = entrada.tipo === 'telefono' ? entrada.contacto : undefined;
  const coincidencias = contacto?.personaId ? familia.personas?.filter(p => p.id === contacto.personaId) : null;
  const persona = coincidencias?.length === 1 ? coincidencias[0] : null;
  const nombre = persona ? [persona.nombre, persona.apellidos].filter(Boolean).join(' ').trim() || 'Persona sin nombre' : contacto?.nombre?.trim() || '';
  return { nombre, pendiente: Boolean(contacto?.personaId && !persona) };
}

export function observacionesConNombresActuales(familia, personaId) {
  if (!Array.isArray(familia.observaciones)) return familia.observaciones;
  return familia.observaciones.map(entrada => {
    if (entrada.tipo !== 'telefono' || !entrada.contacto?.personaId || (personaId && entrada.contacto.personaId !== personaId)) return entrada;
    return { ...entrada, contacto: { ...entrada.contacto, nombre: contactoTelefono(familia, entrada).nombre } };
  });
}

export function editarObservacion(familia, id, campo, valor) {
  const entradas = entradasObservaciones(familia);
  const entrada = entradas.find(e => e.id === id);
  if (!entrada) throw new Error('No se encontró el campo de observaciones.');
  if (typeof valor !== 'string') throw new Error('Introduce un valor de texto.');
  if (entrada.tipo === 'telefono' && campo === 'contacto') {
    if (!valor) delete entrada.contacto;
    else if (valor === 'otro') entrada.contacto = { nombre: contactoTelefono(familia, entrada).nombre };
    else {
      const personaId = valor.startsWith('persona:') ? valor.slice('persona:'.length) : '';
      if (!personaId || familia.personas?.filter(p => p.id === personaId).length !== 1) throw new Error('Selecciona un miembro de esta familia.');
      entrada.contacto = { personaId };
      entrada.contacto.nombre = contactoTelefono(familia, entrada).nombre;
    }
    return { ...familia, observaciones: entradas };
  }
  if (entrada.tipo === 'telefono' && campo === 'nombreContacto' && entrada.contacto && !entrada.contacto.personaId) {
    entrada.contacto.nombre = valor.trim();
    return { ...familia, observaciones: entradas };
  }
  if (!['valor', 'etiqueta'].includes(campo) && !(campo === 'hora' && entrada.tipo === 'fecha')) throw new Error('Este dato no se puede editar.');
  if (entrada.tipo === 'fecha' && campo === 'valor' && valor) {
    const fecha = new Date(`${valor}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) throw new Error('Introduce una fecha válida.');
  }
  if (campo === 'hora' && valor && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(valor)) throw new Error('Introduce una hora válida.');
  entrada[campo] = valor;
  return { ...familia, observaciones: entradas };
}

export function quitarObservacion(familia, id) {
  const entradas = entradasObservaciones(familia);
  if (!entradas.some(e => e.id === id)) throw new Error('No se encontró el campo de observaciones.');
  return { ...familia, observaciones: entradas.filter(e => e.id !== id) };
}

export function textoObservaciones(familia) {
  return entradasObservaciones(familia).map(e => {
    const valor = e.tipo === 'fecha' && e.valor ? e.valor.split('-').reverse().join('/') : e.valor;
    const { nombre, pendiente } = contactoTelefono(familia, e);
    const detalle = [nombre, e.etiqueta?.trim(), pendiente && 'Revisar contacto'].filter(Boolean).join(' · ');
    return `${tiposObservacion[e.tipo]}${detalle ? ` (${detalle})` : ''}: ${valor || '—'}${e.tipo === 'fecha' && e.hora ? ` · ${e.hora}` : ''}`;
  }).join('\n') || 'Sin observaciones.';
}
