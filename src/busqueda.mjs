export function coincideNumeroFamilia(numero, consulta) {
  const texto = String(consulta ?? "").trim();
  return !texto || (/^#?\d+$/.test(texto) && Number(texto.replace(/^#/, '')) === Number(numero));
}

export function analizarBusquedaListado(consulta) {
  const texto = String(consulta ?? '').trim();
  return /^#\d+$/.test(texto) ? { numero: texto, texto: '' } : { numero: '', texto };
}
