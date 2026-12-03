import { invoke, isTauri } from '@tauri-apps/api/core';
import { readBrowserData, writeBrowserData } from './browser-storage.js';
import { asignarNumeroReparto, desvincularNumeroReparto, registroReparto } from './numeros-reparto.mjs';

const clave = 'gestor-numeros-reparto';

async function leer() {
  const anterior = isTauri() ? await invoke('leer_numeros_reparto') : await readBrowserData(clave);
  const historial = anterior === null ? [] : JSON.parse(anterior);
  return { anterior, registro: registroReparto(historial) };
}

export async function cargarNumerosReparto() {
  return (await leer()).registro;
}

async function guardar(anterior, historial) {
  const contenido = JSON.stringify(historial);
  if (!isTauri()) return writeBrowserData(clave, contenido);
  const confirmado = await invoke('guardar_numeros_reparto', { anterior, contenido });
  if (!confirmado) throw new Error('El registro de reparto cambió mientras estaba abierto. Vuelve a intentarlo.');
}

async function actualizarRegistro(cambio) {
  const actualizar = async () => {
    const { anterior, registro } = await leer();
    const siguiente = cambio(registro);
    if (siguiente !== registro) await guardar(anterior, siguiente.historial);
    return siguiente;
  };
  // La aplicación web ya requiere Web Locks para abrir una sesión.
  return isTauri() ? actualizar() : navigator.locks.request(clave, actualizar);
}

export function guardarNumeroReparto(documento, numero, numeroAnterior) {
  return actualizarRegistro(registro => asignarNumeroReparto(registro, documento, numero, numeroAnterior));
}

export function liberarNumeroReparto(numero, documento) {
  return actualizarRegistro(registro => desvincularNumeroReparto(registro, numero, documento));
}

export async function borrarNumerosReparto() {
  // El borrado completo también debe poder realizarse si el archivo está dañado.
  const anterior = await invoke('leer_numeros_reparto');
  if (anterior !== null) await guardar(anterior, []);
}
