import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { crearMensual } from '../src/mensual.mjs';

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
    const html = paginaMensual(crearMensual('2026-10', 'Entidad'), {});
    assert.ok(html.indexOf('data-month-totals="estado"') < html.indexOf('<div class="monthly-layout">'));
    assert.doesNotMatch(html, /data-action="reviewMonthlyFamilies"/);
    const pendientes = crearMensual('2026-10', 'Entidad');
    pendientes.recuentoDesdeAtenciones = true;
    pendientes.atenciones = [{ familiaId: 'f1', numero: 1, titular: 'Ana', fecha: '2026-10-31', personas: [{ nombre: 'Menor', nacimiento: '', menor: true }] }];
    assert.match(paginaMensual(pendientes, {}), /data-action="reviewMonthlyFamilies">Revisar familias \(1\)/);
    assert.match(html, /data-action="copyMonthlyImage"/);
    assert.match(html, /data-action="prepareMonthlyEmail"/);
    assert.match(html, /data-action="exportMonthly"/);
    assert.match(html, /data-action="nextMonthlyPeriod"/);
    assert.match(html, /data-action="previousMonthlyPeriod"/);
    assert.match(html, /Resumen enviado \/ cambiar mes/);
    assert.match(html, /Volver al mes anterior/);
    assert.match(html, /mes de trabajo a noviembre de 2026/);
    assert.match(html, /mes de trabajo a septiembre de 2026/);
    assert.doesNotMatch(html, /working-month-notice|data-working-month/);
    assert.match(paginaMensual(crearMensual('1900-01'), {}), /data-action="previousMonthlyPeriod" disabled/);
    assert.match(paginaMensual(crearMensual('9999-12'), {}), /data-action="nextMonthlyPeriod" disabled/);
    assert.doesNotMatch(html, /share-options|exportMonthlyImage|Descargar imagen/);
    assert.match(html, /<p>Genera el resumen[\s\S]*?mailto:almacen@bancoalimentostfe.org/);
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
