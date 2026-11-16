# Revisión para la primera prueba con una entidad

Fecha: 29/10/2026. Versión revisada: 0.9.0-beta.1.

Esta revisión procede del código y de los recorridos de trabajo. Las dificultades
propuestas todavía deben contrastarse observando a la entidad. No son resultados
de una prueba con usuarios.

## Corrección incorporada: titulares adultos

La validación impedía marcar al titular como menor, pero una fecha de nacimiento
inferior a 18 años podía guardarse con esa marca desactivada. La validación común
exige ahora al menos 18 años, incluso al editar casillas de un registro incompleto.
El día exacto del 18.º cumpleaños se admite. El mensaje identifica el nacimiento
que hay que revisar.

La importación comprueba también al titular: informa de la fila rechazada y no
convierte al siguiente miembro en titular. Las fichas existentes no se borran ni
se reasignan automáticamente: una ficha que incumpla la regla aparece pendiente
de revisión y bloquea su exportación trimestral. En el formulario se explica la
edad mínima y se impide elegir a un miembro menor como titular.

Fuentes: [validación](src/validacion.mjs), [edición del listado](src/edicion-listado.mjs),
[importación](src/excel-import.mjs) y [formulario y pendientes](src/app.js).

## Mejoras que conviene comprobar en la cita

| Prioridad | Situación observada en el código | Mejora propuesta | Cómo comprobar si hace falta |
| --- | --- | --- | --- |
| Alta | Trimestre de trabajo y mes de cierre se seleccionan por separado; una baja afecta al mes mostrado. | Mostrar el periodo de efecto junto a la acción y, en Mensual, «Cierre de octubre → previsión de noviembre». | Pedir una baja en octubre y un alta en noviembre; observar si comprueba el periodo sin ayuda. |
| Alta | Cargar Excel actualiza todo el listado y da de baja a las familias ausentes; la confirmación muestra cantidades y omisiones, pero no una relación de altas, cambios y bajas. | Vista previa con el efecto del archivo antes de guardar y texto «Actualizar listado completo». | Preguntar qué espera al cargar un Excel con una sola familia. No probarlo en datos reales. |
| Alta | El guardado automático admite registros incompletos; los estados y la zona de pendientes indican problemas por separado. | Mantener juntos «Cambios guardados» y «Faltan datos para entregar», sin confundir validación con almacenamiento. | Pedir localizar y corregir un documento vacío desde Inicio. |
| Alta | Los Excel permiten entregar y trasladar el listado, pero no son una copia completa de mensuales, repartos e historial. | Preparar una exportación y recuperación completas antes de usar varios equipos de forma habitual. | Averiguar cuántas personas y ordenadores intervienen y cómo se reparten el trabajo. |
| Media | La primera fila tiene un estilo distinto, pero la columna Nombre no presenta una etiqueta visible de titular. | Probar una indicación breve de titular y explicar que sus fechas se comparten. | Pedir localizar al titular y renovar la vigencia sin indicar la fila. |
| Media | Al generar un Excel, el navegador solicita una descarga y escritorio lo guarda y trata de abrirlo. | Dar acceso claro al archivo o a su ubicación tras guardarlo, cuando la plataforma lo permita. | Comprobar si encuentra el archivo sin generar una segunda copia. |
| Media | El mensual admite recuento automático, manual y atenciones guardadas. Ahora los avisos explican qué modo está activo. | Mantener el automático como recorrido principal y comprobar que las opciones menos frecuentes no distraigan. | Abrir un mes manual y pedir explicar por qué no cambian sus cifras al registrar una baja. |
| Media | En Altas y bajas el contador de bajas incluye archivadas; la vista Todas se limita al trimestre y el filtro De baja sí incluye archivadas. | Aclarar el alcance de Todas o hacer coincidir su alcance con los contadores. | Buscar en un mes de otro trimestre una familia que siga de baja. |
| Media | Borrar una familia, darla de baja y eliminar bajas anteriores tienen efectos distintos; la limpieza elimina historial y no se deshace desde el listado. | Reservar la limpieza para mantenimiento y mantener «Dar de baja» como acción habitual. | Pedir una baja y observar si busca la papelera. No ejecutar limpiezas durante la formación. |

No se han añadido estas funciones de forma conjunta: la sesión servirá para
elegir cuáles resuelven problemas reales antes de ampliar la interfaz.

## Material para observar y enseñar

El listado incorpora un selector **Tabla / Listado y ficha** para comparar ambos
recorridos con los mismos datos. El segundo modo muestra una fila por titular y permite buscar a cualquier miembro; pulsar una fila
o Ver ficha abre a su familia en una pantalla propia y señala al miembro elegido.
Los datos comunes aparecen una sola vez, antes del titular y los miembros.
Al volver se recuperan búsqueda, filtros, foco y posición. La guía, el guion y la
hoja de comentarios permiten registrar la vista utilizada y la ayuda necesaria.

En [docs/sesion-entidad](docs/sesion-entidad/LEEME.md) se incluyen:

- guía de introducción de cuatro páginas, imprimible y sin vocabulario de desarrollo;
- hoja de observación y comentarios para participante y acompañante;
- guion de 45 minutos con consignas neutrales y resultados esperados;
- Excel ficticio de tres familias y seis personas, y su fuente editable;
- generador que comprueba importación, edades, baja continuada, alta posterior,
  conservación del trimestre y cantidades de reparto del ejercicio.

## Verificación

Las comprobaciones de código cubren la validación de edad, el límite del cumpleaños,
la edición, el alta de familias y la importación sin promover miembros de familias
rechazadas. Pasan los 30 archivos de pruebas y la compilación de la app.
El material de práctica se ha verificado por importación y recuento con los módulos
reales para octubre y noviembre de 2026; también se han comprobado los enlaces
locales y la estructura de los documentos HTML.

Se ha probado en Chromium el cambio de vistas, la conservación de filtros, el
guardado compartido, la revisión desde Inicio, la edad del titular, la condición
de menor, Servicios Sociales, Deshacer, añadir y quitar miembros, las bajas, la
consulta histórica, la preferencia de vista, el Excel y la impresión de una ficha.
Se ha revisado también la presentación en escritorio y en una ventana estrecha.
La comprobación del recorrido en dos pantallas incluye la apertura por la fila y
por Ver ficha, la persona seleccionada, el regreso con búsqueda, filtros, foco y
desplazamiento conservados, la vuelta desde la navegación y el alta de una familia
nueva directamente en su ficha.

Queda para la cita la observación del uso por una entidad y la comprobación del
flujo de correo en el ordenador que se utilizará en la reunión.
