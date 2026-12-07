/* pdf.js helpers: page thumbnails and text extraction. */

// ponytail: importing the worker module makes pdf.js run on the main thread, which avoids
// worker URL setup across federated origins. Move to a real worker if large files freeze the UI.
async function openPdf(bytes: ArrayBuffer) {
  await import('pdfjs-dist/legacy/build/pdf.worker.mjs' as string);
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs' as string);
  return getDocument({ data: new Uint8Array(bytes.slice(0)) }); // pdf.js detaches its input
}

/**
 * Renders PDF pages to data URLs, at most `limit` pages.
 * Stops early and returns what it has if a page cannot be rendered.
 */
export async function renderThumbnails(
  bytes: ArrayBuffer,
  limit = Infinity,
  onPage: (done: number, total: number) => void = () => {},
): Promise<string[]> {
  const thumbnails: string[] = [];
  try {
    const task = await openPdf(bytes);
    const pdf = await task.promise;
    const total = Math.min(pdf.numPages, limit);
    for (let i = 1; i <= total; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 280 / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      thumbnails.push(canvas.toDataURL());
      onPage(i, total);
    }
    await task.destroy();
  } catch (e) {
    console.error(e);
  }
  return thumbnails;
}

export interface TextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  size: number;
}

/** The text items of every page, in the order the PDF stores them. */
export async function extractText(bytes: ArrayBuffer): Promise<TextItem[][]> {
  const task = await openPdf(bytes);
  const pdf = await task.promise;
  const pages: TextItem[][] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const { items } = await (await pdf.getPage(i)).getTextContent();
    pages.push(
      items
        .filter((item: { str?: string }) => item.str)
        .map((item: { str: string; transform: number[]; width: number; height: number }) => ({
          str: item.str,
          x: item.transform[4],
          y: item.transform[5],
          width: item.width,
          size: item.height || Math.abs(item.transform[3]),
        })),
    );
  }
  await task.destroy();
  return pages;
}
