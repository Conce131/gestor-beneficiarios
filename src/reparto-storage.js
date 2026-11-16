import { readBrowserData, writeBrowserData } from './browser-storage.js';
import { isTauri } from '@tauri-apps/api/core';
import { load } from '@tauri-apps/plugin-store';
import { validarReparto } from './reparto.mjs';
let store, queue = Promise.resolve();
async function getStore() { return store ??= load('reparto.json', {autoSave:false}); }
export async function loadReparto() {
  const data = isTauri() ? await (await getStore()).get('alimentos') : await readBrowserData('gestor-reparto', value => value == null ? null : validarReparto(value));
  return data == null ? null : validarReparto(data);
}
export function saveReparto(data) {
  const snapshot = structuredClone(data);
  const write = queue.then(async () => {
    if (isTauri()) {
      const s = await getStore();
      const anterior = await s.get('alimentos');
      await s.set('alimentos', snapshot);
      try { await s.save(); }
      catch (error) { await s.set('alimentos', anterior ?? null); throw error; }
    } else await writeBrowserData('gestor-reparto', snapshot);
  });
  queue = write.catch(() => {});
  return write;
}

export function resetReparto() { return saveReparto(null); }
