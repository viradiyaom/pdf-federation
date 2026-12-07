import JSZip from 'jszip';
import { TextItem } from '../../../../shared/pdf';

export interface Line {
  text: string;
  size: number;
}

/** Joins text items that share a baseline into lines. */
export function toLines(items: TextItem[]): Line[] {
  const lines: Line[] = [];
  let previous: TextItem | null = null;
  for (const item of items) {
    const line = lines[lines.length - 1];
    if (previous && line && Math.abs(item.y - previous.y) < previous.size / 2) {
      const gap = item.x - (previous.x + previous.width) > item.size * 0.2;
      line.text += (gap && !/\s$/.test(line.text) && !/^\s/.test(item.str) ? ' ' : '') + item.str;
      line.size = Math.max(line.size, item.size);
    } else {
      lines.push({ text: item.str, size: item.size });
    }
    previous = item;
  }
  return lines.filter((line) => line.text.trim());
}

const escapeXml = (text: string) =>
  text
    // control characters are not allowed in XML and would corrupt the document
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const paragraph = ({ text, size }: Line) => {
  const halfPoints = Math.min(Math.max(Math.round(size * 2) || 22, 12), 144);
  return `<w:p><w:r><w:rPr><w:sz w:val="${halfPoints}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
};

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** A minimal .docx: one paragraph per line, one Word page per PDF page. */
export async function buildDocx(pages: Line[][]): Promise<Uint8Array> {
  const body = pages
    .map((lines) => lines.map(paragraph).join(''))
    .join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `${HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    '_rels/.rels',
    `${HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    'word/document.xml',
    `${HEADER}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'uint8array' });
}
