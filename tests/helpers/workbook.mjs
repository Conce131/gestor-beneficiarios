import { DOMParser } from '@xmldom/xmldom';
import { strFromU8 } from 'fflate';

export function sheetBytes(files, name) {
  const parse = bytes => new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
  const workbook = parse(files['xl/workbook.xml']);
  const sheet = Array.from(workbook.getElementsByTagName('sheet')).find(sheet => sheet.getAttribute('name') === name);
  if (!sheet) return undefined;
  const relations = parse(files['xl/_rels/workbook.xml.rels']);
  const relation = Array.from(relations.getElementsByTagName('Relationship')).find(relation => relation.getAttribute('Id') === sheet.getAttribute('r:id'));
  const target = relation.getAttribute('Target');
  return files[target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`];
}
