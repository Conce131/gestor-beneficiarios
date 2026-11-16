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

export function editarObservacion(familia, id, campo, valor) {
  const entradas = entradasObservaciones(familia);
  const entrada = entradas.find(e => e.id === id);
  if (!entrada) throw new Error('No se encontró el campo de observaciones.');
  if (!['valor', 'etiqueta'].includes(campo) && !(campo === 'hora' && entrada.tipo === 'fecha')) throw new Error('Este dato no se puede editar.');
  if (typeof valor !== 'string') throw new Error('Introduce un valor de texto.');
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
    return `${tiposObservacion[e.tipo]}${e.etiqueta?.trim() ? ` (${e.etiqueta.trim()})` : ''}: ${valor || '—'}${e.tipo === 'fecha' && e.hora ? ` · ${e.hora}` : ''}`;
  }).join('\n') || 'Sin observaciones.';
}
