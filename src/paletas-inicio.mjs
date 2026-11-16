export const PALETAS_INICIO = [
  { id: 'intensa', nombre: 'Intensa', tonos: {
    pending: ['#365b7d', '#294761', '#f2f5f8'],
    active: ['#705981', '#594568', '#f6f3f8'],
    monthly: ['#865e42', '#6e4b33', '#faf5f0'],
  } },
  { id: 'fresca', nombre: 'Fresca', tonos: {
    pending: ['#185781', '#134664', '#f4f8fc'],
    active: ['#7952a0', '#654388', '#f8f5fc'],
    monthly: ['#087e8b', '#066b76', '#f2fafb'],
  } },
  { id: 'sobria', nombre: 'Sobria', tonos: {
    pending: ['#17364b', '#102b3d', '#f0f4f7'],
    active: ['#475569', '#334155', '#f3f5f8'],
    monthly: ['#67415f', '#51334b', '#f8f1f6'],
  } },
];

export function obtenerPaletaInicio(id) {
  return PALETAS_INICIO.find(paleta => paleta.id === id) ?? PALETAS_INICIO[0];
}

export function estiloPaletaInicio(id) {
  return Object.entries(obtenerPaletaInicio(id).tonos).flatMap(([bloque, tonos]) =>
    ['accent', 'hover', 'soft'].map((propiedad, indice) => `--home-${bloque}-${propiedad}:${tonos[indice]}`)
  ).join(';');
}
