# Ficha actual y recuentos conservados

Las familias tienen una ficha vigente (`fichaActual`) compartida por los periodos.
Las altas y bajas siguen aplicándose desde su mes. Las versiones y participaciones
anteriores se conservan, pero no sustituyen los datos actuales al consultar un mes.
El Excel trimestral selecciona las familias participantes y utiliza su ficha actual.

## Recorrido mensual

El usuario trabaja en noviembre y, a primeros de diciembre, prepara el resumen
de noviembre para prever quién continúa y qué alimentos necesita en diciembre.
La fecha del ordenador no cambia el mes de trabajo.

1. Revisar las familias y las cifras de noviembre.
2. Generar el Excel y preparar el correo para el almacén. Estas acciones no
   confirman un envío ni cambian el periodo.
3. Después del envío, pulsar «Resumen enviado · Pasar a diciembre de 2026».
   La aplicación conserva las cifras y el reparto de noviembre y selecciona
   diciembre como mes de trabajo, listado y resumen.

No hay botones ni avisos de abrir o cerrar meses. Consultar un resumen anterior
mantiene sus cifras guardadas. Las fichas siguen actualizadas; sus correcciones
no recalculan los resúmenes conservados.

Si hay que corregir un resumen anterior, el bloque de recuento pregunta si se
quieren recalcular las cifras con las fichas actuales. «Recalcular cifras» pide
confirmación. «Opciones del recuento» permite editarlas manualmente. También
se pueden corregir la entidad y las cantidades del reparto mediante el guardado
habitual. Pasar al siguiente mes vuelve a conservar ese resumen. Si el siguiente
mes ya está guardado, se recuperan sus cifras y cantidades en lugar de sustituirlas.

El indicador interno `cerrado` se mantiene para leer los archivos existentes;
representa un recuento conservado y no un estado que el usuario deba gestionar.

## Primera apertura tras la actualización

Primero se conservan las fotografías de los mensuales existentes y después se
unifican las fichas. Se utiliza la versión del mes más reciente. Se conserva también
el contenido previo de la ficha en `fichaAntesUnificar`; las versiones originales
no se eliminan. La migración se puede repetir si falla una escritura sin volver
a seleccionar versiones en las familias ya migradas.

La unificación se aplica una sola vez a cada familia sin ficha actual. No se
muestra un aviso permanente en el listado.
No existe fecha de edición en el formato antiguo: el mes más reciente no permite
saber cuál fue la última corrección real. Es necesario revisar esas diferencias,
especialmente si se introdujeron cambios en meses futuros por equivocación.

## Comprobaciones

Pruebas de migración, ficha compartida, recuentos conservados, paso de noviembre
a diciembre y de diciembre a enero, recuperación de meses ya guardados y errores
de almacenamiento. Si falla guardar las cifras no se cambia de periodo; si falla
la selección se intenta restaurar la actualización anterior.

Los recorridos de navegador usan una sesión independiente con datos ficticios.
La migración no se ha comprobado con los archivos reales de la entidad ni en Tauri.
