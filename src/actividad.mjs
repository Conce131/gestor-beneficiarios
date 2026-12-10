/**
 * Historial familiar por meses AAAA-MM y recuentos por periodo, sin persistencia.
 * seguimiento separa estados (alta/baja), versiones (numero/personas) y
 * participaciones (instantáneas para conservar la participación trimestral).
 * Las consultas históricas deben pasar por familiaEnMes, no leer solo deAlta.
 * Modelo y flujo completos: docs/CODIGO-Y-DATOS.md.
 */
import { diaFecha, motivoExclusion, vigenciaAplicada } from './vigencia.mjs';
import { tieneDatosBeneficiario, resumen } from './reparto.mjs';
import { MAX_MIEMBROS_MENSUAL, personaParaRecuento, recuentoAtenciones, validarAtenciones } from './atenciones.mjs';
import { registrosRecuentoMensual } from './mensual.mjs';
import { observacionesConNombresActuales } from './observaciones-familia.mjs';

const mesValido = m => typeof m === 'string' && /^(?:19|[2-9]\d)\d{2}-(?:0[1-9]|1[0-2])$/.test(m);
export function finMes(mes) {
  if (!mesValido(mes)) throw new Error('Selecciona un mes válido.');
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}
export function mesesTrimestre(mes) {
  finMes(mes);
  const inicio = Math.floor((Number(mes.slice(5)) - 1) / 3) * 3 + 1;
  return [0, 1, 2].map(i => `${mes.slice(0, 4)}-${String(inicio + i).padStart(2, '0')}`);
}
const ultima = (filas, mes) => filas.filter(f => f.mes <= mes).sort((a, b) => a.mes.localeCompare(b.mes)).at(-1);
const datos = f => ({ numero: f.numero, personas: structuredClone(f.personas) });
// La ficha vigente es independiente del periodo; las instantáneas anteriores se conservan.
export function actualizarFichaUnica(f) {
  if (f.fichaActual) return f;
  const versiones = f.seguimiento?.versiones ?? [];
  const reciente = [...versiones].sort((a, b) => a.mes.localeCompare(b.mes)).at(-1);
  const actual = reciente ?? f;
  const distintas = new Set(versiones.map(v => JSON.stringify(datos(v)))).size > 1;
  return { ...f, ...datos(actual), fichaAntesUnificar: datos(f), fichaActual: datos(actual), revisarFichaMigrada: distintas };
}
const fichaVigente = f => f.fichaActual ?? datos(f);
export function iniciarSeguimiento(familia, mes, origen = 'alta') {
  finMes(mes);
  if (familia.seguimiento) return familia;
  return { ...familia, seguimiento: { inicio: mes, origen, estados: [{ mes, alta: true }], versiones: [{ mes, ...datos(familia) }], participaciones: [{ mes, ...datos(familia) }] } };
}
export function validarSeguimiento(s) {
  if (!s || !mesValido(s.inicio) || !Array.isArray(s.estados) || !s.estados.length || !Array.isArray(s.versiones) || !s.versiones.length) throw new Error('El historial de altas y bajas no es válido.');
  for (const filas of [s.estados, s.versiones]) {
    if (new Set(filas.map(f => f.mes)).size !== filas.length || filas.some(f => !mesValido(f.mes))) throw new Error('Hay meses inválidos o repetidos en el historial familiar.');
  }
  if (s.participaciones !== undefined && (!Array.isArray(s.participaciones) || s.participaciones.some(p => !mesValido(p.mes) || !Number.isSafeInteger(p.numero) || !Array.isArray(p.personas) || !p.personas.length))) throw new Error('Las participaciones trimestrales guardadas no son válidas.');
  if (s.estados.some(e => typeof e.alta !== 'boolean') || s.versiones.some(v => !Number.isSafeInteger(v.numero) || v.numero < 1 || !Array.isArray(v.personas) || !v.personas.length)) throw new Error('Los datos del historial familiar no son válidos.');
  return s;
}
// Inicio de la baja que continúa en el mes consultado, sin mostrar bajas futuras.
export function mesBajaFamilia(familia, mes) {
  let baja = '', alta = true;
  for (const estado of [...(familia.seguimiento?.estados ?? [])].filter(e => e.mes <= mes).sort((a, b) => a.mes.localeCompare(b.mes))) {
    if (estado.alta) baja = '';
    else if (alta) baja = estado.mes;
    alta = estado.alta;
  }
  return baja;
}

export function movimientosFamiliasPorMes(familias) {
  const movimientos = new Map();
  function contar(mes, tipo) {
    if (!movimientos.has(mes)) movimientos.set(mes, { altas: 0, bajas: 0 });
    movimientos.get(mes)[tipo]++;
  }
  for (const f of familias) {
    const s = f.seguimiento;
    if (!s || (!f.personas.some(tieneDatosBeneficiario) && !s.versiones.some(v => v.personas.some(tieneDatosBeneficiario)))) continue;
    // El inicio conserva el alta de una ficha nueva aunque luego cause baja ese mes.
    if (s.origen === 'alta') contar(s.inicio, 'altas');
    let altaAnterior = s.origen === 'alta' || s.origen === 'migracion' ? true : undefined;
    for (const { mes, alta } of [...s.estados].sort((a, b) => a.mes.localeCompare(b.mes))) {
      if (alta !== altaAnterior) contar(mes, alta ? 'altas' : 'bajas');
      altaAnterior = alta;
    }
  }
  return movimientos;
}

/** Ficha vigente y estado del mes; null sin participación. Compatibilidad con versiones sin migrar. */
export function familiaEnMes(familia, mes) {
  const s = familia.seguimiento;
  if (!s) return { ...familia, deAlta: true };
  validarSeguimiento(s);
  const version = ultima(s.versiones, mes);
  const estado = ultima(s.estados, mes);
  if (!version || !estado) return null;
  return { ...familia, numero: (familia.fichaActual ?? version).numero, personas: structuredClone((familia.fichaActual ?? version).personas), deAlta: estado.alta, mesBaja: mesBajaFamilia(familia, mes) };
}
export function cambiarAlta(familia, mes, alta) {
  finMes(mes);
  if (typeof alta !== 'boolean') throw new Error('Selecciona alta o baja.');
  const copia = structuredClone(iniciarSeguimiento(familia, mes));
  if (mes < copia.seguimiento.inicio) throw new Error('Ese mes es anterior al comienzo del historial de esta familia.');
  if (!alta && familiaEnMes(copia, mes)?.deAlta && !(copia.seguimiento.participaciones ?? []).some(p => p.mes === mes)) {
    copia.seguimiento.participaciones = [...(copia.seguimiento.participaciones ?? []), { mes, ...datos(familiaEnMes(copia, mes)) }];
  }
  copia.seguimiento.estados = [...copia.seguimiento.estados.filter(e => e.mes !== mes), { mes, alta }].sort((a, b) => a.mes.localeCompare(b.mes));
  return { ...copia, deAlta: alta, mesBaja: mesBajaFamilia(copia, mes) };
}
// Captura numero/personas por mes, sin reescribir los meses anteriores.
// Otra edición del mismo mes sustituye su instantánea; no es un registro por evento.
export function guardarVersiones(anteriores, siguientes, mes) {
  return siguientes.map(f => {
    const anterior = anteriores.find(a => a.id === f.id);
    let copia = iniciarSeguimiento(f, mes);
    copia = { ...copia, fichaActual: datos(f), revisarFichaMigrada: false };
    if (!anterior || JSON.stringify(datos(anterior)) !== JSON.stringify(datos(f)) || JSON.stringify(datos(familiaEnMes(copia, mes) ?? f)) !== JSON.stringify(datos(f))) {
      copia = structuredClone(copia);
      copia.seguimiento.versiones = [...copia.seguimiento.versiones.filter(v => v.mes !== mes), { mes, ...datos(f) }].sort((a, b) => a.mes.localeCompare(b.mes));
    }
    if (familiaEnMes(copia, mes)?.deAlta) {
      copia = structuredClone(copia);
      copia.seguimiento.participaciones = [...(copia.seguimiento.participaciones ?? []).filter(v => v.mes !== mes), { mes, ...datos(f) }];
    }
    return copia;
  });
}
export function visibleEnTrimestre(familia, mes) {
  const meses = mesesTrimestre(mes), ultimoMes = meses[2];
  if (!familia.seguimiento) return true;
  return meses.some(m => familiaEnMes(familia, m)?.deAlta)
    || familia.seguimiento.estados.some(e => !e.alta && e.mes >= meses[0] && e.mes <= ultimoMes);
}
export function filasAltas(familias, mes) {
  const fecha = finMes(mes), referencia = new Date(`${fecha}T12:00:00`);
  return familias.map(f => {
    const version = familiaEnMes(f, mes);
    if (!version) return { familia: f, incluida: false, motivo: 'Sin historial para este mes', desconocida: true };
    const motivo = !version.deAlta ? 'De baja' : motivoExclusion(version, referencia);
    return { familia: version, incluida: !motivo && version.personas.some(tieneDatosBeneficiario), motivo: motivo || (version.personas.some(tieneDatosBeneficiario) ? '' : 'Sin miembros completos') };
  });
}
export function altasNoIncluidas(familias, mes) {
  return filasAltas(familias, mes).flatMap(fila => {
    if (fila.desconocida || fila.familia.deAlta !== true) return [];
    const miembros = fila.familia.personas.filter(tieneDatosBeneficiario).length;
    if (miembros > MAX_MIEMBROS_MENSUAL) return [{ ...fila, incluida: false, motivo: 'Más de 10 miembros' }];
    return miembros > 0 && !fila.incluida ? [fila] : [];
  });
}

export function esAltaNoIncluida({ familia, desconocida, incluida }) {
  return !desconocida && familia?.deAlta === true && incluida === false;
}

// La ficha aporta la situación administrativa. El mensual conserva sus propias familias y miembros.
export function filasAltasMensuales(datos, familias) {
  const registros = registrosRecuentoMensual(datos);
  const pendientes = new Map(registros?.map(registro => [registro.familiaId, registro]));
  const conRecuento = (fila, registro) => {
    const fueraDeModelo = Boolean(registro && registro.personas.length > MAX_MIEMBROS_MENSUAL);
    return { ...fila, registro, fueraDeModelo, incluida: registros ? Boolean(registro && !fueraDeModelo) : null };
  };
  const filas = [];
  for (const fila of filasAltas(familias, datos.mes)) {
    const registro = pendientes.get(fila.familia.id);
    pendientes.delete(fila.familia.id);
    if (registro || fila.familia.personas.some(tieneDatosBeneficiario)) filas.push(conRecuento(fila, registro));
  }
  // Un expediente eliminado puede seguir formando parte del recuento conservado.
  for (const registro of pendientes.values()) filas.push(conRecuento({ familia: null, desconocida: true }, registro));
  return filas;
}

export function historialIncompleto(familias, mes) {
  return familias.some(f => f.seguimiento && f.seguimiento.inicio > mes && f.seguimiento.origen !== 'alta');
}
/** Recalcula solo el modo desde altas, con vigencia y edades al cierre del mes. */
export function actualizarAltas(datosMes, familias) {
  if (datosMes.cerrado) return datosMes;
  if (!datosMes.recuentoDesdeAltas) return datosMes;
  const fecha = finMes(datosMes.mes);
  const altas = filasAltas(familias, datosMes.mes).filter(f => f.incluida).map(({ familia: f }) => {
    const titular = f.personas.find(p => p.titular) ?? f.personas[0];
    return { familiaId: f.id, numero: f.numero, titular: [titular?.nombre, titular?.apellidos].filter(Boolean).join(' ').trim() || 'Titular sin nombre', fecha,
      personas: f.personas.filter(tieneDatosBeneficiario).map(p => personaParaRecuento(p, fecha)) };
  });
  const contadas = validarAtenciones(datosMes.mes, altas);
  const { tamanos, edades } = recuentoAtenciones({ atenciones: contadas });
  return { ...datosMes, altas: contadas, tamanos, edades, historialIncompleto: historialIncompleto(familias, datosMes.mes) };
}
export function activarAltas(datosMes, familias) {
  const recuentoAnterior = datosMes.recuentoAnterior ?? { tamanos: [...datosMes.tamanos], edades: [...datosMes.edades], desdeAtenciones: Boolean(datosMes.recuentoDesdeAtenciones) };
  return actualizarAltas({ ...datosMes, recuentoAnterior, recuentoDesdeAtenciones: false, atenciones: datosMes.atenciones ?? [], recuentoDesdeAltas: true }, familias);
}
// Familias vigentes en algún momento del trimestre, una sola vez. Las bajas
// posteriores no anulan su participación anterior.
export function familiasRecuentoTrimestral(familias, mes) {
  const meses = mesesTrimestre(mes), resultado = [];
  for (const f of familias.filter(f => visibleEnTrimestre(f, mes))) {
    let elegida;
    const situacion = familiaEnMes(f, mes);
    const deBaja = situacion?.deAlta === false;
    for (const m of meses) {
      const v = familiaEnMes(f, m);
      if (!v?.deAlta) continue;
      const titular = v.personas.find(p => p.titular) ?? v.personas[0];
      const vence = diaFecha(vigenciaAplicada(titular));
      if (deBaja || (Number.isFinite(vence) && diaFecha(`${m}-01`) <= vence + 90)) elegida = { ...v, mes: m };
    }
    for (const v of f.seguimiento?.participaciones ?? []) {
      if (v.mes < meses[0] || v.mes > meses[2]) continue;
      const titular = v.personas.find(p => p.titular) ?? v.personas[0];
      const vence = diaFecha(vigenciaAplicada(titular));
      if ((deBaja || (Number.isFinite(vence) && diaFecha(`${v.mes}-01`) <= vence + 90)) && (!elegida || v.mes >= (elegida.mes ?? meses[0]))) elegida = { ...f, ...v };
    }
    if (elegida) resultado.push({ ...elegida, ...structuredClone(f.fichaActual ?? datos(elegida)), deAlta: situacion?.deAlta !== false, mesBaja: situacion?.mesBaja ?? '', mesReferencia: mes });
  }
  return resultado;
}
export function resumenTrimestral(familias, mes) {
  return resumen(familiasRecuentoTrimestral(familias, mes), new Date(`${finMes(mesesTrimestre(mes)[2])}T12:00:00`), { filtrarVigencia: false });
}

function incorporarBajaImportada(base, importada, mes) {
  const estadoActual = { ...base, deAlta: familiaEnMes(base, mes)?.deAlta !== false, mesBaja: mesBajaFamilia(base, mes) };
  if (importada.deAlta !== false) return estadoActual; // Una importación no reactiva bajas existentes.
  const baja = importada.mesBaja;
  if (!mesValido(baja) || baja > mes) throw new Error('El mes de baja del Excel debe ser válido y no posterior al mes de carga. Selecciona el periodo correspondiente.');
  if (baja < base.seguimiento.inicio) throw new Error(`La baja de la familia ${base.numero} es anterior a su historial en este ordenador. Revisa el mes de carga y el Excel.`);
  // Un Excel antiguo no sobrescribe una reactivación o una baja posterior conocidas.
  if (base.seguimiento.estados.some(e => e.mes > baja && e.mes <= mes)) return estadoActual;
  return cambiarAlta(base, baja, false);
}

function conservarDatosPersonales(personas, anteriores) {
  const normalizar = valor => String(valor ?? '').trim().toLocaleLowerCase('es');
  const identificar = (p, exigeIdentidad) => {
    if (!exigeIdentidad && p.titular) return 'titular';
    const documento = normalizar(p.documento);
    if (documento) return `doc:${documento}`;
    const nombre = [normalizar(p.nombre), normalizar(p.apellidos)].join(' ').trim();
    const nacimiento = p.nacimiento ?? '';
    const identificable = exigeIdentidad ? nombre && nacimiento : nombre || nacimiento;
    return identificable ? `persona:${nombre}|${nacimiento}` : '';
  };
  const encontrar = (p, exigeIdentidad) => {
    const identidad = identificar(p, exigeIdentidad);
    if (!identidad || personas.filter(persona => identificar(persona, exigeIdentidad) === identidad).length !== 1) return;
    const coincidencias = anteriores.filter(persona => identificar(persona, exigeIdentidad) === identidad);
    if (coincidencias.length === 1) return coincidencias[0];
  };
  return personas.map(p => {
    const id = encontrar(p, true)?.id;
    const idDisponible = id && anteriores.filter(persona => persona.id === id).length === 1
      && !personas.some(persona => persona !== p && persona.id === id);
    const anterior = encontrar(p, false);
    const actual = idDisponible ? { ...p, id } : p;
    if (!anterior?.tramosEdad) return actual;
    const porMes = new Map([...anterior.tramosEdad, ...(p.tramosEdad ?? [])].map(tramo => [tramo.mes, tramo]));
    return { ...actual, tramosEdad: [...porMes.values()] };
  });
}

export function incorporarImportacion(anteriores, importadas, mes) {
  const usadas = new Set();
  const identidad = f => {
    const t = f.personas.find(p => p.titular) ?? f.personas[0];
    const documento = String(t?.documento ?? '').trim().toLocaleUpperCase('es');
    return documento ? `doc:${documento}` : `nombre:${[t?.nombre, t?.apellidos].filter(Boolean).join(' ').trim().toLocaleLowerCase('es')}`;
  };
  const resultado = importadas.map(f => {
    const anterior = anteriores.find(a => a.id === f.id || (a.numero === f.numero && identidad(a) === identidad(f)));
    if (!anterior) {
      // Los números de expediente archivados siguen reservados para no mezclar familias.
      if (anteriores.some(a => a.numero === f.numero)) throw new Error(`El número ${f.numero} pertenece a otro expediente guardado. Revisa la numeración antes de importar.`);
      const inicio = f.deAlta === false && mesValido(f.mesBaja) && f.mesBaja <= mes ? f.mesBaja : mes;
      return incorporarBajaImportada(iniciarSeguimiento(f, inicio, 'importacion'), f, mes);
    }
    usadas.add(anterior.id);
    const base = { ...f, id: anterior.id, observaciones: observacionesConNombresActuales(anterior) ?? '',
      personas: conservarDatosPersonales(f.personas, anterior.personas),
      seguimiento: structuredClone(iniciarSeguimiento(anterior, mes).seguimiento) };
    return incorporarBajaImportada(base, f, mes);
  });
  for (const anterior of anteriores) {
    if (usadas.has(anterior.id)) continue;
    resultado.push(familiaEnMes(anterior, mes)?.deAlta ? cambiarAlta(anterior, mes, false) : anterior);
  }
  return resultado.sort((a, b) => a.numero - b.numero);
}
