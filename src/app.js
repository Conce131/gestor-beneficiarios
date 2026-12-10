import "./styles.css";
import "./interface.css";
import "./presentation.css";
import "./mensual-ui.css";
import "./fichas-familia.css";
import "./listado-ux.css";
import { prepararPasoResumen, guardarPasoResumen } from './flujo-mensual.mjs';
import { herramientasListado } from './listado-herramientas.js';
import { imprimirListado } from './listado-impresion.js';
import { columnasAjustables, habilitarAnchosListado, tiradorAncho } from './anchos-listado.js';
import { controlNumeroReparto } from './numero-reparto-view.js';
import { documentoReparto, numeroRepartoValido } from './numeros-reparto.mjs';
import { borrarNumerosReparto, cargarNumerosReparto, guardarNumeroReparto, liberarNumeroReparto } from './numeros-reparto-storage.js';
import { etiquetasListado as listLabels, listCell, celdaOrigen, diasVigencia, controlEdad, edadListado } from './listado-campos.js';
import { columnasDirectorio, directorioPersonas, fichaFamilia, actualizarEstadoDerivacion, actualizarResumenPersona, actualizarResumenObservacion, actualizarContactosDeMiembro, botonFichaFamilia, observacionesFamilia } from './fichas-familia.js';
import { borrarAdjuntosDerivacion, cargarAdjuntosDerivacion, gestionarAdjuntoDerivacion, resumirAdjuntosDerivacion } from './adjuntos-derivacion.js';
import { actualizarIndicadoresFicha, prepararResumenFicha } from './indicador-ficha.js';
import { entradasObservaciones, agregarObservacion, editarObservacion, quitarObservacion, textoObservaciones } from './observaciones-familia.mjs';
import { loadImportReport, saveImportReport } from "./import-report.js";
import { erroresFamilia, datosPendientesFamilia } from "./validacion.mjs";
import { COINCIDENCIA_DOCUMENTO, COINCIDENCIA_NOMBRE, detectarDuplicados } from './duplicados.mjs';
import { cargarRevisionesDuplicados, guardarRevisionesDuplicados } from './duplicados-storage.js';
import { tareasListado, idsFamiliasPorRevisar, tieneCitaProxima } from "./tareas-listado.mjs";
import { bajasTrimestreAnterior, prepararLimpiezaTrimestral } from "./limpieza-trimestral.mjs";
import { numeroLibre } from "./numeracion.mjs";
import { incorporarAlta } from "./alta-listado.mjs";
import { editarPersona, eliminarMiembro } from "./edicion-listado.mjs";
import { HistorialCeldas, mismaEstructura } from './historial-celdas.mjs';
import { vigenciaAplicada, vigenciaProxima, vigenciaFueraDePlazo, citaVencida } from "./vigencia.mjs";
import { coincideNumeroFamilia, analizarBusquedaListado, coincideBusquedaEstado } from "./busqueda.mjs";
import { loadDB, saveDB as guardarListadoDB, resetDB, depurarAdjuntosDerivacion } from "./database.js";
import { persona, familia, estado } from "./familias.js";
import { actualizarTramoEdad, edadCumplida, menorDeEdad, TRAMOS_EDAD } from './edad.mjs';
import { caducada, esc, fmt } from "./utils.js";
import { exportExcel, exportMonthlyExcel } from "./excel.js";
import { descripcionEstado } from './estado-familia.mjs';
import { detalleErrorExcel } from './excel-errors.mjs';
import { guardarConSincronizacion, mensajeErrorGuardado } from './guardado.mjs';
import { version as appVersion } from "../package.json";
import { readExcel } from "./excel-import.js";
import { icon } from "./icons.js";
import { isTauri } from "@tauri-apps/api/core";

import { prepararReparto, MAX_REPARTO_FILAS, resumen, envases, miembrosContabilizados, familiasParaExportar, tieneDatosBeneficiario } from "./reparto.mjs";
import { loadReparto, resetReparto } from "./reparto-storage.js";
import { crearMensual, mesValido, recuentoValido, resumenMensual, erroresRecuentoMensual, erroresExportacionMensual, nombreMes, familiasRevisionMensual } from './mensual.mjs';
import { loadMensuales, saveMensuales, resetMensuales } from './mensual-storage.js';
import { barraMensual, opcionesHistorialMensual, paginaMensual, totalesMensuales } from './mensual-view.js';
import { resumenParaEnviar } from './mensual-envio.js';
import { generarImagenMensual, copiarImagenMensual } from './imagen-mensual.js';
import { confirmarCopiado, confirmarExcelGenerado } from './copy-feedback.js';
import { prepararCorreoMensual } from './correo-mensual.js';
import { marcarAtencionRapida, sincronizarAtenciones, cambiarFechaAtencion, fechaParaAtenciones, registrarAtencion, quitarAtencion, cambiarOrigenRecuento, filasAtenciones } from './atenciones.mjs';
import { paginaAtenciones, resumenAtenciones, tablaAtenciones } from './atenciones-view.js';
import { actualizarFichaUnica, historialIncompleto, incorporarImportacion, iniciarSeguimiento, validarSeguimiento, cambiarAlta, familiaEnMes, visibleEnTrimestre, mesesTrimestre, finMes, activarAltas, actualizarAltas, familiasRecuentoTrimestral, resumenTrimestral, altasNoIncluidas, filasAltasMensuales, esAltaNoIncluida } from './actividad.mjs';
import { paginaAltas } from './altas-view.js';
import { paginaInicio } from './inicio-view.js';
import { selectorTrimestre } from './selector-mes.js';
import { periodosIniciales, mismoTrimestre, mesReferenciaTrimestre, familiasDelPeriodo, guardarCambiosPeriodo, desplazarMes } from './periodos-trabajo.mjs';
import { cargarPeriodos, guardarPeriodos } from './periodos-storage.js';
import companyLogo from "../bancoteide_logo.png?url";
import { toPng } from "html-to-image";
import { pngBytes } from "./png.mjs";
import { alert, confirm, prompt } from "./dialogs.js";
import { ask, save } from "@tauri-apps/plugin-dialog";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { readFile, writeFile } from "@tauri-apps/plugin-fs";

let importandoExcel = false;
let stickyToolsObserver = null;
let reparto = [], modoListado = "personas", busqueda = "", numeroFamilia = "", filtroEstado = "";
let presentacionListado = 'tabla', familiaFichaId = null;
let mostrarGraficoInicio = true;
let fichaAbierta = false, personaFichaId = null;
try { if (localStorage.getItem('gestor-beneficiarios-vista-listado') === 'ficha') presentacionListado = 'ficha'; } catch { /* La preferencia es opcional. */ }
let mensuales = {}, mensual = crearMensual(todayISO().slice(0, 7));
let mensualPendiente = false, guardadosMensuales = 0, versionMensual = 0;
let avisoGuardado = null, familiasConMensualPendiente = false;
let busquedaAtenciones = '', filtroAtenciones = '', fechaAtenciones = '';
let marcandoRapido = false;
let mesListado = todayISO().slice(0, 7), busquedaAltas = '', filtroAltas = '', verArchivadas = false, ocultarBajas = false;
try { ocultarBajas = localStorage.getItem('gestor-beneficiarios-ocultar-bajas') === 'true'; } catch { /* La preferencia es opcional. */ }
let mesTrabajo = mesListado;
let modoAltas = 'tabla';
try { if (localStorage.getItem('gestor-beneficiarios-vista-altas') === 'cuadricula') modoAltas = 'cuadricula'; } catch { /* La preferencia es opcional. */ }
function familiasEnListado() { return familias.filter(f => visibleEnTrimestre(f, mesListado) || (verArchivadas && (f.seguimiento?.inicio ?? mesListado) <= mesListado)).map(f => familiaEnMes(f, mesListado) ?? f); }
function resumenDelTrimestre() { return resumenTrimestral(familias, mesListado); }
function listadoTrimestralParaExportar() { return familiasParaExportar(familiasRecuentoTrimestral(familias, mesListado)); }
function historialListado() { return !mismoTrimestre(mesListado, mesTrabajo); }
function mesEdicion() { return ['mensual', 'atenciones', 'reparto'].includes(vista) ? mensual.mes : mesTrabajo; }
function guardarSeleccionPeriodos(cambios = {}) { return guardarPeriodos({ mesTrabajo, mesListado, mesMensual: mensual.mes, ...cambios }); }
async function confirmarMesFuturo(mes, anterior) {
  const actual = todayISO().slice(0, 7);
  if (mes === anterior || mes <= actual) return true;
  return confirm(`Has seleccionado ${nombreMes(mes)}, un mes posterior al actual (${nombreMes(actual)}).\n\nLos cambios que hagas se guardarán en el periodo seleccionado. Comprueba el mes antes de continuar.\n\n¿Quieres continuar con ${nombreMes(mes)}?`);
}
async function seleccionarMesListado(mes, activar = false) {
  const editable = activar || mismoTrimestre(mes, mesTrabajo);
  if (editable && !await confirmarMesFuturo(mes, mesTrabajo)) return false;
  await guardarSeleccionPeriodos({ mesListado: mes, ...(editable ? { mesTrabajo: mes } : {}) });
  mesListado = mes;
  if (editable) {
    mesTrabajo = mes;
    familias = familiasDelPeriodo(familias, mesTrabajo);
    historialCeldas.limpiar();
  }
}
let ultimaTrimestral = 'listado';
let ultimaMensual = 'atenciones';
const camposMensualesInvalidos = '[data-month-count][aria-invalid="true"], [data-food-amount][aria-invalid="true"], [data-food-name][aria-invalid="true"], [data-month-entity][aria-invalid="true"]';
let ultimoInforme = null, avisoExcel = "", edicionListado = true;
const edicionReparto = import.meta.env.MODE === 'reparto';
let numerosReparto;
const numeroDeReparto = persona => numerosReparto?.porDocumento.get(documentoReparto(persona?.documento));
const columnasListado = [
  ['numero', 'Familia', 'F.'], ['miembros', 'Miembros', 'M.'], ['acciones', 'Acciones'],
  ['nombre', 'Nombre', 'N.'], ['apellidos', 'Apellidos', 'A.'], ['documento', 'Documento', 'D.'],
  ...(edicionReparto ? [['numeroReparto', 'N.º de reparto', 'N.R.']] : []),
  ['nacimiento', 'Nacimiento', 'N.'], ['edad', 'Edad', 'E.'], ['derivacion', 'Derivación', 'D.'],
  ['serviciosSociales', 'Servicios sociales', 'S.S.'], ['vigencia', 'Vigencia', 'V.'],
  ['proximaCita', 'Próxima cita', 'P.C.'], ['estado', 'Estado', 'E.'],
];
const ordenListado = { familias: { columna: "numero", direccion: 1 }, personas: { columna: "numero", direccion: 1 } };
const comparadorListado = new Intl.Collator("es", { numeric: true, sensitivity: "base" });
function encabezadosListado(columnas) {
  const orden = ordenListado[modoListado];
  const flecha = columna => orden.columna === columna ? (orden.direccion === 1 ? '↑' : '↓') : '↕';
  return '<tr>' + columnas.map(([columna, texto, abreviatura]) => {
    if (columna === 'acciones') return '<th class="list-actions-column" scope="col" data-list-col="acciones"><span class="visually-hidden">Acciones</span></th>';
    const activa = orden.columna === columna;
    const clase = columna === 'serviciosSociales' ? 'services-column' : columna === 'numero' ? 'family-number-column' : columna === 'miembros' ? 'family-members-column' : columna === 'alta' ? 'family-active-column' : '';
    return `<th class="${clase}" scope="col" data-list-col="${columna}" aria-sort="${activa ? (orden.direccion === 1 ? 'ascending' : 'descending') : 'none'}"><div class="column-heading"><button type="button" class="column-sort" data-action="sortColumn" data-column="${columna}" aria-label="${texto}" aria-pressed="${activa}" title="${activa ? `Orden actual por ${texto}: ${orden.direccion === 1 ? 'ascendente' : 'descendente'}. Pulsa para invertirlo.` : `Ordenar por ${texto}`}"><span class="list-heading-full" aria-hidden="true">${texto}</span><span class="list-heading-short" aria-hidden="true">${abreviatura}</span><span class="list-heading-arrow" aria-hidden="true">${flecha(columna)}</span></button></div>${tiradorAncho(columna, texto)}</th>`;
  }).join('') + '</tr>';
}
function ordenarListado(list, valor) {
  const { columna, direccion } = ordenListado[modoListado];
  return list.sort((a, b) => {
    const x = valor(a, columna), y = valor(b, columna);
    const vacio = v => v === undefined || v === null || v === '';
    if (vacio(x) || vacio(y)) return Number(vacio(x)) - Number(vacio(y));
    return direccion * (typeof x === 'number' && typeof y === 'number' ? x - y : comparadorListado.compare(String(x), String(y)));
  });
}
let familias = [], vista = "inicio", editando = null;
let adjuntosPorFamilia = new Map();
const dateDrafts = new Map();
let posicionListado = null;
let familiasCoincidencia = null;
let coincidenciasRevisadas = null, gruposVisiblesDuplicados = [];
const avisoDuplicadosExcel = 'Revisa los posibles duplicados antes de generar el Excel trimestral.';
let zoomListado = 100;
function aplicarZoomListado(valor) {
  zoomListado = Math.min(150, Math.max(70, Number(valor) || 100));
  app.style.setProperty('--list-zoom', zoomListado / 100);
  const slider = app.querySelector('[data-list-zoom]');
  if (slider) slider.value = zoomListado;
  const output = app.querySelector('#listZoomValue');
  if (output) output.textContent = `${zoomListado}%`;
  app.querySelector('[data-zoom-step="-10"]')?.toggleAttribute('disabled', zoomListado === 70);
  app.querySelector('[data-zoom-step="10"]')?.toggleAttribute('disabled', zoomListado === 150);
}
const filtrosRapidos = [['altas-no-incluidas', 'Altas no incluidas'], ['overdue', 'Caducadas'], ['pastAppointment', 'Citas vencidas'], ['upcomingAppointment', 'Citas próximas'], ['upcoming', 'Vencen en 30 días']];
function nombreFiltroListado(valor) {
  if (valor === 'altas-no-incluidas') return `Altas no incluidas · ${nombreMes(mesListado)}`;
  return { pending: 'Familias por revisar', duplicates: 'Posibles duplicados', incomplete: 'Datos por completar', upcoming: 'Vigencias que vencen en los próximos 30 días', upcomingAppointment: 'Citas de hoy y los próximos 7 días' }[valor]
    ?? filtrosRapidos.find(([id]) => id === valor)?.[1] ?? valor;
}
function coincideFiltro(f, value) {
  if (value === 'altas-no-incluidas') return altasNoIncluidas([f], mesListado).length > 0;
  if (value === 'upcoming') {
    const titular = f.personas.find(p => p.titular) ?? f.personas[0];
    return f.deAlta !== false && miembrosContabilizados(f) > 0 && vigenciaProxima(titular);
  }
  if (value === 'upcomingAppointment') return tieneCitaProxima(f);
  if (value === 'incomplete') return getPendingActions([f]).some(tarea => tarea.tipo === 'datos');
  if (value === 'overdue') { if (f.deAlta === false) return false; const titular = f.personas.find(p => p.titular) ?? f.personas[0]; return caducada(vigenciaAplicada(titular)); }
  if (value === 'pastAppointment') { if (f.deAlta === false) return false; const t = f.personas.find(p => p.titular) ?? f.personas[0]; return citaVencida(t); }
  return !value || estadoListado(f)[0] === value;
}
function cuentaFiltro(value) {
  return familiasEnListado().filter(f => coincideFiltro(f, value)).length;
}
function actualizarSeleccionPendientes() {
  const boton = app.querySelector('.pending-show-families');
  if (!boton) return;
  boton.setAttribute('aria-pressed', String(filtroEstado === 'pending'));
}
function actualizarFiltrosRapidos() {
  app.querySelectorAll('[data-quick-filter]').forEach(button => {
    const value = button.dataset.quickFilter;
    const nombre = filtrosRapidos.find(([id]) => id === value)[1];
    const cantidad = cuentaFiltro(value);
    button.innerHTML = `${nombre} <strong>${cantidad}</strong>`;
    if (value === 'altas-no-incluidas') button.title = `Familias de alta fuera del recuento al cierre de ${nombreMes(mesListado)}, aunque no aparezcan en Por revisar`;
    button.setAttribute('aria-pressed', String(filtroEstado === value));
    button.setAttribute('aria-label', `${nombre}: ${cantidad} familias${filtroEstado === value ? ', quitar filtro' : ''}`);
  });
  actualizarSeleccionPendientes();
}

function setSaveState(message, status = "saved") {
  if (avisoGuardado && status === 'saved') { message = avisoGuardado.mensaje; status = 'error'; }
  const indicator = document.getElementById("saveState");
  if (indicator) {
    const texto = status === 'saved' ? 'Guardado' : status === 'saving' ? 'Guardando…' : status === 'error' ? 'No se pudo guardar' : /fecha de derivación no puede ser futura/i.test(message) ? message : /fecha|nacimiento/i.test(message) ? 'Corrige esta fecha' : /casilla|salir/i.test(message) ? 'Sal de la casilla para guardar' : 'Revisa los datos pendientes';
    indicator.innerHTML = `<span class="save-symbol">${icon("save")}</span><span>${texto}</span>`;
    indicator.title = message;
    indicator.dataset.status = status;
    const estadoFicha = document.querySelector('[data-record-save-state]');
    if (estadoFicha) { estadoFicha.textContent = texto; estadoFicha.title = message; estadoFicha.dataset.status = status; }
  }
}
function mostrarErrorGuardado(error, destino) {
  const mensaje = mensajeErrorGuardado(error, { destino, familiasGuardadas: familiasConMensualPendiente });
  avisoGuardado = { destino, mensaje };
  const aviso = document.getElementById('storageSaveNotice');
  aviso.querySelector('p').textContent = mensaje;
  aviso.hidden = false;
  document.getElementById('retryMonthlySave').hidden = destino !== 'mensuales';
  setSaveState(mensaje, 'error');
}
function limpiarErrorGuardado(destino) {
  if (avisoGuardado?.destino !== destino) return;
  avisoGuardado = null;
  document.getElementById('storageSaveNotice').hidden = true;
}
function erroresFormulario() {
  if (!editando) return [];
  const errores = erroresFamilia(editando, new Date(), { referenciaEdad: finMes(mesTrabajo) });
  for (const [indice, person] of editando.personas.entries()) {
    for (const campo of ["nacimiento", "derivacion", "vigencia", "proximaCita"]) {
      const draft = dateDrafts.get(`${person.id}:${campo}`);
      if (draft && !parseTypedDate(draft)) {
        const anterior = errores.findIndex(error => error.indice === indice && error.campo === campo);
        if (anterior >= 0) errores.splice(anterior, 1);
        errores.push({ indice, campo, mensaje: "Escribe una fecha válida como 15/06/1967." });
      }
    }
  }
  return errores;
}
function errorFormulario() {
  return erroresFormulario()[0] ?? null;
}
function mostrarPendiente(error) {
  setSaveState(error.mensaje, "pending");
  const notice = document.getElementById("formValidation");
  if (notice) {
    const errores = erroresFormulario();
    notice.hidden = false;
    notice.innerHTML = `<strong>No se puede guardar todavía.</strong><ul>${(errores.length ? errores : [error]).map(item => `<li>${esc(editando?.personas[item.indice]?.titular ? 'Titular' : `Miembro ${(item.indice ?? 0) + 1}`)}: ${esc(item.mensaje)}</li>`).join('')}</ul><p>Completa o corrige estos campos y pulsa «Guardar y volver». Para salir, puedes descartar los cambios pendientes.</p>`;
  }
}
function validarFormulario() {
  const error = errorFormulario();
  if (!error) return true;
  mostrarPendiente(error);
  for (const item of erroresFormulario()) {
    const field = app.querySelector(`[data-person="${item.indice}"] input[data-field="${item.campo}"]:not([data-date-picker])`);
    if (field) field.setAttribute('aria-invalid', 'true');
  }
  const input = app.querySelector(`[data-person="${error.indice}"] input[data-field="${error.campo}"]:not([data-date-picker])`);
  if (input) {
    input.setCustomValidity(error.mensaje);
    input.focus();
    input.reportValidity();
  }
  return false;
}
// Coordinador de guardado de la interfaz (distinto del adaptador database.saveDB).
// Confirma familias antes de actualizar memoria y persistir mensuales derivados.
// Si falla ese segundo guardado, las familias ya están guardadas y queda reintento.
async function saveDB(next, { conservarHistorial = false } = {}) {
  const cambiaEstructura = !mismaEstructura(familias, next);
  const preparadas = guardarCambiosPeriodo(familias, next, mesEdicion(), { compararPeriodo: !['mensual', 'atenciones', 'reparto'].includes(vista) });
  // Preparar primero los cálculos: un error de datos no debe producirse después
  // de confirmar la escritura de las familias.
  const nuevosMensuales = Object.fromEntries(Object.entries(mensuales).map(([mes, dato]) =>
    [mes, dato.recuentoDesdeAltas ? actualizarAltas(dato, preparadas) : dato]));
  const nuevoMensual = mensual.recuentoDesdeAltas ? actualizarAltas(mensual, preparadas) : mensual;
  const sincronizar = mensual.recuentoDesdeAltas || Object.values(mensuales).some(m => m.recuentoDesdeAltas);
  await guardarConSincronizacion(async () => {
    try { await guardarListadoDB(preparadas); }
    catch (error) { mostrarErrorGuardado(error, 'familias'); throw error; }
    if (cambiaEstructura && !conservarHistorial) historialCeldas.limpiar();
    next.splice(0, next.length, ...preparadas);
    familias = next;
    mensuales = nuevosMensuales;
    mensual = nuevoMensual;
    limpiarErrorGuardado('familias');
  }, sincronizar ? async () => {
    familiasConMensualPendiente = true;
    if (mensual.cerrado) { await saveMensuales(mensuales); familiasConMensualPendiente = false; }
    else await guardarMensual();
  } : null);
}
async function changed() {
  const error = errorFormulario();
  if (error) {
    mostrarPendiente(error);
    return;
  }
  const notice = document.getElementById("formValidation");
  if (notice) notice.hidden = true;
  const where = isTauri() ? "este ordenador" : "este navegador";
  setSaveState(`Guardando en ${where}…`, "saving");
  try {
    const next = editando ? [...familias.filter(f => f.id !== editando.id), structuredClone(editando)].sort((a, b) => a.numero - b.numero) : familias;
    await saveDB(next);
    familias = next;
    setSaveState(`Guardado en ${where}.`, "saved");
  } catch (error) {
    setSaveState("Error: no se guardaron los últimos cambios.", "error");
    throw error;
  }
}
function navegacion() {
  const esInicio = vista === 'inicio';
  const esMensual = ['mensual', 'atenciones', 'reparto'].includes(vista);
  const boton = (id, texto, activo, descripcion = '') => `<button data-action="section" data-view="${id}" class="${activo ? 'primary' : 'secondary'}" aria-current="${activo ? 'page' : 'false'}" ${descripcion ? `title="${descripcion}"` : ''}>${texto}</button>`;
  const subpaginas = esInicio ? [] : esMensual ? [['atenciones', 'Altas y bajas'], ['mensual', 'Resumen mensual'], ['reparto', 'Reparto']] : [['listado', 'Listado'], ['resumen', 'Resumen del listado'], ['importar', 'Cargar Excel']];
  const periodo = vista === 'reparto' ? barraMensual(mensual, mensuales) : ['listado', 'resumen', 'importar'].includes(vista)
    ? `<div class="quarter-period"><div class="quarter-working-month"><span>Mes de trabajo</span><strong>${esc(nombreMes(mesTrabajo))}</strong></div><div class="monthly-period">${selectorTrimestre(mesListado)}</div><span>${historialListado() ? 'Consulta' : 'Trimestre de trabajo'}: ${etiquetaTrimestre()}</span>${historialListado() ? '<button type="button" class="secondary" data-action="activateWorkingQuarter">Trabajar en este trimestre</button>' : ''}</div>` : '';
  const ayuda = `<details class="workflow-help"><summary>Ayuda</summary><div class="help-panel"><h3>Del listado al envío</h3><ol><li><strong>Registra y actualiza las familias</strong> en Trimestral → Listado, o carga un Excel. Los cambios se guardan al salir de cada casilla.</li><li><strong>Revisa las altas y bajas</strong> en Mensual → Altas y bajas. Comprueba qué familias entran en el recuento al cierre del mes.</li><li><strong>Prepara el envío</strong> en Resumen mensual. El Excel incluye el resumen y el reparto de alimentos.</li></ol><p>El Excel trimestral se genera desde Listado. Conserva las familias que participaron durante el trimestre, aunque después se den de baja.</p><p class="help-storage">Guardado automático en ${isTauri() ? 'este ordenador' : 'este navegador'}. Conserva también los Excel que generes.</p></div></details>`;
  return `<div class="navigation-top"><nav class="app-sections section-groups" aria-label="Secciones principales">${boton('inicio', 'Inicio', esInicio)}${boton(ultimaMensual, 'Mensual', esMensual, 'Altas y bajas, previsión del mes y reparto de alimentos')}${boton(ultimaTrimestral, 'Trimestral', !esInicio && !esMensual, 'Familias registradas, listado del trimestre y carga de Excel')}</nav>${esInicio ? ayuda : periodo}</div>${esInicio ? '' : `<div class="navigation-bottom"><nav class="section-pages" aria-label="${esMensual ? 'Mensual' : 'Trimestral'}">${subpaginas.map(([id, texto]) => boton(id, texto, vista === id)).join('')}</nav>${ayuda}</div>`}`;
}
function mensualDeInicio() {
  const datos = mensual.mes === mesTrabajo ? mensual
    : mensuales[mesTrabajo] ?? activarAltas(crearMensual(mesTrabajo, mensual.entidad, reparto), familias);
  return datos.recuentoDesdeAltas ? actualizarAltas(datos, familias) : datos;
}
function listadoDeInicio() {
  const mes = mesTrabajo;
  return familias.filter(f => visibleEnTrimestre(f, mes)).map(f => familiaEnMes(f, mes) ?? f);
}
function renderInicio() {
  const listado = listadoDeInicio();
  app.innerHTML = paginaInicio(familias, mensualDeInicio(), getPendingActions(listado, mesTrabajo), findDuplicateGroups(listado), {
    mesTrabajo,
    mostrarGrafico: mostrarGraficoInicio,
    caducadas: listado.filter(f => coincideFiltro(f, 'overdue')).length,
    citas: listado.filter(f => coincideFiltro(f, 'pastAppointment')).length,
    citasProximas: listado.filter(f => coincideFiltro(f, 'upcomingAppointment')).length,
  });
}
function etiquetaTrimestre() {
  const meses = mesesTrimestre(mesListado);
  const primero = nombreMes(meses[0]).split(' de ')[0];
  return `${primero} – ${nombreMes(meses[2])}`;
}
function render() {
  ocultarResumenFicha();
  listNotice('');
  document.getElementById("app").dataset.view = vista;
  document.getElementById("sectionNavigation").innerHTML = navegacion();
  if (vista === 'inicio') renderInicio();
  else if (vista === 'formulario') renderFormulario();
  else if (vista === 'resumen') renderResumen();
  else if (vista === 'reparto') renderReparto();
  else if (vista === 'atenciones') renderAltas();
  else if (vista === 'mensual') app.innerHTML = paginaMensual(mensual, mensuales, familias);
  else if (vista === 'importar') renderImportar();
  else renderListado();
  renderExcelNotice();
  renderDuplicateAlert();
  requestAnimationFrame(updatePageNav);
}
function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
function validarCamposMensuales() {
  const invalido = app.querySelector(camposMensualesInvalidos);
  if (!invalido) return true;
  invalido.focus();
  invalido.reportValidity();
  return false;
}
async function guardarMensual() {
  mensual.cerrado = Boolean(mensual.cerrado);
  mensual.reparto = reparto;
  mensuales[mensual.mes] = mensual;
  mensualPendiente = true;
  const version = ++versionMensual;
  guardadosMensuales++;
  setSaveState('Guardando el recuento, resumen y reparto de este mes…', 'saving');
  try {
    await saveMensuales(mensuales);
    if (version === versionMensual) {
      mensualPendiente = false;
      familiasConMensualPendiente = false;
      limpiarErrorGuardado('mensuales');
      if (app.querySelector(camposMensualesInvalidos)) setSaveState('Hay casillas pendientes de corregir en este mes.', 'pending');
      else setSaveState('Recuento, resumen y reparto mensual guardados.');
      actualizarHistorialMensual();
    }
  } catch (error) {
    mostrarErrorGuardado(error, 'mensuales');
    throw error;
  } finally { guardadosMensuales--; }
}
function actualizarHistorialMensual() {
  const select = document.querySelector('[data-month-history]');
  if (!select) return;
  const guardados = Object.keys(mensuales).sort().reverse();
  const historial = select.closest('.month-history');
  historial.hidden = !guardados.length;
  historial.querySelector('summary span').textContent = guardados.length;
  select.innerHTML = opcionesHistorialMensual(guardados, mensual.mes);
}
async function cambiarMes(mes, { cambiarTrabajo = false } = {}) {
  if (guardandoAlta || !mesValido(mes) || !validarCamposMensuales()) return false;
  if (!await confirmarMesFuturo(mes, cambiarTrabajo ? mesTrabajo : mensual.mes)) return false;
  if (mensualPendiente) await guardarMensual();
  if (mes === mensual.mes && (!cambiarTrabajo || mes === mesTrabajo)) return true;
  await guardarSeleccionPeriodos({ mesMensual: mes, ...(cambiarTrabajo ? { mesTrabajo: mes, mesListado: mes } : {}) });
  if (cambiarTrabajo) {
    mesTrabajo = mesListado = mes;
    familias = familiasDelPeriodo(familias, mes);
    historialCeldas.limpiar();
    familiasCoincidencia = null;
    posicionListado = null;
    filtroEstado = ''; busqueda = ''; numeroFamilia = '';
    fichaAbierta = false;
  }
  const nuevo = crearMensual(mes, mensual.entidad, reparto);
  mensual = mensuales[mes] ?? activarAltas(nuevo, familias);
  if (mensual.recuentoDesdeAltas) mensual = actualizarAltas(mensual, familias);
  reparto = mensual.reparto;
  avisoExcel = '';
  render();
  return true;
}

async function pasarMesResumen(paso) {
  if (guardandoAlta) return;
  guardandoAlta = true;
  const botones = [...app.querySelectorAll('[data-action="nextMonthlyPeriod"], [data-action="previousMonthlyPeriod"]')];
  const deshabilitados = botones.map(boton => boton.disabled);
  botones.forEach(boton => { boton.disabled = true; });
  try {
    const mes = desplazarMes(mensual.mes, paso);
    if (!await confirmarMesFuturo(mes, mesTrabajo)) return;
    const plan = prepararPasoResumen({ ...mensual, reparto }, mensuales, familias, paso);
    await guardarPasoResumen(plan, saveMensuales, guardarPeriodos);
    mensuales = plan.meses;
    mensual = plan.resumen;
    mensualPendiente = false;
    mesTrabajo = mesListado = plan.mes;
    familias = familiasDelPeriodo(familias, plan.mes);
    reparto = mensual.reparto;
    historialCeldas.limpiar();
    familiasCoincidencia = null;
    filtroEstado = ''; busqueda = ''; numeroFamilia = '';
    fichaAbierta = false;
    avisoExcel = '';
    render();
    setSaveState(paso === 1 ? `Resumen anterior conservado. Mes de trabajo: ${nombreMes(mes)}.` : `Mes de trabajo: ${nombreMes(mes)}.`, 'saved');
    app.querySelector('#monthlyTitle')?.focus();
  } finally {
    guardandoAlta = false;
    botones.forEach((boton, i) => { if (boton.isConnected) boton.disabled = deshabilitados[i]; });
  }
}

function actualizarTotalesMensuales() {
  app.querySelectorAll('[data-month-totals]').forEach(totals => {
    totals.innerHTML = totalesMensuales(mensual, totals.dataset.monthTotals, familias);
  });
}
function renderAltas(contenedor = app) {
  contenedor.innerHTML = paginaAltas(mensual, familias, busquedaAltas, filtroAltas, {
    modo: modoAltas, soloResultados: contenedor !== app, numeroDeReparto: edicionReparto ? numeroDeReparto : null, meses: mensuales,
  });
}
function mostrarListadoRevision({ filtro = '', ids = null, incluirArchivadas = false }) {
  familiasCoincidencia = ids;
  busqueda = ''; numeroFamilia = ''; filtroEstado = filtro;
  ocultarBajas = false; verArchivadas = incluirArchivadas;
  fichaAbierta = false; posicionListado = null;
  modoListado = 'personas';
  vista = ultimaTrimestral = 'listado';
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
  document.querySelector('#sectionNavigation [data-view="listado"][aria-current="page"]')?.focus({ preventScroll: true });
}
function renderAtenciones() {
  if (fechaAtenciones.slice(0, 7) !== mensual.mes) fechaAtenciones = fechaParaAtenciones(mensual.mes, todayISO());
  app.innerHTML = paginaAtenciones(mensual, mensuales, familias, {
    consulta: busquedaAtenciones, filtro: filtroAtenciones, fecha: fechaAtenciones,
  });
}
async function cambiarSituacionDesdeAltas(target) {
  const id = target.dataset.id, mes = mensual.mes;
  const alta = target.dataset.nextActive === 'true';
  const actual = familias.find(f => f.id === id);
  const version = actual && familiaEnMes(actual, mes);
  if (!version || version.deAlta === alta) return;
  const operacion = alta ? 'alta' : 'baja';
  const table = app.querySelector('.attendance-table-wrap');
  const posicion = { top: table?.scrollTop ?? 0, left: table?.scrollLeft ?? 0 };
  const devolverFoco = document.activeElement === target;
  guardandoAlta = true;
  target.disabled = true;
  try {
    if (vista !== 'atenciones' || mensual.mes !== mes) return;
    const next = familias.map(f => f.id === id ? cambiarAlta(f, mes, alta) : f);
    setSaveState(`Guardando la ${operacion} de la familia ${version.numero}…`, 'saving');
    await saveDB(next);
    setSaveState(`Familia ${version.numero} de ${operacion} desde ${nombreMes(mes)}.`, 'saved');
    avisoExcel = `Familia ${version.numero} dada de ${operacion} desde ${nombreMes(mes)}. ${mensual.cerrado ? 'El resumen mantiene sus cifras conservadas.' : mensual.recuentoDesdeAltas ? 'Recuento mensual actualizado.' : mensual.recuentoDesdeAtenciones ? 'Este mes cuenta las atenciones guardadas.' : 'Este mes utiliza cifras manuales.'}`;
    render();
    const nuevaTabla = app.querySelector('.attendance-table-wrap');
    if (nuevaTabla) {
      nuevaTabla.scrollTop = posicion.top;
      nuevaTabla.scrollLeft = posicion.left;
      if (devolverFoco) {
        const boton = app.querySelector(`[data-active-row="${CSS.escape(id)}"] [data-action="changeActiveFamily"]`);
        (boton ?? nuevaTabla).focus({ preventScroll: true });
      }
    }
  } finally {
    target.disabled = false;
    guardandoAlta = false;
  }
}
function actualizarAtenciones() {
  const tbody = app.querySelector('[data-attendance-rows]');
  if (!tbody) return;
  const active = document.activeElement;
  const checkbox = tbody.contains(active) ? active.dataset.attendanceFamily : null;
  const anteriores = [...tbody.querySelectorAll('[data-attendance-family]')];
  const indice = anteriores.indexOf(active);
  const table = tbody.closest('.table-wrap'), top = table.scrollTop, left = table.scrollLeft;
  tbody.innerHTML = tablaAtenciones(mensual, familias, busquedaAtenciones, filtroAtenciones);
  app.querySelector('.attendance-summary').innerHTML = resumenAtenciones(mensual);
  if (checkbox) {
    const siguiente = tbody.querySelector(`[data-attendance-family="${checkbox}"]`)
      ?? [...tbody.querySelectorAll('[data-attendance-family]')][Math.min(indice, tbody.querySelectorAll('[data-attendance-family]').length - 1)];
    siguiente?.focus({ preventScroll: true });
  }
  table.scrollTop = top; table.scrollLeft = left;
}
function getPendingActions(familiasRevisar = familiasEnListado(), mes = mesListado) {
  return tareasListado(familiasRevisar, { ...listLabels, nacimiento: 'fecha de nacimiento o tramo de edad' }, new Date(), { referenciaEdad: finMes(mes) });
}
function familiasPorRevisarListado(tipo = 'pending', listado = familiasEnListado()) {
  return idsFamiliasPorRevisar(tipo === 'pending' ? getPendingActions(listado) : [], findDuplicateGroups(listado));
}
function renderPendingActions() {
  const details = app.querySelector('#pendingActions');
  if (!details) return;
  const actions = getPendingActions();
  const summary = details.querySelector('summary');
  summary.innerHTML = `Tareas <span class="pending-count">${actions.length}</span>`;
  const list = details.querySelector('[data-pending-list]');
  const familiasId = [...idsFamiliasPorRevisar(actions, findDuplicateGroups())];
  const contadorCompacto = app.querySelector('[data-list-review-count]');
  contadorCompacto.textContent = familiasId.length;
  contadorCompacto.title = `${familiasId.length} familias por revisar`;
  contadorCompacto.hidden = !familiasId.length;
  const botonVer = `<button type="button" class="secondary pending-show-families" data-pending-families="${esc(familiasId.join(','))}">Por revisar (${familiasId.length})</button>`;
  const grupos = [
    ['vigencia', 'Revisar vigencias'],
    ['cita', 'Anotar próximas citas'],
    ['datos', 'Completar datos'],
  ].map(([tipo, titulo]) => {
    const grupo = actions.filter(item => item.tipo === tipo);
    if (!grupo.length) return '';
    return `<section class="pending-group pending-${tipo}"><h3>${titulo} <span>${grupo.length}</span></h3><ul>${grupo.map(item => `<li><span><button type="button" class="pending-family-jump" data-pending-families="${esc(item.family.id)}" aria-label="Ver familia ${item.family.numero}">Familia ${item.family.numero}${item.name ? ` · ${esc(item.name)}` : ''}</button>: ${esc(item.message)}</span></li>`).join('')}</ul></section>`;
  }).join('');
  details.hidden = !actions.length;
  if (!actions.length) details.open = false;
  const overview = details.closest('.pending-workspace').querySelector('[data-pending-overview]');
  const botonExistente = overview.querySelector('[data-pending-families]');
  if (botonExistente) {
    // Conservar el botón cuando guardar la casilla con foco actualiza los pendientes.
    // Sustituirlo entre pointerdown y click impediría que el filtro se activase.
    botonExistente.dataset.pendingFamilies = familiasId.join(',');
    botonExistente.innerHTML = `Por revisar <strong>${familiasId.length}</strong>`;
    botonExistente.classList.toggle('has-pending-items', familiasId.length > 0);
    botonExistente.setAttribute('aria-label', familiasId.length > 0
      ? `Por revisar: ${familiasId.length} familias con pendientes`
      : 'Por revisar: no hay familias pendientes');
  } else {
    overview.innerHTML = botonVer;
    const boton = overview.querySelector('[data-pending-families]');
    if (boton) boton.innerHTML = `Por revisar <strong>${familiasId.length}</strong>`;
    boton?.classList.toggle('has-pending-items', familiasId.length > 0);
    boton?.setAttribute('aria-label', familiasId.length > 0
      ? `Por revisar: ${familiasId.length} familias con pendientes`
      : 'Por revisar: no hay familias pendientes');
  }
  actualizarSeleccionPendientes();
  list.innerHTML = grupos || '<p>No hay acciones pendientes.</p>';
}
function findDuplicateGroups(fuente = familiasEnListado()) {
  const borradores = new Map();
  for (const input of listDrafts.values()) {
    if (!['nombre', 'apellidos', 'documento'].includes(input.dataset.listField)) continue;
    const datos = borradores.get(input.dataset.personId) ?? {};
    datos[input.dataset.listField] = input.value.trim();
    borradores.set(input.dataset.personId, datos);
  }
  const listado = borradores.size ? fuente.map(family => ({ ...family, personas: family.personas.map(person =>
    borradores.has(person.id) ? { ...person, ...borradores.get(person.id) } : person) })) : fuente;
  return detectarDuplicados(listado, coincidenciasRevisadas ?? undefined);
}
function renderDuplicateAlert() {
  const alertBox = document.getElementById("duplicateAlert");
  if (!alertBox) return;
  if (!['listado', 'formulario'].includes(vista)) {
    alertBox.hidden = true;
    gruposVisiblesDuplicados = [];
    return;
  }
  const desplegadas = alertBox.querySelector('details')?.open ?? false;
  const groups = gruposVisiblesDuplicados = findDuplicateGroups();
  actualizarMarcasDuplicadas(groups);
  alertBox.hidden = groups.length === 0;
  if (!groups.length) {
    alertBox.replaceChildren();
    return;
  }
  const count = new Set(groups.flatMap(group => group.people.map(item => item.person.id))).size;
  alertBox.innerHTML = `<div class="duplicate-alert-heading"><span class="duplicate-alert-icon" aria-hidden="true">!</span><div><strong>Posibles duplicados</strong><p>${groups.length} coincidencia${groups.length === 1 ? "" : "s"} en ${count} registros. Revisa los datos de las personas implicadas.</p></div></div><details ${desplegadas ? 'open' : ''}><summary><span class="duplicate-show-label">Ver coincidencias</span><span class="duplicate-hide-label">Ocultar coincidencias</span><span class="duplicate-count">${groups.length}</span></summary><ul>${groups.map((group, index) => {
    const participantes = group.people.map(item => `<span class="duplicate-person"><span class="duplicate-family-badge">Familia ${esc(item.family.numero)}</span><span>${esc(item.name || "Persona sin nombre")}</span></span>`).join("");
    const numeros = [...new Set(group.people.map(item => item.family.numero))].join(" y ");
    const comparar = group.motivo === COINCIDENCIA_NOMBRE
      ? `<button type="button" class="secondary duplicate-review-link" data-duplicate-review="${index}">Comparar personas</button>` : '';
    return `<li><div class="duplicate-match"><strong class="duplicate-reason">Coincidencia en ${group.motivo.toLowerCase()}</strong><div class="duplicate-people">${participantes}</div></div><div class="duplicate-actions">${comparar}<button type="button" class="duplicate-family-link" data-duplicate-group="${index}" aria-label="Filtrar familias ${esc(numeros)} de la coincidencia ${index + 1}">Revisar familias <span aria-hidden="true">→</span></button></div></li>`;
  }).join("")}</ul></details>`;
}
function actualizarMarcasDuplicadas(groups = findDuplicateGroups()) {
  const marcas = new Map();
  for (const group of groups) {
    const campos = group.motivo === COINCIDENCIA_DOCUMENTO ? ['documento'] : ['nombre', 'apellidos'];
    for (const item of group.people) {
      for (const campo of campos) {
        const clave = `${item.person.id}:${campo}`;
        if (!marcas.has(clave)) marcas.set(clave, { motivo: group.motivo, familias: new Set() });
        for (const otra of group.people) {
          if (otra !== item) marcas.get(clave).familias.add(`familia ${otra.family.numero}`);
        }
      }
    }
  }
  app.querySelectorAll('[data-list-field]').forEach(input => {
    const cell = input.closest('td');
    const marca = marcas.get(`${input.dataset.personId}:${input.dataset.listField}`);
    cell.classList.toggle('cell-duplicate', Boolean(marca));
    input.dataset.duplicateWarning = marca
      ? `Posible duplicado de ${marca.motivo.toLowerCase()}. Coincide con ${[...marca.familias].join(', ')}. Revisa los datos antes de eliminar una persona.` : '';
    actualizarAvisoCampo(input);
  });
}

function compararCoincidencia(group, mes, focoAnterior) {
  const dialog = document.createElement('dialog');
  dialog.className = 'duplicate-review-dialog';
  dialog.setAttribute('aria-labelledby', 'duplicateReviewTitle');
  dialog.setAttribute('aria-describedby', 'duplicateReviewInstructions');
  const fichas = group.people.map(({ family, person, name }) => `
    <section class="duplicate-review-person"><h3>Familia #${esc(family.numero)} · ${person.titular ? 'Titular' : `Miembro ${family.personas.indexOf(person) + 1}`}</h3>
      <p><strong>${esc(name)}</strong></p>
      <dl><dt>Documento</dt><dd>${esc(person.documento || 'Sin indicar')}</dd>
      <dt>Fecha de nacimiento</dt><dd>${esc(displayDate(person.nacimiento) || 'Sin indicar')}</dd></dl>
    </section>`).join('');
  const instruccion = group.revision ? 'Compara los datos antes de confirmar.'
    : 'Para confirmar, comprueba que los documentos son distintos. Si falta alguno, comprueba que las fechas de nacimiento son distintas.';
  dialog.innerHTML = `<h2 id="duplicateReviewTitle">Comparar personas</h2><p id="duplicateReviewInstructions">${instruccion}</p>
    <div class="duplicate-review-people">${fichas}</div>
    <p role="status" hidden></p>
    <div class="actions"><button type="button" class="secondary" data-duplicate-cancel autofocus>Cancelar</button>
      <button type="button" class="primary" data-duplicate-confirm ${group.revision ? '' : 'disabled'}>Son personas distintas</button></div>`;
  const cancelar = dialog.querySelector('[data-duplicate-cancel]');
  const confirmar = dialog.querySelector('[data-duplicate-confirm]');
  const status = dialog.querySelector('[role="status"]');
  let guardando = false;
  cancelar.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (guardando) event.preventDefault(); });
  confirmar.addEventListener('click', async () => {
    if (guardando || guardandoAlta || !group.revision) return;
    const vigente = mesListado === mes && findDuplicateGroups().some(item =>
      item.key === group.key && item.motivo === COINCIDENCIA_NOMBRE && item.revision === group.revision);
    if (!vigente) {
      status.hidden = false;
      status.textContent = 'Los datos han cambiado. Vuelve a abrir la comparación.';
      confirmar.disabled = true;
      return;
    }
    guardando = true;
    cancelar.disabled = confirmar.disabled = true;
    status.hidden = false;
    status.textContent = 'Guardando la revisión…';
    try {
      const anteriores = coincidenciasRevisadas ?? await cargarRevisionesDuplicados();
      const revisiones = new Set(anteriores).add(group.revision);
      await guardarRevisionesDuplicados(revisiones);
      coincidenciasRevisadas = revisiones;
    } catch (error) {
      console.error(error);
      status.textContent = 'No se pudo guardar la revisión. Vuelve a intentarlo.';
      cancelar.disabled = confirmar.disabled = guardando = false;
      return;
    }
    guardando = false;
    dialog.close();
    if (vista === 'listado' && !fichaAbierta && ['pending', 'duplicates'].includes(filtroEstado)) filterTable();
    renderPendingActions();
    renderDuplicateAlert();
    if (avisoExcel === avisoDuplicadosExcel && !findDuplicateGroups(listadoTrimestralParaExportar()).length) {
      avisoExcel = '';
      renderExcelNotice();
    }
    listNotice('Revisión guardada. Las dos personas siguen en el listado.');
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    const alerta = document.getElementById('duplicateAlert');
    const foco = focoAnterior.isConnected ? focoAnterior : !alerta.hidden
      ? alerta.querySelector('summary') : app.querySelector('[data-action="exportExcel"], [data-action="backToDirectory"]');
    foco?.focus({ preventScroll: true });
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function updatePageNav() {
  const up = document.getElementById('pageUp'), down = document.getElementById('pageDown');
  if (!up || !down) return;
  const maxY = document.documentElement.scrollHeight - window.innerHeight;
  up.hidden = window.scrollY < 80;
  down.hidden = maxY < 80 || window.scrollY > maxY - 80;
}
function renderResumen() {
  const r = resumenDelTrimestre();
  app.innerHTML = `<div id="summaryImage" class="summary-image"><div class="summary-heading"><div><p class="section-eyebrow">Trimestral</p><h2>Resumen del listado</h2><p class="summary-date">${etiquetaTrimestre()} · Familias participantes en el trimestre.</p></div><button class="primary summary-download" data-action="exportSummary">${icon("download")} Descargar imagen</button></div><div class="card"><div class="summary"><div class="stat"><strong>${r.familias}</strong>Familias</div><div class="stat"><strong>${r.personas}</strong>Beneficiarios</div></div></div>
  <div class="report-grid"><div class="card"><h2>Familias por miembros</h2><table><thead><tr><th>Miembros</th><th>Familias</th></tr></thead><tbody>${r.tamanos.map((n, i) => `<tr><td>${i + 1}</td><td>${n}</td></tr>`).join('')}${r.fuera ? `<tr><td>Más de 10</td><td>${r.fuera}</td></tr>` : ''}</tbody></table></div>
  <div class="card"><h2>Beneficiarios por edad</h2><table><thead><tr><th>Rango de la plantilla</th><th>Personas</th></tr></thead><tbody>${Object.values(TRAMOS_EDAD).map((label, i) => `<tr><td>${label}</td><td>${r.edades[i]}</td></tr>`).join('')}</tbody></table>${r.sinRango ? `<p class="report-note">Tramo pendiente de confirmar para ${r.sinRango} ${r.sinRango === 1 ? 'persona' : 'personas'}.</p>` : ''}<details class="report-help"><summary>Cómo se agrupan las edades</summary><p class="report-note">Se usa la edad en años cumplidos al cierre del trimestre o el tramo confirmado para ese periodo.</p></details></div></div></div>`;
}

async function exportSummary() {
  const button = document.querySelector('[data-action="exportSummary"]');
  if (!button || button.disabled) return;
  button.disabled = true;
  try {
    const target = document.getElementById('summaryImage');
    if (!target) throw new Error('Abre el resumen para descargar su imagen.');
    const dataUrl = await toPng(target, { pixelRatio: 2, backgroundColor: '#f3f5f7', filter: node => !node.classList?.contains('summary-download') });
    const bytes = pngBytes(dataUrl);
    const filename = `Resumen-beneficiarios-${todayISO()}.png`;
    if (isTauri()) {
      const path = await save({ title: 'Guardar imagen del resumen', defaultPath: filename, filters: [{ name: 'Imagen PNG', extensions: ['png'] }] });
      if (!path) return;
      await writeFile(path, bytes);
      alert('La imagen del resumen se ha guardado. Ya puedes adjuntarla a un correo.');
      return;
    }
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  } catch (error) {
    console.error(error);
    alert(`No se pudo guardar la imagen del resumen. ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    button.disabled = false;
  }
}
function resumenMensualParaCompartir() {
  try { return resumenParaEnviar(structuredClone(mensual)); }
  catch (error) {
    avisoExcel = `Revisa los datos antes de compartir el resumen mensual. ${error.message}`;
    render();
    app.querySelector(!mensual.entidad.trim() ? '[data-month-entity]' : '[data-month-count]')?.focus();
    return null;
  }
}
async function copyMonthlyImage(target) {
  const resumen = resumenMensualParaCompartir();
  if (!resumen) return;
  const original = target.innerHTML;
  let copiado = false;
  target.disabled = true;
  target.textContent = 'Copiando imagen…';
  try {
    await copiarImagenMensual(resumen, companyLogo);
    copiado = true;
    confirmarCopiado(target, original);
    avisoExcel = 'Imagen copiada. Abre tu correo en el navegador, pulsa dentro del mensaje y pega con Ctrl+V (⌘V en Mac).';
  } catch (error) {
    avisoExcel = error.name === 'NotAllowedError'
      ? 'No se pudo copiar la imagen. Permite el acceso al portapapeles e inténtalo de nuevo.'
      : `No se pudo copiar la imagen. ${error.message}`;
  } finally {
    if (!copiado) {
      target.disabled = false;
      target.innerHTML = original;
    }
  }
  renderExcelNotice();
}
function renderReparto() {
  const r = { ...resumenMensual(mensual), tamanos: mensual.tamanos }, total = r.puedeRepartir ? r.personas : 0;
  const errores = erroresRecuentoMensual(mensual);
  const motivoBloqueo = errores.length ? errores.join(' ') : 'No hay familias en el resumen mensual para repartir.';
  const tamanosActivos = r.tamanos.flatMap((cantidad, i) => Number(cantidad) ? [i + 1] : []);
  const anchoColumnaFamilia = tamanosActivos.length ? (62 / tamanosActivos.length).toFixed(3) : "0";
  app.innerHTML = `<div class="reparto-workspace" style="--reparto-width:${Math.max(390, 350 + tamanosActivos.length * 84)}px;--reparto-columns:${tamanosActivos.length}">
    <div class="reparto-heading monthly-section-heading"><div><div class="reparto-print-brand"><img src="${companyLogo}" alt="Banco de Alimentos de Tenerife"></div><p class="section-eyebrow">Mensual</p><h2>Reparto de alimentos <span class="monthly-section-period">· ${esc(nombreMes(mensual.mes))}</span></h2><p class="reparto-screen-description">Introduce cantidades para calcular el reparto por familia.</p>${mensual.entidad ? `<p class="reparto-entity">${esc(mensual.entidad)}</p>` : ''}</div><div class="monthly-section-actions"><button class="secondary" data-action="section" data-view="mensual">Resumen mensual</button></div></div>
    <section class="card reparto-page ${r.coincide && r.personas === 0 ? 'reparto-empty' : ''}"><div class="reparto-toolbar"><div class="reparto-summary" aria-label="Totales del mes"><div><strong>${r.familias}</strong><span>Familias</span></div><div><strong>${r.personas}</strong><span>Beneficiarios</span></div></div>${r.puedeRepartir ? '<div class="reparto-actions"><details class="monthly-section-help"><summary>Cómo se calcula</summary><div class="help-panel"><p>Se divide cada cantidad entre los beneficiarios de esta tabla, se multiplica por los miembros de la familia y se redondea al entero más próximo. El redondeo puede producir un total distinto de la cantidad asignada.</p></div></details><button class="secondary" data-action="printReparto">Imprimir reparto</button></div>' : ''}</div>
    ${!r.puedeRepartir ? `<div class="notice reparto-screen-note monthly-section-notice" data-tone="${errores.length ? 'error' : 'info'}"><p>${esc(motivoBloqueo)}</p><button class="secondary" data-action="section" data-view="mensual">${errores.length ? 'Revisar resumen mensual' : 'Ir al resumen mensual'}</button></div>` : `<div class="table-wrap"><table class="reparto-table"><colgroup><col class="reparto-food-col"><col class="reparto-amount-col">${tamanosActivos.map(() => '<col class="reparto-family-col">').join('')}<col class="reparto-action-col"></colgroup><thead><tr class="reparto-families-row"><th scope="row" colspan="2" class="reparto-count-label">Familias</th>${tamanosActivos.map(size => `<th class="reparto-size-column" style="--print-width:${anchoColumnaFamilia}%">${r.tamanos[size - 1]}</th>`).join('')}<th></th></tr><tr class="reparto-beneficiaries-row"><th scope="row" colspan="2" class="reparto-count-label">Beneficiarios</th>${tamanosActivos.map(size => `<th class="reparto-size-column" style="--print-width:${anchoColumnaFamilia}%">${r.tamanos[size - 1] * size}</th>`).join('')}<th></th></tr><tr><th scope="col">Alimento</th><th scope="col">Cantidad</th>${tamanosActivos.map(size => `<th scope="col" class="reparto-size-column" style="--print-width:${anchoColumnaFamilia}%">${size} ${size === 1 ? 'miembro' : 'miembros'}</th>`).join('')}<th scope="col" class="reparto-row-action-heading"><span class="visually-hidden">Quitar alimento</span></th></tr></thead><tbody>${reparto.map((a, i) => `<tr><td><input aria-label="Nombre del alimento ${i + 1}" maxlength="100" data-food-name="${i}" value="${esc(a.nombre)}"></td><td><input aria-label="Cantidad de ${esc(a.nombre)}" type="number" min="0" step="any" data-food-amount="${i}" value="${a.cantidad}"></td>${tamanosActivos.map(size => `<td class="reparto-size-column" style="--print-width:${anchoColumnaFamilia}%" data-result="${i}:${size - 1}">${envases(a.cantidad, size, r.tamanos[size - 1], total) ?? '—'}</td>`).join('')}<td class="reparto-row-action"><button type="button" class="danger" data-action="removeRepartoRow" data-index="${i}" aria-label="Quitar ${esc(a.nombre || `fila ${i + 1}`)}" title="Quitar fila">${icon("trash")}</button></td></tr>`).join('')}</tbody></table></div><div class="reparto-row-actions"><button class="secondary" data-action="addRepartoRow" ${reparto.length >= MAX_REPARTO_FILAS ? "disabled" : ""}>${icon("add")} Añadir alimento</button><span>${reparto.length} / ${MAX_REPARTO_FILAS} alimentos</span></div>`}
  </section></div>`;
}

function displayDate(value) {
  return value ? value.split("-").reverse().join("/") : "";
}
function parseTypedDate(value) {
  const match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || year > 9999 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function dateField(person, index, field, label, note = "") {
  const key = `${person.id}:${field}`;
  const current = dateDrafts.get(key) ?? displayDate(person[field]);
  const pickerId = `date-picker-${person.id}-${field}`;
  return `<div class="date-field"><label for="date-text-${person.id}-${field}">${label}</label><div class="date-entry"><input id="date-text-${person.id}-${field}" type="text" inputmode="numeric" autocomplete="off" placeholder="dd/mm/aaaa" aria-label="${label}, formato día/mes/año" value="${esc(current)}" data-date-text data-field="${field}" data-index="${index}" data-person-id="${esc(person.id)}"><button class="date-picker-button" type="button" title="Abrir calendario" aria-label="Abrir calendario para ${label}" data-action="datePicker" data-picker-id="${esc(pickerId)}">${icon("calendar")}</button><input class="date-picker-native" id="${esc(pickerId)}" type="date" min="1900-01-01" max="9999-12-31" value="${esc(person[field])}" data-date-picker data-field="${field}" data-index="${index}" data-person-id="${esc(person.id)}" tabindex="-1" aria-hidden="true"></div>${note}</div>`;
}
function sharedDateField(person, field, label) {
  const value = field === 'vigencia' ? vigenciaAplicada(person) : person[field];
  return `<div class="date-field"><label>${label}</label><input type="text" value="${esc(displayDate(value))}" readonly ${field === 'vigencia' ? 'data-auto-validity' : ''} aria-label="${label}, compartida con la persona titular"><small>Fecha compartida con el titular.</small></div>`;
}
function automaticValidityField(person) {
  return `<div class="date-field"><label>Vigencia</label><input type="text" data-auto-validity value="${esc(displayDate(vigenciaAplicada(person)))}" readonly aria-label="Vigencia aplicada"></div>`;
}
function normalizeTitulares(familias) {
  let wasChanged = false;
  for (const family of familias) {
    if (!family.personas.length) continue;
    const chosen = Math.max(0, family.personas.findIndex(person => person.titular === true));
    family.personas.forEach((person, index) => {
      const titular = index === chosen;
      if (person.titular !== titular) wasChanged = true;
      person.titular = titular;
    });
    const titular = family.personas[chosen];
    for (const person of family.personas) {
      for (const field of ["derivacion", "vigencia", "serviciosSociales"]) {
        const value = field === 'serviciosSociales'
          ? (titular.serviciosSocialesConfigurado !== true || titular[field] !== false)
          : titular[field] ?? '';
        if (person[field] !== value) wasChanged = true;
        person[field] = value;
        if (field === 'serviciosSociales' && person.serviciosSocialesConfigurado !== true) wasChanged = true;
        if (field === 'serviciosSociales') person.serviciosSocialesConfigurado = true;
      }
    }
  }
  return wasChanged;
}
function zonaAvisos() {
  let zona = document.getElementById('appNotifications');
  if (!zona) {
    zona = document.createElement('aside');
    zona.id = 'appNotifications';
    zona.setAttribute('aria-label', 'Notificaciones');
    document.body.append(zona);
  }
  return zona;
}
function renderExcelNotice() {
  const destino = app.querySelector('[data-month-feedback]') ?? zonaAvisos();
  let notice = document.getElementById('excelNotice');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'excelNotice';
    notice.className = 'notice excel-notice';
    notice.setAttribute('role', 'status');
  }
  if (notice.parentElement !== destino) destino.append(notice);
  const requiereRevision = /^(No |Revisa )/.test(avisoExcel);
  notice.classList.toggle('excel-notice-blocked', requiereRevision);
  notice.classList.toggle('excel-notice-error', requiereRevision);
  notice.hidden = !avisoExcel;
  const message = document.createElement('span');
  message.textContent = avisoExcel;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'notice-dismiss';
  close.setAttribute('aria-label', 'Cerrar aviso');
  close.textContent = '×';
  close.addEventListener('click', () => {
    avisoExcel = '';
    renderExcelNotice();
  });
  notice.replaceChildren(message, close);
}
function informeImportacion() {
  if (!ultimoInforme) return '';
  return `<section class="card import-report" aria-label="Resultado de la última importación"><h2>Última importación de Excel</h2><p><strong>${esc(ultimoInforme.archivo)}</strong> · ${esc(new Date(ultimoInforme.fecha).toLocaleString('es-ES'))}</p><p>${ultimoInforme.familias} familias y ${ultimoInforme.personas} beneficiarios cargados. <strong>${ultimoInforme.issues.length} filas omitidas.</strong></p>${ultimoInforme.issues.length ? `<details open><summary>Filas omitidas y motivos</summary><p>Revisa estas filas en el Excel original para corregirlas o añadir sus beneficiarios manualmente.</p><div class="table-wrap"><table><thead><tr><th>Fila del Excel</th><th>Familia</th><th>Persona</th><th>Motivo</th></tr></thead><tbody>${ultimoInforme.issues.map(issue => `<tr><td>${esc(issue.row)}</td><td>${esc(issue.familia || '—')}</td><td>${esc([issue.nombre, issue.apellidos].filter(Boolean).join(' ') || 'Sin nombre en el archivo')}</td><td>${esc(issue.reason)}</td></tr>`).join('')}</tbody></table></div></details>` : '<p>Se cargaron todos los registros válidos encontrados.</p>'}${ultimoInforme.warnings?.length ? `<details><summary>Datos informativos importados con ajustes (${ultimoInforme.warnings.length})</summary><ul>${ultimoInforme.warnings.map(item => `<li>Fila ${esc(item.row)}, familia ${esc(item.familia)}: ${esc(item.reason)}</li>`).join('')}</ul></details>` : ''}${ultimoInforme.sinPersistir ? '<p class="notice">Este informe no pudo guardarse para la próxima apertura. Consérvalo antes de cerrar la aplicación.</p>' : ''}</section>`;
}
const listDrafts = new Map();
const notasPendientes = new Map();
const historialCeldas = new HistorialCeldas();
let listSaving = Promise.resolve(), guardandoAlta = false;
const listDates = new Set(['nacimiento', 'derivacion', 'vigencia', 'proximaCita']);
const editorFicha = ':is(.record-referral-editor,.record-person-entry,.record-note-entry)';
function abrirEditorFicha(campo) {
  const editor = campo?.closest(editorFicha);
  if (editor) editor.open = true;
}
function restaurarEditoresFicha(ids) {
  for (const id of ids) abrirEditorFicha(document.getElementById(id));
}
function claveNota(input) { return `${input.dataset.familyId}:${input.dataset.noteId}:${input.dataset.noteField}`; }
async function guardarObservaciones(input) {
  if (!notasPendientes.has(claveNota(input))) return;
  const original = familias.find(f => f.id === input.dataset.familyId);
  const eraContactoEnFoco = input.dataset.noteField === 'contacto' && document.activeElement === input;
  input.setCustomValidity('');
  const valido = input.validity.valid;
  input.disabled = true;
  try {
    if (!original) throw new Error('No se encontró la familia.');
    if (!valido) throw new Error('Revisa el valor de este campo.');
    const copia = editarObservacion(original, input.dataset.noteId, input.dataset.noteField, input.value);
    setSaveState('Guardando observaciones…', 'saving');
    await saveDB(familias.map(f => f.id === copia.id ? copia : f));
    historialCeldas.registrar(original, copia, { mes: mesTrabajo, campo: 'observaciones', notaId: input.dataset.noteId, campoNota: input.dataset.noteField });
    notasPendientes.delete(claveNota(input));
    input.removeAttribute('aria-invalid');
    input.setCustomValidity('');
    actualizarResumenObservacion(input, copia);
    app.querySelector('[data-family-notes-print]').textContent = textoObservaciones(copia);
    listNotice('');
    const pendientes = notasPendientes.size || listDrafts.size;
    setSaveState(pendientes ? 'Hay otras casillas pendientes de guardar.' : 'Observaciones guardadas en este ordenador.', pendientes ? 'pending' : 'saved');
    actualizarBotonesHistorial();
  } catch (error) {
    input.setAttribute('aria-invalid', 'true');
    abrirEditorFicha(input);
    const mensaje = `No se pudieron guardar las observaciones. ${error.message}`;
    input.setCustomValidity(mensaje);
    listNotice(mensaje);
    setSaveState('No se pudieron guardar las observaciones.', 'error');
  } finally {
    input.disabled = historialListado();
    if (eraContactoEnFoco && document.activeElement === document.body) input.focus({ preventScroll: true });
  }
}
async function modificarCamposObservaciones(target, quitar = false) {
  if (!fichaAbierta || historialListado() || guardandoAlta) return;
  const original = familias.find(f => f.id === target.dataset.id);
  if (!original || !familiaEnMes(original, mesListado)) return;
  const copia = quitar ? quitarObservacion(original, target.dataset.noteId) : agregarObservacion(original, target.dataset.noteType);
  const notaId = quitar ? target.dataset.noteId : copia.observaciones.at(-1).id;
  const seccion = app.querySelector('.record-notes-section');
  const bloqueados = [...app.querySelectorAll('input, select, textarea'), ...seccion.querySelectorAll('button')].filter(el => !el.disabled);
  guardandoAlta = true;
  bloqueados.forEach(el => el.disabled = true);
  actualizarBotonesHistorial();
  try {
    setSaveState('Guardando campos de observaciones…', 'saving');
    await saveDB(familias.map(f => f.id === copia.id ? copia : f));
    historialCeldas.registrar(original, copia, { mes: mesTrabajo, campo: 'observaciones', notaId, campoNota: 'valor' });
    const abiertos = [...seccion.querySelectorAll('.record-note-entry[open]')].map(editor => editor.id);
    seccion.outerHTML = observacionesFamilia(copia);
    restaurarEditoresFicha(abiertos);
    const foco = quitar ? app.querySelector('[data-action="addFamilyNote"]') : app.querySelector(`[data-family-notes][data-note-id="${CSS.escape(notaId)}"][data-note-field="valor"]`);
    abrirEditorFicha(foco);
    foco?.focus({ preventScroll: true });
    foco?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    setSaveState(quitar ? 'Campo eliminado. Puedes recuperarlo con Deshacer.' : 'Campo añadido y guardado.', 'saved');
  } finally {
    bloqueados.forEach(el => { if (el.isConnected) el.disabled = false; });
    guardandoAlta = false;
    actualizarBotonesHistorial();
  }
}
function listKey(input) { return `${input.dataset.familyId}:${input.dataset.personId}:${input.dataset.listField}`; }
function actualizarAvisoCampo(input) {
  const cell = input.closest('td');
  if (!cell) return;
  const family = familias.find(f => f.id === input.dataset.familyId);
  const person = family?.personas.find(p => p.id === input.dataset.personId);
  const campo = input.dataset.listField;
  let mensajes = [];
  let personaEditada = person;
  if (family && person) {
    const copia = structuredClone(family);
    const editada = copia.personas.find(p => p.id === person.id);
    personaEditada = editada;
    const valor = input.value.trim();
    editada[campo] = listDates.has(campo) ? (valor ? parseTypedDate(valor) || valor : '') : valor;
    mensajes = erroresFamilia(copia)
      .filter(error => copia.personas[error.indice]?.id === person.id && error.campo === campo)
      .map(error => error.mensaje);
    if (copia.deAlta !== false && campo === 'proximaCita' && !vigenciaFueraDePlazo(copia.personas.find(p => p.titular)) && editada.proximaCita && editada.proximaCita < todayISO() && !mensajes.length) {
      mensajes.push('La cita ya pasó. Revisa y actualiza la vigencia o anota una nueva cita.');
    }
  }
  if (input.dataset.fieldError) mensajes = [input.dataset.fieldError];
  if (input.dataset.duplicateWarning) mensajes.push(input.dataset.duplicateWarning);
  const proximaAVencer = campo === 'vigencia' && cell.closest('.family-record') && family?.deAlta !== false && personaEditada && vigenciaProxima(personaEditada, new Date());
  cell.classList.toggle('cell-upcoming', Boolean(proximaAVencer));
  if (proximaAVencer && !mensajes.length) mensajes.push('La vigencia vence en los próximos 30 días. Prepara y actualiza la renovación.');
  const mensaje = [...new Set(mensajes)].join(' ');
  const avisoFicha = cell.querySelector('[data-field-message]');
  if (avisoFicha) {
    avisoFicha.textContent = mensaje;
    avisoFicha.hidden = !mensaje;
  }
  if (mensaje) {
    input.title = mensaje;
    cell.title = mensaje;
  } else {
    input.removeAttribute('title');
    cell.removeAttribute('title');
  }
}
function validarFechaLista(input, avisar = true) {
  if (input.readOnly) return true;
  if (!listDates.has(input.dataset.listField)) return true;
  const valor = input.value.trim();
  let mensajeError = '';
  if (valor) {
    const fecha = parseTypedDate(valor);
    if (!fecha) mensajeError = 'Escribe una fecha válida como 15/06/1967.';
    else {
      const family = familias.find(item => item.id === input.dataset.familyId);
      try { editarPersona(family, input.dataset.personId, input.dataset.listField, fecha); }
      catch (error) { mensajeError = error.message; }
    }
  }
  input.dataset.fieldError = mensajeError;
  actualizarAvisoCampo(input);
  const invalida = Boolean(mensajeError);
  const celda = input.closest('td');
  celda?.classList.toggle('cell-invalid', invalida);
  if (invalida) {
    input.setAttribute('aria-invalid', 'true');
    input.title = mensajeError;
    if (celda) celda.title = mensajeError;
    input.setCustomValidity(mensajeError);
    if (avisar) {
      listNotice(`${listLabels[input.dataset.listField]}: ${mensajeError}`);
      setSaveState(mensajeError, 'pending');
    }
    return false;
  }
  input.removeAttribute('aria-invalid');
  input.setCustomValidity('');
  actualizarAvisoCampo(input);
  return true;
}
function campoConBorrado(input, valor, etiqueta) {
  return `<span class="clearable-field">${input}<button type="button" class="field-clear" data-clear-field aria-label="Limpiar ${esc(etiqueta)}" title="Limpiar campo" ${valor ? '' : 'hidden'}>×</button></span>`;
}

function listNotice(message) {
  let notice = document.getElementById('listEditNotice');
  if (!notice) {
    if (!message) return;
    notice = document.createElement('div');
    notice.id = 'listEditNotice';
    notice.className = 'notice';
    notice.setAttribute('role', 'status');
    zonaAvisos().append(notice);
  }
  const editandoFecha = [...listDrafts.values()].some(input => listDates.has(input.dataset.listField));
  notice.hidden = !message || editandoFecha;
  if (notice.hidden) { notice.replaceChildren(); return; }
  const texto = document.createElement('span');
  texto.textContent = message;
  const cerrar = document.createElement('button');
  cerrar.type = 'button';
  cerrar.className = 'notice-dismiss';
  cerrar.setAttribute('aria-label', 'Cerrar aviso');
  cerrar.textContent = '×';
  cerrar.addEventListener('click', () => listNotice(''));
  notice.replaceChildren(texto, cerrar);
}
function actualizarEdadListado(input, person) {
  if (!person) return;
  const row = input.closest('tr');
  const referencia = finMes(mesListado);
  const menor = !person.titular && menorDeEdad(person, referencia);
  row.querySelector('.age-cell').innerHTML = edadListado({ id: input.dataset.familyId }, person, referencia, historialListado());
  const nombre = row.querySelector('[data-list-field="nombre"]');
  if (nombre) {
    nombre.placeholder = menor ? 'MENOR' : '';
    nombre.previousElementSibling.textContent = nombre.value || (menor ? 'MENOR' : '—');
  }
  const requisitoDocumento = row.querySelector('[data-document-requirement]');
  if (requisitoDocumento) requisitoDocumento.textContent = menor ? '(opcional)' : '(obligatorio)';
  const nota = row.querySelector('[data-record-person-note]');
  if (nota && !person.titular) nota.textContent = menor
    ? 'Menor: indica la fecha de nacimiento o confirma el tramo. Nombre, apellidos y documento opcionales.'
    : 'Adulto: indica nombre, apellidos, documento y fecha de nacimiento o tramo de edad.';
}

function previsualizarEdadListado(input) {
  const family = familias.find(f => f.id === input.dataset.familyId);
  const original = family?.personas.find(p => p.id === input.dataset.personId);
  if (!original) return;
  let person = original;
  const fecha = parseTypedDate(input.value.trim());
  if (fecha) {
    try {
      person = editarPersona(family, original.id, 'nacimiento', fecha).personas.find(p => p.id === original.id);
    } catch { /* Una fecha inválida conserva la condición guardada. */ }
  }
  actualizarEdadListado(input, person);
}

async function guardarCelda(input) {
  if (!listDrafts.has(listKey(input))) return;
  const f = familias.find(f => f.id === input.dataset.familyId);
  const campo = input.dataset.listField;
  let guardando = false;
  try {
    let valor = input.value.trim();
    if (listDates.has(campo) && valor) {
      valor = parseTypedDate(valor);
      if (!valor) throw new Error('Escribe una fecha válida como 15/06/1967.');
    }
    const copia = editarPersona(f, input.dataset.personId, campo, valor, new Date(), mesTrabajo);
    const next = familias.map(family => family.id === copia.id ? copia : family);
    input.disabled = true;
    guardando = true;
    setSaveState('Guardando el dato…', 'saving');
    await saveDB(next);
    familias = next;
    historialCeldas.registrar(f, copia, { mes: mesTrabajo, personaId: input.dataset.personId, campo });
    actualizarBotonesHistorial();
    listDrafts.delete(listKey(input));
    delete input.dataset.fieldError;
    input.removeAttribute('aria-invalid');
    input.setCustomValidity('');
    input.closest('td').classList.remove('cell-invalid');
    input.value = listDates.has(campo) ? displayDate(valor) : valor;
    input.closest('td').querySelector('.cell-print').textContent = input.value || '—';
    // Actualizar las fechas comunes sin reconstruir la tabla ni mover el foco.
    if (campo === 'derivacion' || campo === 'vigencia') {
      app.querySelectorAll('[data-list-field]').forEach(other => {
        if (other.dataset.familyId === copia.id && other.dataset.listField === campo && !listDrafts.has(listKey(other))) {
          other.value = displayDate(valor);
          other.previousElementSibling.textContent = other.value || '—';
        }
      });
    }
    if (campo === 'nacimiento') actualizarEdadListado(input, copia.personas.find(p => p.id === input.dataset.personId));
    if (edicionReparto && campo === 'documento') {
      const titular = copia.personas.find(p => p.titular);
      if (titular?.id === input.dataset.personId) {
        const contenedor = app.querySelector(fichaAbierta ? '[data-distribution-number]'
          : `[data-row-person="${CSS.escape(titular.id)}"] [data-distribution-number]`);
        if (contenedor) contenedor.innerHTML = controlNumeroReparto(copia, titular, numeroDeReparto(titular));
        const documento = app.querySelector('[data-record-holder-document]');
        if (documento) documento.textContent = titular.documento || 'Sin documento';
      }
    }
    const referenciaEdad = finMes(mesListado);
    const pendientesDatos = datosPendientesFamilia(copia, new Date(), { referenciaEdad });
    app.querySelectorAll('[data-row-family]').forEach(row => {
      if (row.dataset.rowFamily !== copia.id) return;
      const rowPerson = copia.personas.find(person => person.id === row.dataset.rowPerson);
      const [cl, tx] = rowPerson?.titular ? estadoListado(copia) : ['', ''];
      const statusCell = row.querySelector('[data-person-status]');
      if (statusCell) {
        statusCell.innerHTML = tx ? `<span class="badge ${cl}" title="${esc(descripcionEstado(copia))}">${tx}</span>` : '';
        if (statusCell.classList.contains('record-person-status')) statusCell.hidden = !tx;
      }
      row.querySelectorAll('[data-list-field]').forEach(field => {
        const person = copia.personas.find(p => p.id === field.dataset.personId);
        const value = field.dataset.listField === 'vigencia' ? vigenciaAplicada(person) : person?.[field.dataset.listField];
        if (field.dataset.listField === 'vigencia' && !listDrafts.has(listKey(field))) {
          field.value = displayDate(value);
          field.previousElementSibling.textContent = displayDate(value) || '—';
        }
        if (field.dataset.listField === 'vigencia') field.closest('td').querySelector('.validity-days').outerHTML = diasVigencia(value, new Date(), copia.deAlta === false);
        if (field.dataset.listField === 'vigencia') field.closest('td').classList.toggle('cell-current', Boolean(copia.deAlta !== false && value && !caducada(value)));
        const pendiente = pendientesDatos.some(item => item.persona.id === person?.id && item.campos.includes(field.dataset.listField))
          || (copia.deAlta !== false && person?.titular && field.dataset.listField === 'proximaCita' && !vigenciaFueraDePlazo(person) && ((!person.proximaCita && caducada(vigenciaAplicada(person))) || (person.proximaCita && person.proximaCita < todayISO())))
          || (field.dataset.listField === 'documento' && !person?.titular && person && !menorDeEdad(person, referenciaEdad) && !String(value ?? '').trim());
        field.closest('td').classList.toggle('cell-missing', pendiente);
        field.setAttribute('aria-label', `${listLabels[field.dataset.listField]}, familia ${copia.numero}, ${person?.nombre || 'persona'}${pendiente ? ', dato pendiente' : ''}`);
        const mensaje = erroresFamilia(copia, new Date(), { referenciaEdad }).find(error => copia.personas[error.indice]?.id === person?.id && error.campo === field.dataset.listField)?.mensaje || '';
        const proximaAVencer = field.dataset.listField === 'vigencia' && field.closest('.family-record') && copia.deAlta !== false && vigenciaProxima(person, new Date());
        field.closest('td').classList.toggle('cell-upcoming', Boolean(proximaAVencer));
        const aviso = mensaje || (pendiente ? 'Dato pendiente de completar' : proximaAVencer ? 'La vigencia vence en los próximos 30 días. Prepara y actualiza la renovación.' : '');
        const avisoFicha = field.closest('td').querySelector('[data-field-message]');
        if (avisoFicha && !listDrafts.has(listKey(field))) { avisoFicha.textContent = aviso; avisoFicha.hidden = !aviso; }
        if (aviso) { field.title = aviso; field.closest('td').title = aviso; }
        else { field.removeAttribute('title'); field.closest('td').removeAttribute('title'); }
        field.closest('td').classList.toggle('cell-expired', Boolean(copia.deAlta !== false && (field.dataset.listField === 'vigencia' ? caducada(value) : field.dataset.listField === 'proximaCita' && citaVencida(person))));
      });
    });
    actualizarFiltrosRapidos();
    const contadorFamilia = app.querySelector(`[data-family-member-count="${CSS.escape(copia.id)}"]`);
    const miembros = miembrosContabilizados(copia);
    if (contadorFamilia) {
      contadorFamilia.textContent = miembros;
      contadorFamilia.setAttribute('aria-label', `${miembros} miembros en la familia ${copia.numero}`);
    }
    const cabeceraFicha = app.querySelector(`[data-record-family="${CSS.escape(copia.id)}"]`);
    if (cabeceraFicha) {
      const titular = copia.personas.find(p => p.titular) ?? copia.personas[0];
      const persona = copia.personas.find(p => p.id === input.dataset.personId);
      cabeceraFicha.querySelector('[data-record-holder]').textContent = [titular?.nombre, titular?.apellidos].filter(Boolean).join(' ') || 'Titular sin nombre';
      actualizarEstadoDerivacion(cabeceraFicha, copia, new Date(), { referenciaEdad });
      actualizarResumenPersona(cabeceraFicha, copia, persona, referenciaEdad, pendientesDatos.find(item => item.persona.id === persona.id)?.campos ?? []);
      if (campo === 'nombre' || campo === 'apellidos') actualizarContactosDeMiembro(cabeceraFicha, copia, persona);
      cabeceraFicha.querySelector('[data-record-members]').textContent = `${miembros} ${miembros === 1 ? 'miembro' : 'miembros'}`;
    }
    listNotice(listDrafts.size ? 'Hay otras casillas pendientes de corregir o guardar.' : '');
    setSaveState(listDrafts.size ? 'Hay datos pendientes en el listado.' : 'Dato guardado en este ordenador.', listDrafts.size ? 'pending' : 'saved');
    renderPendingActions();
    renderDuplicateAlert();
  } catch (error) {
    input.dataset.fieldError = error.message;
    actualizarAvisoCampo(input);
    input.setAttribute('aria-invalid', 'true');
    input.setCustomValidity(error.message);
    abrirEditorFicha(input);
    if (listDates.has(campo)) {
      input.closest('td')?.classList.add('cell-invalid');
      input.title = error.message;
      input.closest('td').title = error.message;
    }
    listNotice(`${listLabels[campo]}: ${error.message} Corrige la casilla o pulsa Escape para recuperar el dato anterior.`);
    setSaveState(error.message, guardando ? 'error' : 'pending');
  } finally { input.disabled = false; }
}
function recuperarCelda(input) {
  const person = familias.find(f => f.id === input.dataset.familyId)?.personas.find(p => p.id === input.dataset.personId);
  const campo = input.dataset.listField;
  input.value = listDates.has(campo) ? displayDate(person[campo]) : person[campo] ?? '';
  listDrafts.delete(listKey(input));
  delete input.dataset.fieldError;
  input.removeAttribute('aria-invalid');
  input.setCustomValidity('');
  input.closest('td')?.classList.remove('cell-invalid');
  input.closest('td')?.removeAttribute('title');
  input.removeAttribute('title');
  actualizarAvisoCampo(input);
  listNotice(listDrafts.size ? 'Hay otras casillas pendientes de corregir o guardar.' : '');
  setSaveState(listDrafts.size ? 'Hay datos pendientes en el listado.' : 'Dato anterior recuperado.', listDrafts.size ? 'pending' : 'saved');
  renderDuplicateAlert();
}
function actualizarBotonesHistorial() {
  for (const [accion, pila] of [['undoListEdit', historialCeldas.atras], ['redoListEdit', historialCeldas.adelante]]) {
    const boton = app.querySelector(`[data-action="${accion}"]`);
    if (boton) boton.disabled = guardandoAlta || historialListado() || pila.at(-1)?.mes !== mesTrabajo;
  }
}
async function recuperarEdicionListado(rehacer = false) {
  if (guardandoAlta || vista !== 'listado' || historialListado()) return;
  const bloqueados = [];
  guardandoAlta = true;
  actualizarBotonesHistorial();
  try {
    await listSaving;
    if (listDrafts.size || notasPendientes.size) {
      listNotice('Termina de corregir la casilla o pulsa Escape antes de deshacer otros cambios.');
      return;
    }
    const operacion = historialCeldas.preparar(familias, mesTrabajo, rehacer);
    if (!operacion) return;
    document.querySelectorAll('#app input, #app select, #app textarea, [data-list-month]').forEach(campo => {
      if (!campo.disabled) { bloqueados.push(campo); campo.disabled = true; }
    });
    const tabla = document.getElementById('beneficiaryTable');
    const posicion = { top: tabla.scrollTop, left: tabla.scrollLeft };
    setSaveState(rehacer ? 'Rehaciendo el cambio…' : 'Deshaciendo el cambio…', 'saving');
    await saveDB(operacion.familias, { conservarHistorial: true });
    historialCeldas.confirmar(operacion);
    familiaFichaId = operacion.cambio.familiaId;
    personaFichaId = operacion.cambio.personaId ?? null;
    if (!familias.some(f => f.id === familiaFichaId)) fichaAbierta = false;
    // La recuperación debe ser visible aunque la búsqueda o los filtros la ocultasen.
    if (!fichaAbierta && (operacion.cambio.familia || operacion.cambio.miembros.length)) { familiasCoincidencia = null; busqueda = ''; numeroFamilia = ''; filtroEstado = ''; ocultarBajas = false; }
    renderListado();
    const nuevaTabla = document.getElementById('beneficiaryTable');
    nuevaTabla.scrollTop = posicion.top;
    nuevaTabla.scrollLeft = posicion.left;
    const { familiaId, personaId, campo } = operacion.cambio;
    const campoRestaurado = (campo === 'observaciones' ? app.querySelector(`[data-family-notes][data-note-id="${CSS.escape(operacion.cambio.notaId ?? '')}"][data-note-field="${operacion.cambio.campoNota ?? 'valor'}"]`) ?? app.querySelector('[data-action="addFamilyNote"]') : app.querySelector(`[data-family-id="${CSS.escape(familiaId)}"][data-person-id="${CSS.escape(personaId ?? '')}"][data-list-field="${campo}"]`))
      ?? app.querySelector(`[data-family-id="${CSS.escape(familiaId)}"][data-person-id="${CSS.escape(personaId ?? '')}"]`)
      ?? app.querySelector(`[data-row-family="${CSS.escape(familiaId)}"] [data-action="openFamilyRecord"], [data-directory-family="${CSS.escape(familiaId)}"] .directory-open`);
    abrirEditorFicha(campoRestaurado);
    (campoRestaurado ?? nuevaTabla).focus({ preventScroll: true });
    if (operacion.cambio.familia || operacion.cambio.miembros.length) campoRestaurado?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    setSaveState('Cambios guardados.', 'saved');
    if (operacion.numeroRestaurado !== undefined && operacion.numeroRestaurado !== operacion.cambio.numero) listNotice(`Familia recuperada con el número ${operacion.numeroRestaurado}, porque el ${operacion.cambio.numero} ya está ocupado.`);
  } catch (error) {
    listNotice(`No se pudo ${rehacer ? 'rehacer' : 'deshacer'}: ${error.message}`);
    setSaveState('No se pudo recuperar el cambio.', 'error');
  } finally {
    bloqueados.forEach(campo => { if (campo.isConnected) campo.disabled = false; });
    guardandoAlta = false;
    actualizarBotonesHistorial();
  }
}
async function listoParaSalirListado() {
  await listSaving;
  // También guardar el campo con foco si la acción llega desde el teclado.
  for (const input of listDrafts.values()) await guardarCelda(input);
  for (const input of notasPendientes.values()) await guardarObservaciones(input);
  if (!listDrafts.size && !notasPendientes.size) {
    return true;
  }
  const input = listDrafts.values().next().value ?? notasPendientes.values().next().value;
  input.focus();
  input.reportValidity();
  return false;
}

async function limpiarFilasVacias() {
  const next = familias.map(f => ({ ...f, personas: f.personas.filter(p => p.titular || tieneDatosBeneficiario(p) || String(p.proximaCita ?? '').trim()) }))
    .filter(f => entradasObservaciones(f).length || f.personas.some(p => tieneDatosBeneficiario(p) || ['nombre', 'apellidos', 'documento', 'nacimiento', 'derivacion', 'vigencia', 'proximaCita'].some(campo => String(p[campo] ?? '').trim())) || f.seguimiento?.versiones.some(v => v.personas.some(tieneDatosBeneficiario)));
  const eliminadas = familias.reduce((n, f) => n + f.personas.length, 0) - next.reduce((n, f) => n + f.personas.length, 0);
  if (!eliminadas) return false;
  setSaveState('Retirando filas vacías…', 'saving');
  await saveDB(next);
  familias = next;
  setSaveState('Filas vacías eliminadas. Listado guardado.', 'saved');
  return true;
}

function adaptarHerramientasListado() {
  const tools = app.querySelector('.list-tools-redesigned');
  if (!tools) return;
  const compacto = ventanaBajaListado.matches && typeof HTMLElement.prototype.showPopover === 'function';
  app.toggleAttribute('data-list-compact', compacto);
  for (const panel of tools.querySelectorAll('[data-list-compact-panel]')) {
    const teniaFoco = compacto && !panel.hasAttribute('popover') && panel.contains(document.activeElement);
    panel.toggleAttribute('popover', compacto);
    if (teniaFoco) tools.querySelector(`[popovertarget="${panel.id}"]`).focus({ preventScroll: true });
  }
}

function sincronizarEncabezadoTabla() {
  const tools = app.querySelector('.list-controls');
  const table = document.getElementById('beneficiaryTable');
  if (!tools || !table || typeof ResizeObserver === 'undefined') return;
  stickyToolsObserver?.disconnect();
  const update = () => {
    const { height, bottom } = tools.getBoundingClientRect();
    table.style.setProperty('--sticky-tools-height', `${height}px`);
    tools.style.setProperty('--list-popover-top', `${bottom + 6}px`);
  };
  stickyToolsObserver = new ResizeObserver(update);
  stickyToolsObserver.observe(tools);
  tools.addEventListener('beforetoggle', update, true);
  update();
}

function renderImportar() {
  app.innerHTML = `<section class="card import-page"><div class="page-heading"><div><p class="section-eyebrow">Trimestral</p><h2>Cargar Excel</h2><p>Actualiza las familias con tu listado trimestral.</p></div><button class="secondary" data-action="section" data-view="listado">Volver al listado</button></div>
  <div class="excel-drop-zone" data-excel-drop><span class="drop-icon" aria-hidden="true">${icon("excel")}</span><strong>Elige tu listado trimestral</strong><span id="importFileHelp">Archivo .xlsx de la plantilla del listado.</span><button class="primary" data-action="importExcel" aria-describedby="importFileHelp">Seleccionar Excel</button><span>También puedes arrastrarlo aquí.</span><input id="importExcel" class="hidden" type="file" accept=".xlsx" data-import-excel></div>
  <p class="import-reassurance">Revisarás los cambios antes de confirmar.</p>
  <div class="notice import-warning"><strong>Usa el listado más reciente.</strong> Las familias que falten se darán de baja desde ${esc(nombreMes(mesTrabajo))}. Su historial se conserva.</div>
  <details class="backup-help"><summary>Qué archivo usar y cómo se actualiza</summary><div class="import-help-content"><p>Usa el Excel trimestral que se descarga desde Listado. El Excel de Resumen mensual no sirve para cargar familias.</p><p>Tu archivo original no se modifica. Las bajas anteriores no se reactivan y los números de familias archivadas siguen reservados.</p></div></details>
  ${informeImportacion()}${isTauri() ? `<details class="owner-tools"><summary>Mantenimiento de datos</summary><p>Borra de este ordenador las familias, sus archivos de derivación, los resúmenes y repartos mensuales, el historial de importación y las copias de recuperación.</p><button type="button" class="danger" data-action="resetAllData">Eliminar todos los datos de este ordenador</button></details>` : ''}</section>`;
}

function avisoCambioTrimestre() {
  const bajas = bajasTrimestreAnterior(familias, mesListado);
  if (!bajas.length) return '';
  return `<details class="notice quarter-departures"><summary><strong>${bajas.length} familias de baja han quedado fuera de este listado trimestral</strong> · Ver familias</summary><div class="quarter-departures-panel"><p>Se conservan en el histórico. Puedes consultarlas con «Ver familias archivadas».</p><ul>${bajas.map(f => {
    const version = familiaEnMes(f, mesListado) ?? f;
    const t = version.personas.find(p => p.titular) ?? version.personas[0];
    return `<li><strong>Familia ${esc(version.numero)}</strong> · ${esc([t?.nombre, t?.apellidos].filter(Boolean).join(' ') || 'Titular sin nombre')}${t?.documento ? ` · ${esc(t.documento)}` : ''}</li>`;
  }).join('')}</ul></div></details>`;
}

function memorizarPosicionListado(persona = null) {
  if (fichaAbierta) return;
  const tabla = document.getElementById('beneficiaryTable');
  posicionListado = { top: tabla?.scrollTop ?? 0, left: tabla?.scrollLeft ?? 0, page: window.scrollY, pendientes: app.querySelector('#pendingActions')?.open ?? false, leyenda: app.querySelector('.status-legend')?.open ?? false, persona };
}
function restaurarPosicionListado() {
  if (!posicionListado) return;
  const posicion = posicionListado;
  const pendientes = app.querySelector('#pendingActions');
  const leyenda = app.querySelector('.status-legend');
  if (pendientes) pendientes.open = posicion.pendientes;
  if (leyenda) leyenda.open = posicion.leyenda;
  requestAnimationFrame(() => {
    const tabla = document.getElementById('beneficiaryTable');
    if (!tabla || vista !== 'listado' || fichaAbierta) return;
    if (posicion.persona) (app.querySelector(`[data-directory-person="${CSS.escape(posicion.persona)}"] .directory-open`) ?? app.querySelector(`[data-row-person="${CSS.escape(posicion.persona)}"] [data-action="openFamilyRecord"]`) ?? tabla).focus({ preventScroll: true });
    tabla.scrollTop = posicion.top;
    tabla.scrollLeft = posicion.left;
    window.scrollTo({ top: posicion.page, behavior: 'instant' });
  });
}
async function volverAlDirectorio() {
  await limpiarFilasVacias();
  fichaAbierta = false;
  render();
  restaurarPosicionListado();
}
function renderFicha() {
  const original = familias.find(f => f.id === familiaFichaId);
  if (!original) {
    fichaAbierta = false;
    renderListado();
    restaurarPosicionListado();
    return;
  }
  const version = familiaEnMes(original, mesListado);
  const mismaFicha = app.querySelector('[data-record-family]')?.dataset.recordFamily === original.id;
  const edicionDerivacion = mismaFicha && Boolean(app.querySelector('.record-referral-editor[open]'));
  const abiertos = mismaFicha ? [...app.querySelectorAll('.record-person-entry[open],.record-note-entry[open]')].map(editor => editor.id) : [];
  app.innerHTML = fichaFamilia(version ?? original, mesListado, { soloLectura: historialListado() || !version, sinHistorial: !version, personaSeleccionada: personaFichaId, logo: companyLogo, trimestre: etiquetaTrimestre(), numeroDeReparto: edicionReparto ? numeroDeReparto : null, adjuntosDisponibles: isTauri(), edicionDerivacion });
  restaurarEditoresFicha(abiertos);
  cargarAdjuntosDerivacion(app.querySelector('[data-referral-files]'));
  const guardado = document.getElementById('saveState');
  const indicadorFicha = app.querySelector('[data-record-save-state]');
  if (guardado && indicadorFicha) { indicadorFicha.textContent = guardado.textContent; indicadorFicha.title = guardado.title; indicadorFicha.dataset.status = guardado.dataset.status; }
  aplicarZoomListado(zoomListado);
  actualizarBotonesHistorial();
  renderExcelNotice();
  renderDuplicateAlert();
}
async function cargarIndicadoresAdjuntos(tabla) {
  if (!isTauri() || !familias.length) return;
  try {
    const resumen = await resumirAdjuntosDerivacion(familias.map(familia => familia.id));
    if (!tabla.isConnected) return;
    adjuntosPorFamilia = resumen;
    actualizarIndicadoresFicha(tabla, adjuntosPorFamilia);
  } catch (error) {
    console.warn('No se pudieron consultar los adjuntos del listado.', error);
  }
}

function renderListado() {
  ocultarResumenFicha();
  listNotice('');
  app.dataset.listView = presentacionListado;
  app.dataset.listScreen = fichaAbierta ? 'ficha' : 'listado';
  if (fichaAbierta) { renderFicha(); return; }
  adjuntosPorFamilia = new Map();
  const bajasAnteriores = historialListado() ? [] : bajasTrimestreAnterior(familias, mesListado);
  app.innerHTML = `<section class="card list-print-card" aria-label="Listado de beneficiarios">${herramientasListado({ trimestre: etiquetaTrimestre(), mes: mesListado, numero: numeroLibre(familias), consulta: busqueda || (numeroFamilia ? `#${numeroFamilia.replace(/^#/, '')}` : ''), vista: presentacionListado, ocultarBajas, verArchivadas, soloLectura: historialListado(), bajasAnteriores: bajasAnteriores.length, avisoArchivadas: avisoCambioTrimestre(), edicionReparto })}
  <div class="list-print-heading"><img src="${companyLogo}" alt="Banco de Alimentos de Tenerife"><h2 id="listPrintTitle">Listado de beneficiarios · ${etiquetaTrimestre()}</h2><p id="listPrintFilters"></p></div>
  <div class="table-wrap" id="beneficiaryTable" tabindex="0" aria-label="Tabla de beneficiarios"><table class="list-table-design">${columnasAjustables(columnasListado)}<thead id="listHead"></thead><tbody id="rows"></tbody></table></div>
  <div class="list-bottom-bar"><p id="counter" class="list-counter" role="status"></p><div class="list-edit-history" role="group" aria-label="Historial de edición"><button type="button" class="secondary" data-action="undoListEdit" title="Deshacer último cambio (Ctrl+Z)" disabled>↶ Deshacer</button><button type="button" class="secondary" data-action="redoListEdit" title="Rehacer último cambio (Ctrl+Mayús+Z o Ctrl+Y)" disabled>↷ Rehacer</button></div><div class="list-table-navigation"><button class="secondary table-nav-button" data-action="tableStart" title="Ir al inicio de la tabla">↑ Inicio</button><button class="secondary table-nav-button" data-action="tableEnd" title="Ir al final de la tabla">↓ Final</button></div><div class="list-zoom-controls" role="group" aria-label="Tamaño de la tabla">${presentacionListado === 'tabla' ? '<button type="button" class="secondary" data-reset-column-widths disabled title="Restaurar anchos originales de las columnas">Restablecer anchos</button>' : ''}<button type="button" class="secondary" data-action="resetListZoom" title="Restablecer tamaño al 100 %" aria-label="Restablecer zoom al 100 %"><output id="listZoomValue">${zoomListado}%</output></button><button type="button" class="secondary" data-action="changeListZoom" data-zoom-step="-10" aria-label="Reducir zoom">−</button><input type="range" min="70" max="150" step="10" value="${zoomListado}" data-list-zoom aria-label="Zoom del listado" aria-describedby="listZoomValue"><button type="button" class="secondary" data-action="changeListZoom" data-zoom-step="10" aria-label="Aumentar zoom">+</button></div></div></section>`;
  adaptarHerramientasListado();
  aplicarZoomListado(zoomListado);
  app.querySelector('.list-intro').textContent = presentacionListado === 'ficha'
    ? 'Cada fila muestra al titular de una familia. Puedes buscar por cualquier miembro y abrir su ficha.'
    : 'Edita las casillas; los cambios se guardan al salir.';
  actualizarBotonesHistorial();
  filterTable();
  cargarIndicadoresAdjuntos(document.getElementById('beneficiaryTable'));
  renderPendingActions();
  if (historialListado()) app.querySelectorAll('[data-list-field], [data-list-origin], [data-list-tramo], [data-action="newFamily"], [data-action="addFamilyPerson"], [data-action="deleteFamily"], [data-action="deleteMember"], [data-action="changeListedFamily"]').forEach(el => el.disabled = true);
  renderExcelNotice();
  sincronizarEncabezadoTabla();
  renderDuplicateAlert();
}

function estadoListado(f) {
  return estado(f, new Date(), { referenciaEdad: finMes(mesListado) });
}
function coincideBusquedaPersona(persona, consulta) {
  if (!consulta) return true;
  consulta = consulta.trim().toLowerCase();
  const texto = `${persona.nombre ?? ''} ${persona.apellidos ?? ''} ${persona.documento ?? ''}`.toLowerCase();
  if (texto.includes(consulta)) return true;
  if (consulta !== 'menor' && consulta !== 'menores') return false;
  return menorDeEdad(persona, finMes(mesListado));
}

function situacionListado(f) {
  if (f.seguimiento?.inicio > mesListado) return 'desconocida';
  return f.deAlta === false ? 'baja' : 'alta';
}

const etiquetasSituacionListado = { alta: 'De alta', baja: 'De baja', desconocida: 'Sin historial' };
function coincideBusquedaEstadoFamilia(f, consulta, estadoTexto = estadoListado(f)[1]) {
  return coincideBusquedaEstado(estadoTexto, consulta)
    || coincideBusquedaEstado(etiquetasSituacionListado[situacionListado(f)], consulta);
}

function coincideBusquedaFamilia(f, consulta) {
  return f.personas.some(p => coincideBusquedaPersona(p, consulta)) || coincideBusquedaEstadoFamilia(f, consulta);
}

function coincideEstado(f, idsRevision = null) {
  if (['pending', 'duplicates'].includes(filtroEstado)) return (idsRevision ?? familiasPorRevisarListado(filtroEstado)).has(f.id);
  return coincideFiltro(f, filtroEstado);
}
function actualizarModoBajas() {
  const boton = app.querySelector('.list-visibility-mode');
  if (!boton) return;
  boton.setAttribute('aria-pressed', String(ocultarBajas));
  boton.innerHTML = `${icon(ocultarBajas ? 'eyeOff' : 'eye')}<span>${ocultarBajas ? 'Bajas ocultas' : 'Ocultar familias de baja'}</span>${ocultarBajas ? '<span class="visibility-mode-state">Activo</span>' : ''}`;
  boton.title = `${ocultarBajas ? 'Mostrar de nuevo las familias de baja.' : 'Ocultar las familias de baja mientras este modo esté activo.'} El Excel trimestral conserva las bajas.`;
}
function listadoVacio(hayFiltros) {
  const titulo = !familias.length ? 'Empieza por tu primera familia' : hayFiltros ? 'No hay coincidencias' : 'No hay familias visibles';
  const mensaje = !familias.length ? 'Añade una familia o carga tu listado desde un Excel de la plantilla.'
    : hayFiltros ? `Prueba otra búsqueda o quita los filtros.${ocultarBajas ? ' El modo de ocultar bajas sigue activo.' : ''}`
    : ocultarBajas ? 'El modo de ocultar bajas está activo. Puedes desactivarlo para consultar las familias de baja.'
    : 'Selecciona otro periodo o consulta las familias archivadas.';
  return `<div class="empty-state"><strong>${titulo}</strong><p>${mensaje}</p><div class="actions">${!familias.length ? `<button type="button" class="primary" data-action="newFamily" ${historialListado() ? 'disabled' : ''}>Añadir familia</button><button type="button" class="secondary" data-action="section" data-view="importar">Cargar Excel</button>` : `${hayFiltros ? '<button type="button" class="secondary" data-action="clearListFilters">Quitar filtros</button>' : ''}${ocultarBajas ? '<button type="button" class="secondary" data-action="toggleInactiveMode">Mostrar familias de baja</button>' : ''}`}</div></div>`;
}
function filterTable() {
  ocultarResumenFicha();
  actualizarModoBajas();
  actualizarFiltrosRapidos();
  busqueda = (document.getElementById("search")?.value || "").trim();
  const consulta = analizarBusquedaListado(busqueda);
  const buscarPorReparto = edicionReparto && /^@\d+$/.test(busqueda);
  const repartoBuscado = buscarPorReparto ? numeroRepartoValido(busqueda.slice(1)) : null;
  const q = buscarPorReparto ? '' : consulta.texto.toLowerCase();
  numeroFamilia = consulta.numero;
  const hayFiltros = Boolean(ocultarBajas || verArchivadas || familiasCoincidencia || numeroFamilia || busqueda || filtroEstado);
  app.querySelector('.family-search')?.classList.toggle('filter-active', Boolean(numeroFamilia));
  app.querySelector('.text-search')?.classList.toggle('filter-active', Boolean(busqueda));
  app.querySelector('.list-show-all')?.setAttribute('aria-pressed', String(!hayFiltros));
  const avisoFiltros = app.querySelector('[data-list-filters-active]');
  if (avisoFiltros) avisoFiltros.hidden = !(ocultarBajas || verArchivadas || familiasCoincidencia || filtroEstado);

  if (modoListado === 'personas') {
    const listado = familiasEnListado();
    const soloLectura = historialListado();
    const idsRevision = ['pending', 'duplicates'].includes(filtroEstado) ? familiasPorRevisarListado(filtroEstado, listado) : null;
    const all = listado.flatMap(f => f.personas.map(p => ({ f, p })));
    const visibles = listado.filter(f => (!ocultarBajas || f.deAlta !== false)
      && (!familiasCoincidencia || familiasCoincidencia.has(f.id)) && coincideEstado(f, idsRevision)
      && coincideNumeroFamilia(f.numero, numeroFamilia) && (!q || coincideBusquedaFamilia(f, q))
      && (!buscarPorReparto || numeroDeReparto(f.personas.find(p => p.titular)) === repartoBuscado));
    const grupos = ordenarListado(visibles, (f, col) => {
      const titular = f.personas.find(p => p.titular) ?? f.personas[0];
      if (col === 'numero') return f.numero;
      if (col === 'miembros') return miembrosContabilizados(f);
      if (col === 'numeroReparto') return numeroDeReparto(titular);
      if (col === 'alta') return f.deAlta !== false ? 1 : 0;
      if (col === 'edad') return edadCumplida(titular?.nacimiento, finMes(mesListado)) ?? '';
    if (col === 'vigencia') return vigenciaAplicada(titular);
    if (col === 'serviciosSociales') return titular?.serviciosSociales !== false ? 1 : 0;
      if (col === 'estado') return estadoListado(f)[1];
      return titular?.[col];
    });
    if (presentacionListado === 'ficha') {
      const contenedor = document.getElementById('beneficiaryTable');
      contenedor.classList.add('person-directory-wrap');
      contenedor.setAttribute('aria-label', 'Listado de familias por titular de la derivación. Abre una familia para consultar sus miembros.');
      contenedor.innerHTML = grupos.length ? directorioPersonas(grupos, mesListado, { coincide: p => Boolean(q && coincideBusquedaPersona(p, q)), orden: ordenListado[modoListado], numeroDeReparto: edicionReparto ? numeroDeReparto : null, soloLectura })
        : listadoVacio(hayFiltros);
      actualizarIndicadoresFicha(contenedor, adjuntosPorFamilia);
      document.getElementById('counter').textContent = `Mostrando ${grupos.length} de ${listado.length} familias visibles · ${grupos.reduce((n, f) => n + f.personas.length, 0)} personas en los resultados`;
      actualizarMarcasDuplicadas();
      return;
    }
    const list = grupos.flatMap((f, grupo) => [...f.personas].sort((a, b) => Number(Boolean(b.titular)) - Number(Boolean(a.titular))).map(p => ({ f, p, grupo })));
    document.getElementById('listHead').innerHTML = encabezadosListado(columnasListado);
    const referenciaEdad = finMes(mesListado);
    document.getElementById('rows').innerHTML = list.map(({ f, p, grupo }, index) => {
      const primero = index === 0 || list[index - 1].f.id !== f.id;
      const ultimo = index === list.length - 1 || list[index + 1].f.id !== f.id;
      const pendientes = datosPendientesFamilia(f, new Date(), { referenciaEdad }).find(item => item.persona.id === p.id)?.campos ?? [];
      const situacion = situacionListado(f);
      const cambiarSituacion = situacion === 'desconocida'
        ? '<span class="table-validity-unknown">Sin historial</span>'
        : `<button type="button" class="secondary family-active-button" data-action="changeListedFamily" data-id="${esc(f.id)}" data-next-active="${f.deAlta === false}" aria-label="${f.deAlta === false ? 'Dar de alta' : 'Dar de baja'} a la familia ${f.numero} desde ${esc(nombreMes(mesListado))}" title="${f.deAlta === false ? 'Dar de alta' : 'Dar de baja'} desde ${esc(nombreMes(mesListado))}">${icon('switch')}</button>`;
      const celda = campo => listCell(f, p, campo, pendientes, {
        referenciaEdad,
        accionesVigencia: campo === 'vigencia' && p.titular
          ? `<div class="table-validity-actions" data-family-status="${situacion}">${cambiarSituacion}</div>` : '',
      });
      const [cl, tx] = p.titular ? estadoListado(f) : ['', ''];
      const match = buscarPorReparto ? p.titular : q && (coincideBusquedaPersona(p, q) || (p.titular && coincideBusquedaEstadoFamilia(f, q, tx)));
      const numeroCelda = !edicionReparto ? '' : p.titular
        ? `<td class="distribution-number-cell" data-list-col="numeroReparto" data-distribution-number>${controlNumeroReparto(f, p, numeroDeReparto(p), historialListado())}</td>`
        : '<td data-list-col="numeroReparto" aria-hidden="true"></td>';
      const acciones = primero
        ? `<button type="button" class="secondary family-more-actions" data-action="openFamilyActions" data-id="${esc(f.id)}" title="Más acciones de la familia ${f.numero}" aria-label="Más acciones de la familia ${f.numero}">${icon('more')}</button>`
        : '';
      const eliminar = !p.titular
        ? `<button type="button" class="danger" data-action="deleteMember" data-id="${esc(f.id)}" data-person-id="${esc(p.id)}" aria-label="Borrar miembro de la familia ${f.numero}" title="Borrar esta persona">${icon('trash')}</button>`
        : '';
      return `<tr data-row-family="${esc(f.id)}" data-row-person="${esc(p.id)}" class="family-group ${grupo % 2 ? 'group-tinted' : ''} ${primero ? 'family-start' : ''} ${ultimo ? 'family-end' : ''} ${p.titular ? 'titular-row' : ''} ${match ? 'search-match' : ''}">
        ${primero ? `<td class="family-group-number ${f.personas.length === 1 ? 'family-single' : ''}" data-list-col="numero" rowspan="${f.personas.length}"><div class="family-cell-layout"><div class="family-cell-info"><span class="family-number">#${f.numero}</span>${botonFichaFamilia(f, p, { soloLectura, sinHistorial: situacion === 'desconocida' })}</div></div></td>
        <td class="family-group-members" data-list-col="miembros" rowspan="${f.personas.length}"><span data-family-member-count="${esc(f.id)}" aria-label="${miembrosContabilizados(f)} miembros en la familia ${f.numero}">${miembrosContabilizados(f)}</span></td>` : ''}
        <td class="list-actions-column"><div class="list-row-actions" role="group" aria-label="Acciones de ${p.titular ? 'la persona titular' : 'este miembro'} de la familia ${f.numero}">${acciones}${eliminar}</div></td>
        ${celda('nombre')}${celda('apellidos')}${celda('documento')}${numeroCelda}${celda('nacimiento')}
        <td class="age-cell" data-list-col="edad">${edadListado(f, p, referenciaEdad, soloLectura)}</td>
        ${celda('derivacion')}${celdaOrigen(f, p)}${celda('vigencia')}${celda('proximaCita')}
        <td data-list-col="estado" data-person-status>${tx ? `<span class="badge ${cl}" title="${esc(p.titular || f.deAlta === false ? descripcionEstado(f) : 'Completa los datos resaltados de esta persona.')}">${tx}</span>` : ''}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="${columnasListado.length}" class="empty">${listadoVacio(hayFiltros)}</td></tr>`;
    actualizarIndicadoresFicha(app, adjuntosPorFamilia);
    aplicarAnchosListado();
    if (historialListado()) app.querySelectorAll('[data-list-field], [data-list-origin], [data-list-tramo], [data-action="addFamilyPerson"], [data-action="deleteFamily"], [data-action="deleteMember"], [data-action="changeListedFamily"]').forEach(el => el.disabled = true);
    actualizarMarcasDuplicadas();
    document.getElementById('counter').textContent = `Mostrando ${grupos.length} de ${listado.length} familias visibles · ${list.length} de ${all.length} personas`;
    return;
  }

}
async function iniciarAlta(familiaId = null, cantidadMiembros = 1) {
  if (guardandoAlta) return;
  if (!fichaAbierta && presentacionListado === 'ficha') memorizarPosicionListado();
  const tablaAnterior = document.getElementById('beneficiaryTable');
  const botonAnterior = familiaId ? [...app.querySelectorAll('[data-action="addFamilyPerson"]')].find(button => button.dataset.id === familiaId) : null;
  const filaAnterior = botonAnterior?.closest('[data-row-family]');
  const posicion = botonAnterior ? { top: filaAnterior?.getBoundingClientRect().top ?? botonAnterior.getBoundingClientRect().top, scrollTop: tablaAnterior.scrollTop, scrollLeft: tablaAnterior.scrollLeft, page: window.scrollY, pendientes: app.querySelector('#pendingActions')?.open, leyenda: app.querySelector('.status-legend')?.open } : null;
  guardandoAlta = true;
  app.querySelectorAll('[data-action="newFamily"], [data-action="addFamilyPerson"]').forEach(button => button.disabled = true);
  app.querySelectorAll('[data-list-field]').forEach(input => input.disabled = true);
  try {
    const f = familiaId ? familias.find(f => f.id === familiaId) : familia(numeroLibre(familias));
    if (!f) throw new Error('No se encontró la familia.');
    const anterior = familiaId ? structuredClone(f) : null;
    const nueva = familiaId ? persona() : f.personas[0];
    let next = incorporarAlta(familias, { id: f.id, familiaId, persona: nueva }, new Date(), { permitirIncompletos: true });
    if (!familiaId) {
      for (let i = 1; i < cantidadMiembros; i++) {
        next = incorporarAlta(next, { familiaId: f.id, persona: persona() }, new Date(), { permitirIncompletos: true });
      }
    }
    setSaveState('Creando la fila…', 'saving');
    await saveDB(next, { conservarHistorial: true });
    familias = next;
    historialCeldas.registrar(anterior, next.find(family => family.id === f.id), { mes: mesTrabajo, personaId: nueva.id });
    familiaFichaId = f.id;
    personaFichaId = nueva.id;
    if (presentacionListado === 'ficha') fichaAbierta = true;
    if (!familiaId) { familiasCoincidencia = null; busqueda = ''; numeroFamilia = ''; filtroEstado = ''; }
    else if (!coincideEstado(next.find(family => family.id === familiaId))) filtroEstado = '';
    modoListado = 'personas'; vista = 'listado';
    setSaveState(presentacionListado === 'ficha' ? 'Persona creada y guardada. Completa sus datos en la ficha.' : 'Fila creada y guardada. Completa sus datos directamente en la tabla.', 'saved');
    render();
    if (posicion && !fichaAbierta) {
      app.querySelector('#pendingActions').open = posicion.pendientes;
      app.querySelector('.status-legend').open = posicion.leyenda;
    }
    listNotice('Las filas vacías no cuentan. Se eliminan al salir del listado o al generar el Excel; mientras editas puedes añadir varios miembros.');
    const mantenerPosicion = () => {
      if (!posicion || fichaAbierta) return;
      const tabla = document.getElementById('beneficiaryTable');
      const fila = app.querySelector(`[data-row-family="${CSS.escape(familiaId)}"]`);
      if (!tabla || !fila) return;
      tabla.scrollTop = posicion.scrollTop;
      tabla.scrollLeft = posicion.scrollLeft;
      window.scrollTo({ top: posicion.page, behavior: 'instant' });
      tabla.scrollTop += fila.getBoundingClientRect().top - posicion.top;
    };
    mantenerPosicion();
    requestAnimationFrame(() => {
      mantenerPosicion();
      const input = [...app.querySelectorAll('[data-list-field="nombre"]')].find(field => field.dataset.personId === nueva.id);
      if (posicion && !fichaAbierta) {
        return;
      }
      abrirEditorFicha(input);
      input?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      input?.focus({ preventScroll: true });
    });
  } catch (error) {
    listNotice(`No se pudo crear la fila: ${error.message}`);
    setSaveState('No se pudo guardar la fila nueva. Vuelve a intentarlo.', 'error');
  } finally {
    guardandoAlta = false;
    app.querySelectorAll('[data-action="newFamily"], [data-action="addFamilyPerson"]').forEach(button => button.disabled = false);
    app.querySelectorAll('[data-list-field]').forEach(input => input.disabled = false);
    actualizarBotonesHistorial();
  }
}
async function newFamily() {
  const respuesta = await prompt('¿Cuántas personas tiene la familia, incluido el titular?', '1');
  if (respuesta === null) return;
  const cantidad = Number(respuesta.trim());
  if (!/^\d+$/.test(respuesta.trim()) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 995) {
    alert('Introduce un número entero de personas entre 1 y 995, incluido el titular.');
    return;
  }
  await iniciarAlta(null, cantidad);
}
async function back(target) {
  const isNewFamily = editando && !familias.some(f => f.id === editando.id);
  const titular = editando?.personas.find(person => person.titular);
  const titularVacio = titular && ["nombre", "apellidos", "documento", "nacimiento", "derivacion", "vigencia", "proximaCita"].every(key => !String(titular[key] ?? "").trim());
  if (target?.dataset.action === "back" && isNewFamily && editando.personas.length === 1 && titularVacio && !dateDrafts.size) {
    dateDrafts.clear();
    editando = null;
    vista = "listado";
    setSaveState("Borrador vacío descartado.", "saved");
    render();
    return;
  }
  if (!validarFormulario()) return;
  await changed();
  dateDrafts.clear();
  editando = null;
  vista = "listado";
  render();
}
function revisarLimpiezaTrimestral() {
  if (historialListado()) return;
  const mes = mesListado;
  const originales = { ...mensuales, [mensual.mes]: structuredClone(mensual) };
  const plan = prepararLimpiezaTrimestral(familias, originales, mes);
  if (!plan.bajas.length) return;
  const focoAnterior = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'quarter-cleanup-dialog';
  dialog.setAttribute('aria-labelledby', 'quarterCleanupTitle');
  dialog.innerHTML = `<h2 id="quarterCleanupTitle">Eliminar bajas del trimestre anterior</h2><p>Revisa las <strong>${plan.bajas.length} familias</strong> que se eliminarán. Siguen de baja y ya no pertenecen al trimestre actual.</p><ul class="quarter-cleanup-families">${plan.bajas.map(f => {
    const version = familiaEnMes(f, mes) ?? f;
    const t = version.personas.find(p => p.titular) ?? version.personas[0];
    return `<li><strong>Familia ${f.numero}</strong> · ${esc([t?.nombre, t?.apellidos].filter(Boolean).join(' ') || 'Titular sin nombre')}</li>`;
  }).join('')}</ul><p class="notice">Se borrarán sus fichas y su histórico familiar, incluida su participación en los resúmenes trimestrales. Sus números quedarán libres. Esta acción no se puede deshacer desde el listado.</p>${plan.mesesConservados.length ? `<p>Las cifras de ${plan.mesesConservados.length} resúmenes mensuales se conservarán como <strong>recuento manual</strong>: ${plan.mesesConservados.map(m => esc(nombreMes(m))).join(', ')}.</p>` : ''}<p role="status" class="quarter-cleanup-status"></p><div class="actions"><button type="button" class="secondary" data-cleanup-cancel>Cancelar</button><button type="button" class="danger" data-cleanup-confirm>Eliminar ${plan.bajas.length} familias</button></div>`;
  const cancelar = dialog.querySelector('[data-cleanup-cancel]');
  const confirmar = dialog.querySelector('[data-cleanup-confirm]');
  const status = dialog.querySelector('[role="status"]');
  let eliminando = false;
  cancelar.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (eliminando) event.preventDefault(); });
  confirmar.addEventListener('click', async () => {
    if (eliminando || guardandoAlta) return;
    // No aplicar una revisión que haya quedado desactualizada.
    const ids = new Set(plan.bajas.map(f => f.id));
    const vigentes = bajasTrimestreAnterior(familias, mes);
    if (mesListado !== mes || historialListado() || vigentes.length !== ids.size || vigentes.some(f => !ids.has(f.id))) {
      status.textContent = 'El listado ha cambiado. Cierra esta revisión y vuelve a abrirla.';
      confirmar.disabled = true;
      return;
    }
    eliminando = guardandoAlta = true;
    cancelar.disabled = confirmar.disabled = true;
    status.textContent = 'Eliminando familias…';
    try {
      // Guardar primero los resúmenes conservados; si falla, no borrar fichas.
      if (plan.mesesConservados.length) await saveMensuales(plan.mensuales);
      try { await guardarListadoDB(plan.familias); }
      catch (error) {
        if (plan.mesesConservados.length) {
          try { await saveMensuales(originales); }
          catch { throw new Error(`No se eliminaron las familias, pero algunos resúmenes pueden haber quedado en recuento manual. ${error.message}`); }
        }
        throw error;
      }
      familias = plan.familias;
      mensuales = plan.mensuales;
      mensual = mensuales[mensual.mes] ?? mensual;
      reparto = mensual.reparto;
      historialCeldas.limpiar();
      familiasCoincidencia = null;
      busqueda = ''; numeroFamilia = ''; filtroEstado = '';
      dialog.close();
      renderListado();
      setSaveState(`${plan.bajas.length} familias de baja eliminadas.`, 'saved');
    } catch (error) {
      status.textContent = `No se pudo completar la eliminación. ${error.message}`;
      cancelar.disabled = confirmar.disabled = false;
    } finally { eliminando = guardandoAlta = false; }
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  cancelar.focus();
}

async function borrarFamiliaListado(id) {
  const eliminada = familias.find(f => f.id === id);
  if (!eliminada) return;
  const titular = eliminada.personas.find(p => p.titular) ?? eliminada.personas[0];
  const nombreTitular = [titular?.nombre, titular?.apellidos].filter(Boolean).join(' ').trim() || 'Titular sin nombre';
  const mensaje = `¿Quieres borrar la familia nº ${eliminada.numero}, cuyo titular es ${nombreTitular}?\n\nSe eliminarán todos sus miembros. Podrás recuperarla con «Deshacer».`;
  const confirmado = isTauri()
    ? await ask(mensaje, { title: 'Borrar familia', kind: 'warning', okLabel: 'Borrar familia', cancelLabel: 'Cancelar' })
    : window.confirm(mensaje);
  if (!confirmado) return;
  const table = document.getElementById('beneficiaryTable');
  const tableTop = table?.scrollTop ?? 0;
  const pageTop = window.scrollY;
  const next = familias.filter(f => f.id !== id);
  setSaveState('Guardando el listado…', 'saving');
  const indiceFamilia = familias.findIndex(f => f.id === id);
  await saveDB(next, { conservarHistorial: true });
  familias = next;
  historialCeldas.registrar(eliminada, null, { mes: mesTrabajo, indiceFamilia });
  if (filtroEstado === 'incomplete' && cuentaFiltro('incomplete') === 0) filtroEstado = '';
  setSaveState(`Familia ${eliminada.numero} borrada. Puedes recuperarla con Deshacer.`, 'saved');
  const desdeFicha = fichaAbierta;
  if (desdeFicha) fichaAbierta = false;
  renderListado();
  if (desdeFicha) { restaurarPosicionListado(); return; }
  requestAnimationFrame(() => {
    const nuevaTabla = document.getElementById('beneficiaryTable');
    if (nuevaTabla) nuevaTabla.scrollTop = Math.min(tableTop, nuevaTabla.scrollHeight - nuevaTabla.clientHeight);
    window.scrollTo({ top: pageTop, behavior: 'instant' });
  });
}
async function borrarMiembroListado(familiaId, personaId) {
  const f = familias.find(item => item.id === familiaId);
  const p = f?.personas.find(item => item.id === personaId);
  if (!p || p.titular) return;
  const tabla = document.getElementById('beneficiaryTable');
  const top = tabla?.scrollTop ?? 0, left = tabla?.scrollLeft ?? 0;
  const copia = eliminarMiembro(f, personaId);
  const next = familias.map(item => item.id === copia.id ? copia : item);
  setSaveState('Guardando el listado…', 'saving');
  await saveDB(next, { conservarHistorial: true });
  familias = next;
  historialCeldas.registrar(f, copia, { mes: mesTrabajo, personaId });
  // No ocultar la familia si el único resultado de la búsqueda era la persona borrada.
  if (!fichaAbierta && busqueda && !coincideBusquedaEstadoFamilia(f, busqueda) && !coincideBusquedaFamilia(copia, busqueda)) busqueda = '';
  // Mantener el filtro mientras haya familias que todavía necesiten revisión.
  if (!fichaAbierta && filtroEstado && !familias.some(family => coincideEstado(family))) filtroEstado = '';
  setSaveState('Persona borrada. Puedes recuperarla con Deshacer.', 'saved');
  render();
  const nuevaTabla = document.getElementById('beneficiaryTable');
  if (nuevaTabla) { nuevaTabla.scrollTop = top; nuevaTabla.scrollLeft = left; }
}

async function addPerson() {
  if (!validarFormulario()) return;
  const titular = editando.personas.find(person => person.titular) ?? editando.personas[0];
  const nueva = persona();
  nueva.derivacion = titular.derivacion;
  nueva.vigencia = titular.vigencia;
  nueva.serviciosSociales = titular.serviciosSociales !== false;
  editando.personas.push(nueva);
  await changed();
  render();
}
async function removePerson(i) { if (editando.personas.length === 1) { alert("Una familia debe tener al menos una persona."); return } const eraTitular = editando.personas[i].titular; editando.personas.splice(i, 1); if (eraTitular) { editando.personas[0].titular = true; editando.personas[0].menor = false; } await changed(); render() }
async function updateTitular(index, checked) {
  if (!checked) {
    app.querySelector(`[data-titular][data-index="${index}"]`).checked = true;
    return;
  }
  const candidata = editando.personas[index];
  if (menorDeEdad(candidata, finMes(mesTrabajo))) {
    renderFormulario();
    alert('La persona titular debe tener 18 años o más. Elige una persona adulta de la familia.');
    return;
  }
  editando.personas.forEach((person, personIndex) => person.titular = personIndex === index);
  editando.personas[index].menor = false;
  await changed();
  renderFormulario();
  const error = errorFormulario();
  if (error) mostrarPendiente(error);
}
async function updatePerson(i, k, v) {
  if (k === 'vigencia' && editando.personas[i].serviciosSociales === false) return;
  const shared = ["derivacion", "vigencia", "serviciosSociales"].includes(k);
  if (shared) {
    const titular = editando.personas.find(person => person.titular) ?? editando.personas[0];
    titular[k] = v;
    editando.personas.forEach(person => {
      person[k] = v;
      if (k === 'serviciosSociales') person.serviciosSocialesConfigurado = true;
    });
    app.querySelectorAll(`[data-shared-date="${k}"]`).forEach(input => input.value = displayDate(v));
  } else {
    editando.personas[i][k] = v;
    if (k === "nacimiento") {
      const edad = edadCumplida(v, todayISO());
      if (edad !== null) editando.personas[i].menor = !editando.personas[i].titular && edad < 18;
    }
  }
  const titularActual = editando.personas.find(person => person.titular);
  app.querySelectorAll('[data-auto-validity]').forEach(input => input.value = displayDate(vigenciaAplicada(titularActual)));
  // Actualizar solo los avisos conserva el foco y la selección del año.
  const card = app.querySelector(`[data-person="${i}"]`);
  if (k === "nacimiento") {
    const person = editando.personas[i];
    const referencia = finMes(mesTrabajo);
    card.querySelector('[data-age]').innerHTML = controlEdad(person, { referencia, atributos: `data-form-tramo data-index="${i}"` });
    const menor = !person.titular && menorDeEdad(person, referencia);
    card.querySelectorAll('input[data-field="nombre"], input[data-field="apellidos"], input[data-field="documento"]').forEach(input => {
      input.required = person.titular || !menor;
      input.setCustomValidity("");
    });
  }
  if (k === "vigencia") {
    app.querySelectorAll("[data-vigencia-status]").forEach(status => {
      status.hidden = !v;
      status.textContent = v ? (caducada(v) ? "VIGENCIA CADUCADA" : "Vigencia vigente") : "";
      status.classList.toggle("is-expired", Boolean(v && caducada(v)));
      status.classList.toggle("is-current", Boolean(v && !caducada(v)));
    });
  }
  await changed();
  renderDuplicateAlert();
}
function renderFormulario() {
  const f = editando;
  const referencia = finMes(mesTrabajo);
  document.getElementById("app").innerHTML = `
 <div class="card"><div class="form-head"><div><button class="secondary" data-action="back">${icon("back")} Volver al listado</button><h2>Familia ${f.numero}</h2></div><button class="danger" data-action="removeFamily">${icon("trash")} Eliminar familia</button></div>
 <p class="form-intro">Completa los datos de cada persona. La edad y los miembros se calculan automáticamente.</p><details class="form-help"><summary>Fechas y datos compartidos</summary><p>Escribe las fechas como día/mes/año (por ejemplo, 15/06/1967) o abre el calendario. La derivación, el origen y la vigencia son comunes a la familia: se editan en la persona titular.</p></details></div>
 <div class="notice" id="formValidation" role="status" hidden></div>
 <div class="card">${f.personas.map((p, i) => `
 <div class="person" data-person="${i}"><div class="person-head"><div><h3>${p.titular ? "Titular" : `Miembro ${i + 1}`}</h3><label class="titular-toggle"><input type="checkbox" data-titular data-index="${i}" ${p.titular ? "checked" : ""}> Es titular</label></div><button class="danger" data-action="removePerson" data-index="${i}">${icon("trash")} Eliminar persona</button></div>
 ${p.titular ? '<p>La persona titular debe tener 18 años o más.</p>' : ''}
 <div class="grid">
 <div><label>Nombre</label><input value="${esc(p.nombre)}" data-field="nombre" data-index="${i}" ${(p.titular || !menorDeEdad(p, referencia)) ? 'required pattern=".*\\S.*"' : ""}></div>
 <div><label>Apellidos</label><input value="${esc(p.apellidos)}" data-field="apellidos" data-index="${i}" ${(p.titular || !menorDeEdad(p, referencia)) ? 'required pattern=".*\\S.*"' : ""}></div>
 <div><label>Documento${menorDeEdad(p, referencia) && !p.titular ? ' (opcional)' : ' (obligatorio)'}</label><input value="${esc(p.documento)}" data-field="documento" data-index="${i}" ${p.titular || !menorDeEdad(p, referencia) ? 'required' : ""}></div>
 ${dateField(p, i, "nacimiento", "Fecha de nacimiento", `<div data-age>${controlEdad(p, { referencia, atributos: `data-form-tramo data-index="${i}"` })}</div>`)}
 ${p.titular ? dateField(p, i, "derivacion", "Fecha derivación") : sharedDateField(p, "derivacion", "Fecha derivación")}
 ${p.titular ? `<label class="titular-toggle"><input type="checkbox" data-origin data-index="${i}" ${p.serviciosSociales === false ? "checked" : ""}> No procede de Servicios Sociales</label>` : ""}
 ${p.titular ? (p.serviciosSociales === false ? automaticValidityField(p) : dateField(p, i, "vigencia", "Vigencia", `<small data-vigencia-status class="date-status ${p.vigencia ? (caducada(p.vigencia) ? "is-expired" : "is-current") : ""}" ${p.vigencia ? "" : "hidden"}>${p.vigencia ? (caducada(p.vigencia) ? "VIGENCIA CADUCADA" : "Vigencia vigente") : ""}</small>`)) : sharedDateField(p, "vigencia", "Vigencia")}
 ${p.titular ? dateField(p, i, "proximaCita", "Próxima cita", `<small>La cita debe ser de hoy o futura. Puede ser anterior al vencimiento y como máximo 90 días después de la vigencia.</small>`) : ""}
 <div><label>N.º de miembros</label><input value="${f.personas.length}" disabled></div>
 </div></div>`).join("")}
 <div class="actions"><button class="secondary" data-action="addPerson">${icon("add")} Añadir persona</button><button class="primary" data-action="saveFamily">Guardar y volver</button><button class="secondary" data-action="cancelFamily">Descartar cambios pendientes</button></div></div>`;
  const error = errorFormulario();
  if (error) mostrarPendiente(error);
}

async function importExcelFile(event) {
  const file = event.target.files[0];
  try { await importarArchivoExcel(file); }
  finally { event.target.value = ""; }
}
async function importarArchivoExcel(file) {
  if (historialListado()) { alert('Activa «Trabajar en este trimestre» antes de cargar un Excel.'); return; }
  if (!file || importandoExcel) return;
  importandoExcel = true;
  try {
    const imported = await readExcel(file, { mes: mesTrabajo });
    const count = imported.reduce((sum, family) => sum + family.personas.length, 0);
    const issues = imported.issues ?? [];
    const detail = issues.length
      ? `\n\nSe omitirán ${issues.length} fila${issues.length === 1 ? "" : "s"}:\n${issues.slice(0, 12).map(issue => `• Fila ${issue.row}: ${issue.reason}`).join("\n")}${issues.length > 12 ? `\n• Y ${issues.length - 12} más.` : ""}`
      : "";
    if (!await confirm(`Se han encontrado ${imported.length} familias y ${count} beneficiarios válidos.${detail}\n\nSe actualizará el listado. Las familias ausentes quedarán de baja desde ${nombreMes(mesTrabajo)}, conservando el histórico; las bajas anteriores no se reactivarán. ¿Continuar?`)) return;
    normalizeTitulares(imported);
    setSaveState("Importando Excel y guardando…", "saving");
    const incorporadas = incorporarImportacion(familias, imported, mesTrabajo);
    await saveDB(incorporadas);
    familias = incorporadas;
    historialCeldas.limpiar();
    familiasCoincidencia = null;
    ultimoInforme = { archivo: file.name, fecha: new Date().toISOString(), familias: imported.length, personas: count, issues, warnings: imported.warnings ?? [] };
    try { await saveImportReport(ultimoInforme); }
    catch (error) { console.error(error); ultimoInforme.sinPersistir = true; }
    editando = null;
    vista = "listado";
    render();
    setSaveState(`Importación completada: ${imported.length} familias y ${count} personas cargadas; histórico conservado${issues.length ? `; ${issues.length} filas omitidas` : ""}.`, "saved");
  } catch (error) {
    console.error(error);
    alert(`No se pudo importar el Excel. ${error.message}`);
  } finally {
    importandoExcel = false;
  }
}

function reportError(error) {
  console.error(error);
  setSaveState("No se pudo completar la operación.", "error");
  alert(`No se pudo completar la operación. ${detalleErrorExcel(error)}`);
}

const app = document.getElementById("app");
const ocultarResumenFicha = prepararResumenFicha(app);
const ventanaBajaListado = matchMedia('(min-width: 600px) and (max-height: 740px)');
ventanaBajaListado.addEventListener('change', adaptarHerramientasListado);
const aplicarAnchosListado = habilitarAnchosListado(app, () => zoomListado / 100);
document.getElementById('retryMonthlySave').addEventListener('click', async event => {
  const boton = event.currentTarget;
  if (guardadosMensuales) return;
  boton.disabled = true;
  try { await guardarMensual(); }
  catch (error) { console.error('El guardado mensual sigue pendiente.', error); }
  finally { boton.disabled = false; }
});
document.addEventListener('keydown', event => {
  const tecla = event.key.toLowerCase();
  if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)
    || !['z', 'y'].includes(tecla) || vista !== 'listado' || document.querySelector('dialog[open]')) return;
  const editable = event.target.closest('input, textarea, [contenteditable="true"]');
  // Mientras se escribe, el navegador deshace el texto de la propia casilla.
  if (editable && (editable.hasAttribute('data-family-notes') ? notasPendientes.has(claveNota(editable)) : !editable.hasAttribute('data-list-field') || listDrafts.has(listKey(editable)))) return;
  event.preventDefault();
  if (event.repeat) return;
  recuperarEdicionListado(tecla === 'y' || event.shiftKey);
});
function moverCasilla(input, direccion) {
  const campos = [...app.querySelectorAll('[data-list-field]')].filter(field => !field.disabled);
  let destino;
  if (direccion === 'up' || direccion === 'down') {
    const columna = campos.filter(field => field.dataset.listField === input.dataset.listField);
    destino = columna[columna.indexOf(input) + (direccion === 'down' ? 1 : -1)];
  } else {
    destino = campos[campos.indexOf(input) + (direccion === 'next' ? 1 : -1)];
  }
  if (!destino) return false;
  destino.focus({ preventScroll: true });
  destino.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
}
app.addEventListener('keydown', event => {
  const input = event.target;
  if (input.hasAttribute('data-month-count') && !input.disabled && !input.readOnly
    && !event.isComposing && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const fields = [...app.querySelectorAll('[data-month-count]')];
      const destination = fields[fields.indexOf(input) + (event.key === 'ArrowDown' ? 1 : -1)];
      if (destination) {
        destination.focus({ preventScroll: true });
        destination.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      return;
    }
    const current = input.value.trim() === '' ? 0 : Number(input.value);
    const incrementa = event.key === 'ArrowRight';
    const next = Math.max(0, Math.min(9999, current + (incrementa ? 1 : -1)));
    if (Number.isSafeInteger(next)) {
      event.preventDefault();
      input.value = String(next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return;
  }
  if (input.hasAttribute('data-family-notes') && !input.disabled && !event.isComposing && event.key === 'Escape') {
    event.preventDefault();
    const entrada = entradasObservaciones(familias.find(f => f.id === input.dataset.familyId)).find(e => e.id === input.dataset.noteId);
    const campo = input.dataset.noteField;
    if (campo === 'contacto') input.value = [...input.options].find(opcion => opcion.defaultSelected)?.value ?? '';
    else input.value = (campo === 'nombreContacto' ? entrada?.contacto?.nombre : entrada?.[campo]) ?? '';
    notasPendientes.delete(claveNota(input));
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
    listNotice('');
    setSaveState('Observaciones guardadas recuperadas.', 'saved');
    return;
  }
  if (!input.hasAttribute('data-list-field') || input.disabled || event.isComposing) return;
  if (input.readOnly && !['Tab', 'Enter', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    recuperarCelda(input);
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    if (!moverCasilla(input, event.shiftKey ? 'up' : 'down')) input.blur();
    return;
  }
  if (event.key === 'Tab') {
    // En la ficha, Tab también debe alcanzar Menor de edad, ayudas y acciones.
    if (fichaAbierta) return;
    if (moverCasilla(input, event.shiftKey ? 'previous' : 'next')) event.preventDefault();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (!event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault();
    moverCasilla(input, event.key === 'ArrowDown' ? 'down' : 'up');
  }
});
// En el navegador se reciben archivos; Windows entrega rutas a través de Tauri.
function resaltarZonaExcel(activa) {
  app.querySelector('[data-excel-drop]')?.classList.toggle('drag-over', activa);
}
async function recibirExcelSoltado(files) {
  if (files.length !== 1 || !/\.xlsx$/i.test(files[0]?.name ?? '')) {
    alert('Arrastra un solo archivo de Excel .xlsx.');
    return;
  }
  if (!await listoParaSalirListado()) return;
  await importarArchivoExcel(files[0]);
}
if (!isTauri()) {
  document.addEventListener('dragover', event => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    const dentro = vista === 'importar' && Boolean(event.target.closest('[data-excel-drop]'));
    event.dataTransfer.dropEffect = dentro && !importandoExcel ? 'copy' : 'none';
    resaltarZonaExcel(dentro);
  });
  document.addEventListener('dragleave', event => {
    if (!event.relatedTarget || !event.relatedTarget.closest?.('[data-excel-drop]')) resaltarZonaExcel(false);
  });
  document.addEventListener('drop', event => {
    event.preventDefault();
    resaltarZonaExcel(false);
    if (vista !== 'importar' || !event.target.closest('[data-excel-drop]') || importandoExcel) return;
    recibirExcelSoltado([...event.dataTransfer.files]).catch(reportError);
  });
} else {
  getCurrentWebview().onDragDropEvent(async event => {
    const payload = event.payload;
    if (vista !== 'importar' || importandoExcel) { resaltarZonaExcel(false); return; }
    resaltarZonaExcel(payload.type === 'enter' || payload.type === 'over');
    if (payload.type !== 'drop') return;
    const paths = payload.paths;
    if (paths.length !== 1 || !/\.xlsx$/i.test(paths[0])) {
      alert('Arrastra un solo archivo de Excel .xlsx.');
      return;
    }
    try {
      const bytes = await readFile(paths[0]);
      const name = paths[0].split(/[\\/]/).pop();
      await recibirExcelSoltado([new File([bytes], name)]);
    } catch (error) { alert(`No se pudo leer el Excel arrastrado. ${error.message}`); }
  }).catch(error => console.error('No se pudo activar arrastrar y soltar Excel.', error));
}

const versionLabel = document.getElementById("appVersion");
if (versionLabel) versionLabel.textContent = `v${appVersion}${edicionReparto ? ' · Edición Reparto' : ''}`;
const headerLogo = document.querySelector("header .company-logo");
if (headerLogo) headerLogo.title = `Gestor de beneficiarios · versión ${appVersion}`;
const actions = {
  openFamilyActions: target => {
    const f = familias.find(f => f.id === target.dataset.id);
    if (!f) return;
    const devolverFocoTeclado = target.matches(':focus-visible');
    const dialog = document.createElement('dialog');
    dialog.className = 'family-row-actions-dialog';
    dialog.setAttribute('aria-labelledby', 'familyRowActionsTitle');
    dialog.innerHTML = `<h3 id="familyRowActionsTitle">Familia #${f.numero}</h3><button type="button" class="secondary" data-action="addFamilyPerson" data-id="${esc(f.id)}" ${historialListado() ? 'disabled' : ''}>${icon('personAdd')} Añadir miembro</button><button type="button" class="danger" data-action="deleteFamily" data-id="${esc(f.id)}" ${historialListado() ? 'disabled' : ''}>${icon('trash')} Borrar familia</button><button type="button" class="secondary" data-close-family-actions>Cerrar</button>`;
    dialog.addEventListener('click', event => {
      if (event.target.closest('[data-close-family-actions]') || event.target === dialog) { dialog.close(); return; }
      if (!event.target.closest('[data-action]')) return;
      dialog.close();
      handleActionClick({ target: event.target, currentTarget: dialog });
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (!target.isConnected) return;
      if (devolverFocoTeclado) target.focus({ preventScroll: true });
      else target.blur();
    }, { once: true });
    document.body.append(dialog);
    const rect = target.getBoundingClientRect();
    dialog.style.margin = '0';
    dialog.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - 290))}px`;
    dialog.style.top = `${Math.max(12, Math.min(rect.bottom + 6, window.innerHeight - 220))}px`;
    dialog.showModal();
    if (!devolverFocoTeclado) {
      dialog.setAttribute('tabindex', '-1');
      dialog.focus({ preventScroll: true });
    }
  },
  listView: target => {
    if (!['tabla', 'ficha'].includes(target.dataset.mode) || target.dataset.mode === presentacionListado) return;
    presentacionListado = target.dataset.mode;
    try { localStorage.setItem('gestor-beneficiarios-vista-listado', presentacionListado); } catch { /* La preferencia es opcional. */ }
    renderListado();
    app.querySelector(`[data-action="listView"][data-mode="${presentacionListado}"]`)?.focus({ preventScroll: true });
  },
  openFamilyRecord: target => {
    memorizarPosicionListado(target.dataset.personId);
    familiaFichaId = target.dataset.id;
    personaFichaId = target.dataset.personId ?? null;
    fichaAbierta = true;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => {
      const persona = personaFichaId && document.getElementById(`record-person-${personaFichaId}`);
      if (persona?.dataset.selectedPerson === 'true') {
        persona.scrollIntoView({ block: 'center' });
        persona.querySelector('summary')?.focus({ preventScroll: true });
      } else app.querySelector('#familyDetailTitle')?.focus({ preventScroll: true });
    });
  },
  editDistributionNumber: async target => {
    if (!edicionReparto || historialListado()) return;
    const f = familias.find(f => f.id === target.dataset.id);
    const titular = f?.personas.find(p => p.titular);
    if (!documentoReparto(titular?.documento)) return;
    numerosReparto = await cargarNumerosReparto();
    const anterior = numeroDeReparto(titular);
    const aviso = anterior ? '\nPuedes liberar el número anterior con «Desvincular n.º de reparto» en el listado.' : '';
    const numero = await prompt(`N.º de reparto para el documento ${titular.documento}.${aviso}`, anterior ?? '');
    if (numero === null) return;
    numerosReparto = await guardarNumeroReparto(titular.documento, numero, anterior);
    if (vista === 'listado') {
      if (fichaAbierta && familiaFichaId === f.id) {
        const control = app.querySelector('[data-distribution-number]');
        if (control) control.innerHTML = controlNumeroReparto(f, titular, numeroDeReparto(titular));
      } else if (!fichaAbierta) filterTable();
      const nuevoBoton = app.querySelector(`[data-action="editDistributionNumber"][data-id="${CSS.escape(f.id)}"]`);
      (nuevoBoton ?? app.querySelector('[data-search]'))?.focus({ preventScroll: true });
    }
    setSaveState('Número de reparto guardado.', 'saved');
  },
  unlinkDistributionNumber: async () => {
    if (!edicionReparto || historialListado()) return;
    const valor = await prompt('Escribe el n.º de reparto que quieres desvincular.');
    if (valor === null) return;
    const numero = numeroRepartoValido(valor.trim().replace(/^@/, ''));
    if (numero === null) throw new Error('Escribe un número entero mayor que cero.');
    const { porNumero } = await cargarNumerosReparto();
    const documento = porNumero.get(numero);
    if (!documento) throw new Error(`El número ${numero} está libre.`);
    if (!await confirm(`¿Desvincular el n.º de reparto ${numero} del documento ${documento}?\n\nEl número quedará libre para volver a asignarlo.`)) return;
    numerosReparto = await liberarNumeroReparto(numero, documento);
    if (vista === 'listado' && !fichaAbierta) filterTable();
    setSaveState(`Número de reparto ${numero} desvinculado. Ya puedes volver a asignarlo.`, 'saved');
  },
  addFamilyNote: target => modificarCamposObservaciones(target),
  addReferralFile: target => gestionarAdjuntoDerivacion(target, confirm),
  openReferralFile: target => gestionarAdjuntoDerivacion(target, confirm),
  removeReferralFile: target => gestionarAdjuntoDerivacion(target, confirm),
  removeFamilyNote: target => modificarCamposObservaciones(target, true),
  backToDirectory: volverAlDirectorio,
  changeListZoom: target => aplicarZoomListado(zoomListado + Number(target.dataset.zoomStep)),
  resetListZoom: () => aplicarZoomListado(100),
  undoListEdit: () => recuperarEdicionListado(),
  redoListEdit: () => recuperarEdicionListado(true),
  newFamily, back, addPerson,
  saveFamily: () => back(),
  cancelFamily: () => { editando = null; dateDrafts.clear(); vista = "listado"; setSaveState("Cambios pendientes descartados.", "saved"); render(); },
  quickFilter: target => {
    const value = target.dataset.quickFilter;
    filtroEstado = filtroEstado === value ? '' : value;
    filterTable();
    document.getElementById('beneficiaryTable').scrollTop = 0;
  },
  toggleInactiveMode: () => {
    ocultarBajas = !ocultarBajas;
    try { localStorage.setItem('gestor-beneficiarios-ocultar-bajas', String(ocultarBajas)); } catch { /* El modo sigue disponible durante la sesión. */ }
    filterTable();
  },
  clearListFilters: () => {
    familiasCoincidencia = null;
    busqueda = ''; numeroFamilia = ''; filtroEstado = '';
    app.querySelector('#search').value = '';
    ocultarBajas = false; verArchivadas = false;
    app.querySelector('[data-show-archived]').checked = false;
    try { localStorage.setItem('gestor-beneficiarios-ocultar-bajas', 'false'); } catch { /* Preferencia opcional. */ }
    filterTable();
    renderPendingActions();
  },
  resetAllData: async () => {
    if (!isTauri()) return;
    const confirmation = await prompt('Esto borrará todos los datos y las copias de recuperación de este ordenador. Escribe BORRAR para continuar:');
    if (confirmation !== 'BORRAR') return;
    guardandoAlta = true;
    try {
      setSaveState('Borrando todos los datos…', 'saving');
      await resetDB();
      await guardarRevisionesDuplicados(new Set());
      coincidenciasRevisadas = new Set();
      await resetReparto();
      await resetMensuales();
      await saveImportReport(null);
      await borrarNumerosReparto();
      if (edicionReparto) numerosReparto = await cargarNumerosReparto();
      familias = [];
      fichaAbierta = false;
      familiasCoincidencia = null;
      historialCeldas.limpiar();
      mensuales = {};
      mensual = crearMensual(todayISO().slice(0, 7));
      mesListado = mesTrabajo = mensual.mes;
      await guardarSeleccionPeriodos();
      reparto = mensual.reparto;
      mensualPendiente = false;
      familiasConMensualPendiente = false;
      limpiarErrorGuardado('familias');
      limpiarErrorGuardado('mensuales');
      ultimoInforme = null;
      editando = null;
      dateDrafts.clear();
      listDrafts.clear();
      notasPendientes.clear();
      busqueda = ''; numeroFamilia = ''; filtroEstado = '';
      vista = 'listado';
      render();
      await borrarAdjuntosDerivacion();
      setSaveState('Todos los datos de este ordenador se han eliminado.', 'saved');
    } catch (error) {
      console.error(error);
      setSaveState('No se pudieron eliminar todos los datos.', 'error');
      alert(`No se pudieron eliminar todos los datos. ${error.message ?? error}`);
    } finally { guardandoAlta = false; }
  },
  activateWorkingQuarter: async () => {
    if (await seleccionarMesListado(mesListado, true) === false) return;
    familiasCoincidencia = null;
    busqueda = ''; numeroFamilia = ''; filtroEstado = ''; verArchivadas = false;
    render();
    setSaveState(`Trimestre de trabajo activado: ${etiquetaTrimestre()}.`, 'saved');
  },
  nextMonthlyPeriod: () => pasarMesResumen(1),
  previousMonthlyPeriod: () => pasarMesResumen(-1),
  openWorkingQuarter: async () => {
    if (await seleccionarMesListado(mesTrabajo) === false) return;
    vista = ultimaTrimestral = 'listado';
    render();
  },
  reload: () => location.reload(),
  openHomeSection: async target => {
    const filtro = target.dataset.homeFilter;
    const mes = mesTrabajo;
    if (['mensual', 'atenciones', 'reparto'].includes(target.dataset.view)) {
      if (mensualPendiente) await guardarMensual();
      mensual = mensualDeInicio();
      reparto = mensual.reparto;
      busquedaAltas = ''; filtroAltas = ['altas', 'bajas', 'altas-no-incluidas'].includes(filtro) ? filtro : '';
    } else if (['listado', 'resumen'].includes(target.dataset.view)) {
      if (await seleccionarMesListado(mes) === false) return;
      verArchivadas = filtro === 'registradas';
      busqueda = ''; numeroFamilia = ''; filtroEstado = '';
      familiasCoincidencia = null;
      posicionListado = null;
      if (['pending', 'duplicates', 'overdue', 'pastAppointment', 'upcomingAppointment', 'incomplete', 'upcoming', 'altas-no-incluidas'].includes(filtro)) filtroEstado = filtro;
    }
    await actions.section(target);
    if (filtro === 'nueva') await newFamily();
  },
  section: async target => {
    const siguiente = target.dataset.view;
    if (siguiente === vista) {
      if (siguiente === 'listado' && fichaAbierta) await volverAlDirectorio();
      return;
    }
    if (vista === 'listado') {
      memorizarPosicionListado();
      await limpiarFilasVacias();
      fichaAbierta = false;
    }
    vista = siguiente;
    if (['listado', 'resumen', 'importar'].includes(vista)) ultimaTrimestral = vista;
    if (['mensual', 'atenciones', 'reparto'].includes(vista)) ultimaMensual = vista;
    avisoExcel = '';
    render();
    if (vista === 'listado' && posicionListado) {
      restaurarPosicionListado();
    } else window.scrollTo({ top: 0, behavior: 'instant' });
  },
  sortColumn: target => { const orden = ordenListado[modoListado]; orden.direccion = orden.columna === target.dataset.column ? -orden.direccion : 1; orden.columna = target.dataset.column; filterTable(); },
  useActiveFamilies: async () => {
    const mensaje = mensual.cerrado
      ? `¿Actualizar las cifras guardadas de ${nombreMes(mensual.mes)} con las fichas actuales? El resumen puede cambiar. Si ya lo enviaste, comprueba si debes enviar la corrección.`
      : 'El mensual contará automáticamente las familias de alta y con vigencia válida al cierre del mes. Se conservará una copia de las cifras actuales. ¿Usar el recuento automático en este mes?';
    if (!await confirm(mensaje)) return;
    const anterior = mensual;
    const guardadoAnterior = mensuales[mensual.mes];
    const base = { ...mensual, cerrado: false };
    if (anterior.cerrado) base.recuentoAnterior = { tamanos: [...anterior.tamanos], edades: [...anterior.edades], desdeAtenciones: Boolean(anterior.recuentoDesdeAtenciones) };
    mensual = activarAltas(base, familias);
    try {
      await guardarMensual();
      render();
      if (vista === 'mensual') app.querySelector('.count-settings > summary')?.focus({ preventScroll: true });
    }
    catch (error) {
      mensual = anterior;
      if (guardadoAnterior) mensuales[anterior.mes] = guardadoAnterior;
      else delete mensuales[anterior.mes];
      mensualPendiente = false;
      render(); throw error;
    }
  },
  restorePreviousCounts: async () => {
    if (!mensual.recuentoAnterior) return;
    const copia = mensual.recuentoAnterior;
    mensual = { ...mensual, recuentoDesdeAltas: false, recuentoDesdeAtenciones: copia.desdeAtenciones, tamanos: [...copia.tamanos], edades: [...copia.edades] };
    delete mensual.recuentoAnterior;
    await guardarMensual(); render();
  },
  openExcludedActiveListing: async () => {
    if (vista === 'atenciones' && filtroAltas !== 'altas-no-incluidas') return;
    if (!mensual.recuentoDesdeAltas && !mensual.recuentoDesdeAtenciones) return;
    const automatico = mensual.recuentoDesdeAltas && !mensual.cerrado;
    const ids = automatico ? null : new Set(filasAltasMensuales(mensual, familias).filter(esAltaNoIncluida).map(f => f.familia.id));
    if (await seleccionarMesListado(mensual.mes) === false) return;
    mostrarListadoRevision({ filtro: automatico ? 'altas-no-incluidas' : '', ids });
  },
  filterActiveFamilies: target => {
    busquedaAltas = '';
    filtroAltas = target.dataset.filter;
    renderAltas();
    app.querySelector('[data-active-filter]')?.focus({ preventScroll: true });
  },
  reviewExcludedActiveFamilies: () => {
    busquedaAltas = '';
    filtroAltas = 'altas-no-incluidas';
    vista = ultimaMensual = 'atenciones';
    render();
    app.querySelector('[data-active-filter]')?.focus({ preventScroll: true });
  },
  reviewMonthlyFamilies: async () => {
    if (vista === 'inicio') {
      mensual = mensualDeInicio();
      reparto = mensual.reparto;
    }
    const pendientes = familiasRevisionMensual(mensual);
    if (!pendientes.length) return;
    if (await seleccionarMesListado(mensual.mes) === false) return;
    const ids = new Set(familias.filter(f => pendientes.some(a =>
      a.familiaId ? a.familiaId === f.id : a.numero === (familiaEnMes(f, mensual.mes) ?? f).numero
    )).map(f => f.id));
    mostrarListadoRevision({ ids, incluirArchivadas: true });
  },
  activeFamily: async target => {
    if (await seleccionarMesListado(mensual.mes) === false) return;
    const f = familias.find(f => f.id === target.dataset.id);
    if (!f) return;
    verArchivadas = !visibleEnTrimestre(f, mesListado);
    familiasCoincidencia = null;
    numeroFamilia = String((familiaEnMes(f, mesListado) ?? f).numero); busqueda = ''; filtroEstado = '';
    fichaAbierta = false;
    posicionListado = null;
    vista = ultimaTrimestral = 'listado';
    if (presentacionListado === 'ficha') {
      actions.openFamilyRecord({ dataset: { id: f.id } });
    } else {
      render();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  },
  changeActiveFamily: cambiarSituacionDesdeAltas,
  activeView: target => {
    if (!['tabla', 'cuadricula'].includes(target.dataset.mode) || modoAltas === target.dataset.mode) return;
    const resultados = app.querySelector('.active-family-results');
    if (!resultados) return;
    modoAltas = target.dataset.mode;
    try { localStorage.setItem('gestor-beneficiarios-vista-altas', modoAltas); } catch { /* Sigue funcionando durante esta sesión. */ }
    renderAltas(resultados);
    resultados.scrollTo(0, 0);
    const pagina = resultados.closest('.attendance-page');
    pagina.dataset.activeView = modoAltas === 'cuadricula' ? 'cuadricula' : 'lista';
    for (const boton of pagina.querySelectorAll('[data-action="activeView"]')) {
      const activo = boton.dataset.mode === modoAltas;
      boton.setAttribute('aria-pressed', String(activo));
      if (activo) boton.focus({ preventScroll: true });
    }
  },
  changeListedFamily: async target => {
    if (historialListado()) return;
    const id = target.dataset.id, mes = mesListado;
    const alta = target.dataset.nextActive === 'true';
    const actual = familias.find(f => f.id === id);
    if (!actual || mes < (actual.seguimiento?.inicio ?? mes)) return;
    const table = document.getElementById('beneficiaryTable');
    const posicion = { top: table.scrollTop, left: table.scrollLeft };
    const devolverFoco = document.activeElement === target;
    target.disabled = true;
    guardandoAlta = true;
    try {
      const next = familias.map(f => f.id === id ? cambiarAlta(f, mes, alta) : f);
      await saveDB(next);
      familias = next;
      renderListado();
      const nuevaTabla = document.getElementById('beneficiaryTable');
      nuevaTabla.scrollTop = posicion.top;
      nuevaTabla.scrollLeft = posicion.left;
      if (devolverFoco) {
        app.querySelector(`[data-action="changeListedFamily"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      }
    } finally {
      target.disabled = false;
      guardandoAlta = false;
    }
  },
  useAttendances: async () => {
    if (mensual.recuentoDesdeAtenciones) return;
    if ([...mensual.tamanos, ...mensual.edades].some(n => Number(n) > 0)
      && !await confirm('Este mes ya tiene cifras manuales. Se sustituirán por el recuento de las familias marcadas como atendidas. ¿Continuar?')) return;
    mensual = cambiarOrigenRecuento(mensual, true);
    await guardarMensual();
    render();
  },
  useManualCounts: async () => {
    if (!await confirm('Las cifras actuales quedarán disponibles para editarlas a mano. Los registros automáticos de este mes se conservarán. ¿Continuar?')) return;
    mensual = { ...cambiarOrigenRecuento(mensual, false), recuentoDesdeAltas: false };
    await guardarMensual();
    render();
  },
  attendanceFamily: target => {
    const row = filasAtenciones(mensual, familias).find(f => f.numero === Number(target.dataset.number));
    if (!row?.familia) return;
    familiasCoincidencia = null;
    numeroFamilia = String(row.familia.numero);
    busqueda = ''; filtroEstado = '';
    vista = ultimaTrimestral = 'listado';
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  },
  exportSummary,
  prepareMonthlyEmail: async target => {
    const resumen = resumenMensualParaCompartir();
    if (!resumen) return;
    const original = target.innerHTML;
    target.disabled = true;
    target.textContent = 'Preparando correo…';
    try {
      const abierto = await prepararCorreoMensual(resumen, {
        copiarImagen: () => copiarImagenMensual(resumen, companyLogo),
        generarImagen: () => generarImagenMensual(resumen, companyLogo),
      });
      if (typeof abierto === 'boolean') {
        avisoExcel = abierto ? 'Correo preparado. Se ha solicitado abrirlo con la aplicación elegida.' : 'Correo preparado. Se canceló la selección de aplicación.';
        renderExcelNotice();
      }
    } catch (error) {
      avisoExcel = `No se pudo preparar el correo. ${error.message ?? error}`;
      renderExcelNotice();
    } finally {
      target.disabled = false;
      target.innerHTML = original;
    }
  },
  exportMonthly: async target => {
    const errores = erroresExportacionMensual(mensual);
    if (errores.length) {
      vista = 'mensual';
      avisoExcel = `No se puede generar el Excel mensual. ${errores.join(' ')}`;
      render();
      app.querySelector(!mensual.entidad.trim() ? '[data-month-entity]' : '[data-month-count]')?.focus();
      return;
    }
    const original = target.innerHTML;
    let generado = false;
    target.disabled = true;
    target.textContent = 'Generando Excel…';
    try {
      const generated = await exportMonthlyExcel(structuredClone(mensual));
      if (generated) {
        generado = true;
        avisoExcel = isTauri() ? `Resumen mensual guardado en ${generated.path}.${generated.opened ? '' : ' Puedes abrirlo desde esa ubicación.'}` : 'Resumen mensual generado. Se ha solicitado su descarga al navegador.';
        renderExcelNotice();
      }
    } catch (error) {
      alert(`No se pudo generar el resumen mensual. ${detalleErrorExcel(error)}`);
    } finally {
      target.disabled = false;
      target.innerHTML = original;
      if (generado) confirmarExcelGenerado(target, original);
    }
  },
  printReparto: () => window.print(),
  printListado: boton => fichaAbierta ? window.print() : imprimirListado(
    presentacionListado === 'tabla' ? columnasListado : columnasDirectorio(edicionReparto), presentacionListado, boton,
  ),
  addRepartoRow: async () => {
    if (reparto.length >= MAX_REPARTO_FILAS) return;
    reparto.push({ nombre: "Nuevo alimento", cantidad: "" });
    setSaveState("Guardando Reparto…", "saving");
    try {
      await guardarMensual();
      setSaveState("Reparto guardado.", "saved");
      render();
    } catch (error) { reportError(error); }
  },
  removeRepartoRow: async target => {
    const index = Number(target.dataset.index), alimento = reparto[index];
    if (!alimento) return;
    if ((alimento.cantidad !== "" || (alimento.nombre && alimento.nombre !== "Nuevo alimento")) && !await confirm(`¿Quitar «${alimento.nombre}» y su cantidad asignada del Reparto?`)) return;
    reparto.splice(index, 1);
    setSaveState("Guardando Reparto…", "saving");
    try {
      await guardarMensual();
      setSaveState("Reparto guardado.", "saved");
      render();
    } catch (error) { reportError(error); }
  },
  addFamilyPerson: target => iniciarAlta(target.dataset.id),
  reviewQuarterCleanup: revisarLimpiezaTrimestral,
  deleteFamily: target => borrarFamiliaListado(target.dataset.id),
  deleteMember: target => borrarMiembroListado(target.dataset.id, target.dataset.personId),
  tableStart: () => document.getElementById('beneficiaryTable')?.scrollTo({ top: 0, behavior: 'smooth' }),
  tableEnd: () => { const table = document.getElementById('beneficiaryTable'); table?.scrollTo({ top: table.scrollHeight, behavior: 'smooth' }); },
  removePerson: target => removePerson(Number(target.dataset.index)),
  exportExcel: async target => {
    if (await limpiarFilasVacias()) {
      const tabla = document.getElementById('beneficiaryTable');
      const top = tabla?.scrollTop ?? 0, left = tabla?.scrollLeft ?? 0;
      render();
      const nuevaTabla = document.getElementById('beneficiaryTable');
      if (nuevaTabla) { nuevaTabla.scrollTop = top; nuevaTabla.scrollLeft = left; }
      target = app.querySelector('[data-action="exportExcel"]') ?? target;
    }
    if (historialIncompleto(familias, mesesTrimestre(mesListado)[2])) { avisoExcel = 'No hay historial suficiente para reconstruir ese trimestre. Conserva el Excel anterior.'; renderExcelNotice(); return; }
    const listadoExportar = listadoTrimestralParaExportar();
    if (findDuplicateGroups(listadoExportar).length) { avisoExcel = avisoDuplicadosExcel; renderExcelNotice(); return; }
    const incompletas = listadoExportar.flatMap(f => erroresFamilia(f, new Date(), { referenciaEdad: finMes(mesesTrimestre(mesListado)[2]) })
      .filter(e => e.campo !== 'proximaCita')
      .map(e => {
        const persona = f.personas[e.indice];
        const nombre = [persona?.nombre, persona?.apellidos].filter(Boolean).join(' ') || `Miembro ${(e.indice ?? 0) + 1}`;
        return `Familia #${f.numero} · ${nombre}: ${e.mensaje}`;
      }));
    if (incompletas.length) {
      avisoExcel = `Revisa los datos antes de generar el Excel trimestral. ${incompletas.join(' ')} El Excel utiliza las fichas actualizadas de las familias participantes en el trimestre.`;
      renderExcelNotice(); return;
    }
    const original = target.innerHTML;
    let generado = false;
    target.disabled = true;
    target.textContent = "Generando Excel…";
    avisoExcel = "";
    renderExcelNotice();
    try {
      const generated = await exportExcel(listadoExportar, { trimestre: mesListado });
      if (generated) {
        generado = true;
        avisoExcel = isTauri() ? `Excel generado y guardado correctamente en ${generated.path}.${generated.opened ? '' : ' No se pudo abrir automáticamente; puedes abrirlo desde esa ubicación.'}` : "Excel generado. Se ha solicitado su descarga al navegador.";
        renderExcelNotice();
      }
    }
    catch (error) {
      console.error(error);
      alert(`No se pudo generar el Excel. ${detalleErrorExcel(error)}`);
    } finally {
      target.disabled = false;
      target.innerHTML = original;
      if (generado) confirmarExcelGenerado(target, original);
    }
  },
  importExcel: () => document.getElementById("importExcel").click(),
  datePicker: target => {
    const picker = document.getElementById(target.dataset.pickerId);
    try {
      if (typeof picker.showPicker === "function") picker.showPicker();
      else picker.click();
    } catch { picker.click(); }
  },
};
async function handleActionClick(event) {
  const target = event.target.closest("[data-action]");
  if (!target || !event.currentTarget.contains(target)) return;
  try {
    if (guardandoAlta) return;
    if (!validarCamposMensuales()) return;
    // El portapapeles debe solicitarse durante el gesto, antes de esperar al disco.
    if (target.dataset.action === 'copyMonthlyImage') {
      await copyMonthlyImage(target);
      return;
    }
    // Permite conservar el documento aunque el almacenamiento local esté lleno.
    if (mensualPendiente && target.dataset.action !== 'exportMonthly') await guardarMensual();
    if (!await listoParaSalirListado()) return;
    const menu = target.closest('.action-menu');
    if (menu) menu.open = false;
    const panelListado = target.closest('.list-secondary-actions[popover]');
    if (panelListado?.matches(':popover-open')) panelListado.hidePopover();
    const borrando = ['deleteFamily', 'deleteMember'].includes(target.dataset.action);
    if (borrando) { guardandoAlta = true; actualizarBotonesHistorial(); }
    try { await actions[target.dataset.action]?.(target); }
    finally { if (borrando) { guardandoAlta = false; actualizarBotonesHistorial(); } }
  } catch (error) { reportError(error); }
}
app.addEventListener('keydown', async event => {
  const input = event.target;
  if (!input.hasAttribute('data-attendance-search') || event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  if (marcandoRapido || event.repeat) return;
  const status = app.querySelector('[data-attendance-quick-status]');
  marcandoRapido = true;
  try {
    const fecha = app.querySelector('[data-attendance-date]');
    if (!fecha.reportValidity()) return;
    const resultado = marcarAtencionRapida(mensual, familias, input.value, fecha.value);
    mensual = resultado.datos;
    input.disabled = true;
    actualizarAtenciones();
    await guardarMensual();
    if (!input.isConnected) return;
    status.textContent = resultado.yaAtendida
      ? `La familia ${resultado.numero} ya estaba atendida. Se conserva su fecha.`
      : `Familia ${resultado.numero} marcada como atendida.`;
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  } catch (error) {
    status.textContent = error.message;
    input.select();
  } finally {
    marcandoRapido = false;
    input.disabled = false;
    input.focus({ preventScroll: true });
  }
});
// El espacio libre de una celda de la tabla también permite empezar a editar.
app.addEventListener('click', event => {
  const resumen = event.target.closest(`${editorFicha}[open] > summary`);
  const invalido = resumen?.parentElement.querySelector('[aria-invalid="true"]');
  if (invalido) {
    event.preventDefault();
    invalido.focus();
  }
  if (event.target.closest('input, button, a, label, select, textarea, summary, details, [data-action]')) return;
  const celda = event.target.closest('#beneficiaryTable .list-table-design td.editable-cell');
  const campo = celda?.querySelector('input[data-list-field]');
  if (!campo || campo.disabled || campo.readOnly || guardandoAlta) return;
  // No interrumpir una selección de texto hecha arrastrando el ratón.
  if (window.getSelection()?.isCollapsed === false) return;
  campo.focus({ preventScroll: true });
  campo.select();
});
app.addEventListener('mousedown', event => {
  if (event.target.closest('[data-clear-field]')) event.preventDefault();
});
document.addEventListener('click', event => {
  document.querySelectorAll('.month-picker[open], .quarter-picker[open]').forEach(picker => {
    if (!picker.contains(event.target)) picker.open = false;
  });
});
document.addEventListener('toggle', event => {
  const picker = event.target;
  if (picker.matches('.quarter-picker[open]')) {
    const valor = picker.dataset.quarterValue;
    picker.querySelector('[data-quarter-year]').value = Number(valor.slice(0, 4));
    picker.querySelectorAll('[data-pick-quarter]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.pickQuarter) === Math.ceil(Number(valor.slice(5)) / 3)));
    });
    return;
  }
  if (!picker.matches('.month-picker[open]')) return;
  const valor = picker.closest('.month-entry').querySelector('input[type=month]').value || todayISO().slice(0, 7);
  picker.querySelector('[data-picker-year]').value = Number(valor.slice(0, 4));
  picker.querySelectorAll('[data-pick-month]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.pickMonth === valor.slice(5)));
  });
}, true);
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-pick-quarter], [data-current-quarter]');
  if (!button || guardandoAlta) return;
  const picker = button.closest('.quarter-picker');
  const ano = picker.querySelector('[data-quarter-year]');
  const actual = todayISO().slice(0, 7);
  const elegirActual = button.hasAttribute('data-current-quarter');
  if (!elegirActual && (!ano.reportValidity() || !ano.value)) return;
  try {
    if (!await listoParaSalirListado()) return;
    const mes = mesReferenciaTrimestre(
      elegirActual ? Number(actual.slice(0, 4)) : Number(ano.value),
      elegirActual ? Math.ceil(Number(actual.slice(5)) / 3) : Number(button.dataset.pickQuarter),
      actual, mesTrabajo,
    );
    if (await seleccionarMesListado(mes) === false) return;
    picker.open = false;
    render();
    document.querySelector('.quarter-picker>summary')?.focus({ preventScroll: true });
  } catch (error) { reportError(error); }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const picker = event.target.closest('.month-picker[open], .quarter-picker[open]');
  if (picker) {
    picker.open = false;
    picker.querySelector('summary').focus();
    event.preventDefault();
  }
});
document.addEventListener('click', event => {
  const month = event.target.closest('[data-pick-month], [data-pick-current-month]');
  if (month) {
    const picker = month.closest('.month-picker');
    const year = picker.querySelector('[data-picker-year]');
    const currentMonth = month.hasAttribute('data-pick-current-month');
    if (!currentMonth && (!year.reportValidity() || !year.value)) return;
    const input = picker.closest('.month-entry').querySelector('input[type=month]');
    input.value = currentMonth ? todayISO().slice(0, 7) : `${year.value.padStart(4, '0')}-${month.dataset.pickMonth}`;
    picker.open = false;
    picker.querySelector('summary').focus();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const adjust = event.target.closest('[data-month-adjust]');
  if (adjust) {
    const input = app.querySelector(`[data-month-count="${adjust.dataset.monthTarget}"]`);
    if (!input || adjust.disabled) return;
    const current = Number(input.value) || 0;
    const next = current + Number(adjust.dataset.monthAdjust);
    if (!Number.isSafeInteger(next) || next < 0 || next > 9999) return;
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const button = event.target.closest('[data-clear-field]');
  if (!button) return;
  const input = button.closest('.clearable-field').querySelector('input');
  if (input.readOnly || input.disabled) return;
  input.focus();
  input.value = '';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
});
app.addEventListener("click", handleActionClick);
document.getElementById("sectionNavigation").addEventListener("click", handleActionClick);
document.addEventListener('click', event => {
  document.querySelectorAll('.quarter-departures[open], .action-menu[open], .workflow-help[open], .count-settings[open], .month-history[open], .monthly-status-details[open], .monthly-section-help[open], .status-legend[open]').forEach(details => {
    if (!details.contains(event.target)) details.open = false;
  });
  const details = app.querySelector('#pendingActions');
  if (details?.open && !details.contains(event.target)) details.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.target.closest('dialog')) return;
  const details = document.querySelector('.quarter-departures[open], .action-menu[open], .workflow-help[open], .count-settings[open], .month-history[open], .monthly-status-details[open], .monthly-section-help[open], .status-legend[open], #pendingActions[open]');
  if (!details) return;
  details.open = false;
  details.querySelector('summary').focus({ preventScroll: true });
  event.preventDefault();
});
const alertaDuplicados = document.getElementById('duplicateAlert');
alertaDuplicados.addEventListener('mousedown', event => {
  // Guardar la casilla desde el clic evita que el aviso se redibuje antes de pulsar el botón.
  if (event.button === 0 && listDrafts.size && event.target.closest('[data-duplicate-group], [data-duplicate-review]')) event.preventDefault();
});
alertaDuplicados.addEventListener('click', async event => {
  if (guardandoAlta) return;
  const target = event.target.closest('[data-duplicate-group], [data-duplicate-review]');
  if (!target) return;
  const revisar = target.hasAttribute('data-duplicate-review');
  const group = gruposVisiblesDuplicados[Number(revisar ? target.dataset.duplicateReview : target.dataset.duplicateGroup)];
  if (!group) return;
  const mes = mesListado;
  try {
    if (!await listoParaSalirListado() || mesListado !== mes || !['listado', 'formulario'].includes(vista)) return;
    const pendiente = findDuplicateGroups().find(item => item.key === group.key);
    if (!pendiente) return;
    if (revisar) {
      if (pendiente.motivo === COINCIDENCIA_NOMBRE && !document.querySelector('dialog[open]')) compararCoincidencia(pendiente, mes, target);
      return;
    }
    familiasCoincidencia = new Set(pendiente.people.map(item => item.family.id));
    fichaAbierta = false;
    vista = 'listado'; modoListado = 'personas';
    ocultarBajas = false;
    numeroFamilia = ''; busqueda = ''; filtroEstado = '';
    render();
    document.getElementById('beneficiaryTable').scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'instant' });
  } catch (error) { reportError(error); }
});
app.addEventListener('click', event => {
  const target = event.target.closest('[data-pending-families]');
  if (!target || guardandoAlta) return;
  const todosPendientes = target.classList.contains('pending-show-families');
  const quitarPendientes = todosPendientes && target.getAttribute('aria-pressed') === 'true';
  const ids = new Set(target.dataset.pendingFamilies.split(',').filter(Boolean));
  listoParaSalirListado().then(listo => {
    if (!listo) return;
    familiasCoincidencia = todosPendientes ? null : ids;
    fichaAbierta = false;
    filtroEstado = todosPendientes && !quitarPendientes ? 'pending' : '';
    numeroFamilia = '';
    busqueda = '';
    vista = 'listado';
    modoListado = 'personas';
    render();
    document.getElementById('beneficiaryTable').scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }).catch(reportError);
});
document.getElementById('pageUp').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
document.getElementById('pageDown').addEventListener('click', () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }));
window.addEventListener('scroll', updatePageNav, { passive: true });
window.addEventListener('resize', updatePageNav);
window.addEventListener('beforeunload', event => {
  if (!guardandoAlta && !listDrafts.size && !notasPendientes.size && !mensualPendiente && !guardadosMensuales && !app.querySelector(camposMensualesInvalidos)) return;
  event.preventDefault();
  event.returnValue = '';
});
window.addEventListener("beforeprint", () => {
  if (vista !== "listado") return;
  const numero = familiasEnListado().find(f => f.id === familiaFichaId)?.numero;
  document.getElementById("listPrintTitle").textContent = `${fichaAbierta ? `Ficha de familia${numero ? ` #${numero}` : ''}` : presentacionListado === 'ficha' ? 'Listado de familias' : 'Listado de beneficiarios'} · ${etiquetaTrimestre()}`;
  const estadoSeleccionado = nombreFiltroListado(filtroEstado);
  document.getElementById("listPrintFilters").textContent = (fichaAbierta
    ? [`Generado el ${fmt(todayISO())}`, `Datos de ${nombreMes(mesListado)}`]
    : [`Generado el ${fmt(todayISO())}`, busqueda && 'Búsqueda aplicada', ocultarBajas && 'Familias de baja ocultas', filtroEstado && `Filtro: ${estadoSeleccionado}`]).filter(Boolean).join(" · ");
});
document.addEventListener("input", async event => {
  if (!event.target.closest("#app, #sectionNavigation")) return;
  const target = event.target;
  if (target.hasAttribute('data-active-search')) {
    busquedaAltas = target.value;
    const inicio = target.selectionStart;
    renderAltas();
    const siguiente = app.querySelector('[data-active-search]');
    siguiente.focus();
    if (inicio !== null) siguiente.setSelectionRange(inicio, inicio);
    return;
  }
  const borrador = target.closest('.clearable-field')?.querySelector('[data-clear-field]');
  if (borrador) borrador.hidden = !target.value;
  if (target.hasAttribute('data-attendance-search')) {
    busquedaAtenciones = target.value;
    actualizarAtenciones();
    return;
  }
  if (target.hasAttribute('data-attendance-date')) return;
  if (target.hasAttribute('data-quarter-year')) {
    const picker = target.closest('.quarter-picker');
    const valor = picker.dataset.quarterValue;
    picker.querySelectorAll('[data-pick-quarter]').forEach(button => {
      const seleccionado = Number(target.value) === Number(valor.slice(0, 4))
        && Number(button.dataset.pickQuarter) === Math.ceil(Number(valor.slice(5)) / 3);
      button.setAttribute('aria-pressed', String(seleccionado));
    });
    return;
  }
  if (target.hasAttribute('data-picker-year')) {
    const valor = target.closest('.month-entry').querySelector('input[type=month]').value || todayISO().slice(0, 7);
    target.closest('.month-picker').querySelectorAll('[data-pick-month]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(target.value) === Number(valor.slice(0, 4)) && button.dataset.pickMonth === valor.slice(5)));
    });
    return;
  }
  const clearButton = target.closest('.clearable-field')?.querySelector('[data-clear-field]');
  if (clearButton) clearButton.hidden = !target.value;
  if (target.hasAttribute('data-month-count') || target.hasAttribute('data-month-entity')) {
    if (target.hasAttribute('data-month-count') && (mensual.recuentoDesdeAtenciones || mensual.recuentoDesdeAltas)) return;
    target.setCustomValidity('');
    if (target.hasAttribute('data-month-count')) {
      if (/^\d{5,}$/.test(target.value)) target.value = target.value.slice(0, 4);
      const texto = target.value.trim();
      const valor = texto === '' ? '' : Number(texto);
      if (!target.validity.valid || !recuentoValido(valor)) {
        target.setCustomValidity('Escribe un número entero mayor o igual que cero, o deja la casilla vacía.');
        target.setAttribute('aria-invalid', 'true');
        setSaveState('Revisa las casillas del resumen mensual.', 'pending');
        return;
      }
      const [grupo, indice] = target.dataset.monthCount.split(':');
      mensual[grupo][Number(indice)] = valor;
      if (grupo === 'edades') mensual.edades[0] = 0; // El recuento manual ya usa solo edades conocidas.
      app.querySelectorAll(`[data-month-target="${grupo}:${indice}"]`).forEach(button => {
        const delta = Number(button.dataset.monthAdjust);
        button.disabled = delta < 0 ? valor === '' || valor <= 0 : valor !== '' && valor >= 9999;
      });
    } else {
      if (!target.validity.valid) { target.setAttribute('aria-invalid', 'true'); return; }
      mensual.entidad = target.value;
    }
    target.removeAttribute('aria-invalid');
    actualizarTotalesMensuales();
    try { await guardarMensual(); } catch (error) { reportError(error); }
    return;
  }
  if (target.hasAttribute('data-list-zoom')) {
    aplicarZoomListado(target.value);
    return;
  }
  if (target.hasAttribute('data-family-notes')) {
    target.setCustomValidity('');
    target.removeAttribute('aria-invalid');
    notasPendientes.set(claveNota(target), target);
    setSaveState('Las observaciones se guardarán al salir de la casilla.', 'pending');
    return;
  }
  if (target.hasAttribute("data-list-field")) {
    listDrafts.set(listKey(target), target);
    if (['nombre', 'apellidos', 'documento'].includes(target.dataset.listField)) renderDuplicateAlert();
    if (target.getAttribute('aria-invalid') === 'true' || (listDates.has(target.dataset.listField) && target.value.trim() && target.value.trim().length >= 8)) validarFechaLista(target, true);
    else { target.removeAttribute('aria-invalid'); target.setCustomValidity(''); delete target.dataset.fieldError; }
    actualizarAvisoCampo(target);
    if (target.dataset.listField === 'nacimiento') previsualizarEdadListado(target);
    setSaveState(target.getAttribute('aria-invalid') === 'true' ? 'Corrige esta fecha.' : 'El dato se guardará al salir de la casilla.', 'pending');
    return;
  }
  target.removeAttribute("aria-invalid");
  if (target.hasAttribute('data-food-name') || target.hasAttribute('data-food-amount')) {
    const index = Number(target.dataset.foodName ?? target.dataset.foodAmount);
    target.setCustomValidity('');
    if (!target.validity.valid || (target.hasAttribute('data-food-amount') && target.value !== '' && !Number.isFinite(Number(target.value)))) {
      target.setCustomValidity('Escribe una cantidad válida mayor o igual que cero.');
      target.setAttribute('aria-invalid', 'true');
      setSaveState('Revisa la cantidad del reparto.', 'pending');
      return;
    }
    if (target.hasAttribute('data-food-name')) reparto[index].nombre = target.value;
    else {
      reparto[index].cantidad = target.value === '' ? '' : Number(target.value);
      const r = resumenMensual(mensual), total = r.puedeRepartir ? r.personas : 0;
      mensual.tamanos.forEach((n, j) => {
        const cell = app.querySelector(`[data-result="${index}:${j}"]`);
        if (cell) cell.textContent = envases(reparto[index].cantidad, j + 1, n, total) ?? '—';
      });
    }
    setSaveState('Guardando reparto…', 'saving');
    try { await guardarMensual(); } catch (error) { reportError(error); }
    return;
  }
  if (target.hasAttribute("data-search") || target.hasAttribute("data-family-search")) { if (!listDrafts.size) filterTable(); return; }
  if (target.hasAttribute("data-date-text")) {
    target.setCustomValidity("");
    const key = `${target.dataset.personId}:${target.dataset.field}`;
    const value = target.value.trim();
    if (!value) {
      dateDrafts.delete(key);
      try { await updatePerson(Number(target.dataset.index), target.dataset.field, ""); }
      catch (error) { reportError(error); }
      return;
    }
    dateDrafts.set(key, value);
    if (!parseTypedDate(value)) mostrarPendiente({ mensaje: "Completa la fecha con el formato día/mes/año." });
    const parsed = parseTypedDate(value);
    if (parsed) {
      dateDrafts.delete(key);
      const picker = document.getElementById(`date-picker-${target.dataset.personId}-${target.dataset.field}`);
      if (picker) picker.value = parsed;
      try { await updatePerson(Number(target.dataset.index), target.dataset.field, parsed); }
      catch (error) { reportError(error); }
    }
    return;
  }
  if (!target.dataset.field || target.type === "date") return;
  target.setCustomValidity("");
  try { await updatePerson(Number(target.dataset.index), target.dataset.field, target.value); }
  catch (error) { reportError(error); }
});
document.addEventListener("change", async event => {
  if (!event.target.closest("#app, #sectionNavigation")) return;
  const target = event.target;
  if (target.hasAttribute('data-home-movements')) {
    mostrarGraficoInicio = target.value === 'grafico';
    return;
  }
  if (target.hasAttribute('data-show-archived')) {
    if (!await listoParaSalirListado()) { target.checked = !target.checked; return; }
    verArchivadas = target.checked; renderListado(); return;
  }
  if (target.hasAttribute('data-list-month')) {
    if (!target.reportValidity() || !mesValido(target.value) || !await listoParaSalirListado()) { target.value = mesListado; return; }
    const elegido = target.value;
    try {
      if (await seleccionarMesListado(elegido) === false) return;
      render();
    } catch (error) { target.value = mesListado; reportError(error); }
    return;
  }
  if (target.hasAttribute('data-active-filter')) {
    filtroAltas = target.value;
    renderAltas();
    app.querySelector('[data-active-filter]').focus({ preventScroll: true });
    return;
  }
  if (target.hasAttribute('data-attendance-filter')) {
    filtroAtenciones = target.value;
    actualizarAtenciones();
    return;
  }
  if (target.hasAttribute('data-attendance-date')) {
    if (target.reportValidity()) fechaAtenciones = target.value;
    return;
  }
  if (target.hasAttribute('data-attendance-row-date')) {
    if (!target.reportValidity()) return;
    try {
      mensual = cambiarFechaAtencion(mensual, Number(target.dataset.attendanceRowDate), target.value);
      actualizarAtenciones();
      await guardarMensual();
    } catch (error) { reportError(error); }
    return;
  }
  if (target.hasAttribute('data-attendance-family')) {
    const marcada = target.checked;
    if (!mensual.recuentoDesdeAtenciones) { target.checked = !marcada; return; }
    try {
      const numero = Number(target.dataset.attendanceFamily);
      if (marcada) {
        const date = app.querySelector('[data-attendance-date]');
        if (!date.value || !date.reportValidity()) { target.checked = false; date.focus(); return; }
        fechaAtenciones = date.value;
        const row = filasAtenciones(mensual, familias).find(f => f.numero === numero);
        mensual = registrarAtencion(mensual, row?.familia, fechaAtenciones);
      } else mensual = quitarAtencion(mensual, numero);
    } catch (error) { target.checked = !marcada; alert(error.message); return; }
    actualizarAtenciones();
    try { await guardarMensual(); } catch (error) { reportError(error); }
    return;
  }
  if (target.hasAttribute('data-month-period') || target.hasAttribute('data-month-history') || target.hasAttribute('data-home-month')) {
    const mes = target.value;
    const desdeInicio = target.hasAttribute('data-home-month');
    const anterior = desdeInicio ? mesTrabajo : mensual.mes;
    if (!mes) {
      target.value = anterior;
      return;
    }
    try {
      if (!await cambiarMes(mes, { cambiarTrabajo: desdeInicio })) target.value = anterior;
      else if (!target.isConnected) app.querySelector(desdeInicio ? '.home-month-selector summary' : '#monthlyTitle, #activeFamiliesTitle')?.focus();
    } catch (error) { target.value = anterior; reportError(error); }
    return;
  }
  if (target.hasAttribute('data-list-tramo') || target.hasAttribute('data-list-origin')) {
    const esOrigen = target.hasAttribute('data-list-origin');
    const campo = esOrigen ? 'serviciosSociales' : 'tramosEdad';
    const valor = esOrigen ? !target.checked : target.value;
    const seleccionado = esOrigen ? null : [...target.options].find(opcion => opcion.defaultSelected);
    const restaurar = () => {
      if (esOrigen) target.checked = valor;
      else target.value = seleccionado?.value ?? '';
    };
    target.disabled = true;
    try {
      if (!await listoParaSalirListado()) { restaurar(); return; }
      const original = familias.find(f => f.id === target.dataset.familyId);
      const copia = editarPersona(original, target.dataset.personId, campo, valor, new Date(), mesListado);
      const next = familias.map(f => f.id === copia.id ? copia : f);
      guardandoAlta = true;
      actualizarBotonesHistorial();
      setSaveState('Guardando el cambio…', 'saving');
      await saveDB(next);
      familias = next;
      historialCeldas.registrar(original, copia, { mes: mesTrabajo, personaId: target.dataset.personId, campo });
      const tabla = document.getElementById('beneficiaryTable');
      const top = tabla.scrollTop, left = tabla.scrollLeft;
      renderListado();
      document.getElementById('beneficiaryTable').scrollTop = top;
      document.getElementById('beneficiaryTable').scrollLeft = left;
      const selector = esOrigen ? '[data-list-origin]' : '[data-list-tramo]';
      app.querySelector(`${selector}[data-person-id="${CSS.escape(target.dataset.personId)}"]`)?.focus({ preventScroll: true });
      setSaveState('Cambio guardado.', 'saved');
    } catch (error) {
      restaurar();
      setSaveState(error.message, 'pending');
      alert(error.message);
    } finally { target.disabled = false; guardandoAlta = false; actualizarBotonesHistorial(); }
    return;
  }
  if (target.hasAttribute('data-family-notes')) {
    if (target.dataset.noteField === 'contacto') notasPendientes.set(claveNota(target), target);
    listSaving = listSaving.then(() => guardarObservaciones(target)).catch(reportError);
    await listSaving;
    return;
  }
  if (target.hasAttribute("data-list-field")) {
    listSaving = listSaving.then(() => guardarCelda(target)).catch(reportError);
    await listSaving;
    return;
  }
  if (target.hasAttribute('data-form-tramo')) {
    const person = editando.personas[Number(target.dataset.index)];
    try {
      actualizarTramoEdad(person, target.value, mesTrabajo);
      await changed();
      renderFormulario();
      app.querySelector(`[data-form-tramo][data-index="${target.dataset.index}"]`)?.focus();
    } catch (error) { reportError(error); }
    return;
  }
  if (target.hasAttribute('data-origin')) {
    try {
      await updatePerson(Number(target.dataset.index), 'serviciosSociales', !target.checked);
      renderFormulario();
    } catch (error) { reportError(error); }
    return;
  }
  if (target.hasAttribute("data-titular")) {
    try { await updateTitular(Number(target.dataset.index), target.checked); }
    catch (error) { reportError(error); }
    return;
  }
  if (target.hasAttribute("data-import-excel")) return importExcelFile(event);
  if (!target.dataset.field || target.type !== "date") return;
  if (!target.validity.valid) return;
  dateDrafts.delete(`${target.dataset.personId}:${target.dataset.field}`);
  const textInput = app.querySelector(`[data-date-text][data-person-id="${target.dataset.personId}"][data-field="${target.dataset.field}"]`);
  if (textInput) textInput.value = displayDate(target.value);
  try { await updatePerson(Number(target.dataset.index), target.dataset.field, target.value); }
  catch (error) { reportError(error); }
});

app.addEventListener('focusin', event => {
  if (event.target.dataset.familyId) familiaFichaId = event.target.dataset.familyId;
  if (event.target.matches('[data-select-on-focus]')) event.target.select();
});


app.addEventListener("focusout", event => {
  const target = event.target;
  if (target.hasAttribute('data-list-field') && listDates.has(target.dataset.listField)) {
    validarFechaLista(target, true);
    return;
  }
  if (target.hasAttribute("data-date-text") && target.value.trim() && !parseTypedDate(target.value)) {
    target.setCustomValidity("Escriba una fecha válida como 15/06/1967.");
    target.reportValidity();
    return;
  }
  if (target.hasAttribute("data-date-text")) {
    const error = erroresFormulario().find(item => item.indice === Number(target.dataset.index) && item.campo === target.dataset.field);
    target.setCustomValidity(error?.mensaje ?? "");
    if (error) {
      target.setAttribute('aria-invalid', 'true');
      target.title = error.mensaje;
      target.reportValidity();
    } else {
      target.removeAttribute('aria-invalid');
      target.removeAttribute('title');
    }
  }
});

async function init() {
  try {
    familias = await loadDB();
    await depurarAdjuntosDerivacion().catch(error => console.warn('No se pudieron depurar los archivos de expedientes borrados.', error));
    if (edicionReparto) numerosReparto = await cargarNumerosReparto();
    let seguimientoNuevo = false;
    familias = familias.map(f => { if (f.seguimiento) { validarSeguimiento(f.seguimiento); return f; } seguimientoNuevo = true; return iniciarSeguimiento(f, todayISO().slice(0, 7), 'migracion'); });
    if (seguimientoNuevo) await guardarListadoDB(familias);
    try { ultimoInforme = await loadImportReport(); }
    catch (error) { console.error('No se pudo recuperar el informe de importación.', error); }
    try { coincidenciasRevisadas = await cargarRevisionesDuplicados(); }
    catch (error) { console.error('No se pudieron recuperar las revisiones de duplicados.', error); }
    mensuales = await loadMensuales();
    // Conservar primero los recuentos existentes antes de activar la ficha única.
    if (Object.values(mensuales).some(dato => dato.cerrado === undefined)) {
      const mesesProtegidos = Object.fromEntries(Object.entries(mensuales).map(([mes, dato]) => [mes, { ...dato, cerrado: dato.cerrado ?? true }]));
      await saveMensuales(mesesProtegidos);
      mensuales = mesesProtegidos;
    }
    const migradas = familias.map(actualizarFichaUnica);
    if (familias.some(f => !f.fichaActual)) await guardarListadoDB(migradas);
    familias = migradas;
    const mesActual = todayISO().slice(0, 7);
    const periodos = periodosIniciales(await cargarPeriodos(), mesActual);
    mesTrabajo = periodos.mesTrabajo;
    mesListado = periodos.mesListado;
    familias = familiasDelPeriodo(familias, mesTrabajo);
    const ultimoMes = Object.keys(mensuales).sort().at(-1);
    mensual = mensuales[periodos.mesMensual] ?? activarAltas(crearMensual(periodos.mesMensual, mensuales[ultimoMes]?.entidad ?? '', mensuales[ultimoMes]?.reparto ?? null), familias);
    if (mensual.recuentoDesdeAltas) mensual = actualizarAltas(mensual, familias);
    reparto = mensual.reparto;
    // Conserva una sola vez el reparto anterior en el mes de la integración.
    // Los siguientes meses calculan las altas y dejan pendientes las cantidades.
    if (!Object.keys(mensuales).length) {
      const anterior = await loadReparto();
      if (anterior !== null) {
        reparto = mensual.reparto = prepararReparto(anterior);
        await guardarMensual();
      }
    }
    if (normalizeTitulares(familias)) await saveDB(familias);
    await limpiarFilasVacias();
    render();
    const storageStatus = document.getElementById("storageState");
    if (isTauri()) {
      setSaveState("Datos cargados desde este ordenador.", "saved");
      if (storageStatus) storageStatus.textContent = "Guardado automático en este ordenador. Puedes cerrar la aplicación con seguridad.";
    } else {
      setSaveState("Datos cargados desde este navegador. Los cambios se guardan automáticamente.", "saved");
      const persistent = await navigator.storage?.persist?.().catch(() => false);
      if (storageStatus) storageStatus.textContent = persistent
        ? "Almacenamiento local persistente concedido por el navegador."
        : "Datos guardados en este navegador. Genera y conserva el Excel para tener una copia trasladable.";
    }
  } catch (error) {
    console.error(error);
    const storageStatus = document.getElementById("storageState");
    setSaveState("No se pudo abrir el almacenamiento local.", "error");
    const mode = isTauri() ? "aplicación de escritorio" : "navegador";
    if (storageStatus) storageStatus.textContent = `Falló la carga del almacenamiento (${mode}).`;
    const detail = error instanceof Error ? error.message : String(error);
    app.innerHTML = `<div class="card"><h2>No se pudieron cargar los datos</h2><p>La aplicación se está ejecutando en modo ${mode} y no ha podido abrir el almacenamiento local. Los datos existentes no se han borrado.</p><p class="notice">Detalle: ${esc(detail)}</p><p>${isTauri()
      ? "Cierra y vuelve a abrir la aplicación. Si sigue ocurriendo, copia aquí el detalle anterior para que podamos corregir la causa."
      : "Comprueba que el navegador permite guardar datos de este sitio y vuelve a abrir la aplicación desde su dirección habitual. Si sigue ocurriendo, copia el detalle anterior para solicitar ayuda."}</p><button class="secondary" data-action="reload">Reintentar</button></div>`;
  }
}

function mostrarAvisoSesionWeb(titulo, mensaje, estado) {
  const indicador = document.getElementById('saveState');
  indicador.textContent = titulo;
  indicador.dataset.status = estado;
  app.innerHTML = `<section class="card" aria-labelledby="webSessionTitle"><h2 id="webSessionTitle">${esc(titulo)}</h2><p>${esc(mensaje)}</p><button type="button" class="secondary" data-action="reload">Reintentar</button></section>`;
}

async function iniciarSesionWeb() {
  try {
    if (!navigator.locks) throw new Error('El navegador no ofrece Web Locks en esta dirección.');
    await navigator.locks.request('gestor-beneficiarios-sesion', { ifAvailable: true }, async lock => {
      if (!lock) {
        mostrarAvisoSesionWeb('El gestor ya está abierto', 'Vuelve a la otra pestaña o ciérrala y pulsa «Reintentar» para continuar aquí.', 'pending');
        return;
      }
      await init();
      // La sesión conserva el bloqueo mientras exista el documento.
      await new Promise(() => {});
    });
  } catch (error) {
    console.error('No se pudo adquirir el bloqueo de sesión.', error);
    mostrarAvisoSesionWeb('No se pudo abrir la sesión', 'Abre el gestor desde su dirección HTTPS en un navegador actualizado, o usa la aplicación de escritorio.', 'error');
  }
}

if (isTauri()) {
  init();
} else {
  window.addEventListener('pageshow', event => {
    // Una página restaurada debe volver a adquirir el bloqueo y leer los datos.
    if (event.persisted) location.reload();
  });
  iniciarSesionWeb();
}
