import { join, sep } from "node:path";
import { Fault } from "../viva/error";
export async function extractPdf(data: Uint8Array) {
  if (!Buffer.from(data.subarray(0, 1024)).includes("%PDF-"))
    throw new Fault(422, "invalid_pdf");
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdf.getDocument({
    data,
    stopAtErrors: true,
    useSystemFonts: false,
    standardFontDataUrl:
      join(process.cwd(), "node_modules", "pdfjs-dist", "standard_fonts") + sep,
    cMapUrl: join(process.cwd(), "node_modules", "pdfjs-dist", "cmaps") + sep,
    cMapPacked: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 150) throw new Fault(413, "too_many_pages");
    const pages: string[] = [];
    let size = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const items = (await page.getTextContent()).items;
      let text = "";
      for (const item of items)
        if ("str" in item) {
          size += item.str.length + 1;
          if (size > 600000) throw new Fault(413, "too_much_text");
          text += item.str + (item.hasEOL ? "\n" : " ");
        }
      pages.push(text.trim());
      page.cleanup();
    }
    if (!pages.some(Boolean)) throw new Fault(422, "scanned_or_empty_pdf");
    return pages;
  } catch (e) {
    if (e instanceof Fault) throw e;
    throw new Fault(422, "invalid_or_locked_pdf");
  } finally {
    await task.destroy();
  }
}
