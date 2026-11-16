# Revisión de funcionamiento y UX

Fecha: 03/11/2026. Versión: 0.9.0-beta.1.

Se han revisado el guardado local, la edición de familias, las versiones por mes,
Altas y bajas, los mensajes del mensual y las diferencias con el Excel trimestral.
El análisis de diseño se basa en la estructura HTML, los estilos y los recorridos
del código. Esta sesión no incluye una prueba visual interactiva en navegador,
una ejecución de la aplicación nativa ni observación con usuarios.

## Fallos e incoherencias corregidos

| Prioridad | Problema | Resultado de la corrección |
| --- | --- | --- |
| Alta | En escritorio, si fallaba la escritura de mensuales o alimentos, la caché del plugin conservaba el cambio fallido. Una lectura posterior podía devolver datos que no estaban en disco. | Se restaura el valor anterior y se propaga el error. Se ha añadido una regresión con fallo de disco y reintento para ambos almacenes. |
| Media | Altas y bajas decidía si una familia tenía miembros usando su ficha actual antes de reconstruir el mes consultado. Una ficha actualmente vacía podía desaparecer de un mes en el que sí tenía beneficiarios. | Las filas y los contadores utilizan primero la versión del mes. La prueba conserva una familia histórica aunque sus datos actuales estén vacíos. |
| Media | «Fuera del recuento mensual» contaba bajas archivadas, pero el filtro «Fuera del mensual» las ocultaba. Además, «Todas» significaba en realidad familias del trimestre. | «Fuera del mensual» muestra todas las excluidas. La vista inicial se llama «Del trimestre» y existe «Todas (incluye archivadas)». Las fichas vacías no aparecen como familias contabilizables. |
| Media | Una familia sin historial podía aparecer visualmente como de alta en la lista y con un estado correcto en su ficha de referencia. Los filtros de situación podían usar su alta actual para un mes anterior a su registro. | Se distingue «Sin historial» con un estado neutro en ambas vistas y en la ficha. Estas familias no entran en los filtros De alta / De baja del mes sin historial. |
| Media | Al actualizar el estado de la derivación se perdía la indicación del mes efectivo de baja que sí aparecía al abrir la ficha. | La presentación inicial y su actualización utilizan la misma descripción. |
| Media | Tab utilizaba la navegación entre casillas de la tabla también dentro de la ficha, saltando controles como «Menor de edad». Al cambiar una casilla de menor/origen, reconstruir la ficha hacía perder el foco. | La ficha utiliza el orden normal de Tab y recupera el foco en el control cambiado después de guardar. |
| Media | Tras un error de edición o almacenamiento, un guardado posterior podía dejar una marca de campo inválido. Los avisos de campos dependientes se actualizaban indirectamente a través de la revisión de duplicados. | El guardado confirmado limpia la validez anterior. Los avisos se actualizan expresamente y Escape vuelve a calcular el mensaje del dato recuperado. |
| Baja | El texto exportado decía «Resumen y Reparto» sin aclarar que se refería a las hojas del Excel trimestral, aunque el mensual aplica una condición de cita diferente. | El aviso identifica el Excel trimestral y explica la diferencia con el mensual. No se han modificado las fórmulas ni las reglas de inclusión. |
| Baja | El resaltado de filas mensuales solo respondía al ratón y las tarjetas no respetaban la preferencia de reducir movimiento. | Las filas también se resaltan al recibir foco de teclado y se desactiva el desplazamiento animado de tarjetas si se solicita reducir movimiento. |

Fuentes principales: [guardado mensual](src/mensual-storage.js),
[alimentos](src/reparto-storage.js), [Altas y bajas](src/altas-view.js),
[ficha](src/fichas-familia.js), [interacciones](src/app.js),
[estilos](src/presentation.css) y [aviso del Excel](src/reparto.mjs).

## Riesgos y decisiones pendientes

### Escrituras de familias y mensuales: aviso y reintento incorporados

En `saveDB` de [app.js](src/app.js) se guardan primero las familias y después sus
mensuales automáticos. Se ha corregido el tratamiento del fallo de la segunda
escritura: la familia se conserva como guardada y el mensual queda pendiente,
sin presentar el cambio principal como fallido.

Un aviso visible distingue ambos casos e identifica los errores de espacio
insuficiente del navegador y del sistema operativo. «Reintentar guardado» vuelve
a escribir los mensuales pendientes sin repetir la operación de familia. El
aviso no desaparece porque otra acción indique Guardado; se retira tras confirmar
la escritura pendiente. El aviso de salida existente se mantiene mientras haya
mensuales pendientes. Los cálculos se preparan antes de escribir las familias.

Esto no convierte varios archivos en una transacción atómica. Las pruebas de
[guardado](tests/guardado.test.mjs) cubren el orden de las operaciones, el fallo
principal, el fallo de sincronización y el reintento sin repetir el principal.
Pasan estas pruebas, las de ambos almacenes y la compilación de producción.

### Criterios distintos entre el mensual y el Excel trimestral

Las pruebas del Excel verifican expresamente que sus hojas Resumen y Reparto
admiten los primeros 90 días de caducidad sin exigir cita. El mensual de la app
exige cita válida cuando la vigencia está caducada. Por ello pueden dar cifras
distintas con las mismas familias.

El aviso ahora lo explica. Antes de igualar criterios hay que confirmar cuál pide
la entidad para cada entrega, porque cambiarlo altera los resultados del modelo.
Referencias: [pruebas del Excel](tests/excel.test.mjs),
[vigencia del mensual](src/vigencia.mjs) y [recuento trimestral](src/actividad.mjs).

## Mejoras de diseño y experiencia recomendadas

| Prioridad | Mejora | Motivo |
| --- | --- | --- |
| Alta | Mostrar «Cierre de noviembre → previsión de diciembre» junto al periodo mensual. | Evita interpretar el recuento al cierre como la situación de hoy; esta confusión ya apareció durante el uso. |
| Alta | Incorporar una copia completa exportable y su restauración. | El Excel de familias no contiene todos los mensuales, alimentos e historial de la aplicación. La copia local de recuperación tampoco es un traslado completo entre equipos. |
| Alta | Mostrar antes de importar una relación de familias nuevas, modificadas y ausentes que pasarán a baja. | La confirmación actual resume cantidades, pero el alcance de una actualización completa sigue siendo difícil de anticipar. |
| Media | Presentar juntos «Guardado» y «Faltan datos para exportar» con enlace a los pendientes. | Guardar un registro incompleto es válido; ambos estados deben poder entenderse a la vez. |
| Media | Adaptar la ficha al ancho efectivo disponible para los miembros, además del ancho de la ventana. | La derivación, el zoom y las etiquetas pueden estrechar las tarjetas. Conviene contrastar fechas, documentos largos y mensajes de error en ventanas de 980, 1280 y 1600 px, y en móvil. |
| Media | Comprobar con usuarios los iconos de alta, baja y consulta. | Las descripciones ayudan, pero las acciones poco frecuentes pueden necesitar una leyenda breve o texto al recibir foco. |
| Media | Señalar «Edad actual» en las consultas históricas o acordar una edad de referencia para la ficha. | Las fichas muestran versiones de un mes, mientras la edad visible se calcula con la fecha actual. Los recuentos mensuales sí usan su propia referencia. |
| Baja | Consolidar los estilos de cada pantalla en un único lugar. | Actualmente styles.css, interface.css, presentation.css y fichas-familia.css se sobreescriben. Esto favorece diferencias involuntarias entre estados, tamaños de ventana y modos de vista. |

Las propuestas de esta tabla no son resultados de una prueba con usuarios. Las
correcciones anteriores conservan el diseño acordado en la conversación.

## Verificación

- Los 31 archivos de pruebas existentes pasaron en la comprobación inicial.
- Se han añadido regresiones para disco lleno/reintento, versiones históricas,
  filtros con archivadas, fichas sin historial y descripción de baja actualizada.
- La compilación de producción pasa.
- Comprobación final: pasan los 31 archivos de pruebas, incluidas las regresiones añadidas.

El escaneo de derivaciones sigue pendiente, conforme a lo acordado.
