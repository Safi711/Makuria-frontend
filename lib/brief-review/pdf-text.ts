"use client";

/**
 * Reads the text layer of a PDF brief in the browser (pdf.js, already used by
 * the equivalency OCR). A typed PDF has a text layer and needs no OCR; a
 * scanned one has almost none, and the caller falls back to OCR.
 * Nothing leaves the browser here.
 */

export const MAX_BRIEF_PAGES = 30;

export type PdfTextResult =
  | { ok: true; text: string; pages: number; scanned: boolean }
  | { ok: false; reason: "too_many_pages"; pages: number };

export async function readPdfText(file: File, onProgress: (msg: string) => void): Promise<PdfTextResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  if (doc.numPages > MAX_BRIEF_PAGES) return { ok: false, reason: "too_many_pages", pages: doc.numPages };
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    onProgress(`قراءة صفحة ${i} من ${doc.numPages}…`);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = "";
    const lines: string[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      line += item.str;
      if (item.hasEOL) {
        lines.push(line);
        line = "";
      } else line += " ";
    }
    if (line.trim()) lines.push(line);
    pages.push(lines.map((l) => l.replace(/\s+/g, " ").trim()).join("\n"));
  }
  const text = pages.join("\n\n");
  // fewer than ~80 letters a page: a scan, not a typed document
  const letters = (text.match(/[ء-يa-zA-Z]/g) ?? []).length;
  return { ok: true, text, pages: doc.numPages, scanned: letters < 80 * doc.numPages };
}
