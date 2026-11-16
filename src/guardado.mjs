export function faltaEspacio(error) {
  const visitados = new Set();
  for (let actual = error; actual != null && !visitados.has(actual); actual = actual.cause) {
    visitados.add(actual);
    const texto = typeof actual === 'string' ? actual : `${actual.name ?? ''} ${actual.message ?? ''} ${actual.code ?? ''}`;
    if (/QuotaExceededError|NS_ERROR_DOM_QUOTA_REACHED|quota.*exceed|no space left|not enough (?:space|storage)|disk (?:is )?full|sin espacio|espacio insuficiente|os error (?:28|39|112)\b/i.test(texto)) return true;
  }
  return false;
}

export function mensajeErrorGuardado(error, { destino = 'mensuales', familiasGuardadas = false } = {}) {
  const contexto = destino === 'familias'
    ? 'No se han podido guardar los cambios de la familia.'
    : familiasGuardadas ? 'Las familias ya están guardadas. Falta guardar los resúmenes mensuales actualizados.'
      : 'No se han podido guardar los últimos cambios del resumen mensual.';
  const detalle = faltaEspacio(error)
    ? 'No hay espacio disponible para guardar. Libera espacio en el dispositivo.'
    : `Detalle: ${typeof error === 'string' ? error : error?.message || 'Error de almacenamiento.'}`;
  const accion = destino === 'familias' ? 'Vuelve a guardar el cambio cuando se resuelva el problema.'
    : 'Mantén la aplicación abierta y pulsa «Reintentar guardado» cuando se resuelva el problema.';
  return `${contexto} ${detalle} ${accion}`;
}

// El fallo del principal se propaga. Si ya se confirmó, no se presenta un
// fallo de sincronización como si también hubiera fallado el guardado principal.
export async function guardarConSincronizacion(guardarPrincipal, sincronizar) {
  await guardarPrincipal();
  if (sincronizar) {
    try { await sincronizar(); }
    catch (error) { return { sincronizado: false, error }; }
  }
  return { sincronizado: true };
}
