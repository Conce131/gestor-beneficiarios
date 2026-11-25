import { numeroParaRestaurar } from './numeracion.mjs';

const campos = ['nombre', 'apellidos', 'documento', 'nacimiento', 'tramosEdad', 'derivacion', 'vigencia', 'proximaCita', 'menor', 'serviciosSociales', 'serviciosSocialesConfigurado'];
const igual = (a, b) => Object.is(a, b);
const mismosDatos = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const datosFamilia = f => [f.numero, f.personas, f.observaciones, f.deAlta];
const conflicto = () => { throw new Error('Los datos han cambiado desde esta edición. No se puede recuperar ese cambio.'); };

// Guarda solo los datos afectados: no sustituye el historial mensual ni otras familias.
export class HistorialCeldas {
  constructor(limite = 100) {
    this.limite = limite;
    this.limpiar();
  }
  limpiar() { this.atras = []; this.adelante = []; }
  registrar(antes, despues, contexto) {
    const familia = antes ?? despues;
    const cambios = [];
    const miembros = [];
    if (antes && despues) {
      for (const persona of antes.personas) {
        const nueva = despues.personas.find(p => p.id === persona.id);
        if (!nueva) continue;
        for (const campo of campos) {
          const comparar = campo === 'tramosEdad' ? mismosDatos : igual;
          if (!comparar(persona[campo], nueva[campo])) cambios.push({ personaId: persona.id, campo, antes: persona[campo], despues: nueva[campo] });
        }
      }
      if (!mismosDatos(antes.observaciones, despues.observaciones)) cambios.push({ campo: 'observaciones', antes: structuredClone(antes.observaciones), despues: structuredClone(despues.observaciones) });
      for (const id of new Set([...antes.personas, ...despues.personas].map(p => p.id))) {
        const anterior = antes.personas.find(p => p.id === id), nueva = despues.personas.find(p => p.id === id);
        if (!anterior || !nueva) miembros.push({ personaId: id, antes: structuredClone(anterior), despues: structuredClone(nueva), indice: (anterior ? antes : despues).personas.findIndex(p => p.id === id) });
      }
    }
    if (antes && despues && !cambios.length && !miembros.length) return false;
    if (this.atras.at(-1)?.mes !== contexto.mes) this.limpiar();
    this.atras.push({ ...contexto, familiaId: familia.id, numero: familia.numero, cambios, miembros,
      ...(!antes || !despues ? { familia: structuredClone(familia), creada: !antes } : {}) });
    if (this.atras.length > this.limite) this.atras.shift();
    this.adelante = [];
    return true;
  }
  preparar(familias, mes, rehacer = false) {
    const pila = rehacer ? this.adelante : this.atras;
    const cambio = pila.at(-1);
    if (!cambio) return null;
    if (cambio.mes !== mes) { this.limpiar(); return null; }
    const actual = familias.find(f => f.id === cambio.familiaId);
    if (cambio.familia) {
      const insertar = rehacer ? cambio.creada : !cambio.creada;
      if (insertar) {
        if (actual) conflicto();
        const copia = structuredClone(cambio.familia);
        copia.numero = numeroParaRestaurar(familias, copia.numero);
        const siguientes = [...familias];
        siguientes.splice(Math.min(cambio.indiceFamilia ?? siguientes.length, siguientes.length), 0, copia);
        return { cambio, familias: siguientes, rehacer, numeroRestaurado: copia.numero };
      }
      if (!actual || !mismosDatos(datosFamilia(actual), datosFamilia(cambio.familia))) conflicto();
      return { cambio, familias: familias.filter(f => f.id !== actual.id), rehacer, familiaEliminada: structuredClone(actual) };
    }
    if (!actual) throw new Error('La familia ya no existe.');
    const copia = structuredClone(actual);
    for (const miembro of cambio.miembros) {
      const esperado = rehacer ? miembro.antes : miembro.despues;
      const valor = rehacer ? miembro.despues : miembro.antes;
      const indice = copia.personas.findIndex(p => p.id === miembro.personaId);
      if (!mismosDatos(copia.personas[indice], esperado)) conflicto();
      if (valor) copia.personas.splice(miembro.indice, 0, structuredClone(valor));
      else copia.personas.splice(indice, 1);
    }
    for (const dato of cambio.cambios) {
      const persona = dato.personaId ? copia.personas.find(p => p.id === dato.personaId) : copia;
      const comparar = ['observaciones', 'tramosEdad'].includes(dato.campo) ? mismosDatos : igual;
      if (!persona || !comparar(persona[dato.campo], rehacer ? dato.antes : dato.despues)) {
        throw new Error('Los datos han cambiado desde esta edición. No se puede recuperar ese cambio.');
      }
      const valor = rehacer ? dato.despues : dato.antes;
      if (valor === undefined) delete persona[dato.campo];
      else persona[dato.campo] = structuredClone(valor);
    }
    return { cambio, familias: familias.map(f => f.id === copia.id ? copia : f), rehacer };
  }
  confirmar(operacion) {
    const origen = operacion.rehacer ? this.adelante : this.atras;
    const destino = operacion.rehacer ? this.atras : this.adelante;
    if (origen.at(-1) !== operacion.cambio) throw new Error('El historial de edición ha cambiado.');
    if (operacion.numeroRestaurado !== undefined) operacion.cambio.familia.numero = operacion.numeroRestaurado;
    if (operacion.familiaEliminada) operacion.cambio.familia = operacion.familiaEliminada;
    destino.push(origen.pop());
  }
}

export function mismaEstructura(antes, despues) {
  return antes.length === despues.length && antes.every(f => {
    const nueva = despues.find(n => n.id === f.id);
    return nueva && f.personas.length === nueva.personas.length
      && f.personas.every((p, i) => p.id === nueva.personas[i].id);
  });
}
