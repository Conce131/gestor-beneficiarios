import { diaFecha } from './vigencia.mjs';

export const TRAMOS_EDAD = {
  '0-2': '0–2 años',
  '3-17': '3–17 años',
  '18+': '18 años o más',
};

export function fechaLocal(fecha = new Date()) {
  return [fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()]
    .map((parte, indice) => String(parte).padStart(indice ? 2 : 4, '0')).join('-');
}

export function edadCumplida(nacimiento, referencia) {
  if (!Number.isFinite(diaFecha(nacimiento)) || nacimiento > referencia) return null;
  return Number(referencia.slice(0, 4)) - Number(nacimiento.slice(0, 4))
    - Number(nacimiento.slice(5) > referencia.slice(5));
}

const trimestreDe = mes => `${mes.slice(0, 4)}-${Math.ceil(Number(mes.slice(5, 7)) / 3)}`;

export function confirmacionTramo(persona, referencia) {
  const mes = referencia.slice(0, 7);
  const ultima = (persona.tramosEdad ?? []).reduce((anterior, entrada) =>
    entrada.mes <= mes && (!anterior || entrada.mes > anterior.mes) ? entrada : anterior, null);
  return ultima && (ultima.tramo === '18+' || trimestreDe(ultima.mes) === trimestreDe(mes)) ? ultima : null;
}

export function tramoEdad(persona, referencia) {
  if (!persona.nacimiento) return confirmacionTramo(persona, referencia)?.tramo || '';
  const edad = edadCumplida(persona.nacimiento, referencia);
  if (edad === null) return '';
  return edad < 3 ? '0-2' : edad < 18 ? '3-17' : '18+';
}

export function menorDeEdad(persona, referencia = fechaLocal()) {
  const tramo = tramoEdad(persona, referencia);
  return Boolean(tramo ? tramo !== '18+' : !persona.nacimiento && persona.menor);
}

export function actualizarTramoEdad(persona, tramo, mes, fecha = fechaLocal()) {
  if (persona.nacimiento) throw new Error('La fecha de nacimiento ya determina el tramo de edad.');
  if (persona.titular && tramo && tramo !== '18+') throw new Error('La persona titular debe tener 18 años o más.');
  const [entrada] = validarTramosEdad([{ mes, fecha, tramo }]);
  persona.tramosEdad = [...(persona.tramosEdad ?? []).filter(anterior => anterior.mes !== mes), entrada];
  if (tramo) persona.menor = tramo !== '18+';
}

export function validarTramosEdad(entradas) {
  if (!Array.isArray(entradas) || entradas.some(entrada =>
    !entrada || !/^(?:19|[2-9]\d)\d{2}-(?:0[1-9]|1[0-2])$/.test(entrada.mes)
    || !Number.isFinite(diaFecha(entrada.fecha))
    || (entrada.tramo !== '' && !Object.hasOwn(TRAMOS_EDAD, entrada.tramo)))
    || new Set(entradas.map(entrada => entrada.mes)).size !== entradas.length) {
    throw new Error('Hay un tramo de edad guardado que no es válido.');
  }
  return entradas.map(({ mes, fecha, tramo }) => ({ mes, fecha, tramo }));
}
