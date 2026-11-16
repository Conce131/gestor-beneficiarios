import { mesValido } from './mensual.mjs';
import { familiaEnMes, guardarVersiones } from './actividad.mjs';

export function desplazarMes(mes, paso) {
  if (!mesValido(mes) || ![-1, 1].includes(paso)) throw new Error('Selecciona un mes y un desplazamiento válidos.');
  const indice = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5)) - 1 + paso;
  const siguiente = `${Math.floor(indice / 12)}-${String(indice % 12 + 1).padStart(2, '0')}`;
  if (!mesValido(siguiente)) throw new Error('No hay otro mes disponible en esa dirección.');
  return siguiente;
}

export function periodosIniciales(guardados, mesActual) {
  const mesTrabajo = mesValido(guardados?.mesTrabajo) ? guardados.mesTrabajo : mesActual;
  return {
    mesTrabajo,
    mesListado: mesValido(guardados?.mesListado) ? guardados.mesListado : mesTrabajo,
    mesMensual: mesValido(guardados?.mesMensual) ? guardados.mesMensual : mesActual,
  };
}

export function mismoTrimestre(a, b) {
  return mesValido(a) && mesValido(b) && a.slice(0, 4) === b.slice(0, 4)
    && Math.floor((Number(a.slice(5)) - 1) / 3) === Math.floor((Number(b.slice(5)) - 1) / 3);
}

export function mesReferenciaTrimestre(ano, trimestre, mesActual, mesTrabajo) {
  if (!Number.isInteger(ano) || ano < 1900 || ano > 9999 || !Number.isInteger(trimestre) || trimestre < 1 || trimestre > 4) {
    throw new Error('Selecciona un trimestre y un año válidos.');
  }
  const primero = `${ano}-${String((trimestre - 1) * 3 + 1).padStart(2, '0')}`;
  if (mismoTrimestre(primero, mesTrabajo)) return mesTrabajo;
  if (mismoTrimestre(primero, mesActual)) return mesActual;
  return primero > mesActual ? primero : `${ano}-${String(trimestre * 3).padStart(2, '0')}`;
}

// Las casillas editan la versión del periodo activo, sin sobrescribir otras versiones.
export function familiasDelPeriodo(familias, mes) {
  return familias.map(f => familiaEnMes(f, mes) ?? f);
}

export function guardarCambiosPeriodo(anteriores, siguientes, mes, { compararPeriodo = true } = {}) {
  return siguientes.map(f => {
    const anterior = anteriores.find(a => a.id === f.id);
    const datos = familia => JSON.stringify([familia.numero, familia.personas]);
    if (!anterior || !f.seguimiento || datos(anterior) !== datos(f) || (compararPeriodo && datos(familiaEnMes(anterior, mes) ?? anterior) !== datos(f))) {
      return guardarVersiones(anterior ? [anterior] : [], [f], mes)[0];
    }
    return f;
  });
}
