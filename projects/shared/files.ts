import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { renderThumbnails } from './pdf';

export interface PdfFile {
  id: number;
  name: string;
  bytes: ArrayBuffer;
  thumbnail: string;
}

let nextId = 0;

export const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

/** Reads and validates PDFs. Broken or password-protected files end up in `failed`. */
export async function loadPdfFiles(
  files: File[],
  onProgress: (current: number, total: number) => void,
): Promise<{ loaded: PdfFile[]; failed: string[] }> {
  const loaded: PdfFile[] = [];
  const failed: string[] = [];
  for (const [i, file] of files.entries()) {
    onProgress(i + 1, files.length);
    try {
      const bytes = await file.arrayBuffer();
      await PDFDocument.load(bytes);
      const [thumbnail = ''] = await renderThumbnails(bytes, 1);
      loaded.push({ id: nextId++, name: file.name, bytes, thumbnail });
    } catch (e) {
      console.error(e);
      failed.push(file.name);
    }
  }
  return { loaded, failed };
}

export interface Output {
  name: string;
  bytes: Uint8Array;
  type: string;
}

/** One file is returned as is; several are packed into `zipName`. */
export async function bundle(files: Output[], zipName: string): Promise<Output> {
  if (files.length === 1) return files[0];
  const zip = new JSZip();
  const used = new Set<string>();
  for (const file of files) {
    // two inputs can share a name; JSZip would silently overwrite the first
    let name = file.name;
    for (let n = 2; used.has(name); n++) name = file.name.replace(/(\.[^.]+)$/, `_${n}$1`);
    used.add(name);
    zip.file(name, file.bytes);
  }
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return { name: zipName, bytes, type: 'application/zip' };
}

export function saveFile({ name, bytes, type }: Output) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
