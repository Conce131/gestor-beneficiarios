const clave = 'gestor-beneficiarios-anchos-listado';
const anchoMaximo = 2000;
const minimos = {
  numero: 150, miembros: 52, acciones: 34, nombre: 64, apellidos: 76,
  documento: 88, numeroReparto: 98, nacimiento: 88, edad: 68, derivacion: 88,
  serviciosSociales: 60, vigencia: 155, proximaCita: 88, estado: 96,
};
const selectoresDeCeldas = {
  numero: '.family-group-number',
  miembros: '.family-group-members',
  numeroReparto: '.distribution-number-cell',
  edad: '.age-cell',
  serviciosSociales: '.services-origin-cell',
  vigencia: 'td.cell-validity',
  estado: '[data-person-status]',
};

function rellenoYBordes(estilo) {
  return parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight)
    + parseFloat(estilo.borderLeftWidth) + parseFloat(estilo.borderRightWidth);
}

export function columnasAjustables(columnas) {
  return `<colgroup>${columnas.map(([id]) => `<col data-list-col="${id}">`).join('')}</colgroup>`;
}

export function tiradorAncho(columna, etiqueta) {
  return `<button type="button" class="list-column-resize" data-resize-column="${columna}" aria-label="Ajustar ancho de ${etiqueta}" title="Arrastra o usa las flechas izquierda y derecha"></button>`;
}

export function habilitarAnchosListado(app, escala) {
  let anchos = {};
  const medidasCabeceras = new WeakMap();
  const contexto = document.createElement('canvas').getContext('2d');
  try {
    const guardados = JSON.parse(localStorage.getItem(clave));
    anchos = Object.fromEntries(Object.keys(minimos)
      .filter(id => Number.isFinite(guardados?.[id]) && guardados[id] > 0)
      .map(id => [id, Math.min(anchoMaximo, guardados[id])]));
  } catch { /* La tabla sigue disponible con los anchos originales. */ }

  function guardar() {
    try { localStorage.setItem(clave, JSON.stringify(anchos)); } catch { /* Se conservan durante la sesión. */ }
  }

  const tablaActual = () => app.querySelector('.list-table-design');
  const botonRestaurar = () => app.querySelector('[data-reset-column-widths]');

  function anchoTexto(texto, estilo) {
    contexto.font = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
    return contexto.measureText(texto).width;
  }

  function anchoCabecera(cabecera) {
    const titulo = cabecera.querySelector('.list-heading-full');
    if (!titulo) return 0;
    if (medidasCabeceras.has(cabecera)) return medidasCabeceras.get(cabecera);
    const flecha = cabecera.querySelector('.list-heading-arrow');
    const estiloBoton = getComputedStyle(titulo.parentElement);
    const ancho = Math.ceil(anchoTexto(titulo.textContent, getComputedStyle(titulo))
      + anchoTexto(flecha.textContent, getComputedStyle(flecha)) + parseFloat(estiloBoton.columnGap)
      + rellenoYBordes(estiloBoton) + rellenoYBordes(getComputedStyle(cabecera)));
    medidasCabeceras.set(cabecera, ancho);
    return ancho;
  }

  function anchoContenido(tabla, id) {
    const cabecera = tabla.tHead.querySelector(`[data-list-col="${id}"]`);
    const cuerpo = tabla.tBodies[0];
    const selector = selectoresDeCeldas[id];
    let ancho = anchoCabecera(cabecera);
    if (selector) {
      // Una tabla de una columna mide los botones, las fechas y los avisos con sus estilos.
      const muestra = document.createElement('table');
      muestra.className = 'list-table-design list-column-measure';
      muestra.inert = true;
      const filas = muestra.createTBody();
      for (const celda of cuerpo.querySelectorAll(selector)) {
        const copia = celda.cloneNode(true);
        copia.removeAttribute('rowspan');
        filas.insertRow().append(copia);
      }
      tabla.after(muestra);
      try { ancho = Math.max(ancho, muestra.getBoundingClientRect().width / escala()); }
      finally { muestra.remove(); }
    } else {
      for (const input of cuerpo.querySelectorAll(`input[data-list-field="${id}"]`)) {
        const estilo = getComputedStyle(input);
        const requerido = anchoTexto(input.value || input.placeholder, estilo)
          + rellenoYBordes(estilo) + rellenoYBordes(getComputedStyle(input.closest('td')));
        ancho = Math.max(ancho, requerido);
      }
    }
    return Math.ceil(ancho) + 1;
  }

  function aplicar() {
    const tabla = tablaActual();
    if (!tabla) return;
    const columnas = [...tabla.querySelectorAll('col[data-list-col]')];
    const personalizados = columnas.some(col => Object.hasOwn(anchos, col.dataset.listCol));
    tabla.toggleAttribute('data-custom-widths', personalizados);
    botonRestaurar()?.toggleAttribute('disabled', !personalizados);
    const cabeceras = [...tabla.tHead.rows[0].cells];
    if (!personalizados) {
      cabeceras.forEach(th => th.removeAttribute('data-compact-heading'));
      return;
    }
    const requeridos = cabeceras.map(anchoCabecera);
    let total = 0;
    for (const [i, col] of columnas.entries()) {
      const id = col.dataset.listCol;
      const ancho = anchos[id] ?? minimos[id];
      col.style.setProperty('--list-column-width', `${ancho}px`);
      cabeceras[i].toggleAttribute('data-compact-heading', ancho < requeridos[i]);
      total += ancho;
    }
    tabla.style.setProperty('--list-table-width', `${total}px`);
  }

  function medir(tabla) {
    return Object.fromEntries([...tabla.tHead.rows[0].cells].map(th => [
      th.dataset.listCol, Math.round(th.getBoundingClientRect().width / escala()),
    ]));
  }

  function ajustar(id, medidas, delta, calcularMaximo) {
    const inicial = medidas[id];
    const minimo = Math.min(inicial, minimos[id]);
    const maximo = delta > 0 ? Math.max(inicial, calcularMaximo()) : inicial;
    const nuevo = Math.min(anchoMaximo, maximo, Math.max(minimo, Math.round(inicial + delta)));
    if (nuevo === inicial && !Object.hasOwn(anchos, id)) return;
    anchos = { ...anchos, ...medidas, [id]: nuevo };
    aplicar();
  }

  app.addEventListener('pointerdown', event => {
    const boton = event.target.closest('[data-resize-column]');
    if (!boton || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    const tabla = boton.closest('table');
    const medidas = medir(tabla);
    const origen = event.clientX;
    const factor = escala();
    const id = boton.dataset.resizeColumn;
    let maximo;
    const mover = actual => {
      if (actual.pointerId === event.pointerId) {
        ajustar(id, medidas, (actual.clientX - origen) / factor, () => maximo ??= anchoContenido(tabla, id));
      }
    };
    const terminar = () => {
      boton.removeEventListener('pointermove', mover);
      tabla.removeAttribute('data-resizing-columns');
      guardar();
    };
    boton.setPointerCapture(event.pointerId);
    tabla.setAttribute('data-resizing-columns', '');
    boton.addEventListener('pointermove', mover);
    boton.addEventListener('lostpointercapture', terminar, { once: true });
  });

  app.addEventListener('keydown', event => {
    const boton = event.target.closest('[data-resize-column]');
    if (!boton || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const paso = event.shiftKey ? 30 : 10;
    const tabla = boton.closest('table');
    const id = boton.dataset.resizeColumn;
    ajustar(id, medir(tabla), event.key === 'ArrowLeft' ? -paso : paso, () => anchoContenido(tabla, id));
    guardar();
  });

  app.addEventListener('click', event => {
    if (!event.target.closest('[data-reset-column-widths]')) return;
    anchos = {};
    guardar();
    aplicar();
    tablaActual()?.querySelector('[data-resize-column]')?.focus({ preventScroll: true });
  });

  return aplicar;
}
