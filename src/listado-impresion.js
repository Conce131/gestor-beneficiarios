import { esc } from './utils.js';

const omitidasPorVista = new Map();
let estilosImpresion;

export async function imprimirListado(columnas, vista, boton) {
  const omitidas = omitidasPorVista.get(vista) ?? new Set();
  const panel = boton.closest('[popover]');
  const foco = panel ? document.querySelector(`[popovertarget="${panel.id}"]`) : boton;
  const seleccion = await elegirColumnas(columnas.filter(([id]) => id !== 'acciones'), omitidas, foco);
  if (!seleccion) return;

  omitidasPorVista.set(vista, seleccion);
  if (!estilosImpresion) {
    estilosImpresion = document.createElement('style');
    document.head.append(estilosImpresion);
  }
  const selectores = [...omitidasPorVista].flatMap(([modo, omitidas]) =>
    [...omitidas].map(id => `#app[data-list-screen="listado"][data-list-view="${CSS.escape(modo)}"] #beneficiaryTable [data-list-col="${CSS.escape(id)}"]`));
  estilosImpresion.textContent = selectores.length
    ? `@media print { ${selectores.join(', ')} { display: none !important; } }`
    : '';
  window.print();
}

function elegirColumnas(columnas, omitidas, foco) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'list-print-dialog';
    dialog.setAttribute('aria-labelledby', 'listPrintDialogTitle');
    dialog.setAttribute('aria-describedby', 'listPrintDialogHelp');
    dialog.innerHTML = `
      <form method="dialog">
        <h2 id="listPrintDialogTitle">Imprimir listado</h2>
        <p id="listPrintDialogHelp">Marca las columnas que quieres incluir.</p>
        <div class="list-print-options">
          ${columnas.map(([id, etiqueta]) => `<label><input type="checkbox" value="${esc(id)}" ${omitidas.has(id) ? '' : 'checked'}> ${esc(etiqueta)}</label>`).join('')}
        </div>
        <div class="list-print-dialog-tools">
          <button type="button" class="secondary" data-toggle-print-columns></button>
          <p role="status"></p>
        </div>
        <div class="actions">
          <button type="button" class="secondary" data-cancel-print>Cancelar</button>
          <button type="submit" class="primary" value="imprimir">Imprimir</button>
        </div>
      </form>`;
    const casillas = [...dialog.querySelectorAll('input[type="checkbox"]')];
    const alternar = dialog.querySelector('[data-toggle-print-columns]');
    const imprimir = dialog.querySelector('[type="submit"]');
    const estado = dialog.querySelector('[role="status"]');
    function actualizar() {
      const marcadas = casillas.filter(casilla => casilla.checked).length;
      alternar.textContent = marcadas === casillas.length ? 'Desmarcar todas' : 'Marcar todas';
      imprimir.disabled = marcadas === 0;
      estado.textContent = marcadas === 0 ? 'Marca al menos una columna.' : '';
    }

    dialog.addEventListener('change', actualizar);
    alternar.addEventListener('click', () => {
      const marcar = casillas.some(casilla => !casilla.checked);
      casillas.forEach(casilla => { casilla.checked = marcar; });
      actualizar();
    });
    dialog.querySelector('[data-cancel-print]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      const seleccion = dialog.returnValue === 'imprimir' && !imprimir.disabled
        ? new Set(casillas.filter(casilla => !casilla.checked).map(casilla => casilla.value))
        : null;
      dialog.remove();
      foco?.focus({ preventScroll: true });
      resolve(seleccion);
    }, { once: true });
    actualizar();
    document.body.append(dialog);
    dialog.showModal();
  });
}
