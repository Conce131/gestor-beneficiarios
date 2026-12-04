import { invoke } from '@tauri-apps/api/core';
import { icon } from './icons.js';
import { esc, fmt } from './utils.js';

const formatoTamano = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });

export const borrarAdjuntosDerivacion = () => invoke('borrar_adjuntos_derivacion');

export async function resumirAdjuntosDerivacion(familias) {
  return new Map(Object.entries(await invoke('resumir_adjuntos_derivacion', { familias })));
}

export function adjuntosDerivacion(familia, titular, { disponible, soloLectura, sinHistorial }) {
  if (sinHistorial) return '';
  return `<section class="record-attachments" aria-labelledby="recordAttachmentsTitle" ${disponible ? `data-referral-files="${esc(familia.id)}" data-referral-date="${esc(titular?.derivacion ?? '')}" data-readonly="${soloLectura}"` : ''}>
    <div class="record-section-heading"><h3 id="recordAttachmentsTitle">Archivos de derivación</h3>${disponible && !soloLectura ? `<button type="button" class="record-add-action" data-action="addReferralFile" disabled><span class="record-add-icon">${icon('paperclip')}</span>Adjuntar archivo</button>` : ''}</div>
    ${disponible ? '<div data-referral-file-list></div><p class="record-attachment-status" data-referral-file-status role="status">Cargando archivos…</p>' : '<p class="record-attachment-status">Puedes adjuntar y consultar archivos en la aplicación de escritorio.</p>'}
  </section>`;
}

function renderLista(contenedor, archivos) {
  const soloLectura = contenedor.dataset.readonly === 'true';
  const visibles = soloLectura ? archivos.filter(archivo => archivo.fechaDerivacion === contenedor.dataset.referralDate) : archivos;
  const lista = contenedor.querySelector('[data-referral-file-list]');
  lista.innerHTML = visibles.length ? `<ul class="record-attachment-list">${visibles.map(archivo => {
    const mb = archivo.bytes >= 1024 * 1024;
    const tamano = `${formatoTamano.format(archivo.bytes / (mb ? 1024 * 1024 : 1024))}\u00a0${mb ? 'MB' : 'KB'}`;
    const fecha = archivo.fechaDerivacion ? `Derivación del ${fmt(archivo.fechaDerivacion)}` : 'Sin fecha de derivación';
    return `<li><button type="button" class="record-attachment-open" data-action="openReferralFile" data-file-id="${esc(archivo.id)}" aria-label="Abrir ${esc(archivo.nombre)}">${icon('fileText')}<span><strong>${esc(archivo.nombre)}</strong><small>${esc(fecha)} · ${tamano}</small></span></button>${soloLectura ? '' : `<button type="button" class="secondary record-attachment-remove" data-action="removeReferralFile" data-file-id="${esc(archivo.id)}" data-file-name="${esc(archivo.nombre)}" aria-label="Quitar ${esc(archivo.nombre)}" title="Quitar archivo">${icon('trash')}</button>`}</li>`;
  }).join('')}</ul>` : `<p class="record-attachment-empty">${soloLectura ? 'No hay archivos para esta derivación.' : 'Adjunta una foto o un escaneo en PDF, JPG, PNG o WebP.'}</p>`;
}

export async function cargarAdjuntosDerivacion(contenedor) {
  if (!contenedor) return;
  const status = contenedor.querySelector('[data-referral-file-status]');
  try {
    const archivos = await invoke('listar_adjuntos_derivacion', { familiaId: contenedor.dataset.referralFiles });
    if (!contenedor.isConnected) return;
    renderLista(contenedor, archivos);
    status.textContent = '';
  } catch (error) {
    status.textContent = `No se pudieron leer los archivos adjuntos. ${error.message ?? error}`;
  } finally {
    if (!contenedor.hasAttribute('aria-busy')) contenedor.querySelector('[data-action="addReferralFile"]')?.removeAttribute('disabled');
  }
}

export async function gestionarAdjuntoDerivacion(boton, confirmar) {
  const contenedor = boton.closest('[data-referral-files]');
  if (!contenedor || contenedor.hasAttribute('aria-busy')) return;
  const accion = boton.dataset.action;
  const abre = accion === 'openReferralFile';
  if (!abre && contenedor.dataset.readonly === 'true') return;
  const familiaId = contenedor.dataset.referralFiles;
  const status = contenedor.querySelector('[data-referral-file-status]');
  const botones = [...contenedor.querySelectorAll('button')];
  contenedor.setAttribute('aria-busy', 'true');
  botones.forEach(elemento => { elemento.disabled = true; });
  try {
    if (abre) {
      await invoke('abrir_adjunto_derivacion', { familiaId, id: boton.dataset.fileId });
      status.textContent = '';
      return;
    }
    if (accion === 'removeReferralFile') {
      if (!await confirmar(`¿Quitar «${boton.dataset.fileName}» de la ficha?\n\nSe borrará la copia que guarda el Gestor.`)) return;
      await invoke('quitar_adjunto_derivacion', { familiaId, id: boton.dataset.fileId });
    } else {
      const adjunto = await invoke('anadir_adjunto_derivacion', { familiaId, id: crypto.randomUUID(), fechaDerivacion: contenedor.dataset.referralDate });
      if (!adjunto) return;
    }
    await cargarAdjuntosDerivacion(contenedor);
    if (!status.textContent) status.textContent = accion === 'removeReferralFile' ? 'Archivo retirado de la ficha.' : 'Archivo guardado en este ordenador.';
  } catch (error) {
    if (accion === 'removeReferralFile') await cargarAdjuntosDerivacion(contenedor);
    status.textContent = `No se pudo completar la operación. ${error.message ?? error}`;
  } finally {
    contenedor.removeAttribute('aria-busy');
    botones.forEach(elemento => { elemento.disabled = false; });
    const activado = document.activeElement;
    if (contenedor.contains(activado) || activado === document.body) {
      (boton.isConnected ? boton : contenedor.querySelector('[data-action="addReferralFile"]'))?.focus({ preventScroll: true });
    }
  }
}
