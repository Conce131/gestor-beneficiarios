import { icon } from './icons.js';

function confirmarExito(button, original, mensaje) {
  const minWidth = button.style.minWidth;
  button.style.minWidth = `${Math.ceil(button.getBoundingClientRect().width)}px`;
  button.innerHTML = `${icon('check')} ${mensaje}`;
  button.classList.add('action-confirmed');
  button.disabled = true;
  setTimeout(() => {
    button.classList.remove('action-confirmed');
    button.innerHTML = original;
    button.style.minWidth = minWidth;
    button.disabled = false;
  }, 1800);
}

export function confirmarCopiado(button, original) {
  confirmarExito(button, original, 'Copiado');
}

export function confirmarExcelGenerado(button, original) {
  confirmarExito(button, original, 'Excel generado');
}
