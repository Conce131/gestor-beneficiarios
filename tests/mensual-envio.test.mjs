import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { crearMensual } from '../src/mensual.mjs';
import { iniciarSeguimiento, activarAltas } from '../src/actividad.mjs';

test('imagen y correo comparten las cifras del mes, escapan texto y codifican el borrador', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { resumenParaEnviar, imagenResumenMensual, enlaceBorrador } = await server.ssrLoadModule('/src/mensual-envio.js');
    const datos = crearMensual('2026-10', 'Asociación <Ejemplo> & familias');
    datos.tamanos = [2, 3, 0, 0, 0, 0, 0, 0, 0, 0];
    datos.edades = [0, 1, 2, 5];
    const resumen = resumenParaEnviar(datos);
    assert.equal(resumen.totalFamilias, 5);
    assert.equal(resumen.totalPersonas, 8);
    assert.equal(resumen.archivo, 'Resumen-mensual-2026-10.png');
    assert.match(resumen.asunto, /octubre de 2026/);
    assert.match(resumen.cuerpo, /Familias: 5\nBeneficiarios: 8/);
    assert.match(resumen.cuerpo, /2 miembros: 3/);
    assert.match(resumen.cuerpo, /3–17 años: 2/);
    const html = imagenResumenMensual(resumen, '/logo.png');
    assert.deepEqual(resumen.edades, [
      ['0–2 años', 1], ['3–17 años', 2], ['18 años o más', 5],
    ]);
    assert.match(html, /width:900px/);
    assert.doesNotMatch(html, /Menores sin edad conocida/);
    assert.match(html, /Asociación &lt;Ejemplo&gt; &amp; familias/);
    assert.doesNotMatch(html, /<Ejemplo>|<input|<button/);
    const uri = new URL(enlaceBorrador({ ...resumen, asunto: 'Asunto & prueba ? #', cuerpo: 'Línea 1\nLínea 2 & más' }));
    assert.equal(uri.protocol, 'mailto:');
    assert.equal(decodeURIComponent(uri.pathname), resumen.para);
    assert.equal(uri.searchParams.get('subject'), 'Asunto & prueba ? #');
    assert.equal(uri.searchParams.get('body'), 'Línea 1\r\nLínea 2 & más');
    assert.throws(() => enlaceBorrador({ ...resumen, para: 'persona@ejemplo.org?bcc=otro@ejemplo.org' }), /destinatario/);
    assert.throws(() => resumenParaEnviar({ ...datos, entidad: '' }), /entidad/);
    assert.throws(() => resumenParaEnviar({ ...datos, edades: [0, 0, 0, 1] }), /coincidir/);
    assert.throws(() => resumenParaEnviar({ ...datos, recuentoDesdeAltas: true, recuentoDesdeAtenciones: false, atenciones: [], altas: [], historialIncompleto: true }), /historial/);
  } finally { await server.close(); }
});

test('el borrador incluye la imagen dentro del mensaje y conserva el asunto con acentos', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { resumenParaEnviar, correoConImagen } = await server.ssrLoadModule('/src/mensual-envio.js');
    const resumen = resumenParaEnviar(crearMensual('2026-10', 'Asociación <Ejemplo> & familias'));
    resumen.asunto = `${resumen.asunto} · ${'Árbol 🌳 '.repeat(10)}`;
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const eml = correoConImagen(resumen, `data:image/png;base64,${png}`);
    const [headers] = eml.split('\r\n\r\n');
    assert.match(headers, /To: almacen@bancoalimentostfe.org\r\n/);
    assert.match(headers, /X-Unsent: 1\r\n/);
    assert.match(headers, /Content-Type: multipart\/related/);
    const subject = headers.match(/Subject: ([\s\S]*?)\r\nDate:/)[1];
    const decodificado = [...subject.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)]
      .map(m => Buffer.from(m[1], 'base64').toString('utf8')).join('');
    assert.equal(decodificado, resumen.asunto);
    assert.ok(subject.split('\r\n').every(line => line.length <= 76));
    const partes = eml.split('--gestor-resumen-mensual');
    const html = Buffer.from(partes[1].split('\r\n\r\n')[1].trim(), 'base64').toString('utf8');
    assert.match(html, /src="cid:resumen-mensual@gestor"/);
    assert.match(html, /Asociación &lt;Ejemplo&gt; &amp; familias/);
    assert.doesNotMatch(html, /src="https?:|<Ejemplo>|FAMILIAS POR NÚMERO/);
    assert.match(partes[2], /Content-ID: <resumen-mensual@gestor>/);
    assert.match(partes[2], /Content-Disposition: inline/);
    assert.deepEqual(Buffer.from(partes[2].split('\r\n\r\n')[1].trim(), 'base64'), Buffer.from(png, 'base64'));
    assert.throws(() => correoConImagen({ ...resumen, para: 'correo@ejemplo.org\r\nBcc: otro@ejemplo.org' }, `data:image/png;base64,${png}`), /destinatario/);
    assert.throws(() => correoConImagen(resumen, 'https://ejemplo.org/imagen.png'), /imagen/);
  } finally { await server.close(); }
});

test('el resumen muestra las acciones directas y el correo del almacén sin descargar imagen', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  try {
    const { paginaMensual } = await server.ssrLoadModule('/src/mensual-view.js');
    const octubre = crearMensual('2026-10', 'Entidad');
    const html = paginaMensual(octubre, { '2026-10': octubre });
    assert.ok(html.indexOf('data-month-totals="estado"') < html.indexOf('<div class="monthly-layout">'));
    assert.match(html, /^<section class="monthly-page"[\s\S]*data-month-entity[\s\S]*Mes de cierre[\s\S]*Meses guardados/);
    assert.match(html, /Desglose del recuento[\s\S]*<aside class="monthly-actions-panel"/);
    assert.match(html, /data-action="prepareMonthlyEmail"[\s\S]*data-month-feedback[\s\S]*Fin de mes/);
    assert.match(html, /data-month-history><option[\s\S]*?<option value="2026-10" selected>/);
    assert.doesNotMatch(html, /data-action="reviewMonthlyFamilies"/);
    const crearFamilia = (numero, vigencia) => iniciarSeguimiento({ id: `f-${numero}`, numero,
      personas: [{ titular: true, nombre: 'Ana', nacimiento: '1980-01-01', derivacion: '2026-01-01', vigencia }],
    }, '2026-10');
    const familias = [crearFamilia(1, '2026-10-01'), crearFamilia(2, '2027-01-01')];
    const recuento = activarAltas(crearMensual('2026-10', 'Entidad'), familias);
    const porRevisar = paginaMensual(recuento, {}, familias);
    assert.match(porRevisar, /1 familia de alta fuera del recuento/);
    assert.doesNotMatch(porRevisar, /Listo para generar|Ya puedes generar|data-check="ok"/);
    assert.match(paginaMensual(recuento, {}, [familias[1]]), /Listo para generar el Excel/);
    const { totalesMensuales } = await server.ssrLoadModule('/src/mensual-view.js');
    assert.equal(totalesMensuales(recuento, 'estado', familias), '');
    assert.match(totalesMensuales({ ...recuento, entidad: '' }, 'estado', familias), /data-check="error"/);
    const pendientes = crearMensual('2026-10', 'Entidad');
    pendientes.recuentoDesdeAtenciones = true;
    pendientes.atenciones = [{ familiaId: 'f1', numero: 1, titular: 'Ana', fecha: '2026-10-31', personas: [{ nombre: 'Menor', nacimiento: '', menor: true }] }];
    const conPendientes = paginaMensual(pendientes, {});
    assert.match(conPendientes, /data-action="reviewMonthlyFamilies" aria-describedby="monthlyStatusNotice">.*Revisar en el listado/);
    pendientes.tamanos[0] = 2;
    pendientes.edades[1] = 1;
    const conDiferencia = paginaMensual(pendientes, {});
    assert.match(conDiferencia, /2 personas por familias y 1 por edades \(diferencia: 1\)/);
    assert.match(conDiferencia, /Datos pendientes en 1 familia/);
    const manualDescuadrado = { ...octubre, tamanos: pendientes.tamanos, edades: pendientes.edades };
    assert.match(paginaMensual(manualDescuadrado, {}), /href="#monthlyCountTitle">Revisar cifras<\/a>/);
    assert.doesNotMatch(conDiferencia, /monthly-review-group|monthly-review-row/);
    const acciones = html.slice(html.indexOf('monthly-share-actions'), html.indexOf('monthly-period-actions'));
    assert.match(acciones, /data-action="exportMonthly"/);
    assert.doesNotMatch(acciones, /data-action="nextMonthlyPeriod"/);
    assert.match(html, /data-action="copyMonthlyImage"/);
    assert.match(html, /data-action="prepareMonthlyEmail"/);
    assert.match(html, /data-action="exportMonthly"/);
    assert.match(html, /data-action="nextMonthlyPeriod"/);
    assert.match(html, /data-action="previousMonthlyPeriod"/);
    assert.match(html, /class="primary monthly-finish-button" data-action="nextMonthlyPeriod"/);
    assert.match(html, /<strong>Resumen enviado<\/strong><span>Pasar a noviembre de 2026<\/span>/);
    assert.match(html, /Volver al mes anterior/);
    assert.match(html, /Resumen mensual <span[^>]*>octubre de 2026<\/span>/);
    assert.ok(html.indexOf('monthly-entity') < html.indexOf('monthly-totals'));
    assert.ok(html.indexOf('monthly-totals') < html.indexOf('monthly-attendance-source'));
    for (const cerrado of [false, true]) {
      const vista = paginaMensual({ ...crearMensual('2026-11', 'Entidad'), cerrado }, {});
      assert.doesNotMatch(vista, /Reabrir mes|Cerrar mes|Mes cerrado|Mes abierto|monthly-lock|reopenMonthly|closeMonthly/);
      assert.match(vista, /<strong>Resumen enviado<\/strong><span>Pasar a diciembre de 2026<\/span>/);
      const opciones = vista.match(/<details class="count-settings">([\s\S]*?)<\/details>/)[1];
      if (cerrado) {
        assert.match(vista, /data-check="saved"[\s\S]*Cifras guardadas\./);
        assert.match(opciones, /id="monthlyRecalculationDescription">Puedes recalcular las cifras de noviembre de 2026 con las fichas actuales/);
        assert.match(opciones, /data-action="useActiveFamilies" aria-describedby="monthlyRecalculationDescription">Recalcular cifras/);
        assert.equal([...vista.matchAll(/data-action="useActiveFamilies"/g)].length, 1);
      } else assert.doesNotMatch(vista, /Recalcular cifras/);
    }
    assert.match(html, /mes de trabajo a noviembre de 2026/);
    assert.match(html, /mes de trabajo a septiembre de 2026/);
    assert.doesNotMatch(html, /working-month-notice|data-working-month/);
    assert.match(paginaMensual(crearMensual('1900-01'), {}), /data-action="previousMonthlyPeriod" disabled/);
    assert.match(paginaMensual(crearMensual('9999-12'), {}), /data-action="nextMonthlyPeriod" disabled/);
    assert.doesNotMatch(html, /share-options|exportMonthlyImage|Descargar imagen/);
    assert.match(html, /Enviar al almacén[\s\S]*?mailto:almacen@bancoalimentostfe.org/);
    assert.doesNotMatch(html, /monthly-send-panel|monthly-report-controls/);
    assert.match(html, /Opciones del recuento/);
    assert.match(html, /data-action="useActiveFamilies"/);
    assert.match(html, /data-month-totals="familias"/);
    assert.match(html, /data-month-totals="edades"/);
    assert.match(conDiferencia, /data-match="error"><span>Beneficiarios por familias<\/span><strong>2<\/strong>/);
    assert.match(conDiferencia, /data-match="error"><span>Beneficiarios por edades<\/span><strong>1<\/strong>/);
    const automatico = paginaMensual({ ...crearMensual('2026-10', 'Entidad'), recuentoDesdeAltas: true }, {});
    assert.match(automatico, /data-action="useManualCounts"/);
    assert.match(automatico, /readonly title="Calculado automáticamente"/);
    assert.match(automatico, /No hay familias en el recuento/);
    assert.doesNotMatch(automatico, /Atajos de teclado|data-month-adjust|Recalcular cifras/);
    const conTamanos = { ...crearMensual('2026-10', 'Entidad'), tamanos: [0, 0, 2, 0, 0, 1, 0, 0, 0, 0] };
    const autoFiltrado = paginaMensual({ ...conTamanos, recuentoDesdeAltas: true }, {});
    assert.match(autoFiltrado, /data-month-count="tamanos:2"/);
    assert.match(autoFiltrado, /data-month-count="tamanos:5"/);
    assert.doesNotMatch(autoFiltrado, /data-month-count="tamanos:(?:0|1|3|4|6|7|8|9)"/);
    const manual = paginaMensual(conTamanos, {});
    assert.equal([...manual.matchAll(/data-month-count="tamanos:/g)].length, 10);
    assert.match(manual, /Atajos de teclado/);
  } finally { await server.close(); }
});

test('en escritorio preparar correo entrega el borrador con imagen al selector de aplicaciones', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  const ventanaAnterior = globalThis.window;
  const tauriAnterior = globalThis.isTauri;
  try {
    const { prepararCorreoMensual } = await server.ssrLoadModule('/src/correo-mensual.js');
    const { resumenParaEnviar } = await server.ssrLoadModule('/src/mensual-envio.js');
    const resumen = resumenParaEnviar(crearMensual('2026-10', 'Entidad'));
    const llamadas = [];
    let respuesta = true;
    globalThis.isTauri = true;
    globalThis.window = { __TAURI_INTERNALS__: { invoke: async (comando, args) => {
      llamadas.push({ comando, args });
      return respuesta;
    } } };
    const generarImagen = async () => ({ dataUrl: 'data:image/png;base64,aW1hZ2Vu' });
    assert.equal(await prepararCorreoMensual(resumen, { generarImagen }), true);
    assert.equal(llamadas[0].comando, 'abrir_correo_con_imagen');
    assert.match(llamadas[0].args.contenido, /Content-Disposition: inline/);
    assert.match(llamadas[0].args.contenido, /To: almacen@bancoalimentostfe.org/);
    respuesta = false;
    assert.equal(await prepararCorreoMensual(resumen, { generarImagen }), false);
    await assert.rejects(prepararCorreoMensual(resumen, {
      generarImagen: async () => { throw new Error('Imagen no disponible'); },
    }), /Imagen no disponible/);
    assert.equal(llamadas.length, 2);
  } finally {
    if (ventanaAnterior === undefined) delete globalThis.window;
    else globalThis.window = ventanaAnterior;
    if (tauriAnterior === undefined) delete globalThis.isTauri;
    else globalThis.isTauri = tauriAnterior;
    await server.close();
  }
});
