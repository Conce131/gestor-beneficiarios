import { isTauri } from '@tauri-apps/api/core';
import { load } from '@tauri-apps/plugin-store';
import { readBrowserData, writeBrowserData } from './browser-storage.js';

const clave = 'gestor-revision-duplicados';
let store;
const getStore = () => store ??= load('duplicados.json', { autoSave: false });

export async function cargarRevisionesDuplicados() {
  const datos = isTauri() ? await (await getStore()).get(clave) : await readBrowserData(clave);
  if (datos == null) return new Set();
  if (!Array.isArray(datos) || datos.some(dato => typeof dato !== 'string')) {
    throw new Error('No se pudieron leer las revisiones de duplicados guardadas.');
  }
  return new Set(datos);
}

export async function guardarRevisionesDuplicados(revisiones) {
  const datos = [...revisiones];
  if (!isTauri()) return writeBrowserData(clave, datos);
  const s = await getStore();
  const anteriores = await s.get(clave);
  await s.set(clave, datos);
  try { await s.save(); }
  catch (error) { await s.set(clave, anteriores ?? null); throw error; }
}
