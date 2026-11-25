# Cómo funciona el código y cómo se manejan los datos

Esta guía describe la implementación actual. Para empezar, lee el modelo de
familia, sigue el guardado y después consulta las reglas de fechas. Los ejemplos
son ficticios. Las guías de uso están enlazadas desde el [README](../README.md).

Para revisar el Excel, consulta el [modelo de listado 2.0 actual](LISTADO-2.0.md)
y su [inventario completo de fórmulas y reglas](LISTADO-2.0-INVENTARIO.md).

## 1. Mapa para orientarse

| Archivo | Responsabilidad |
| --- | --- |
| `src/app.js` | Coordina las vistas, los eventos, el estado en memoria y el guardado. |
| `src/familias.js` | Crea familias y personas con identificadores nuevos. |
| `src/edicion-listado.mjs`, `src/validacion.mjs` | Aplican cambios y comprueban los datos del listado. |
| `src/actividad.mjs` | Reconstruye familias por mes, registra altas/bajas y calcula participación trimestral. |
| `src/periodos-trabajo.mjs` | Selecciona periodos y guarda cambios en la versión del mes editado. |
| `src/vigencia.mjs` | Calcula la vigencia aplicable y decide la exclusión por fechas. |
| `src/mensual.mjs`, `src/atenciones.mjs` | Validan resúmenes y calculan familias, personas y edades. |
| `src/database.js`, `src/mensual-storage.js` | Leen y escriben familias y mensuales. |
| `src/browser-database.js`, `src/browser-storage.js` | Abren IndexedDB y migran los almacenes antiguos del navegador. |
| `src/guardado.mjs` | Distingue el fallo del guardado principal del fallo de sincronización posterior. |
| `src/excel-import.mjs`, `src/excel-workbook.mjs` | Interpretan el listado Excel y escriben sobre la plantilla. |

Las funciones de dominio en `.mjs` permiten estudiar y probar reglas sin abrir la
interfaz. Los adaptadores de almacenamiento deciden dónde persistir los datos.
La extensión del archivo por sí sola no garantiza que una función sea pura.

## 2. Familia, personas e identidad

Una familia contiene `id`, `numero` y `personas`. `id` identifica el expediente
internamente; `numero` es el número visible. Cada persona tiene su propio `id`.
Los constructores usan `crypto.randomUUID()`; el número se recibe como argumento.

```js
// Ejemplo simplificado; no es un expediente completo para importar.
{
  id: 'familia-ejemplo',
  numero: 12,
  personas: [{
    id: 'persona-ejemplo', titular: true, menor: false,
    nombre: 'Persona', apellidos: 'Ficticia', documento: '',
    nacimiento: '1980-01-01', serviciosSociales: true,
    derivacion: '2026-07-01', vigencia: '2026-10-01', proximaCita: ''
  }]
}
```

`titular` señala a la persona de referencia. Varias funciones usan la primera
persona si no encuentran titular. `menor` permite representar menores sin fecha
de nacimiento; los grupos de edad usan el nacimiento cuando está disponible.
Los números de expedientes archivados siguen reservados.

Las fechas se representan como texto `AAAA-MM-DD`, los meses como `AAAA-MM` y una
fecha vacía como `''`. En los recuentos manuales `''` significa casilla sin
rellenar y `0` significa un cero explícito, aunque algunas sumas conviertan ambos
en cero. No deben intercambiarse al guardar o exportar.

## 3. El historial no es una copia completa de todo

`seguimiento` contiene:

| Campo | Qué conserva |
| --- | --- |
| `inicio` | Primer mes del seguimiento. |
| `origen` | Por ejemplo, `alta`, `importacion` o `migracion`. |
| `estados` | Entradas `{ mes, alta }` para las altas y bajas. |
| `versiones` | Entradas `{ mes, numero, personas }` para los datos familiares. |
| `participaciones` | Instantáneas `{ mes, numero, personas }` utilizadas por el recuento trimestral. |

`familiaEnMes(familia, mes)` toma la última versión y el último estado cuyo mes
sea menor o igual al consultado. Devuelve `null` si falta alguno. Sin seguimiento,
considera la familia de alta por compatibilidad con datos antiguos.

`guardarVersiones` sustituye la entrada del mes editado; no crea un registro por
cada pulsación. Una edición puede afectar a meses posteriores que hereden esa
versión hasta que exista otra explícita. Las versiones anteriores se conservan.
Campos como las observaciones no forman parte de estas instantáneas: no debe
interpretarse el historial como una auditoría completa del expediente.

El **mes de trabajo** se conserva aunque cambie el mes del calendario. En
Resumen mensual, el botón «Resumen enviado · Pasar a…» guarda el resumen y reparto
actuales y avanza un mes; «Volver al mes anterior» guarda y retrocede un mes.
Ambos botones seleccionan ese mismo mes para el resumen y para las nuevas altas
y cambios del listado. Se recuperan los datos de un mes guardado; uno nuevo usa
el recuento automático y deja vacías las cantidades de reparto. La selección se
conserva al cerrar y abrir la aplicación. No hay límite por el día de entrega.
El botón de avance lo pulsa la entidad después de enviar: no envía el correo ni
registra por sí mismo una confirmación del servicio de correo. El selector de mes
de cierre permite consultar otros resúmenes sin cambiar el mes de trabajo.
Las nuevas familias se registran desde el mes de trabajo; un alta de noviembre
no entra en octubre.

`cambiarAlta` devuelve una copia y registra el estado del mes. Al dar una baja,
puede conservar la participación de ese mes antes de cambiar el estado.
`deAlta` y `mesBaja` son también resultados de consultar el historial; para conocer
un mes concreto hay que usar `familiaEnMes`, no solo el objeto exterior.

Al migrar familias antiguas, el inicio se fija en el mes actual. La aplicación no
inventa versiones anteriores y puede marcar un mensual como `historialIncompleto`.

## 4. Desde una edición hasta el disco

La función local `saveDB` de `app.js` coordina este recorrido:

1. Prepara las versiones mediante `guardarCambiosPeriodo` para el mes editado.
2. Calcula los mensuales que tengan activo `recuentoDesdeAltas` antes de escribir.
3. Llama al `saveDB` de `database.js`, importado como `guardarListadoDB`.
4. Tras confirmar el guardado familiar, actualiza el estado en memoria.
5. Guarda los mensuales actualizados cuando corresponde.

Familias y mensuales se guardan por separado. No existe una transacción conjunta
entre ambos. Si falla el paso 3, el fallo se propaga. Si falla el paso 5, las
familias ya están guardadas: se mantiene el estado pendiente para reintentar el
mensual. `guardarConSincronizacion` representa esta diferencia.

`structuredClone` permite capturar datos independientes del objeto que se sigue
editando. Las colas de escritura ordenan los guardados dentro de la instancia de
la aplicación; no son un mecanismo de coordinación entre ordenadores o ventanas.

## 5. Dónde quedan guardados

| Datos | Escritorio Tauri | Navegador |
| --- | --- | --- |
| Familias | `familias.json`, clave `familias` | Base `GestorBeneficiariosDB`, almacén `familias`, clave `id` |
| Guardado familiar anterior | `familias-recuperacion.json` | Sin archivo equivalente en este adaptador |
| Mensuales | `mensuales.json`, clave `meses` | Almacén `datos`, clave `gestor-mensuales` |
| Selección de periodos | `periodos-trabajo.json`, clave `periodos` | Almacén `datos`, clave `gestor-periodos-trabajo` |
| Reparto independiente anterior | `reparto.json`, clave `alimentos` | Almacén `datos`, clave `gestor-reparto` |

Los archivos de Tauri se gestionan con el plugin Store en el directorio local de
datos de la aplicación. El reparto integrado de cada mes vive dentro del mensual.
IndexedDB pertenece al origen del navegador: cambiar dirección o puerto puede
mostrar otro almacén.

En el navegador, reemplazar familias ejecuta el borrado y las inserciones en una
misma transacción. Un fallo debe abortarla para evitar un listado parcial.
En escritorio, antes de guardar se copia el listado anterior si no está vacío.
La recuperación conserva un guardado anterior, no un historial de copias.
`loadDB` intenta principal, recuperación y después migración de IndexedDB; un
array principal vacío es un dato válido y no activa la recuperación.

Las migraciones de la base auxiliar y de `localStorage` retiran la copia antigua
solo después de confirmar la escritura nueva. No hay sincronización remota.

## 6. Vigencia escrita y vigencia aplicada

`persona.vigencia` conserva la fecha manual. `vigenciaAplicada(persona)` calcula
la fecha que se utiliza; no modifica a la persona.

- Con `serviciosSociales` distinto de `false`, devuelve la vigencia manual.
- Con `serviciosSociales: false`, calcula derivación más tres meses naturales,
  ajustando al último día del mes cuando hace falta.
- Si hay una vigencia manual anterior a ese límite, aplica la anterior.
- Una derivación inválida, o una vigencia manual no vacía e inválida en ese modo,
  produce `''`.

Por ejemplo, derivación `2026-07-31` produce un límite `2026-10-31`. Una vigencia
manual `2026-09-15` reduce ese límite al 15 de septiembre. El cálculo conserva el
valor manual original para que pueda volver a usarse al cambiar el origen.

`motivoExclusion` consulta la vigencia del titular y devuelve un mensaje, o `''`
si las fechas permiten contar la familia:

| Situación en la fecha de referencia | Resultado por vigencia |
| --- | --- |
| Fecha de vigencia inválida o ausente | Excluida |
| Referencia anterior o igual al vencimiento | Incluida; la cita no condiciona el recuento |
| Vencida, hasta el día 90 incluido | Requiere cita válida, no pasada y dentro del margen de 90 días |
| Más de 90 días desde el vencimiento | Excluida aunque haya cita |

Una cita de otro miembro no sustituye la del titular. Estar de alta y cumplir
vigencia son condiciones diferentes; además se comprueba que haya miembros con
datos de beneficiario. Un aviso de validación tampoco equivale necesariamente a
exclusión: una cita incorrecta puede avisar mientras la vigencia sigue al día.

`diaFecha` convierte fechas válidas a días de calendario en UTC. `diaHoy` toma
el día local de la referencia y lo expresa en la misma escala. Así el plazo no
depende de horas ni de cambios de horario. Las funciones que reciben `hoy`
permiten usar una fecha fija en pruebas o un cierre mensual.

El aviso de renovación de Inicio muestra las familias de alta que vencen desde
hoy hasta dentro de 30 días y cuyo titular aún no tiene cita válida. Una cita de
hoy o futura, como máximo vigencia + 90 días, retira ese aviso. El filtro «Vencen
en 30 días» conserva todas las próximas, tengan o no cita. La etiqueta «Próxima»
abarca 60 días y pasa a «Próxima · Cita concertada» cuando el titular tiene cita
válida. Ambos son resultados calculados; no se guarda un estado adicional.
Una cita pasada vuelve a requerir revisión y los otros datos pendientes siguen
generando tareas. El estado «Caducada · Cita concertada» se muestra en amarillo, igual que «Próxima · Cita concertada». Una vigencia caducada no genera tarea de revisión si el titular tiene cita de hoy o futura dentro de los 90 días desde el vencimiento y aún no se ha superado ese plazo. Si la cita pasa, es inválida, supera el límite o transcurren los 90 días, vuelve a requerir revisión. Los datos incompletos y posibles duplicados siguen apareciendo para revisar.

Desde la revisión del 09/11/2026, una vigencia que vence en el mes actual también
genera una tarea en «Por revisar» si falta una cita válida, y se resalta Próxima
cita en amarillo. El mes se compara con la fecha de hoy, no con el periodo que
se esté consultando. Con una cita válida esa tarea desaparece.
Cada persona se clasifica por fecha de nacimiento o tramo confirmado. La columna Edad permite elegir el tramo cuando falta el nacimiento. Cada confirmación guarda el mes de referencia y la fecha en que se registró. Los tramos de menores se aplican desde ese mes hasta el fin del trimestre. El tramo adulto se mantiene en periodos posteriores. Las fichas con la marca antigua de menor y sin otro dato de edad quedan pendientes. Los borradores se pueden guardar.

## 7. Mensual y trimestral usan criterios diferentes

El mensual guarda `mes`, `entidad`, `tamanos` (10 posiciones para familias de
1 a 10 personas), `edades` (0–2, 3–17 y 18 o más; se conserva una casilla interna para detectar recuentos antiguos de menores sin edad) y `reparto`.
Puede usar cifras manuales, `recuentoDesdeAtenciones` o `recuentoDesdeAltas`;
los dos modos automáticos no pueden estar activos a la vez.

`actualizarAltas` reconstruye las familias al mes consultado, exige alta y
vigencia al último día de ese mes y guarda instantáneas en `altas`. Calcula edades
en esa fecha de cierre. Las atenciones guardan su propia fecha e instantánea de
personas; sus edades se calculan en la fecha de atención.

Para el mensual, cada beneficiario necesita una fecha de nacimiento válida o un tramo confirmado para el periodo. Si falta esa clasificación, el recuento bloquea el envío y el reparto. El Excel, la imagen y el resumen solo muestran los tres rangos de edad conocida. Los recuentos manuales antiguos con menores sin edad deben corregirse antes de exportar. El aviso aparece encima de los cuadros del resumen en una franja compacta, con el mensaje breve, el botón de revisión y los detalles desplegables. Inicio usa el mismo aviso y el mismo acceso a las familias. Si hay familias con tramos de edad pendientes o más de diez miembros, «Revisar familias» abre el listado filtrado por esas familias en el mes del resumen. Los descuadres de cifras manuales se corrigen en el propio resumen.

El trimestral consulta los tres meses completos del trimestre y cuenta cada
familia una vez. `visibleEnTrimestre` decide visibilidad; no decide por sí sola
el recuento. `familiasRecuentoTrimestral` selecciona versiones y participaciones:
si la familia está de baja en el mes consultado, conserva su participación; en
otro caso comprueba el inicio del mes frente a vigencia más 90 días. Después,
`resumenTrimestral` calcula al cierre del trimestre sin volver a aplicar el
filtro mensual de vigencia y cita. Por eso ambos totales pueden diferir.

## 8. Qué hace una importación Excel

La lectura se prepara en memoria y la interfaz solicita confirmación. Después,
`incorporarImportacion` busca la familia por `id` o por número y una identidad
del titular: documento normalizado, o nombre y apellidos si no hay documento.
Conserva el `id`, las observaciones locales y el seguimiento de la coincidencia.

Las familias ausentes se dan de baja desde el mes de carga si estaban de alta;
no se borran del historial. Un número reservado para otro expediente provoca
error. Una importación no reactiva una baja existente y una baja antigua no
sobrescribe estados posteriores conocidos. El guardado posterior registra las
versiones del periodo.

El Excel trimestral transporta el listado que representa, no una copia completa
de los JSON, los mensuales y todo el seguimiento local. El Excel mensual es un
documento de salida y no se importa de vuelta. Para entender la conservación de
datos hay que distinguir exportación documental y copia completa del almacén.

## 9. Cómo seguir aprendiendo con las pruebas

Lee una función junto a sus pruebas y sigue un ejemplo con fecha fija:

- `tests/vigencia.test.mjs`: tres meses naturales, fecha manual conservada,
  citas y límites de 90/91 días.
- `tests/actividad.test.mjs` y `tests/bajas-trimestral.test.mjs`: altas, bajas,
  reconstrucción mensual y participación trimestral.
- `tests/periodos-trabajo.test.mjs`: versiones del periodo editado.
- `tests/database-storage.test.mjs` y `tests/guardado.test.mjs`: persistencia,
  errores y guardados parciales entre familias y mensuales.
- `tests/excel-import-regression.test.mjs`: interpretación del Excel.

Ejecuta `node --test tests/vigencia.test.mjs tests/actividad.test.mjs` para
comenzar por fechas e historial, o `npm test` para la suite completa. Las pruebas
usan datos ficticios; los expedientes reales deben permanecer fuera del repositorio.


En Inicio → Pendientes del listado, «Citas próximas» cuenta familias de alta con cita del titular entre hoy y los próximos siete días, ambos incluidos, usando los mismos datos del listado de trabajo. Abre el filtro «Citas próximas» del listado. Es un recordatorio: no añade tareas ni incrementa por sí solo «Familias por revisar». La fecha se compara con hoy, independientemente del mes mensual seleccionado. Las citas pasadas o con fecha inválida no entran en este filtro.

En Altas y bajas, el contador «Altas no incluidas» destaca las familias que siguen de alta pero quedan fuera del recuento al cierre del mes. Al pulsarlo se borra la búsqueda y se activa ese filtro. Resumen mensual muestra el mismo aviso con acceso al filtro. No incluye bajas, familias sin historial para ese mes ni filas sin beneficiarios. Es una advertencia para revisar antes del envío; no bloquea por sí sola la exportación. En los modos manual o desde atenciones, se indica que las altas y bajas no determinan esas cifras.

El listado dispone de un filtro «Altas no incluidas», independiente de «Por revisar», calculado al cierre del mes consultado en el listado (el mes aparece en el filtro activo y en su ayuda). Incluye todas las altas excluidas por las reglas del mensual, aunque hoy tengan cita concertada y no requieran revisión. Ejemplo: una cita válida hoy pero anterior al cierre excluye a la familia si la vigencia sigue caducada al cierre. Se conserva «Altas no incluidas» en Altas y bajas para consultar el mes del resumen.

Altas y bajas mantiene «Ver en listado» en un espacio fijo de la barra de filtros. Se activa al seleccionar «Altas no incluidas», sin añadir filas ni avisos al cambiar el filtro. Abre el listado en el mes del resumen con el filtro independiente de altas no incluidas, sin búsquedas ni selecciones anteriores; así incluye también familias que aún no tienen tareas en «Por revisar». La búsqueda de Altas y bajas no limita este acceso, que muestra todas las altas excluidas del mes.
