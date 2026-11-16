import { isTauri, invoke } from '@tauri-apps/api/core';
import { correoConImagen } from './mensual-envio.js';
import { confirmarCopiado } from './copy-feedback.js';

export async function prepararCorreoMensual(resumen, { copiarImagen, generarImagen }) {
  if (isTauri()) {
    const imagen = await generarImagen();
    const contenido = correoConImagen(resumen, imagen.dataUrl);
    return invoke('abrir_correo_con_imagen', { contenido });
  }
  const previousFocus = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'monthly-email-dialog';
  dialog.setAttribute('aria-labelledby', 'monthly-email-title');
  const form = document.createElement('form');
  form.method = 'dialog';
  const title = document.createElement('h2');
  title.id = 'monthly-email-title';
  title.textContent = 'Preparar correo';
  const help = document.createElement('p');
  help.textContent = 'El borrador incluye la imagen del resumen dentro del mensaje.';
  form.append(title, help);
  const field = (labelText, value, name, type = 'text') => {
    const label = document.createElement('label');
    label.textContent = labelText;
    const input = document.createElement('input');
    input.type = type;
    input.name = name;
    input.value = value;
    input.required = true;
    label.append(input);
    form.append(label);
    return input;
  };
  const para = field('Para', resumen.para, 'para', 'email');
  const asunto = field('Asunto', resumen.asunto, 'asunto');
  const preview = document.createElement('div');
  preview.className = 'monthly-email-preview';
  preview.setAttribute('aria-busy', 'true');
  preview.textContent = 'Preparando la imagen…';
  const status = document.createElement('p');
  status.className = 'monthly-email-status';
  status.setAttribute('role', 'status');
  const note = document.createElement('p');
  note.className = 'monthly-email-note';
  note.textContent = 'Guarda el borrador .eml y ábrelo con una aplicación de correo compatible. Si usas el correo del navegador, copia la imagen y pégala en el mensaje con Ctrl+V (⌘V en Mac).';
  const actions = document.createElement('div');
  actions.className = 'actions';
  const button = (label, className, handler) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.textContent = label;
    el.addEventListener('click', handler);
    actions.append(el);
    return el;
  };
  button('Cerrar', 'secondary', () => dialog.close());
  button('Copiar', 'secondary', async event => {
    const control = event.currentTarget;
    const original = control.innerHTML;
    let copiado = false;
    control.disabled = true;
    control.textContent = 'Copiando imagen…';
    try {
      await copiarImagen();
      copiado = true;
      confirmarCopiado(control, original);
      status.textContent = 'Imagen copiada. Pégala dentro del mensaje de tu correo.';
    } catch (error) {
      status.textContent = error.name === 'NotAllowedError'
        ? 'No se pudo copiar la imagen. Permite el acceso al portapapeles o guarda el borrador con imagen.'
        : `No se pudo copiar la imagen. ${error.message}`;
    } finally {
      if (!copiado) {
        control.disabled = false;
        control.innerHTML = original;
      }
    }
  });
  let imagen = null;
  const guardar = button('Guardar borrador con imagen', 'primary', async () => {
    if (!form.reportValidity() || !imagen) return;
    guardar.disabled = true;
    try {
      const contenido = correoConImagen({ ...resumen, para: para.value.trim(), asunto: asunto.value }, imagen.dataUrl);
      const archivo = resumen.archivo.replace(/\.png$/, '.eml');
      const url = URL.createObjectURL(new Blob([contenido], { type: 'message/rfc822' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = archivo;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = 'Borrador generado con la imagen. Abre el archivo .eml descargado con tu aplicación de correo.';
    } catch (error) {
      status.textContent = `No se pudo guardar el borrador. ${error.message}`;
    } finally { guardar.disabled = false; }
  });
  guardar.disabled = true;
  form.addEventListener('submit', event => event.preventDefault());
  form.append(preview, note, status, actions);
  dialog.append(form);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  para.focus();
  Promise.resolve().then(generarImagen).then(result => {
    if (!dialog.isConnected) return;
    imagen = result;
    const img = document.createElement('img');
    img.src = result.dataUrl;
    img.alt = `Resumen mensual de ${resumen.entidad}, ${resumen.periodo}`;
    preview.replaceChildren(img);
    guardar.disabled = false;
  }).catch(error => {
    if (!dialog.isConnected) return;
    preview.textContent = 'No se pudo preparar la imagen.';
    status.textContent = error.message;
  }).finally(() => preview.setAttribute('aria-busy', 'false'));
}
