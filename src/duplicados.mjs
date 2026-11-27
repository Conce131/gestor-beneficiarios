import { diaFecha, diaHoy } from './vigencia.mjs';

export const COINCIDENCIA_NOMBRE = 'Nombre y apellidos';
export const COINCIDENCIA_DOCUMENTO = 'Documento';

function normalizar(valor) {
  return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/[^\p{L}\p{N}]/gu, '');
}

function agrupar(personas, campo) {
  const grupos = new Map();
  for (const item of personas) {
    const valor = item[campo];
    if (!valor) continue;
    if (!grupos.has(valor)) grupos.set(valor, []);
    grupos.get(valor).push(item);
  }
  return grupos.values();
}

function claveRevision(a, b, hoy) {
  if (!a.identidad || !b.identidad || a.identidad === b.identidad) return null;
  const datosDistintos = a.documento && b.documento
    ? a.documento !== b.documento
    : a.nacimiento !== b.nacimiento && [a, b].every(item => diaFecha(item.nacimiento) <= hoy);
  if (!datosDistintos) return null;
  // Identifica la pareja y los datos comprobados, con independencia del orden.
  return JSON.stringify([a, b].map(item =>
    JSON.stringify([item.identidad, item.nombre, item.documento, item.nacimiento])).sort());
}

export function detectarDuplicados(familias, revisadas = new Set(), hoy = new Date()) {
  const personas = familias.flatMap(family => family.personas.map((person, index) => {
    const name = [person.nombre, person.apellidos].filter(Boolean).join(' ').trim();
    return {
      family, person, name,
      key: JSON.stringify([family.id, index]),
      identidad: family.id && person.id ? JSON.stringify([family.id, person.id]) : null,
      nombre: String(person.nombre ?? '').trim() && String(person.apellidos ?? '').trim() ? normalizar(name) : '',
      documento: normalizar(person.documento),
      nacimiento: person.nacimiento ?? '',
    };
  }));
  const grupos = [];
  for (const people of agrupar(personas, 'documento')) {
    if (people.length > 1) grupos.push({
      people, motivo: COINCIDENCIA_DOCUMENTO,
      key: JSON.stringify([COINCIDENCIA_DOCUMENTO, ...people.map(item => item.key).sort()]),
    });
  }
  const hoyDia = diaHoy(hoy);
  for (const iguales of agrupar(personas, 'nombre')) {
    for (const [i, a] of iguales.entries()) {
      for (let j = i + 1; j < iguales.length; j++) {
        const b = iguales[j];
        // El grupo de documento ya incluye esta pareja y siempre requiere corrección.
        if (a.documento && a.documento === b.documento) continue;
        const revision = claveRevision(a, b, hoyDia);
        if (revision && revisadas.has(revision)) continue;
        grupos.push({
          people: [a, b], motivo: COINCIDENCIA_NOMBRE, revision,
          key: JSON.stringify([COINCIDENCIA_NOMBRE, ...[a, b].map(item => item.identidad ?? item.key).sort()]),
        });
      }
    }
  }
  return grupos.sort((a, b) => a.people[0].family.numero - b.people[0].family.numero);
}
