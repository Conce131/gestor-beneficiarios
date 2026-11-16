# Material para la primera sesión con una entidad

Material inicial preparado el 29/10/2026. La entrega del 04/11/2026 corresponde
a la versión 0.9.0-beta.2 y añade una [guía rápida](guia-rapida.html) y las
[instrucciones de instalación](INSTALACION-PRUEBA.txt). El ZIP de esa entrega
incluye estos dos documentos y la hoja de comentarios. Usa el Excel de prueba
que ya tiene la entidad; no incluye el listado ficticio de este directorio.

| Archivo | Para quién | Cómo usarlo |
| --- | --- | --- |
| [Primeros pasos](guia-introduccion.html) | Persona que aprenderá a usar la aplicación | Abrir en el navegador. Se puede imprimir o guardar como PDF con Ctrl+P. Son cuatro páginas de consulta. |
| [Hoja de comentarios](hoja-feedback.html) | Participante y persona que observa | Imprimir una copia por participante y anotar durante la sesión. |
| [Guion de la sesión](guion-sesion.md) | Persona que presenta la aplicación | Preparar una sesión de unos 45 minutos, con tareas y resultados esperados. |
| [Listado ficticio](familias-ficticias.xlsx) | Entorno de pruebas | Tres familias y seis personas para practicar con resultados conocidos. |
| [Revisión de mejoras](../../REVISION-USABILIDAD-2026-10-29.md) | Responsable de la aplicación | Propuestas que conviene contrastar en la cita y cómo priorizar el feedback. |

Los HTML funcionan sin conexión y no necesitan iniciar sesión. La guía no es una
pantalla de la aplicación. Para imprimir, elige A4, escala 100 % y desactiva los
encabezados y pies automáticos del navegador si añaden una página.

## Preparación del listado ficticio

Usa un entorno de prueba vacío. En el navegador, prepara un perfil separado del de
trabajo. En escritorio, utiliza una cuenta de usuario del ordenador reservada para
pruebas, con la aplicación ya preparada. Instalar otra copia con el mismo nombre
no garantiza tener datos separados.

**No cargues este listado en la base real de una entidad:** la importación da de
baja a las familias que no están en el archivo.

El archivo incluido está preparado para **octubre y noviembre de 2026**. Antes de
cargarlo, comprueba el mes que muestra «Altas y bajas desde» en el trimestre de
trabajo. Ese será el mes de prueba; elige el mismo mes en Mensual. El guion usa
octubre y noviembre como ejemplo. Si la cita es en otro periodo, regenera el
archivo para ese mes como se indica al final de esta página.

Los datos son inventados. Los documentos PRUEBA-001 a PRUEBA-004 son identificadores
de ensayo. El Excel contiene Listado y Resumen, compatibles con Cargar Excel; no
contiene las situaciones que se practicarán después dentro de la aplicación.

Para volver a una situación inicial limpia, prepara otro entorno de prueba vacío.
Volver a importar el archivo no reactiva las bajas guardadas ni borra su historial.

## Mantener estos materiales

La fuente de las familias está en [familias-ficticias.json](familias-ficticias.json).
Desde la carpeta del proyecto, `node tools/preparar-demo-entidad.mjs` vuelve a
generar el Excel y comprueba la importación, las edades y los totales del ejercicio.
Para otro mes, por ejemplo noviembre, usa
`node tools/preparar-demo-entidad.mjs 2026-11`: ajusta las fechas del listado y
verifica la baja y la vuelta en el mes siguiente. No accede a la base de datos de
la aplicación. Regenera antes de cargar; cambiar el archivo no cambia los datos
ya importados en un entorno de ensayo.
