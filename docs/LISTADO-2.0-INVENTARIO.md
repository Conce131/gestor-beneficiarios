# Inventario extraído del Listado 2.0

Generado con `python3 tools/documentar-listado.py`. No contiene valores de expedientes.

Archivo: `Modelo  listado v(2.0).xlsx`. SHA-256: `761632b256ebaece067ed68cac1ca76a040c3672e24c0a7e567c87f1ed86414a`.

Interpretación y diferencias con la exportación: [Modelo actual](LISTADO-2.0.md).

Las fórmulas usan los nombres ingleses y comas del XML. Excel en español puede
mostrar nombres traducidos y punto y coma. El signo `=` se añade para facilitar la lectura.

Las fórmulas equivalentes al copiarlas verticalmente se agrupan por rango.
Se muestra la fórmula de la primera celda indicada; las referencias relativas
cambian con la fila. Las variantes reales se presentan como grupos separados.

## Nombres definidos

- `CitasInvalidas`: `Resumen!$P:$P` (ámbito local: libro).
- `_xlnm.Print_Titles`: `Listado!$1:$1` (ámbito local: 0).
- `VigenciasFamilia`: `Resumen!$O:$O` (ámbito local: libro).

Configuración de cálculo guardada: `{'calcId': '191029', 'forceFullCalc': '1'}`.

## Listado

Celdas con fórmula: **11992**. Grupos: **4**.

Columnas ocultas (índices, A=1): 16–25.

### G2:G2999

```excel
=IF(F2="", "", DATEDIF(F2, TODAY(), "Y"))
```

### J2:J2999

```excel
=IFERROR(IF(ISNUMBER(INDEX(VigenciasFamilia,ROW())),INDEX(VigenciasFamilia,ROW())-TODAY(),""),"")
```

### K2:K2999

```excel
=IF(A2="","",COUNTIFS(Resumen!$N$2:$N$2999,ROW(),Resumen!$V$2:$V$2999,1))
```

### N2:N2999

```excel
=IFERROR(IF(OR(INDEX(Resumen!$N:$N,ROW())="",INDEX($M:$M,INDEX(Resumen!$N:$N,ROW()))<>"No"),"",IF(AND(ISNUMBER(INDEX($H:$H,INDEX(Resumen!$N:$N,ROW()))),INDEX($H:$H,INDEX(Resumen!$N:$N,ROW()))>0),IF(INDEX($I:$I,INDEX(Resumen!$N:$N,ROW()))=0,EDATE(INDEX($H:$H,INDEX(Resumen!$N:$N,ROW())),3),IF(AND(ISNUMBER(INDEX($I:$I,INDEX(Resumen!$N:$N,ROW()))),INDEX($I:$I,INDEX(Resumen!$N:$N,ROW()))>0),MIN(INDEX($I:$I,INDEX(Resumen!$N:$N,ROW())),EDATE(INDEX($H:$H,INDEX(Resumen!$N:$N,ROW())),3)),"")),"")),"")
```

### Formatos condicionales (14 reglas)

Menor número de prioridad se evalúa primero. `stopIfTrue=1` detiene las reglas posteriores para la celda.

**Prioridad 3 · L2:L2999**

Atributos: `{'type': 'expression', 'dxfId': '18', 'priority': '3', 'stopIfTrue': '1'}`.

```excel
=AND($J2<0,L2="")
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF000000" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFFFE699" /><ns0:bgColor rgb="FFFFE699" /></ns0:patternFill></ns0:fill></ns0:dxf>
```

</details>

**Prioridad 18 · I2:I2999**

Atributos: `{'type': 'expression', 'dxfId': '21', 'priority': '18', 'stopIfTrue': '1'}`.

```excel
=AND($A2<>"",$M2<>"No",$I2="")
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF000000" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFFFE699" /><ns0:bgColor rgb="FFFFE699" /></ns0:patternFill></ns0:fill><ns0:border><ns0:left style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:left><ns0:right style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:right><ns0:top style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:top><ns0:bottom style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:bottom></ns0:border></ns0:dxf>
```

</details>

**Prioridad 19 · H2:H2999**

Atributos: `{'type': 'expression', 'dxfId': '22', 'priority': '19', 'stopIfTrue': '1'}`.

```excel
=AND($A2<>"",$H2="")
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF000000" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFFFE699" /><ns0:bgColor rgb="FFFFE699" /></ns0:patternFill></ns0:fill><ns0:border><ns0:left style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:left><ns0:right style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:right><ns0:top style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:top><ns0:bottom style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:bottom></ns0:border></ns0:dxf>
```

</details>

**Prioridad 20 · F2:F2999**

Atributos: `{'type': 'expression', 'dxfId': '24', 'priority': '20', 'stopIfTrue': '1'}`.

```excel
=AND(OR($A2<>"",COUNTA($C2:$F2)>0,$P2="Sí"),$F2="",OR($A2<>"",$P2<>"Sí"))
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF000000" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFFFE699" /><ns0:bgColor rgb="FFFFE699" /></ns0:patternFill></ns0:fill><ns0:border><ns0:left style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:left><ns0:right style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:right><ns0:top style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:top><ns0:bottom style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:bottom></ns0:border></ns0:dxf>
```

</details>

**Prioridad 21 · E2:E2999**

Atributos: `{'type': 'expression', 'dxfId': '26', 'priority': '21', 'stopIfTrue': '1'}`.

```excel
=AND(OR($A2<>"",COUNTA($C2:$F2)>0,$P2="Sí"),TRIM($E2&"")="",OR($A2<>"",$P2<>"Sí"))
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF000000" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFFFE699" /><ns0:bgColor rgb="FFFFE699" /></ns0:patternFill></ns0:fill><ns0:border><ns0:left style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:left><ns0:right style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:right><ns0:top style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:top><ns0:bottom style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:bottom></ns0:border></ns0:dxf>
```

</details>

**Prioridad 23 · M2:M2999**

Atributos: `{'type': 'expression', 'dxfId': '16', 'priority': '23', 'stopIfTrue': '1'}`.

```excel
=AND(M2<>"",OR(AND(M2<>"Sí",M2<>"No"),AND(M2="Sí",$A2="")))
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FFFFFFFF" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFCC0000" /><ns0:bgColor rgb="FFCC0000" /></ns0:patternFill></ns0:fill></ns0:dxf>
```

</details>

**Prioridad 25 · N2:N2999**

Atributos: `{'type': 'expression', 'dxfId': '15', 'priority': '25', 'stopIfTrue': '1'}`.

```excel
=AND(N2<>"",IFERROR(INDEX($M:$M,LOOKUP(2,1/($A$2:$A2<>""),ROW($A$2:$A2)))="Sí",FALSE))
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF000000" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFFFE699" /><ns0:bgColor rgb="FFFFE699" /></ns0:patternFill></ns0:fill></ns0:dxf>
```

</details>

**Prioridad 26 · L2:L2999**

Atributos: `{'type': 'expression', 'dxfId': '17', 'priority': '26', 'stopIfTrue': '1'}`.

```excel
=AND(L2<>"",INDEX(CitasInvalidas,ROW())=1)
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FFFFFFFF" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFCC0000" /><ns0:bgColor rgb="FFCC0000" /></ns0:patternFill></ns0:fill></ns0:dxf>
```

</details>

**Prioridad 27 · E2:E2999**

Atributos: `{'type': 'expression', 'dxfId': '25', 'priority': '27', 'stopIfTrue': '1'}`.

```excel
=AND(LEN(TRIM(E2&""))>0,COUNTIF($E$2:$E$2999,SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(E2,"~","~~"),"*","~*"),"?","~?"))>1)
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FFFFFFFF" /></ns0:font><ns0:numFmt numFmtId="0" formatCode="General" /><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFCC0000" /><ns0:bgColor rgb="FFCC0000" /></ns0:patternFill></ns0:fill></ns0:dxf>
```

</details>

**Prioridad 28 · E2:E2999**

Atributos: `{'type': 'expression', 'dxfId': '14', 'priority': '28', 'stopIfTrue': '1'}`.

```excel
=IFERROR(AND(LEN(TRIM(E2&""))=0,ISNUMBER(G2),G2>18),FALSE)
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF000000" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFFFE699" /><ns0:bgColor rgb="FFFFE699" /></ns0:patternFill></ns0:fill><ns0:border><ns0:left style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:left><ns0:right style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:right><ns0:top style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:top><ns0:bottom style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:bottom></ns0:border></ns0:dxf>
```

</details>

**Prioridad 29 · F2:F2999**

Atributos: `{'type': 'expression', 'dxfId': '23', 'priority': '29', 'stopIfTrue': '1'}`.

```excel
=AND(F2<>"",NOT(IFERROR(AND(ISNUMBER(F2),F2=INT(F2),F2>=DATE(1900,1,1),F2<=TODAY()),FALSE)))
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FFFFFFFF" /></ns0:font><ns0:fill><ns0:patternFill patternType="solid"><ns0:fgColor rgb="FFCC0000" /><ns0:bgColor rgb="FFCC0000" /></ns0:patternFill></ns0:fill></ns0:dxf>
```

</details>

**Prioridad 33 · J2:J2999**

Atributos: `{'type': 'cellIs', 'dxfId': '20', 'priority': '33', 'operator': 'lessThan'}`.

```excel
=0
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:b /><ns0:color rgb="FFFFFFFF" /></ns0:font><ns0:fill><ns0:patternFill><ns0:bgColor rgb="FFCC0000" /></ns0:patternFill></ns0:fill></ns0:dxf>
```

</details>

**Prioridad 34 · J2:J2999**

Atributos: `{'type': 'cellIs', 'dxfId': '19', 'priority': '34', 'operator': 'greaterThan'}`.

```excel
=0
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:color rgb="FF006600" /></ns0:font><ns0:fill><ns0:patternFill><ns0:bgColor rgb="FFCCFFCC" /></ns0:patternFill></ns0:fill><ns0:border><ns0:left /><ns0:right /><ns0:top /><ns0:bottom /></ns0:border></ns0:dxf>
```

</details>

**Prioridad 35 · A2:L2999**

Atributos: `{'type': 'expression', 'dxfId': '27', 'priority': '35'}`.

```excel
=$A2<>""
```

<details><summary>Estilo diferencial exacto</summary>

```xml
<ns0:dxf xmlns:ns0="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><ns0:font><ns0:b /><ns0:sz val="11" /><ns0:color rgb="FF000000" /><ns0:name val="Arial" /><ns0:family val="2" /><ns0:charset val="1" /></ns0:font><ns0:fill><ns0:patternFill><ns0:bgColor theme="0" tint="-4.9989318521683403E-2" /></ns0:patternFill></ns0:fill><ns0:border diagonalUp="0" diagonalDown="0"><ns0:left style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:left><ns0:right style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:right><ns0:top style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:top><ns0:bottom style="thin"><ns0:color theme="2" tint="-9.9948118533890809E-2" /></ns0:bottom></ns0:border></ns0:dxf>
```

</details>

### Validaciones de entrada (6)

**F2:F2999**

Configuración y mensajes: `{'type': 'custom', 'allowBlank': '1', 'showErrorMessage': '1', 'errorTitle': 'Fecha incorrecta', 'error': 'Nacimiento: desde 01/01/1900 hasta hoy. Revisa el año y escribe una fecha real.', 'promptTitle': 'Fecha en formato dd/mm/aaaa', 'prompt': 'Nacimiento: desde 01/01/1900 hasta hoy.', 'sqref': 'F2:F2999'}`.

```excel
=OR(F2="",IFERROR(AND(ISNUMBER(F2),F2=INT(F2),F2>=DATE(1900,1,1),F2<=TODAY()),FALSE))
```

**H2:H2999**

Configuración y mensajes: `{'type': 'custom', 'allowBlank': '1', 'showErrorMessage': '1', 'errorTitle': 'Fecha incorrecta', 'error': 'Derivación: Revisar y escribir una fecha correcta.', 'promptTitle': 'Fecha en formato dd/mm/aaaa', 'prompt': 'Derivación: desde hace 3 años hasta hoy.', 'sqref': 'H2:H2999'}`.

```excel
=OR(H2="",IFERROR(AND(ISNUMBER(H2),H2=INT(H2),H2>=EDATE(TODAY(),-36),H2<=TODAY()),FALSE))
```

**L2:L2999**

Configuración y mensajes: `{'type': 'custom', 'allowBlank': '1', 'showErrorMessage': '1', 'errorTitle': 'Próxima cita no válida', 'error': 'La cita debe ser de hoy o futura. Puede ser anterior al vencimiento y como máximo 90 días después de la vigencia.', 'sqref': 'L2:L2999'}`.

```excel
=OR(L2="",IFERROR(AND(ISNUMBER(L2),L2=INT(L2),ISNUMBER(INDEX(VigenciasFamilia,ROW())),INDEX(VigenciasFamilia,ROW())>0,L2>=TODAY(),L2<=INDEX(VigenciasFamilia,ROW())+90),FALSE))
```

**I3 I6:I17 I19:I2999**

Configuración y mensajes: `{'type': 'custom', 'allowBlank': '1', 'showInputMessage': '1', 'showErrorMessage': '1', 'errorTitle': 'Error de fecha', 'error': 'Vigencia: Escribir una fecha correcta.', 'sqref': 'I3 I6:I17 I19:I2999'}`.

```excel
=OR(I3="",IFERROR(AND(ISNUMBER(I3),I3=INT(I3),I3>=EDATE(TODAY(),-12),I3<=EDATE(TODAY(),48)),FALSE))
```

**I2 I4:I5 I18**

Configuración y mensajes: `{'type': 'custom', 'allowBlank': '1', 'showErrorMessage': '1', 'errorTitle': 'Fecha incorrecta', 'error': 'Derivación: Revisar y escribir una fecha correcta.', 'promptTitle': 'Fecha en formato dd/mm/aaaa', 'prompt': 'Derivación: desde hace 3 años hasta hoy.', 'sqref': 'I2 I4:I5 I18'}`.

```excel
=OR(I2="",IFERROR(AND(ISNUMBER(I2),I2=INT(I2),I2>=EDATE(TODAY(),-12),I2<=EDATE(TODAY(),48)),FALSE))
```

**M2:M2999**

Configuración y mensajes: `{'type': 'list', 'allowBlank': '1', 'showErrorMessage': '1', 'errorTitle': 'Origen de la derivación', 'error': 'Selecciona Sí o No. El vacío equivale a Sí.', 'sqref': 'M2:M2999'}`.

```excel
="Sí,No"
```

## Resumen

Celdas con fórmula: **32997**. Grupos: **21**.

Columnas ocultas (índices, A=1): 14–24.

### N2:N2999

```excel
=IF(V2=0,"",IFERROR(LOOKUP(2,1/(INDEX(Listado!A:A,2):INDEX(Listado!A:A,ROW())<>""),ROW(INDEX(Listado!A:A,2):INDEX(Listado!A:A,ROW()))),""))
```

### O2:O2999

```excel
=IFERROR(IF(N2="","",IF(INDEX(Listado!M:M,N2)="No",IF(INDEX(Listado!N:N,N2)=0,"",INDEX(Listado!N:N,N2)),IF(INDEX(Listado!I:I,N2)=0,"",INDEX(Listado!I:I,N2)))),"")
```

### P2:P2999

```excel
=IF(W2="",0,IFERROR(IF(AND(ISNUMBER(W2),W2=INT(W2),ISNUMBER(O2),O2>0,W2>=TODAY(),W2<=O2+90),0,1),1))
```

### Q2:Q2999

```excel
=IFERROR(IF(AND(N2<>"",ISNUMBER(O2),O2>0,O2>=TODAY()-90),1,0),0)
```

### R2:R2999

```excel
=IF(S2="","",COUNTIFS($N$2:$N$2999,ROW(),$Q$2:$Q$2999,1))
```

### S2:S2999

```excel
=IF(INDEX(Listado!A:A,ROW())="","",INDEX(Listado!A:A,ROW()))
```

### T2:T2999

```excel
=IF(INDEX(Listado!G:G,ROW())="","",INDEX(Listado!G:G,ROW()))
```

### U2:U2999

```excel
=IF(INDEX(Listado!F:F,ROW())="","",INDEX(Listado!F:F,ROW()))
```

### V2:V2999

```excel
=IF(COUNTA(INDEX(Listado!B:B,ROW()):INDEX(Listado!F:F,ROW()))>0,1,0)
```

### W2:W2999

```excel
=IF(INDEX(Listado!L:L,ROW())="","",INDEX(Listado!L:L,ROW()))
```

### X2:X2999

```excel
=IF(N2="","",IF(INDEX(Listado!$M:$M,N2)="No","No","Sí"))
```

### C4:C13

```excel
=COUNTIFS($S$2:$S$2999,"<>",$R$2:$R$2999,B4)
```

### E4

```excel
=COUNTIFS($Q$2:$Q$2999,1,$T$2:$T$2999,">=0",$T$2:$T$2999,"<=2",$U$2:$U$2999,">0")
```

### F4

```excel
=COUNTIFS($S$2:$S$2999,"<>",$R$2:$R$2999,">0")
```

### G4

```excel
=SUM($Q$2:$Q$2999)
```

### E5

```excel
=COUNTIFS($Q$2:$Q$2999,1,$T$2:$T$2999,">=3",$T$2:$T$2999,"<=18",$U$2:$U$2999,">0")
```

### E6

```excel
=COUNTIFS($Q$2:$Q$2999,1,$T$2:$T$2999,">=19",$T$2:$T$2999,"<=100",$U$2:$U$2999,">0")
```

### B20

```excel
=SUM($V$2:$V$2999)-SUM($Q$2:$Q$2999)
```

### E20

```excel
=SUM($V$2:$V$2999)
```

### B25

```excel
=SUMIF($X$2:$X$2999,"<>No",$V$2:$V$2999)
```

### E25

```excel
=SUMIF($X$2:$X$2999,"No",$V$2:$V$2999)
```

### Formatos condicionales (0 reglas)

Menor número de prioridad se evalúa primero. `stopIfTrue=1` detiene las reglas posteriores para la celda.

### Validaciones de entrada (0)
