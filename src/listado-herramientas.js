import { esc } from './utils.js';
import { icon } from './icons.js';
import { selectorVistaListado } from './fichas-familia.js';

export function herramientasListado({ trimestre, numero, consulta = '', vista = 'tabla', ocultarBajas = false, verArchivadas = false, soloLectura = false, bajasAnteriores = 0, avisoArchivadas = '', edicionReparto = false }) {
  return `<div class="list-controls list-tools-redesigned" role="region" aria-label="Herramientas del listado">
    <div class="list-search-tools"><div class="toolbar list-filters"><label class="text-search" for="search"><span class="visually-hidden">Buscar familias</span><span class="clearable-field"><input id="search" class="search" data-search value="${esc(consulta)}" placeholder="${edicionReparto ? 'Nombre, estado, documento, #familia o @reparto…' : 'Nombre, estado, documento o #familia…'}"><button type="button" class="field-clear" data-clear-field aria-label="Borrar búsqueda" ${consulta ? '' : 'hidden'}>×</button></span></label></div>${selectorVistaListado(vista)}</div>
    <div class="list-workspace-heading">
      <div class="list-workspace-title"><h2>Listado trimestral <span class="list-heading-period">${esc(trimestre)}</span></h2><p class="list-intro">Edita las casillas; los cambios se guardan al salir.</p></div>
      <div class="list-workspace-actions">
        <div class="list-workspace-action-buttons">
          <button type="button" class="primary list-add-family" data-action="newFamily" title="Se asignará el primer número libre: ${numero}" ${soloLectura ? 'disabled' : ''}>${icon('add')} Añadir familia</button>
          <button type="button" class="secondary list-compact-trigger" popovertarget="listFilterPanel">Filtros <span class="list-review-count" data-list-review-count hidden></span><span class="visually-hidden" data-list-filters-active hidden> · Filtros activos</span></button>
          <button type="button" class="secondary list-compact-trigger" popovertarget="listActionPanel">${icon('more')} Más</button>
          <div class="list-secondary-actions" id="listActionPanel" data-list-compact-panel role="region" aria-label="Más acciones del listado">
            <button type="button" class="secondary" data-action="exportExcel" title="Generar Excel trimestral">${icon('excel')} Excel</button>
            <button type="button" class="secondary" data-action="printListado" aria-haspopup="dialog">${icon('print')} Imprimir listado</button>
            ${edicionReparto ? `<button type="button" class="secondary" data-action="unlinkDistributionNumber" ${soloLectura ? 'disabled' : ''}>Desvincular n.º de reparto</button>` : ''}
            <details class="status-legend"><summary>${icon('help')} Ayuda del listado</summary><div class="help-panel">
      <h3>Buscar y editar familias</h3>
      <p>Busca por nombre, documento, estado (por ejemplo, «Caducada»), «menores» o número de familia (#12). En <strong>Tabla</strong> puedes editar las casillas directamente. Pulsa <strong>Ver ficha</strong> para consultar a todos los miembros y añadir observaciones internas.</p>
      <p>En <strong>Tabla</strong>, arrastra el borde derecho de un encabezado para ajustar su ancho. También puedes enfocar el borde con Tab y ajustarlo con las flechas. Pulsa <strong>Restablecer anchos</strong> para volver al ajuste original.</p>
      ${edicionReparto ? '<p><strong>N.º de reparto</strong> guarda el número de la derivación con el documento del titular. Búscalo con @ y el número, por ejemplo, @104. Usa <strong>Desvincular n.º de reparto</strong> para dejarlo libre y asignarlo con otro documento.</p>' : ''}
      <p>Edita la derivación, el origen y la vigencia en la fila del titular o en su ficha. Estos datos se aplican a toda la familia. Al salir de una casilla se guardan los cambios. Si falta la fecha de nacimiento, elige en <strong>Edad</strong> el tramo confirmado entre 0–2 años, 3–17 años y 18 años o más.</p>
      <h3>Revisar datos, renovaciones y bajas</h3>
      <p>Abre <strong>Tareas</strong> para localizar los datos pendientes y las citas que requieren revisión. Si el estado dice <strong>Sin completar</strong>, revisa las casillas resaltadas. Con una <strong>Cita concertada</strong>, actualiza la vigencia cuando se renueve la derivación.</p>
      <p>Usa <strong>Dar de baja</strong> para conservar la ficha y su historial. Las bajas se muestran en el trimestre en que se hacen efectivas. Después puedes encontrarlas con <strong>Ver familias archivadas</strong>.</p>
      <h3>Entender el recuento mensual</h3>
      <p><strong>Altas no incluidas</strong> muestra las familias que siguen de alta, pero quedan fuera del recuento al cierre del mes seleccionado. Por ejemplo, una cita puede ser válida hoy y haber pasado al cierre.</p>
      <p>Si la vigencia ya caducó al cierre, la familia cuenta cuando han pasado como máximo 90 días y hay una cita válida entre el cierre y el día 90 inclusive. Para derivaciones que no proceden de Servicios Sociales, la vigencia se limita a tres meses desde la derivación y se respeta una fecha final anterior.</p>
            </div></details>
            ${bajasAnteriores ? `<button type="button" class="danger quarter-cleanup" data-action="reviewQuarterCleanup" ${soloLectura ? 'disabled' : ''}>${icon('trash')} Eliminar bajas anteriores (${bajasAnteriores})</button>` : ''}
            ${avisoArchivadas}
          </div>
        </div>
      </div>
    </div>
    <section class="pending-workspace list-filter-workspace" id="listFilterPanel" data-list-compact-panel aria-label="Filtros y detalles"><div class="pending-toolbar"><div class="quick-filters" role="group" aria-label="Filtrar familias"><button type="button" class="secondary list-show-all" data-action="clearListFilters" aria-pressed="false">Todas</button><div data-pending-overview></div><button type="button" class="secondary" data-action="quickFilter" data-quick-filter="altas-no-incluidas"></button><button type="button" class="secondary" data-action="quickFilter" data-quick-filter="overdue"></button><button type="button" class="secondary" data-action="quickFilter" data-quick-filter="upcoming"></button><button type="button" class="secondary" data-action="quickFilter" data-quick-filter="pastAppointment"></button><button type="button" class="secondary" data-action="quickFilter" data-quick-filter="upcomingAppointment" title="Citas de hoy y los próximos 7 días"></button></div><div class="list-visibility-filters" role="group" aria-label="Visibilidad de familias"><button type="button" class="secondary list-visibility-mode" data-action="toggleInactiveMode" aria-pressed="${ocultarBajas}" aria-label="Ocultar familias de baja"></button><label class="list-archive-toggle"><input type="checkbox" data-show-archived ${verArchivadas ? 'checked' : ''}>Ver familias archivadas</label></div><details class="pending-actions" id="pendingActions"><summary>Tareas <span class="pending-count">0</span></summary><div data-pending-list></div></details></div></section>
    ${soloLectura ? '<div class="history-hint"><span>Trimestre en consulta.</span><button type="button" class="secondary" data-action="activateWorkingQuarter">Trabajar en este trimestre</button></div>' : ''}
  </div>`;
}
