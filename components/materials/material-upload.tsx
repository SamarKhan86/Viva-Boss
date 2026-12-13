"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, FileCode2, FileText, RotateCcw, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { processDocument, usingMockDocApi, type UploadInput } from "@/lib/frontend-api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;
const CODE_EXT = ["py", "js", "ts", "tsx", "jsx", "java", "c", "cpp", "h", "cs", "go", "rs", "rb", "php", "kt", "swift", "sql", "m", "r", "sh"];
const ACCEPT = [".pdf", ".txt", ".md", ...CODE_EXT.map((e) => `.${e}`)].join(",");

type Status = "uploading" | "done" | "error";
interface Item {
  id: string;
  name: string;
  size: number;
  isCode: boolean;
  preview: string;
  input: UploadInput;
  status: Status;
  progress: number;
  error?: string;
  materialId?: string;
  topics: string[];
}

export interface MaterialSelection {
  materialId: string;
  topics: string[];
}

const ext = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

/** Returns an error message, or null when the file is acceptable. */
export function validateFile(file: File): string | null {
  const e = ext(file.name);
  if (!["pdf", "txt", "md", ...CODE_EXT].includes(e)) return `.${e} files aren't supported. Use PDF, TXT or source code.`;
  if (file.size > MAX_BYTES) return "File is larger than 10 MB.";
  if (file.size === 0) return "File is empty.";
  return null;
}

export function MaterialUpload({
  onTopicsSelected,
  compact,
}: {
  /** Called with the chosen material and topics; used by the setup page to fill materialId/topic. */
  onTopicsSelected?: (sel: MaterialSelection | null) => void;
  compact?: boolean;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<{ id: string; topics: string[] } | null>(null);
  const [pasted, setPasted] = useState("");
  const [pasteKind, setPasteKind] = useState<"notes" | "code" | "lab">("notes");
  const inputRef = useRef<HTMLInputElement>(null);

  const patch = (id: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function run(item: Item) {
    patch(item.id, { status: "uploading", progress: 0, error: undefined });
    try {
      const res = await processDocument(item.input, (progress) => patch(item.id, { progress }));
      patch(item.id, { status: "done", progress: 100, materialId: res.materialId, topics: res.topics });
      toast.success(`${item.name} processed`, { description: `${res.topics.length} topics found` });
    } catch (e) {
      const error = e instanceof Error ? e.message : "Upload failed";
      patch(item.id, { status: "error", error });
      toast.error(`${item.name}: ${error}`);
    }
  }

  async function addFiles(files: FileList | File[]) {
    for (const file of Array.from(files)) {
      const error = validateFile(file);
      if (error) {
        toast.error(`${file.name}: ${error}`);
        continue;
      }
      const isPdf = ext(file.name) === "pdf";
      const preview = isPdf ? "" : (await file.text()).slice(0, 600);
      const item: Item = {
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        isCode: CODE_EXT.includes(ext(file.name)),
        preview,
        input: { file },
        status: "uploading",
        progress: 0,
        topics: [],
      };
      setItems((xs) => [...xs, item]);
      run(item);
    }
  }

  function addPasted() {
    const text = pasted.trim();
    if (text.length < 20) return toast.error("Paste at least a few lines so topics can be extracted.");
    const label = { notes: "Pasted notes", code: "Pasted code", lab: "Lab experiment description" }[pasteKind];
    const item: Item = {
      id: crypto.randomUUID(),
      name: label,
      size: new Blob([text]).size,
      isCode: pasteKind === "code",
      preview: text.slice(0, 600),
      input: { text, kind: pasteKind },
      status: "uploading",
      progress: 0,
      topics: [],
    };
    setItems((xs) => [...xs, item]);
    setPasted("");
    run(item);
  }

  function remove(id: string) {
    setItems((xs) => xs.filter((x) => x.id !== id));
    if (selected?.id === id) select(null);
  }

  function select(next: { id: string; topics: string[] } | null) {
    setSelected(next);
    const materialId = next && items.find((x) => x.id === next.id)?.materialId;
    onTopicsSelected?.(next && materialId ? { materialId, topics: next.topics } : null);
  }

  function toggleTopic(item: Item, topic: string) {
    const current = selected?.id === item.id ? selected.topics : [];
    const topics = current.includes(topic) ? current.filter((t) => t !== topic) : [...current, topic];
    select(topics.length ? { id: item.id, topics } : null);
  }

  return (
    <div className="space-y-4">
      {usingMockDocApi && (
        <p className="rounded-lg bg-accent px-3 py-2 text-xs text-accent-foreground">
          Mock mode: topic extraction is simulated until the document-processing API (Person 2) is connected via NEXT_PUBLIC_DOC_API_URL.
        </p>
      )}
      <Tabs defaultValue="file">
        <TabsList>
          <TabsTrigger value="file">Upload files</TabsTrigger>
          <TabsTrigger value="paste">Paste text or code</TabsTrigger>
        </TabsList>
        <TabsContent value="file">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center transition-colors",
              compact ? "p-6" : "p-10",
              dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
            )}
          >
            <motion.span animate={{ y: dragging ? -4 : 0 }} className="grid size-11 place-items-center rounded-full bg-secondary text-secondary-foreground">
              <Upload className="size-5" aria-hidden />
            </motion.span>
            <p className="font-medium">Drag and drop your lab material</p>
            <p className="text-sm text-muted-foreground">PDF, TXT or source code · up to 10 MB each</p>
            <Button variant="outline" className="mt-2" onClick={() => inputRef.current?.click()}>
              Browse files
            </Button>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={ACCEPT}
              className="sr-only"
              aria-label="Choose study material files"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </TabsContent>
        <TabsContent value="paste" className="space-y-3">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pasted content type">
            {(["notes", "code", "lab"] as const).map((k) => (
              <Button key={k} size="sm" role="radio" aria-checked={pasteKind === k} variant={pasteKind === k ? "default" : "outline"} onClick={() => setPasteKind(k)}>
                {{ notes: "Notes", code: "Code", lab: "Lab experiment" }[k]}
              </Button>
            ))}
          </div>
          <Textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={compact ? 5 : 8}
            aria-label="Pasted material"
            placeholder={pasteKind === "code" ? "Paste your program here…" : pasteKind === "lab" ? "Aim, apparatus, procedure, observations…" : "Paste your notes here…"}
            className={cn(pasteKind === "code" && "font-mono text-xs")}
          />
          <Button onClick={addPasted}>Process text</Button>
        </TabsContent>
      </Tabs>

      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="rounded-xl border bg-card p-4"
            >
              <div className="flex items-start gap-3">
                {item.isCode ? <FileCode2 className="mt-0.5 size-5 text-primary" aria-hidden /> : <FileText className="mt-0.5 size-5 text-primary" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{item.name}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">{(item.size / 1024).toFixed(1)} KB</span>
                    {item.status === "done" && <Check className="size-4 text-chart-3" aria-label="Processed" />}
                    {item.status === "error" && <AlertCircle className="size-4 text-destructive" aria-label="Failed" />}
                  </div>
                  {item.status === "uploading" && (
                    <div className="mt-2 h-1.5 rounded-full bg-muted" role="progressbar" aria-valuenow={item.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${item.name}`}>
                      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${item.progress}%` }} />
                    </div>
                  )}
                  {item.status === "error" && (
                    <p className="mt-1 flex items-center gap-2 text-sm text-destructive">
                      {item.error}
                      <Button size="xs" variant="outline" onClick={() => run(item)}>
                        <RotateCcw /> Retry
                      </Button>
                    </p>
                  )}
                </div>
                <Button size="icon-sm" variant="ghost" aria-label={`Remove ${item.name}`} onClick={() => remove(item.id)}>
                  <X />
                </Button>
              </div>

              {item.preview && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs text-muted-foreground">Preview</summary>
                  <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap">{item.preview}</pre>
                </details>
              )}

              {item.status === "done" && item.topics.length > 0 && (
                <fieldset className="mt-3">
                  <legend className="kicker mb-2 text-muted-foreground">Extracted topics · pick what to be examined on</legend>
                  <div className="flex flex-wrap gap-2">
                    {item.topics.map((t) => {
                      const on = selected?.id === item.id && selected.topics.includes(t);
                      return (
                        <button key={t} type="button" aria-pressed={on} onClick={() => toggleTopic(item, t)}>
                          <Badge variant={on ? "default" : "outline"} className="cursor-pointer px-2.5 py-1">{t}</Badge>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
