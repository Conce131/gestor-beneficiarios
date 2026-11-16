# Guion para probar la aplicación con una entidad

Duración orientativa: 45 minutos. Si solo hay 25 minutos, realiza las tareas 1, 4,
5 y 6. Este guion es para quien acompaña la sesión; entrega al participante la
[guía de primeros pasos](guia-introduccion.html) y usa la [hoja de comentarios](hoja-feedback.html).

El objetivo es comprobar si una persona de la entidad puede encontrar una familia,
actualizar sus datos y preparar un mensual entendiendo a quién está contando.
La cita también debe aclarar qué tareas de su trabajo real quedan sin cubrir.

## Antes de la cita

- Prepara el ordenador, ratón, tamaño de texto y aplicación que se usarán realmente.
  Confirma que se puede abrir el Excel generado. Prueba también el destino de las
  descargas; no dejes esta comprobación para el final de la reunión.
- Usa un entorno de prueba vacío. En navegador, un perfil separado; en escritorio,
  una cuenta de usuario del ordenador preparada para la prueba. No cargues el
  archivo de ensayo sobre los datos de trabajo de la entidad.
- Lleva la guía y una hoja de comentarios por participante. Ten disponible el
  [listado ficticio](familias-ficticias.xlsx), preparado para octubre de 2026.
- En Trimestral, selecciona el trimestre de trabajo de la prueba. Si aparece
  «Consulta», pulsa **Trabajar en este trimestre**. Anota el mes que muestra
  **Altas y bajas desde**; será el mes inicial de la prueba. No cambies los datos
  de trabajo reales para ensayar.
- Ve a **Trimestral → Cargar Excel → Seleccionar Excel** y carga el archivo ficticio.
  Confirma sus **3 familias y 6 beneficiarios**. El informe debe indicar cero filas
  omitidas. En Mensual elige el mismo mes de prueba y comprueba el recuento automático.
- Ensaya una vez el recorrido en otro entorno de prueba. Una reimportación no
  elimina las bajas ni las altas que hayas registrado durante el ensayo.

En este guion, **octubre de 2026** es el mes inicial de ejemplo y **noviembre** el
siguiente. Si la cita es en otro mes, sustituye ambos por tus dos meses de prueba y
regenera el archivo con `node tools/preparar-demo-entidad.mjs AAAA-MM`. El generador
ajusta las fechas y comprueba los mismos totales. Usa siempre un mes que tenga
historial desde la importación, no uno anterior.

Mes inicial de la sesión: ____________________ · Mes siguiente: ____________________

## 0–5 minutos: escuchar antes de enseñar

Puedes empezar así:

> Vamos a probar si la aplicación te ayuda en tu trabajo. Si algo no se entiende,
> lo anotaremos para cambiarlo. No estamos evaluando cómo manejas el ordenador.
> Mientras la usas, cuéntame qué estás buscando y qué esperas que ocurra.

Preguntas iniciales:

1. ¿Cómo recibes una familia nueva y qué haces después con sus datos?
2. ¿Qué documento preparas al terminar el mes? ¿Quién lo revisa?
3. ¿Qué parte te lleva más tiempo o te obliga a comprobar datos varias veces?

Anota las respuestas. No des por hecho que su proceso coincide con el de otras
entidades. Explica que hoy usaréis datos inventados y no enviaréis correos reales.

## 5–9 minutos: orientación breve

Muestra solo **Inicio**, **Trimestral → Listado** y **Mensual → Altas y bajas**.
Explica el guardado al salir de la casilla y que el trimestre y el mes de cierre
se eligen por separado. En Listado, muestra el selector **Tabla / Listado y ficha**
y anota con cuál empieza. En el segundo modo, una fila o **Ver ficha** abre la
familia completa en otra pantalla; **Volver al listado** recupera la búsqueda.
Presenta una tarea, no todos los botones.

Deja que la persona maneje el ratón. Si pide ayuda, registra primero dónde se ha
atascado. Da una pista antes de hacer tú el paso. Si tras unos 45–60 segundos no
puede avanzar, pregunta qué está buscando y ayúdala; no hace falta alargar la duda.

## 9–32 minutos: seis tareas prácticas

### 1. Encontrar una familia · 3 minutos

**Consigna:** «Ha llamado Alba Ensayo. Localiza su familia y dime cuántas personas
tiene». No indiques todavía qué buscador usar.

**Resultado esperado:** familia #1, dos personas. Puede localizarla por nombre,
documento PRUEBA-001 o número de familia. Si usa un filtro, comprueba que después
sabe recuperar el listado con **Todas**.

**Observa:** si distingue el número de familia del número de personas y si reconoce
la primera fila como titular. Anota las palabras que utiliza para referirse al listado.

### 2. Actualizar datos de la familia · 4 minutos

**Consigna:** «Alba trae una renovación. Su nueva vigencia es el 31/12/2028.
Actualízala y comprueba que se ha guardado».

**Resultado esperado:** cambia la vigencia en la fila del titular (Tabla) o en el
bloque común de la ficha, sale del campo y reconoce el guardado. La vigencia es
compartida por la familia. Si entró desde el listado de personas, sabe regresar.

**Observa:** si busca un botón Guardar, si confunde derivación con nacimiento y
si comprende por qué no puede editar una fecha compartida en la fila del menor.

### 3. Comprender un error y un pendiente · 4 minutos

**Consigna:** «En este ensayo, escribe 10/04/2016 como nacimiento de Alba y comprueba
qué te dice la aplicación». Después pide recuperar el dato anterior con **Escape**.

**Resultado esperado:** no acepta al titular menor de 18 años; el nacimiento
guardado sigue siendo el anterior (10/04/1985 en el archivo de 2026). No cambies de
titular para forzar este ejercicio.

Si queda tiempo, borra el documento PRUEBA-003 de Carla, sal de la casilla y ve a
Inicio. Pide localizarla mediante **Familias por revisar** y volver a escribir
PRUEBA-003. Así se ve que un dato puede estar guardado y la familia seguir incompleta.
Antes de seguir, quita el filtro con **Todas**.

**Observa:** si puede explicar el aviso y qué dato corregiría sin que se lo señales.

### 4. Registrar una baja que continúa · 4 minutos

**Consigna:** «Carla Taller deja de participar desde octubre. Registra su baja y
comprueba cómo queda noviembre».

**Resultado esperado:** en **Mensual → Altas y bajas**, octubre de 2026, da de baja
a la familia #3. Octubre pasa a **2 familias y 5 beneficiarios**. En noviembre
siguen siendo **2 y 5**. Carla sigue de baja sin tener que marcarla otra vez.

**Observa:** si comprueba el mes antes de actuar y si confunde baja con borrar.
Pregunta: «¿Qué esperabas que pasara al cambiar de mes?».

### 5. Registrar la vuelta de esa familia · 3 minutos

**Consigna:** «Carla vuelve en noviembre. Haz que cuente de nuevo desde noviembre
y comprueba que octubre se mantiene».

**Resultado esperado:** alta de #3 en noviembre, **3 familias y 6 beneficiarios**.
Al volver a octubre siguen **2 familias y 5 beneficiarios**. No hay que darla de
alta en octubre para que cuente en noviembre.

**Observa:** si puede hacerlo con menos ayuda que en la tarea anterior. Esta es
una oportunidad para comprobar aprendizaje, no para afirmar todavía que todo el
flujo se entiende sin formación.

### 6. Preparar y encontrar el Excel mensual · 5 minutos

**Consigna:** «Prepara el resumen de octubre para ENTIDAD DE PRUEBA, genera el
Excel y enséñame dónde está guardado. No lo envíes».

**Resultado esperado:** elige octubre, escribe la entidad y genera el Excel mensual.
Lo encuentra y comprueba **2 familias, 5 beneficiarios**, entidad y mes.
Los grupos de edad son: **0** menores sin edad conocida, **1** de 0–2 años,
**1** de 3–17 años y **3** de 18 años o más.

**Observa:** si busca el mensual desde Listado, si reconoce el archivo correcto y
si sabe qué haría después para entregarlo. Generar el archivo no envía un correo.

## 32–36 minutos: una tarea adicional, si procede

Para comparar las dos vistas, vuelve a Listado, cambia de **Tabla** a **Listado y
ficha** o al contrario, y pide encontrar a Bruno Muestra y cambiar su vigencia
al 31/12/2028. Anota el resultado y qué vista prefiere para esta tarea. Utiliza
otra familia para no repetir exactamente los pasos de Alba. Si participan varias
personas, alterna la vista con la que empiezan: aprender primero con una puede
hacer que la segunda parezca más fácil.

Si la comparación ocupa estos minutos, deja las tareas siguientes para otra sesión.
Elige la que más se parezca al trabajo real de la entidad:

- **Añadir una familia:** crear una titular adulta y un miembro menor. Revisar el
  documento opcional del menor. Hazlo después de las seis tareas para no alterar
  sus resultados esperados. Anota el número nuevo y sus datos inventados.
- **Reparto:** en octubre, introducir 10 envases de leche. Con las dos familias
  incluidas del ejercicio, salen **4 envases para la familia de 2 miembros** y
  **6 para la de 3 miembros**. No hay redondeo en este ejemplo.
- **Comparar con el trimestral:** el trimestre de la prueba conserva la participación
  de Carla: **3 familias y 6 personas**. El cierre de octubre cuenta **2 y 5**.
  Pregunta cómo explicaría esa diferencia.

## 36–43 minutos: recoger comentarios

Entrega la hoja o completa las respuestas con sus palabras. Evita preguntas que
sugieran la respuesta, como «¿A que ahora es más fácil?».

- «¿En qué momento no tenías claro cómo seguir?»
- «¿Qué esperabas ver en esa pantalla?»
- «¿Cómo llamarías tú a ese botón?»
- «¿Qué tarea de tu día a día no hemos podido hacer?»
- «Si mañana tuvieras que preparar el cierre sin mí, ¿qué necesitarías?»

Escoge con la persona **un cambio prioritario** y anota también lo que conviene
mantener. Si participa más de una persona, recoge sus respuestas por separado
antes de comentarlas en grupo.

## 43–45 minutos: cerrar con una próxima acción

Recapitula los problemas observados con ejemplos concretos y acuerda qué se
revisará primero. No prometas fechas ni cambios que aún no estén decididos.
Explica cómo podrá comunicar una duda posterior: pantalla, paso y mensaje exacto.

La primera sesión habrá dado un resultado útil si sabemos:

- qué tareas completó sin ayuda y cuáles requirieron una explicación;
- si entiende la continuidad de bajas y la diferencia entre mensual y trimestral;
- si encontró y comprobó el Excel generado;
- cuál es el principal impedimento para usarla en su trabajo real.

## Después de la sesión: convertir notas en cambios

Registra cada incidencia por separado:

| Tarea y pantalla | Qué intentó hacer | Qué ocurrió | Qué esperaba | Ayuda necesaria | Prioridad |
| --- | --- | --- | --- | --- | --- |
| Ejemplo: cerrar octubre, Mensual | Encontrar el Excel generado | Volvió a pulsar Generar porque no encontró la descarga | Un botón para abrir la carpeta | Se explicó la carpeta Descargas | Alta si impide entregar |

Separa la observación de la propuesta: «No encontró dónde estaba el archivo» es
un hecho; «añadir un botón Abrir carpeta» es una posible solución.

Prioriza primero los problemas que causen cifras o cambios incorrectos; después,
los que bloqueen una tarea frecuente; luego, los avisos o nombres que necesiten
explicación. Las preferencias de aspecto van después, salvo que impidan leer o
usar la aplicación. Usa la [revisión de mejoras](../../REVISION-USABILIDAD-2026-10-29.md)
como hipótesis a contrastar, no como preguntas que haya que confirmar.
