import { entradasObservaciones } from './observaciones-familia.mjs';
import { esc } from './utils.js';

const tipos = [['telefono', 'teléfono'], ['observacion', 'observaciones'], ['fecha', 'fecha anotada']];
const lista = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

export function atributosIndicadorFicha(familia, etiqueta, { soloLectura = false, sinHistorial = false } = {}) {
  const conDatos = new Set(entradasObservaciones(familia)
    .filter(entrada => String(entrada?.valor ?? '').trim() || (entrada?.tipo === 'fecha' && entrada.hora))
    .map(entrada => entrada.tipo));
  const notas = tipos.filter(([tipo]) => conDatos.has(tipo)).map(([, texto]) => texto);
  const titular = familia.personas.find(persona => persona.titular) ?? familia.personas[0];
  return `aria-label="${esc(etiqueta)}" title="${esc(etiqueta)}" data-ficha-accion="${esc(etiqueta)}" data-ficha-notas="${notas.join(',')}"${soloLectura ? ` data-ficha-derivacion="${esc(titular?.derivacion ?? '')}"` : ''}${sinHistorial ? ' data-ficha-sin-historial="true"' : ''}`;
}

export function actualizarIndicadoresFicha(contenedor, adjuntosPorFamilia) {
  for (const boton of contenedor.querySelectorAll('button[data-ficha-accion]')) {
    const notas = boton.dataset.fichaNotas ? boton.dataset.fichaNotas.split(',') : [];
    const adjuntos = adjuntosPorFamilia.get(boton.dataset.id);
    if (adjuntos && !boton.dataset.fichaSinHistorial) {
      const fecha = boton.dataset.fichaDerivacion;
      const cantidad = fecha === undefined ? adjuntos.total : (adjuntos.porFecha[fecha] ?? 0);
      if (cantidad) notas.push(cantidad === 1 ? '1 archivo adjunto' : `${cantidad} archivos adjuntos`);
    }
    const resumen = lista.format(notas);
    const etiqueta = boton.dataset.fichaAccion;
    if (resumen) {
      boton.dataset.fichaResumen = resumen[0].toLocaleUpperCase('es') + resumen.slice(1);
      boton.setAttribute('aria-label', `${etiqueta}. ${boton.dataset.fichaResumen}.`);
      boton.removeAttribute('title');
    } else {
      delete boton.dataset.fichaResumen;
      boton.setAttribute('aria-label', etiqueta);
      boton.title = etiqueta;
    }
  }
}

export function prepararResumenFicha(contenedor) {
  const resumen = document.createElement('span');
  resumen.className = 'ficha-resumen-emergente';
  resumen.setAttribute('aria-hidden', 'true');
  resumen.hidden = true;
  document.body.append(resumen);
  let activo = null;
  let salida;

  function cancelarSalida() { clearTimeout(salida); }

  function ocultar() {
    cancelarSalida();
    activo = null;
    resumen.hidden = true;
  }
  function mostrar(evento) {
    const boton = evento.target.closest('button[data-ficha-resumen]');
    if (!boton) return;
    cancelarSalida();
    if (boton === activo) return;
    activo = boton;
    resumen.textContent = boton.dataset.fichaResumen;
    resumen.hidden = false;
    const rect = boton.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.left, innerWidth - resumen.offsetWidth - 8));
    const y = rect.bottom + resumen.offsetHeight + 10 <= innerHeight
      ? rect.bottom + 5 : rect.top - resumen.offsetHeight - 5;
    resumen.style.left = `${x}px`;
    resumen.style.top = `${Math.max(4, y)}px`;
  }
  function salir(evento) {
    if (!activo?.contains(evento.target) || activo.contains(evento.relatedTarget)) return;
    if (evento.type === 'focusout') ocultar();
    else if (!activo.matches(':focus-visible')) salida = setTimeout(ocultar, 140);
  }

  contenedor.addEventListener('focusin', mostrar);
  contenedor.addEventListener('focusout', salir);
  contenedor.addEventListener('pointerover', mostrar);
  contenedor.addEventListener('pointerout', salir);
  resumen.addEventListener('pointerenter', cancelarSalida);
  resumen.addEventListener('pointerleave', () => { if (!activo?.matches(':focus-visible')) ocultar(); });
  document.addEventListener('keydown', evento => { if (evento.key === 'Escape') ocultar(); });
  window.addEventListener('scroll', ocultar, { capture: true, passive: true });
  window.addEventListener('resize', ocultar);
  return ocultar;
}
