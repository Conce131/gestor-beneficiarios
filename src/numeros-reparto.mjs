export function documentoReparto(valor) {
  const documento = String(valor ?? '').normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
  return /[0-9]/.test(documento) ? documento : '';
}

export function numeroRepartoValido(valor) {
  const texto = String(valor ?? '').trim();
  const numero = Number(texto);
  return /^\d+$/.test(texto) && Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

export function registroReparto(historial = []) {
  const porDocumento = new Map(), porNumero = new Map();
  if (!Array.isArray(historial)) throw new Error('El registro de números de reparto está dañado.');
  for (const entrada of historial) {
    const { documento, numero, desvinculado = false } = entrada ?? {};
    const reservado = porNumero.get(numero);
    const reservaValida = desvinculado ? reservado === documento : reservado === undefined || reservado === documento;
    if (!documento || documentoReparto(documento) !== documento || !Number.isSafeInteger(numero) || numero <= 0
      || typeof desvinculado !== 'boolean' || !reservaValida) {
      throw new Error('El registro de números de reparto está dañado.');
    }
    if (desvinculado) {
      porNumero.delete(numero);
      if (porDocumento.get(documento) === numero) porDocumento.delete(documento);
      continue;
    }
    porNumero.set(numero, documento);
    porDocumento.set(documento, numero);
  }
  return { historial, porDocumento, porNumero };
}

export function asignarNumeroReparto(registro, valorDocumento, valorNumero, numeroAnterior) {
  const documento = documentoReparto(valorDocumento);
  if (!documento) throw new Error('Guarda primero el documento de la persona titular.');
  const numero = numeroRepartoValido(valorNumero);
  if (numero === null) throw new Error('Escribe un número entero mayor que cero.');
  const actual = registro.porDocumento.get(documento);
  if (actual === numero) return registro;
  if (actual !== numeroAnterior) throw new Error('El número de reparto ha cambiado. Abre de nuevo la asignación.');
  if (registro.porNumero.has(numero) && registro.porNumero.get(numero) !== documento) {
    throw new Error(`El número ${numero} ya está reservado a otro documento.`);
  }
  return registroReparto([...registro.historial, { documento, numero }]);
}

export function desvincularNumeroReparto(registro, numero, documento) {
  if (!documento || registro.porNumero.get(numero) !== documento) {
    throw new Error(`La reserva del número ${numero} ha cambiado. Vuelve a abrir la desvinculación.`);
  }
  return registroReparto([...registro.historial, { documento, numero, desvinculado: true }]);
}
