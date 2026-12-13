import { HttpError } from "@/lib/api";

export const fileLimit = 4 * 1024 * 1024;

export async function extract(file: File): Promise<string> {
  if (file.size > fileLimit) throw new HttpError(413, "Choose a file under 4 MB.");
  if (/\.txt$/i.test(file.name)) return (await file.text()).trim().slice(0, 24000);
  if (!/\.pdf$/i.test(file.name)) throw new HttpError(400, "Choose a PDF or text file.");
  try {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), useSystemFonts: true });
    try {
      const pdf = await task.promise;
      const pages: string[] = [];
      let size = 0;
      for (let number = 1; number <= Math.min(pdf.numPages, 25) && size < 24000; number++) {
        const page = await pdf.getPage(number);
        const { items } = await page.getTextContent();
        const text = items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("");
        pages.push(text);
        size += text.length;
      }
      return pages.join("\n").trim().slice(0, 24000);
    } finally {
      await task.destroy();
    }
  } catch {
    throw new HttpError(422, "Could not read this PDF. Try an unlocked PDF with selectable text.");
  }
}
