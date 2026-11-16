import { familiaEnMes, visibleEnTrimestre, mesesTrimestre } from './actividad.mjs';
import { validarMensuales } from './mensual.mjs';

export function bajasTrimestreAnterior(familias, mes) {
  const inicio = mesesTrimestre(mes)[0];
  const fecha = new Date(`${inicio}-01T12:00:00Z`);
  fecha.setUTCMonth(fecha.getUTCMonth() - 1);
  const anterior = fecha.toISOString().slice(0, 7);
  return familias.filter(f => familiaEnMes(f, mes)?.deAlta === false
    && visibleEnTrimestre(f, anterior) && !visibleEnTrimestre(f, mes)
    && !(f.seguimiento?.estados ?? []).some(e => e.mes > mes && e.alta))
    .sort((a, b) => a.numero - b.numero);
}

export function prepararLimpiezaTrimestral(familias, mensuales, mes) {
  const bajas = bajasTrimestreAnterior(familias, mes);
  const ids = new Set(bajas.map(f => f.id));
  const meses = validarMensuales(mensuales);
  const mesesConservados = [];
  for (const [periodo, datos] of Object.entries(meses)) {
    const tieneBajas = [...(datos.altas ?? []), ...(datos.atenciones ?? [])]
      .some(f => ids.has(f.familiaId));
    if (!tieneBajas) continue;
    // Conservar los totales antes de retirar las fichas que los sustentaban.
    // Estos meses pasan a manual para que abrirlos no recalcule sus cifras.
    datos.recuentoDesdeAltas = false;
    datos.recuentoDesdeAtenciones = false;
    datos.altas = (datos.altas ?? []).filter(f => !ids.has(f.familiaId));
    datos.atenciones = (datos.atenciones ?? []).filter(f => !ids.has(f.familiaId));
    mesesConservados.push(periodo);
  }
  return {
    bajas,
    familias: familias.filter(f => !ids.has(f.id)),
    mensuales: validarMensuales(meses),
    mesesConservados,
  };
}
