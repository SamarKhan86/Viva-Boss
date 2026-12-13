"use client";

import { FileUp } from "lucide-react";
import { useRef, useState } from "react";

interface UploadProps {
  disabled: boolean;
  extractedCharacters?: number;
  onMaterial: (file?: File) => void;
}

export function Upload({ disabled, extractedCharacters, onMaterial }: UploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");

  function choose(candidate?: File) {
    setError("");
    if (candidate && (!/\.(pdf|txt)$/i.test(candidate.name) || candidate.size > 4 * 1024 * 1024)) {
      setError("Choose a PDF or TXT file under 4 MB.");
      return;
    }
    if (!candidate && inputRef.current) inputRef.current.value = "";
    setFile(candidate);
    onMaterial(candidate ?? asFile(notes));
  }

  function asFile(text: string) {
    return text.trim() ? new File([text], "Pasted lab notes.txt", { type: "text/plain" }) : undefined;
  }

  return (
    <div className="upload"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); if (!disabled) choose(event.dataTransfer.files[0]); }}>
      <label htmlFor="materials"><FileUp size={18} /> Study material <span>Optional</span></label>
      <input ref={inputRef} id="materials" type="file" disabled={disabled} accept=".pdf,.txt"
        onChange={(event) => choose(event.target.files?.[0])} />
      {file && <div className="file-selection"><span>{file.name}</span><button type="button" disabled={disabled} onClick={() => choose()}>Remove</button></div>}
      {!file && <details>
        <summary>Paste lab notes</summary>
        <textarea aria-label="Pasted lab notes" rows={3} disabled={disabled} maxLength={24000} value={notes}
          onChange={(event) => { setNotes(event.target.value); onMaterial(asFile(event.target.value)); }} />
      </details>}
      <p className="hint">{extractedCharacters ? extractedCharacters + " characters extracted" : "PDF with selectable text or TXT, up to 4 MB"}</p>
      {error && <p className="error-note" role="alert">{error}</p>}
    </div>
  );
}
