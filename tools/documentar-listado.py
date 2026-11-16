"""Extrae reglas y fórmulas del XLSX sin leer ni publicar datos de personas.

Uso desde la raíz: python3 tools/documentar-listado.py
Solo escribe docs/LISTADO-2.0-INVENTARIO.md; no modifica el libro.
"""
from pathlib import Path
import collections
import hashlib
import posixpath
import re
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'Modelo  listado v(2.0).xlsx'
OUTPUT = ROOT / 'docs/LISTADO-2.0-INVENTARIO.md'
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
CELL = re.compile(r'(?<![A-Za-z0-9_])(?P<col>\$?[A-Z]{1,3})(?P<abs>\$?)(?P<row>[1-9][0-9]*)(?![A-Za-z0-9_])(?!\s*\()')


def move_formula(formula, delta):
    # Las fórmulas compartidas de este libro se extienden verticalmente.
    # No cambiar referencias dentro de literales de texto de Excel.
    parts = re.split(r'("(?:[^"]|"")*")', formula)
    for index in range(0, len(parts), 2):
        parts[index] = CELL.sub(lambda m: m[0] if m['abs'] else
                                f"{m['col']}{int(m['row']) + delta}", parts[index])
    return ''.join(parts)


def ranges(refs):
    by_column = collections.defaultdict(list)
    for ref in refs:
        col, row = re.fullmatch(r'([A-Z]+)(\d+)', ref).groups()
        by_column[col].append(int(row))
    result = []
    for col, rows in by_column.items():
        rows = sorted(set(rows))
        start = end = rows[0]
        for row in rows[1:] + [None]:
            if row == end + 1:
                end = row
                continue
            result.append(f'{col}{start}' if start == end else f'{col}{start}:{col}{end}')
            start = end = row
    return ' '.join(result)


out = ['# Inventario extraído del Listado 2.0', '',
       'Generado con `python3 tools/documentar-listado.py`. No contiene valores de expedientes.', '',
       f'Archivo: `{SOURCE.name}`. SHA-256: `{hashlib.sha256(SOURCE.read_bytes()).hexdigest()}`.', '',
       'Interpretación y diferencias con la exportación: [Modelo actual](LISTADO-2.0.md).', '',
       'Las fórmulas usan los nombres ingleses y comas del XML. Excel en español puede',
       'mostrar nombres traducidos y punto y coma. El signo `=` se añade para facilitar la lectura.', '',
       'Las fórmulas equivalentes al copiarlas verticalmente se agrupan por rango.',
       'Se muestra la fórmula de la primera celda indicada; las referencias relativas',
       'cambian con la fila. Las variantes reales se presentan como grupos separados.', '']
with zipfile.ZipFile(SOURCE) as archive:
    workbook = ET.fromstring(archive.read('xl/workbook.xml'))
    relationships = ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))
    targets = {r.get('Id'): posixpath.normpath('xl/' + r.get('Target'))
               if not r.get('Target').startswith('/') else r.get('Target').lstrip('/')
               for r in relationships}
    styles = ET.fromstring(archive.read('xl/styles.xml')).find('m:dxfs', NS)
    out += ['## Nombres definidos', '']
    for name in workbook.findall('m:definedNames/m:definedName', NS):
        out += [f"- `{name.get('name')}`: `{name.text}` (ámbito local: {name.get('localSheetId', 'libro')})."]
    out += ['', f"Configuración de cálculo guardada: `{workbook.find('m:calcPr', NS).attrib}`.", '']
    for sheet in workbook.findall('m:sheets/m:sheet', NS):
        name = sheet.get('name')
        root = ET.fromstring(archive.read(targets[sheet.get(f'{{{REL_NS}}}id')]))
        formulas = [(c.get('r'), c.find('m:f', NS)) for c in root.findall('.//m:c', NS)
                    if c.find('m:f', NS) is not None]
        masters = {f.get('si'): (ref, f.text) for ref, f in formulas
                   if f.get('t') == 'shared' and f.text}
        groups = collections.OrderedDict()
        for ref, formula in formulas:
            row = int(re.search(r'\d+', ref)[0])
            text = formula.text
            if not text and formula.get('t') == 'shared':
                master, text = masters[formula.get('si')]
                text = move_formula(text, row - int(re.search(r'\d+', master)[0]))
            if not text:
                raise ValueError(f'Fórmula sin contenido: {name}!{ref}')
            key = (re.sub(r'\d+', '', ref), move_formula(text, 2 - row))
            entry = groups.setdefault(key, {'refs': [], 'text': text})
            entry['refs'].append(ref)
        out += [f'## {name}', '', f'Celdas con fórmula: **{len(formulas)}**. Grupos: **{len(groups)}**.', '']
        hidden = [f"{c.get('min')}–{c.get('max')}" for c in root.findall('m:cols/m:col', NS) if c.get('hidden') == '1']
        out += [f"Columnas ocultas (índices, A=1): {', '.join(hidden) or 'ninguna'}.", '']
        for entry in groups.values():
            out += [f"### {ranges(entry['refs'])}", '', '```excel', '=' + entry['text'], '```', '']
        rules = [(cf.get('sqref'), rule) for cf in root.findall('m:conditionalFormatting', NS) for rule in cf]
        out += [f'### Formatos condicionales ({len(rules)} reglas)', '',
                'Menor número de prioridad se evalúa primero. `stopIfTrue=1` detiene las reglas posteriores para la celda.', '']
        for area, rule in sorted(rules, key=lambda x: int(x[1].get('priority'))):
            out += [f"**Prioridad {rule.get('priority')} · {area}**", '',
                    f"Atributos: `{rule.attrib}`.", '']
            for f in rule.findall('m:formula', NS):
                out += ['```excel', '=' + (f.text or ''), '```', '']
            if rule.get('dxfId') is not None:
                style = styles[int(rule.get('dxfId'))]
                # XML exacto del estilo diferencial: incluye colores, bordes y fuente.
                out += ['<details><summary>Estilo diferencial exacto</summary>', '', '```xml',
                        ET.tostring(style, encoding='unicode'), '```', '', '</details>', '']
        validations = root.findall('m:dataValidations/m:dataValidation', NS)
        out += [f'### Validaciones de entrada ({len(validations)})', '']
        for validation in validations:
            attrs = {k: v for k, v in validation.attrib.items() if not k.startswith('{')}
            out += [f"**{validation.get('sqref')}**", '', f'Configuración y mensajes: `{attrs}`.', '']
            for formula in validation:
                out += ['```excel', '=' + (formula.text or ''), '```', '']
OUTPUT.write_text('\n'.join(out), encoding='utf-8')
print(f'Generado {OUTPUT.relative_to(ROOT)}')
