import { z } from "zod";
import type { Source } from "../../types/viva";
import { languages, symbols } from "../code-analysis/languages";
import { insert, read, remove } from "../viva/store";
import { Fault } from "../viva/error";
import { extractPdf } from "./pdf";

const pasted = z.strictObject({
  name: z.string().trim().min(1).max(180).default("Notes"),
  content: z.string().min(1).max(600000),
  kind: z.enum(["notes", "lab", "code"]).default("notes"),
  language: z.enum(["C", "C++", "Java", "Python", "JavaScript"]).optional(),
});
const unique = (items: string[]) => [...new Set(items)].slice(0, 40);
const words = (text: string) =>
  text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
function index(pages: string[], language?: string) {
  const sources: Source[] = [],
    topics: string[] = [],
    subtopics: string[] = [],
    formulas: string[] = [];
  const frequency = new Map<string, number>();
  let section = "";
  pages.forEach((text, index) => {
    let buffer = "";
    function flush() {
      if (buffer.trim())
        sources.push({
          page: index + 1,
          section,
          chunk: sources.length,
          text: buffer.trimEnd(),
        });
      buffer = "";
      if (sources.length > 2000) throw new Fault(413, "too_many_sections");
    }
    for (const line of text.split(/\r?\n/)) {
      const title = line.trim();
      if (
        !language &&
        title.length <= 100 &&
        /^(?:#{1,6}\s+|\d+(?:\.\d+)*[.) ]\s*\p{L}|(?:chapter|section|unit|experiment)\s+|[A-Z][A-Z ]{3,}$|[\p{L} ]+:$)/iu.test(
          title,
        ) &&
        (!/^[a-z ]+$/i.test(title) ||
          title === title.toUpperCase() ||
          /^(chapter|section|unit|experiment) /i.test(title))
      ) {
        flush();
        section = title.replace(/^#+\s*/, "");
        (/^(##|\d+\.\d+)/.test(title) ? subtopics : topics).push(section);
      }
      if (!language && /[=∑∫√±≈]/.test(line) && formulas.length < 40)
        formulas.push(title.slice(0, 250));
      for (const word of words(line))
        if (
          word.length > 2 &&
          word.length <= 64 &&
          !/^(the|and|for|with|this|that|are|from|into|using|can|has|its|was|which|then|not|when|will)$/.test(
            word,
          )
        )
          frequency.set(word, (frequency.get(word) || 0) + 1);
      if (buffer.length + line.length >= 1400) flush();
      for (let i = 0; i < line.length; i += 1399) {
        buffer += line.slice(i, i + 1399);
        if (i + 1399 < line.length) flush();
      }
      buffer += "\n";
    }
    flush();
  });
  const concepts = unique([
    ...(language ? symbols(pages[0]) : []),
    ...[...frequency.keys()]
      .sort((a, b) => frequency.get(b)! - frequency.get(a)!)
      .slice(0, 18),
  ]);
  return {
    sources,
    topics: unique([...topics, ...subtopics, ...concepts.slice(0, 6)]),
    subtopics: unique(subtopics),
    formulas,
    concepts,
  };
}
async function processInput(body: unknown) {
  if (!(body instanceof FormData)) {
    const data = pasted.parse(body);
    if (data.kind === "code" && !data.language)
      throw new Fault(400, "language_required");
    return {
      name: data.name,
      kind: data.language ? "code" : data.kind,
      language: data.language,
      pages: [data.content],
    };
  }
  const file = body.get("file");
  if (
    !(file instanceof File) ||
    body.getAll("file").length !== 1 ||
    file.name.length > 180
  )
    throw new Fault(400, "invalid_file");
  if (file.size > 5242880) throw new Fault(413, "too_large");
  const name = file.name;
  const ext = name.split(".").pop()!.toLowerCase();
  const language = Object.hasOwn(languages, ext) ? languages[ext] : undefined;
  if (!language && !["txt", "pdf"].includes(ext))
    throw new Fault(415, "unsupported_file");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (ext === "pdf")
    return { name, kind: "pdf", pages: await extractPdf(bytes) };
  try {
    return {
      name,
      kind: language ? "code" : "txt",
      language,
      pages: [new TextDecoder("utf-8", { fatal: true }).decode(bytes)],
    };
  } catch {
    throw new Fault(422, "invalid_text");
  }
}
export async function upload(body: unknown) {
  const { name, kind, language, pages } = await processInput(body);
  if (pages.some((t) => t.includes("\0")) || !pages.some((t) => t.trim()))
    throw new Fault(422, "invalid_text");
  if (pages.reduce((sum, p) => sum + p.length, 0) > 600000)
    throw new Fault(413, "too_much_text");
  const { sources, topics, ...features } = index(pages, language);
  const metadata = {
    name,
    kind,
    language,
    pageCount: pages.length,
    chunkCount: sources.length,
    ...features,
  };
  const materialId = crypto.randomUUID();
  const result = { materialId, metadata, topics };
  insert("material", materialId, { ...result, sources });
  return result;
}
type Material = Awaited<ReturnType<typeof upload>> & { sources: Source[] };
export function getMaterialContext(
  materialId: string,
  topic: string,
  options: { chunk?: number; used?: number[] } = {},
) {
  const { sources, ...result } = read<Material>(
    "material",
    z.uuid().parse(materialId),
  ).value;
  const terms = [...new Set(words(z.string().max(150).parse(topic)))];
  const { language, kind } = result.metadata;
  if (options.chunk !== undefined) {
    const source = sources[z.int().min(0).parse(options.chunk)];
    if (!source) throw new Fault(404, "chunk_not_found");
    return { ...result, language, kind, sources: [source] };
  }
  const used = new Set(options.used);
  const ranked = sources
    .map((source) => {
      const tokens = new Set(words(source.text));
      const heading = new Set(words(source.section));
      const rank = terms.reduce(
        (sum, t) => sum + Number(tokens.has(t)) + 3 * Number(heading.has(t)),
        0,
      );
      return { source, rank };
    })
    .filter((v) => !terms.length || language || v.rank)
    .sort(
      (a, b) =>
        Number(used.has(a.source.chunk)) - Number(used.has(b.source.chunk)) ||
        b.rank - a.rank,
    );
  return {
    ...result,
    language,
    kind,
    sources: ranked.slice(0, 3).map((v) => v.source),
  };
}
export function deleteMaterial(id: string) {
  remove(z.uuid().parse(id));
  return { deleted: true };
}
