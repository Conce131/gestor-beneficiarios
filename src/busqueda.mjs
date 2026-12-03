export function coincideNumeroFamilia(numero, consulta) {
  const texto = String(consulta ?? "").trim();
  return !texto || (/^#?\d+$/.test(texto) && Number(texto.replace(/^#/, '')) === Number(numero));
}

export function analizarBusquedaListado(consulta) {
  const texto = String(consulta ?? '').trim();
  return /^#\d+$/.test(texto) ? { numero: texto, texto: '' } : { numero: '', texto };
}

function normalizarEstado(texto) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s·]+/g, ' ').trim();
}

export function coincideBusquedaEstado(etiqueta, consulta) {
  const texto = normalizarEstado(consulta);
  return Boolean(texto && ` ${normalizarEstado(etiqueta)}`.includes(` ${texto}`));
}
