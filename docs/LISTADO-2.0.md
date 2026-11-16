# Modelo de listado 2.0: fórmulas y condiciones actuales

Revisión: **06/11/2026**, leyendo el XML de `Modelo  listado v(2.0).xlsx`
y el exportador actual `src/excel-workbook.mjs`. No se modifica la plantilla.
La revisión comprueba fórmulas y reglas guardadas; no ejecuta el motor de Excel
ni verifica su presentación visual en Excel o LibreOffice.

El [inventario completo](LISTADO-2.0-INVENTARIO.md) contiene todas las familias de
fórmulas, sus rangos, las 14 reglas condicionales, sus prioridades y estilos,
las 6 validaciones y los nombres definidos. Incluye la huella SHA-256 del libro
para identificar exactamente qué archivo se documentó.

## Dos comportamientos que hay que distinguir

La **plantilla abierta directamente** calcula con `TODAY()` y aplica un filtro
de vigencia con 90 días de margen. El **Excel trimestral generado desde la app**
recibe familias seleccionadas por su participación trimestral y cambia fórmulas
para conservar ese recuento. No basta con estudiar la plantilla para conocer el
resultado exportado.

| Aspecto | Plantilla guardada | Exportación trimestral desde la app |
| --- | --- | --- |
| Edad G | A fecha de hoy | Al último día del trimestre seleccionado |
| Inclusión Resumen Q | Vigencia válida y no anterior a hoy menos 90 días | `IF(N2="",0,1)`: cuenta personas con titular identificado entre las familias exportadas |
| Alerta J | Vigencia familiar menos hoy | Igual, salvo bajas: muestra «No aplica» |
| Citas | Avisos y validación con hoy | Siguen usando hoy; se permite la cita histórica de una fila de baja |
| Situación y baja | No contienen el estado que añade el exportador | Q/R de Listado muestran situación y mes de baja |
| Bajas | Sin regla específica de situación | Prioridad 1: fila gris, bordes y texto apagado; detiene alertas posteriores |

**Listado!Q y Resumen!Q tienen funciones diferentes.** La primera es situación
añadida por la app; la segunda decide inclusión en los cálculos del resumen.
Marcar una fila exportada como «De baja» afecta a alertas y citas, pero la fórmula
adaptada de Resumen Q no la elimina del total trimestral.

## Estructura del libro

El archivo contiene **Listado** y **Resumen**. El reparto pertenece al libro
mensual independiente. Las fórmulas del listado y auxiliares abarcan filas
**2–2999**: 2998 posiciones. La app mantiene un límite de exportación de
**995 personas** por compatibilidad con plantillas anteriores.

| Columna de Listado | Tipo | Significado |
| --- | --- | --- |
| A | Dato | Número familiar únicamente en la fila del titular; inicia la agrupación. |
| B | Dato | Número de beneficiario. |
| C, D, E | Datos | Nombre, apellidos y documento. |
| F | Fecha | Nacimiento. |
| G | Fórmula | Edad en años completos mediante `DATEDIF`. |
| H | Fecha | Derivación; se usa la del titular para vigencia automática. |
| I | Fecha | Vigencia manual; no se borra al usar origen No. |
| J | Fórmula | Días hasta vencimiento familiar. |
| K | Fórmula | Miembros detectados de la familia, antes de filtrar por vigencia. |
| L | Fecha | Próxima cita individual de esa fila. |
| M | Dato | Origen: Sí/No; vacío se interpreta como Sí en los cálculos. |
| N | Fórmula | Vigencia aplicada para origen No, heredada del titular. |
| O | Texto | Nota de instrucciones/comentarios. La app oculta esta columna. |
| P | Dato interno oculto | Marca «Sí» para menor; permite excepciones de documento y nacimiento. |
| Q, R | Datos añadidos al exportar | Situación y mes de baja. |

En la plantilla están ocultas las columnas 16–25 (P:Y); en Resumen, 14–24 (N:X).
La app hace visibles Q/R de Listado. La fila 1 de Listado se repite al imprimir.

## Cómo se agrupan familias y se detectan personas

Resumen V devuelve 1 cuando `COUNTA(Listado!B:F)>0` en esa fila. No requiere
nombre, documento o nacimiento completos: basta alguna celda de B:F con contenido.
Una fila con solo A o H no cuenta como persona. `COUNTA` también puede contar
una celda con fórmula que devuelve texto vacío.

Resumen N busca la última fila con A no vacía desde la fila 2 hasta la actual,
si V indica persona. Esa posición identifica al titular de la familia. La
agrupación depende del orden de las filas, no de que coincidan los números de A.
Repetir A en cada miembro crea grupos distintos; ordenar personas por separado
puede cambiar su familia. Una persona anterior al primer titular queda sin grupo.

Listado K cuenta las filas con el mismo titular en Resumen N y V=1. Solo muestra
resultado en filas con A. Los huecos no añaden miembros y las personas excluidas
por vigencia siguen formando parte de K.

## Cadena de vigencia y recuento

1. Resumen N identifica la fila del titular.
2. Listado N consulta M, H e I de ese titular. Con No, calcula el menor valor
   entre I y `EDATE(H,3)`; si I está vacía usa solo el límite de tres meses.
   Exige derivación numérica positiva; una I no vacía inválida deja el resultado vacío.
3. Resumen O usa Listado N con origen No, o I con cualquier otro valor de M.
4. El nombre `VigenciasFamilia` apunta a `Resumen!$O:$O`.
5. Listado J consulta ese nombre y resta hoy. `IFERROR` devuelve vacío ante error.
6. Resumen Q de la plantilla devuelve 1 si hay titular y O es numérica positiva
   y mayor o igual que hoy menos 90; en otro caso devuelve 0.

El vencimiento y el día 90 están incluidos. Desde el día 91 no cuenta en la
plantilla. La cita no interviene en esa fórmula Q. Por ejemplo, vencimiento
01/01/2026: cuenta hasta 01/04/2026 y se excluye el 02/04/2026.

Tres meses naturales y 90 días son plazos diferentes. Derivación 31/01/2026
produce límite 30/04/2026; si I indica 01/03/2026, prevalece esa fecha anterior.
Los cálculos no borran la fecha manual.

Estas fórmulas comprueban números positivos, pero no incorporan todas las
restricciones de las validaciones de entrada. Sobrescribir una validación o pegar
datos no equivale a haber validado el expediente con las reglas de la app.

## Auxiliares y resultados del resumen

| Auxiliar Resumen | Función |
| --- | --- |
| N | Fila del titular identificado. |
| O | Vigencia familiar usada. |
| P | 1 si la cita escrita es inválida; 0 si está vacía o es válida. |
| Q | 1 si la persona se incluye, 0 si se excluye. |
| R | Miembros incluidos en cada fila de titular. |
| S | Número familiar tomado de A; vacío en miembros. |
| T, U | Edad y nacimiento de la persona. |
| V | Persona detectada antes del filtro. |
| W | Cita de la propia fila, no la cita heredada del titular. |
| X | Origen heredado: No o Sí. |

El nombre `CitasInvalidas` apunta a `Resumen!$P:$P` para el aviso de Listado L.

| Resultado | Cálculo y límite |
| --- | --- |
| C4:C13 | Familias por tamaño 1–10, comparando R con B4:B13. |
| E4 | Personas incluidas de 0–2 años, con nacimiento positivo. |
| E5 | Personas incluidas de 3–18 años, con nacimiento positivo. |
| E6 | Personas incluidas de 19–100 años, con nacimiento positivo. |
| F4 | Filas con número familiar y al menos un miembro incluido. |
| G4 | Suma de Q: personas incluidas. |
| B20 | Suma de V menos suma de Q: personas excluidas. |
| E20 | Suma de V: total registrado. |
| B25 | Personas de origen distinto de No, incluidas y excluidas. |
| E25 | Personas de origen No, incluidas y excluidas. |

Se debe cumplir `G4+B20=E20` y `B25+E25=E20`. Las personas sin titular se
incluyen en B25 porque su origen vacío es distinto de No. Los grupos por edad
pueden sumar menos que G4 por nacimientos ausentes o edades fuera de 0–100.
Las familias mayores de 10 pueden contar en F4/G4 sin aparecer en C4:C13.
Los grupos del mensual de la app son diferentes: sin edad, 0–2, 3–17 y 18 o más.

## Todos los formatos condicionales actuales

Un color es un aviso visual: no borra datos ni cambia por sí mismo el recuento.
Menor prioridad numérica significa evaluación anterior. Todas estas reglas tienen
`stopIfTrue=1` salvo las prioridades 33, 34 y 35. Las fórmulas exactas y estilos
XML están en el inventario, incluidas las referencias absolutas con `$`.

| Prioridad | Rango | Condición | Aspecto |
| --- | --- | --- | --- |
| 3 | L2:L2999 | J negativo y cita vacía; también puede avisar en miembros, no solo titular. | Amarillo |
| 18 | I2:I2999 | Titular, origen distinto de No y vigencia manual vacía. | Amarillo |
| 19 | H2:H2999 | Titular y derivación vacía. | Amarillo |
| 20 | F2:F2999 | Fila con A, datos C:F o marca P=Sí; falta nacimiento. Exime miembro P=Sí, nunca titular. | Amarillo |
| 21 | E2:E2999 | Misma detección/excepción; documento vacío tras quitar espacios. | Amarillo |
| 23 | M2:M2999 | Origen escrito distinto de Sí/No, o Sí escrito en un miembro sin A. | Rojo, texto blanco |
| 25 | N2:N2999 | N tiene valor pero el origen del titular es Sí. | Amarillo |
| 26 | L2:L2999 | Cita no vacía y auxiliar CitasInvalidas=1. | Rojo, texto blanco |
| 27 | E2:E2999 | Documento no vacío repetido en E2:E2999. Escapa comodines `~`, `*`, `?`. | Rojo, texto blanco |
| 28 | E2:E2999 | Documento vacío y edad numérica mayor de 18. | Amarillo |
| 29 | F2:F2999 | Nacimiento escrito que incumple la regla de fecha. | Rojo, texto blanco |
| 33 | J2:J2999 | Valor menor que 0. | Rojo, texto blanco |
| 34 | J2:J2999 | Valor mayor que 0. | Verde |
| 35 | A2:L2999 | A no vacía: fila de titular. | Fondo claro, fuente negra y bordes |

J=0 no activa ninguno de los dos colores específicos de alerta. La detección de
duplicados con `COUNTIF` no distingue mayúsculas y minúsculas; no normaliza los
espacios internos ni elimina filas. No hay regla actual que marque M vacía.
La condición de N con origen Sí normalmente no se activa mientras su fórmula
permanezca intacta; puede revelar un valor sobrescrito.

## Todas las validaciones de entrada

Las seis reglas permiten vacío y muestran error. Las fechas deben ser números
enteros de Excel, sin hora; escribir texto con aspecto de fecha no garantiza
que sea una fecha numérica.

| Rango | Regla |
| --- | --- |
| F2:F2999 | Entre 01/01/1900 y hoy. |
| H2:H2999 | Entre `EDATE(TODAY(),-36)` y hoy. |
| L2:L2999 | Hoy o futura, vigencia familiar numérica positiva y cita como máximo vigencia + 90. Puede anticiparse al vencimiento. |
| I3 I6:I17 I19:I2999 | Entre hoy menos 12 meses y hoy más 48 meses. |
| I2 I4:I5 I18 | Misma regla de vigencia, con otro mensaje de error heredado. |
| M2:M2999 | Lista de texto «Sí,No»; vacío permitido y equivalente a Sí para el cálculo. |

La validación de I está fragmentada, pero cubre I2:I2999. El segundo grupo conserva
un mensaje que habla de «Derivación» aunque valida vigencia; no cambia su fórmula.
No se detectan validaciones de entrada en Resumen ni reglas adicionales para A,
B, C, D, E, G, J, K, N o P en esta plantilla.

## Qué transforma el exportador

`app.js` selecciona `familiasRecuentoTrimestral` antes de exportar. El escritor
localiza las hojas por nombre y relaciones del libro, no por `sheet1.xml` fijo.
Escribe A–F, H, I, L y, en 2.0, M/P/Q/R. Normaliza nombres, documentos y fechas
para el Excel; conserva la vigencia manual en I. Ordena altas antes de bajas.

Además de las diferencias de la primera tabla:

- Amplía la tabla y su filtro hasta A1:R2999.
- Sustituye las fórmulas compartidas de J por fórmulas independientes con el caso
  «De baja», para conservar las fórmulas de todas las filas.
- Añade formato condicional de baja en A2:R2999 con prioridad 1 y `stopIfTrue=1`.
  Incrementa en uno las prioridades existentes.
- Envuelve la validación de L con `OR($Q2="De baja", reglaAnterior)`.
- Limpia resultados de fórmula almacenados y retira la cadena de cálculo para
  evitar mostrar resultados antiguos; pide recálculo automático y completo.
- Retira el nodo `workbookProtection` de la plantilla.

El libro exportado conserva fórmulas editables, pero no contiene el seguimiento
mensual completo de la aplicación. Añadir filas en el Excel exportado puede
modificar sus totales: la participación fue seleccionada al exportar, no se
reconstruye desde un historial dentro del propio XLSX.

## Cómo mantener el control al cambiar el modelo

1. Guarda el libro en Excel y ejecuta desde la raíz
   `python3 tools/documentar-listado.py` para actualizar el inventario.
2. Revisa el cambio de huella, rangos, grupos de fórmula, validaciones y prioridades.
   El script solo lee fórmulas y configuración, no publica valores personales.
3. Contrasta en una copia con datos ficticios: vencimiento hoy, día 90 y 91,
   cita vacía/inválida, origen No con vigencia menor, menor sin fecha, duplicados,
   huecos en una familia y familia de más de 10 miembros.
4. Genera también un trimestral desde la app y revisa edades al cierre,
   participación conservada de bajas, fila gris y «No aplica» en J.
5. Recalcula en Excel o LibreOffice y comprueba las igualdades de totales.

El extractor utiliza solo la biblioteca estándar de Python y agrupa fórmulas
compartidas verticales de este modelo. No evalúa fórmulas ni sustituye la revisión
del libro recalculado. Para el flujo general consulta [Código y datos](CODIGO-Y-DATOS.md).
