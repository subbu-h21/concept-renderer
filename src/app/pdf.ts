import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { api } from './api';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Render every page of a PDF to PNG + extract its text, in the browser, and
 * upload to the lesson in small batches. Claude later reads both: the text
 * for content and the images for the diagrams text extraction misses.
 */
export async function ingestPdf(lessonId: string, file: File, onProgress: (done: number, total: number) => void) {
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  const total = doc.numPages;
  let batch: { n: number; png: string; text: string }[] = [];
  for (let n = 1; n <= total; n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 1600 / base.width);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const png = canvas.toDataURL('image/png');
    const content = await page.getTextContent();
    const text = content.items
      .map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : ''))
      .join('')
      .replace(/[ \t]+\n/g, '\n')
      .trim();
    batch.push({ n, png, text });
    page.cleanup();
    if (batch.length === 4 || n === total) {
      await api.uploadPages(lessonId, batch, file.name);
      batch = [];
    }
    onProgress(n, total);
  }
  await task.destroy();
  return total;
}
