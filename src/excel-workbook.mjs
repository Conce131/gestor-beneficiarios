import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import { MAX_REPARTO_FILAS, AVISO_RECUENTO_REPARTO } from "./reparto.mjs";
import { finMes, mesesTrimestre, familiaEnMes } from './actividad.mjs';
import { vigenciaAplicada } from './vigencia.mjs';
import { confirmacionTramo, fechaLocal, menorDeEdad, TRAMOS_EDAD } from './edad.mjs';

const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
// Mantiene el límite de las plantillas anteriores, compatibles con este exportador.
export const MAX_BENEFICIARIOS = 995;

function parse(bytes) {
  const doc = new DOMParser().parseFromString(strFromU8(bytes), "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("La plantilla Excel no es válida.");
  return doc;
}

function excelDate(value) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error("Hay una fecha inválida en los datos.");
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (y < 1900 || date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new Error("Las fechas deben ser válidas y del año 1900 o posterior.");
  }
  const serial = (date.getTime() - Date.UTC(1899, 11, 30)) / 86400000;
  return serial < 61 ? serial - 1 : serial;
}

const nameParticles = new Set(["a", "da", "das", "de", "del", "do", "dos", "e", "la", "las", "los", "van", "von", "y"]);

function excelName(value) {
  let firstWord = true;
  return String(value ?? "").trim().toLocaleLowerCase("es-ES").split(/([\s'-]+)/u).map(part => {
    if (/^[\s'-]+$/u.test(part)) return part;
    const initial = firstWord;
    firstWord = false;
    if (!initial && nameParticles.has(part)) return part;
    return part.replace(/^\p{L}/u, letter => letter.toLocaleUpperCase("es-ES"));
  }).join("");
}

export function buildWorkbook(templateBytes, familias, reparto, opciones = {}) {
  const total = familias.reduce((sum, family) => sum + family.personas.length, 0);
  if (total > MAX_BENEFICIARIOS) {
    throw new Error(`La plantilla actual admite exportar hasta ${MAX_BENEFICIARIOS} beneficiarios. Hay ${total}.`);
  }
  const files = unzipSync(new Uint8Array(templateBytes));
  const workbook = parse(files['xl/workbook.xml']);
  const relaciones = parse(files['xl/_rels/workbook.xml.rels']);
  const rutas = new Map(Array.from(relaciones.getElementsByTagName('Relationship'), relacion => {
    const target = relacion.getAttribute('Target');
    return [relacion.getAttribute('Id'), target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`];
  }));
  const hojas = new Map(Array.from(workbook.getElementsByTagNameNS(NS, 'sheet'), hoja =>
    [hoja.getAttribute('name'), rutas.get(hoja.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'))]));
  const listadoPath = hojas.get('Listado'), resumenPath = hojas.get('Resumen'), repartoPath = hojas.get('Reparto');
  if (!listadoPath || !files[listadoPath]) throw new Error('Falta la hoja Listado en la plantilla.');
  const sheet = parse(files[listadoPath]);
  const cells = new Map(Array.from(sheet.getElementsByTagNameNS(NS, "c"), cell => [cell.getAttribute("r"), cell]));
  const sharedStrings = files['xl/sharedStrings.xml']
    ? Array.from(parse(files['xl/sharedStrings.xml']).getElementsByTagNameNS(NS, 'si'), si => si.textContent)
    : [];
  const titulo = ref => {
    const cell = cells.get(ref);
    return cell?.getAttribute('t') === 's' ? sharedStrings[Number(cell.textContent)] : cell?.textContent;
  };
  const tieneOrigen = titulo('M1')?.toLocaleLowerCase('es').startsWith('servicios sociales');
  const tieneTramos = titulo('S1') === 'Tramo de edad';
  const ultimaColumna = tieneTramos ? 'T' : 'R';
  const fechaCierre = opciones.trimestre ? finMes(mesesTrimestre(opciones.trimestre)[2]) : '';
  const referenciaEdad = fechaCierre || fechaLocal();

  function write(ref, value, text = false) {
    let cell = cells.get(ref);
    if (!cell) {
      const rowNumber = ref.match(/\d+$/)[0];
      const row = Array.from(sheet.getElementsByTagNameNS(NS, 'row')).find(r => r.getAttribute('r') === rowNumber);
      if (!row) throw new Error(`Falta la fila ${rowNumber} en la plantilla.`);
      cell = sheet.createElementNS(NS, 'c');
      cell.setAttribute('r', ref);
      const letters = ref.replace(/\d+$/, '');
      const column = [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
      const style = Array.from(sheet.getElementsByTagNameNS(NS, 'col')).find(c => Number(c.getAttribute('min')) <= column && Number(c.getAttribute('max')) >= column)?.getAttribute('style');
      if (style) cell.setAttribute('s', style);
      const next = Array.from(row.childNodes).find(c => c.nodeType === 1 &&
        (c.getAttribute('r').replace(/\d+$/, '').length > letters.length ||
        (c.getAttribute('r').replace(/\d+$/, '').length === letters.length && c.getAttribute('r').replace(/\d+$/, '') > letters)));
      row.insertBefore(cell, next ?? null);
      cells.set(ref, cell);
    }
    // Conserva los atributos de estilo; modifica únicamente el contenido.
    while (cell.firstChild) cell.removeChild(cell.firstChild);
    cell.removeAttribute("t");
    if (value === null || value === "") return;
    const element = sheet.createElementNS(NS, text ? "is" : "v");
    if (text) {
      cell.setAttribute("t", "inlineStr");
      const node = sheet.createElementNS(NS, "t");
      node.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
      node.textContent = String(value);
      element.appendChild(node);
    } else {
      element.textContent = String(value);
    }
    cell.appendChild(element);
  }

  if (tieneOrigen) {
    const tituloO = titulo('O1');
    write('P1', 'Menor (dato interno)', true);
    write('Q1', 'Situación', true);
    write('R1', 'Mes de baja', true);
    for (const ref of ['Q1', 'R1']) cells.get(ref).setAttribute('s', cells.get('M1').getAttribute('s'));
    // Q/R eran columnas vacías ocultas. P conserva la marca interna de menor.
    const cols = sheet.getElementsByTagNameNS(NS, 'cols')[0];
    for (const col of Array.from(cols.children ?? cols.childNodes).filter(node => node.nodeType === 1)) {
      const min = Number(col.getAttribute('min')), max = Number(col.getAttribute('max'));
      for (let n = min; n <= max; n++) {
        const copia = col.cloneNode(true);
        copia.setAttribute('min', String(n)); copia.setAttribute('max', String(n));
        if (n === 15) copia.setAttribute('hidden', tituloO === 'Observaciones' ? '0' : '1');
        if (n === 17 || n === 18) {
          copia.setAttribute('hidden', '0'); copia.setAttribute('width', n === 17 ? '14' : '20');
          copia.setAttribute('customWidth', '1');
        }
        cols.insertBefore(copia, col);
      }
      cols.removeChild(col);
    }
    // Amplía la tabla del Listado para poder filtrar también situación y baja.
    if (files['xl/tables/table1.xml']) {
      const table = parse(files['xl/tables/table1.xml']);
      const rango = `A1:${ultimaColumna}2999`;
      table.documentElement.setAttribute('ref', rango);
      table.getElementsByTagNameNS(NS, 'autoFilter')[0]?.setAttribute('ref', rango);
      const columns = table.getElementsByTagNameNS(NS, 'tableColumns')[0];
      const nombres = ['Próxima cita', 'Servicios Sociales', 'Vigencia aplicada', tituloO || 'Notas', 'Menor (dato interno)', 'Situación', 'Mes de baja'];
      if (tieneTramos) nombres.push(titulo('S1'), titulo('T1'));
      const numeroColumnas = 11 + nombres.length;
      for (let n = columns.getElementsByTagNameNS(NS, 'tableColumn').length + 1; n <= numeroColumnas; n++) {
        const col = table.createElementNS(NS, 'tableColumn');
        col.setAttribute('id', String(n)); col.setAttribute('name', nombres[n - 12]);
        columns.appendChild(col);
      }
      columns.setAttribute('count', String(numeroColumnas));
      files['xl/tables/table1.xml'] = strToU8(new XMLSerializer().serializeToString(table));
    }
    // Fórmulas independientes: reemplazar una fórmula compartida de J podría
    // dejar sin fórmula a otros miembros o a la siguiente familia.
    for (const [ref, cell] of cells) {
      if (!/^J\d+$/.test(ref) || Number(ref.slice(1)) < 2) continue;
      const formula = cell.getElementsByTagNameNS(NS, 'f')[0];
      if (!formula) continue;
      const fila = ref.slice(1);
      for (const attr of ['t', 'ref', 'si']) formula.removeAttribute(attr);
      formula.textContent = `IF($Q${fila}="De baja","No aplica",IFERROR(IF(ISNUMBER(INDEX(VigenciasFamilia,ROW())),INDEX(VigenciasFamilia,ROW())-TODAY(),""),""))`;
    }
    // Una única regla prioritaria neutraliza las alertas de las filas de baja.
    const styles = parse(files['xl/styles.xml']);
    const dxfs = styles.getElementsByTagNameNS(NS, 'dxfs')[0];
    const dxf = styles.createElementNS(NS, 'dxf');
    const font = styles.createElementNS(NS, 'font'), color = styles.createElementNS(NS, 'color');
    color.setAttribute('rgb', 'FF52616C'); font.appendChild(color); dxf.appendChild(font);
    const fill = styles.createElementNS(NS, 'fill'), pattern = styles.createElementNS(NS, 'patternFill');
    pattern.setAttribute('patternType', 'solid');
    const foreground = styles.createElementNS(NS, 'fgColor'); foreground.setAttribute('rgb', 'FFF1F3F5');
    pattern.appendChild(foreground); fill.appendChild(pattern); dxf.appendChild(fill);
    // El relleno oculta la cuadrícula de Excel: dibuja bordes reales por celda.
    const border = styles.createElementNS(NS, 'border');
    for (const lado of ['left', 'right', 'top', 'bottom']) {
      const edge = styles.createElementNS(NS, lado); edge.setAttribute('style', 'thin');
      const color = styles.createElementNS(NS, 'color'); color.setAttribute('rgb', 'FF9CAAB5');
      edge.appendChild(color); border.appendChild(edge);
    }
    dxf.appendChild(border);
    const id = dxfs.getElementsByTagNameNS(NS, 'dxf').length;
    dxfs.appendChild(dxf); dxfs.setAttribute('count', String(id + 1));
    for (const rule of Array.from(sheet.getElementsByTagNameNS(NS, 'cfRule'))) rule.setAttribute('priority', String(Number(rule.getAttribute('priority')) + 1));
    const formatting = sheet.createElementNS(NS, 'conditionalFormatting'); formatting.setAttribute('sqref', `A2:${ultimaColumna}2999`);
    const rule = sheet.createElementNS(NS, 'cfRule');
    for (const [attr, value] of Object.entries({ type: 'expression', dxfId: String(id), priority: '1', stopIfTrue: '1' })) rule.setAttribute(attr, value);
    const condition = sheet.createElementNS(NS, 'formula'); condition.textContent = '$Q2="De baja"';
    rule.appendChild(condition); formatting.appendChild(rule);
    sheet.documentElement.insertBefore(formatting, sheet.getElementsByTagNameNS(NS, 'conditionalFormatting')[0]);
    // Las citas históricas de bajas no se validan como citas pendientes.
    for (const validation of Array.from(sheet.getElementsByTagNameNS(NS, 'dataValidation'))) {
      if (validation.getAttribute('sqref') !== 'L2:L2999') continue;
      const formula = validation.getElementsByTagNameNS(NS, 'formula1')[0];
      formula.textContent = `OR($Q2="De baja",${formula.textContent})`;
    }
    files['xl/styles.xml'] = strToU8(new XMLSerializer().serializeToString(styles));
  }

  let row = 2, beneficiary = 1;
  const tramosEnEdad = new Map();
  const ordenadas = familias.map(family => ({ family, situacion: opciones.trimestre && family.seguimiento ? familiaEnMes(family, opciones.trimestre) ?? family : family }))
    .sort((a, b) => Number(a.situacion.deAlta === false) - Number(b.situacion.deAlta === false) || a.family.numero - b.family.numero);
  for (const { family, situacion } of ordenadas) {
    for (const [index, person] of family.personas.entries()) {
      const menor = tieneOrigen || tieneTramos
        ? index > 0 && menorDeEdad(person, referenciaEdad)
        : Boolean(person.menor);
      write(`A${row}`, index === 0 ? family.numero : null);
      write(`B${row}`, beneficiary++);
      write(`C${row}`, menor && !String(person.nombre ?? "").trim() ? "MENOR" : excelName(person.nombre), true);
      write(`D${row}`, excelName(person.apellidos), true);
      write(`E${row}`, String(person.documento ?? "").trim().toLocaleUpperCase("es-ES"), true);
      for (const [column, field] of [["F", "nacimiento"], ["H", "derivacion"], ["I", "vigencia"], ["L", "proximaCita"]]) {
        const value = field === 'vigencia' && !tieneOrigen ? vigenciaAplicada(person) : person[field];
        write(`${column}${row}`, excelDate(value));
      }
      if (tieneOrigen) {
        write(`M${row}`, index === 0 ? (person.serviciosSociales === false ? 'No' : 'Sí') : '', true);
        write(`P${row}`, index > 0 && menor ? 'Sí' : '', true);
        write(`Q${row}`, situacion.deAlta === false ? 'De baja' : 'De alta', true);
        write(`R${row}`, situacion.deAlta === false && situacion.mesBaja
          ? new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${situacion.mesBaja}-01T12:00:00Z`)) : '', true);
        for (const col of ['Q', 'R']) cells.get(`${col}${row}`).setAttribute('s', cells.get(`E${row}`).getAttribute('s'));

      }
      if ((tieneOrigen || tieneTramos) && !person.nacimiento) {
        const confirmado = confirmacionTramo(person, referenciaEdad);
        if (confirmado?.tramo) {
          if (tieneTramos) {
            write(`S${row}`, TRAMOS_EDAD[confirmado.tramo], true);
            write(`T${row}`, `${confirmado.mes}|${confirmado.fecha}|${confirmado.tramo}`, true);
          } else tramosEnEdad.set(`G${row}`, confirmado.tramo.replace('-', '–'));
        }
      }
      // Las fórmulas de edad, alerta y miembros siguen disponibles al editar el Excel.
      row++;
    }
  }
  if (tramosEnEdad.size) {
    const celdasEdad = [...cells].filter(([ref]) => /^G\d+$/.test(ref))
      .map(([ref, celda]) => ({ ref, celda, formula: celda.getElementsByTagNameNS(NS, 'f')[0] }));
    const grupos = new Set(celdasEdad.filter(({ ref, formula }) => tramosEnEdad.has(ref) && formula?.getAttribute('t') === 'shared')
      .map(({ formula }) => formula.getAttribute('si')));
    // Cada grupo afectado necesita fórmulas independientes, incluida su fila maestra.
    for (const { ref, celda, formula } of celdasEdad) {
      const tramo = tramosEnEdad.get(ref);
      if (!tramo && !grupos.has(formula?.getAttribute('si'))) continue;
      if (!formula) {
        write(ref, tramo, true);
        continue;
      }
      for (const atributo of ['t', 'ref', 'si']) formula.removeAttribute(atributo);
      const nacimiento = `F${ref.slice(1)}`;
      formula.textContent = `IF(${nacimiento}="", "${tramo ?? ''}", DATEDIF(${nacimiento}, TODAY(), "Y"))`;
      if (tramo) {
        celda.setAttribute('t', 'str');
        const valor = celda.getElementsByTagNameNS(NS, 'v')[0] ?? celda.appendChild(sheet.createElementNS(NS, 'v'));
        valor.textContent = tramo;
      }
    }
  }
  // La plantilla trae un nodo workbookProtection vacío. Excel puede interpretarlo
  // como un libro marcado como protegido aunque no defina ninguna protección.
  for (const protection of Array.from(workbook.getElementsByTagNameNS(NS, "workbookProtection"))) {
    protection.parentNode.removeChild(protection);
  }
  const calc = workbook.getElementsByTagNameNS(NS, "calcPr")[0];
  calc.setAttribute("calcMode", "auto");
  calc.setAttribute("fullCalcOnLoad", "1");
  calc.setAttribute("forceFullCalc", "1");
  const serializer = new XMLSerializer();
  files[listadoPath] = strToU8(serializer.serializeToString(sheet));
  if (repartoPath && files[repartoPath] && (reparto || tieneOrigen)) {
    const repartoSheet = parse(files[repartoPath]);
    const repartoCells = new Map(Array.from(repartoSheet.getElementsByTagNameNS(NS,'c'), c=>[c.getAttribute('r'),c]));
    for (let i = 0; reparto && i < MAX_REPARTO_FILAS; i++) {
      const alimento = reparto[i] ?? { nombre: "", cantidad: "" };
      for (const [column, value] of [['B',alimento.nombre],['C',alimento.cantidad]]) {
        const ref = `${column}${15+i}`;
        const cell = repartoCells.get(ref);
        if (!cell) throw new Error(`Falta la celda ${ref} en Reparto.`);
        while (cell.firstChild) cell.removeChild(cell.firstChild);
        cell.removeAttribute('t');
        if (value === '') continue;
        if (column === 'B') {
          cell.setAttribute('t','inlineStr');
          const inline=repartoSheet.createElementNS(NS,'is'), text=repartoSheet.createElementNS(NS,'t');
          text.textContent=value; inline.appendChild(text); cell.appendChild(inline);
        } else {
          const node=repartoSheet.createElementNS(NS,'v'); node.textContent=String(value); cell.appendChild(node);
        }
      }
    }
    if (tieneOrigen) {
      // Reparto y Resumen comparten los miembros incluidos, también tras editar el Excel.
      for (const [index, col] of [...'DEFGHIJKLM'].entries()) {
        const cell = repartoCells.get(`${col}13`);
        const f = cell.getElementsByTagNameNS(NS, 'f')[0];
        f.textContent = `COUNTIFS(Resumen!$S$2:$S$2999,"<>",Resumen!$R$2:$R$2999,${index + 1})`;
        for (const v of Array.from(cell.getElementsByTagNameNS(NS, 'v'))) v.textContent = '';
      }
      // La fila 11 está libre en la plantilla 2.0, entre el título y los totales.
      const notice = repartoCells.get('B11');
      while (notice.firstChild) notice.removeChild(notice.firstChild);
      notice.setAttribute('t', 'inlineStr');
      const inline = repartoSheet.createElementNS(NS, 'is');
      const text = repartoSheet.createElementNS(NS, 't');
      text.textContent = AVISO_RECUENTO_REPARTO;
      inline.appendChild(text);
      notice.appendChild(inline);
      const noticeRow = notice.parentNode;
      noticeRow.setAttribute('ht', '60');
      noticeRow.setAttribute('customHeight', '1');
      const merges = repartoSheet.getElementsByTagNameNS(NS, 'mergeCells')[0];
      if (!Array.from(merges.getElementsByTagNameNS(NS, 'mergeCell')).some(c => c.getAttribute('ref') === 'B11:M11')) {
        const merge = repartoSheet.createElementNS(NS, 'mergeCell');
        merge.setAttribute('ref', 'B11:M11');
        merges.appendChild(merge);
      }
      merges.setAttribute('count', String(merges.getElementsByTagNameNS(NS, 'mergeCell').length));
      const styles = parse(files['xl/styles.xml']);
      const xfs = styles.getElementsByTagNameNS(NS, 'cellXfs')[0];
      const xf = xfs.getElementsByTagNameNS(NS, 'xf')[Number(notice.getAttribute('s'))].cloneNode(true);
      const alignment = xf.getElementsByTagNameNS(NS, 'alignment')[0] ?? styles.createElementNS(NS, 'alignment');
      alignment.setAttribute('wrapText', '1');
      alignment.setAttribute('vertical', 'center');
      if (!alignment.parentNode) xf.appendChild(alignment);
      xf.setAttribute('applyAlignment', '1');
      notice.setAttribute('s', String(xfs.getElementsByTagNameNS(NS, 'xf').length));
      xfs.appendChild(xf);
      xfs.setAttribute('count', String(xfs.getElementsByTagNameNS(NS, 'xf').length));
      files['xl/styles.xml'] = strToU8(serializer.serializeToString(styles));
    }
    files[repartoPath]=strToU8(serializer.serializeToString(repartoSheet));
  }
  files["xl/workbook.xml"] = strToU8(serializer.serializeToString(workbook));
  if (tieneOrigen) {
    // Evita mostrar resultados guardados de otra sesión antes del recálculo.
    for (const path of [listadoPath, repartoPath, resumenPath]) {
      if (!files[path]) continue;
      const doc = parse(files[path]);
      for (const cell of Array.from(doc.getElementsByTagNameNS(NS, 'c'))) {
        if (!cell.getElementsByTagNameNS(NS, 'f').length) continue;
        if (path === listadoPath && tramosEnEdad.has(cell.getAttribute('r'))) continue;
        for (const value of Array.from(cell.getElementsByTagNameNS(NS, 'v'))) value.textContent = '';
      }
      files[path] = strToU8(serializer.serializeToString(doc));
    }
    delete files['xl/calcChain.xml'];
    for (const [path, tag, attr] of [['xl/_rels/workbook.xml.rels', 'Relationship', 'Target'], ['[Content_Types].xml', 'Override', 'PartName']]) {
      if (!files[path]) continue;
      const doc = parse(files[path]);
      for (const entry of Array.from(doc.getElementsByTagName(tag))) {
        if (entry.getAttribute(attr).includes('calcChain')) entry.parentNode.removeChild(entry);
      }
      files[path] = strToU8(serializer.serializeToString(doc));
    }
  }
  if (fechaCierre) {
    const fechaExcel = excelDate(fechaCierre);
    // El recuento conserva la participación y las edades al cierre del trimestre.
    // Las alertas de vigencia y cita y la validación de fechas siguen usando hoy:
    // sustituir TODAY() en J adelantaría las caducidades al final del trimestre.
    for (const path of [listadoPath, resumenPath]) {
      if (!files[path]) continue;
      const doc = parse(files[path]);
      for (const cell of Array.from(doc.getElementsByTagNameNS(NS, 'c'))) {
        for (const formula of Array.from(cell.getElementsByTagNameNS(NS, 'f'))) {
          const ref = cell.getAttribute('r');
          const edadAlCierre = path === listadoPath && /^G\d+$/.test(ref);
          const edadesPlantillaAnterior = path === resumenPath && /^E[456]$/.test(ref);
          if (edadAlCierre || edadesPlantillaAnterior) {
            formula.textContent = formula.textContent.replace(/TODAY\(\)/g, String(fechaExcel));
          }
          if (path === resumenPath && /^Q\d+$/.test(cell.getAttribute('r'))) {
            const fila = cell.getAttribute('r').slice(1);
            for (const attr of ['t', 'ref', 'si']) formula.removeAttribute(attr);
            formula.textContent = `IF(N${fila}="",0,1)`;
          }
        }
      }
      files[path] = strToU8(serializer.serializeToString(doc));
    }
  }
  return zipSync(files);
}
