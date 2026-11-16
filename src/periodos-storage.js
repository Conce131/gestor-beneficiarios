import { isTauri } from '@tauri-apps/api/core';
import { load } from '@tauri-apps/plugin-store';
import { readBrowserData, writeBrowserData } from './browser-storage.js';

let store;
let queue = Promise.resolve();
const getStore = () => store ??= load('periodos-trabajo.json', { autoSave: false });

export async function cargarPeriodos() {
  return isTauri() ? (await getStore()).get('periodos') : readBrowserData('gestor-periodos-trabajo');
}

export function guardarPeriodos(periodos) {
  const snapshot = structuredClone(periodos);
  const write = queue.then(async () => {
    if (!isTauri()) return writeBrowserData('gestor-periodos-trabajo', snapshot);
    const s = await getStore();
    const anterior = await s.get('periodos');
    await s.set('periodos', snapshot);
    try { await s.save(); }
    catch (error) { await s.set('periodos', anterior ?? null); throw error; }
  });
  queue = write.catch(() => {});
  return write;
}
