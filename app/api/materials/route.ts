import { randomUUID } from "node:crypto";
import { handleApi, HttpError, json, workspaceOwner } from "@/lib/api";
import { extract, fileLimit } from "@/lib/material";
import { readWorkspace, saveWorkspace } from "@/lib/storage/store";

export function POST(request: Request) {
  return handleApi(async () => {
    const owner = await workspaceOwner();
    if (Number(request.headers.get("content-length")) > fileLimit + 65536) {
      throw new HttpError(413, "Choose a file under 4 MB.");
    }
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Attach a PDF or text file.");
    const snapshot = await readWorkspace(owner);
    if (snapshot.data.materials.length >= 20) throw new HttpError(409, "Delete history before adding more than 20 uploads.");
    const text = await extract(file);
    if (!text) throw new HttpError(422, "No selectable text found in this file.");
    const material = { id: randomUUID(), name: file.name.slice(0, 180), text, uploadedAt: new Date().toISOString() };
    snapshot.data.materials.push(material);
    if (!await saveWorkspace(owner, snapshot)) throw new HttpError(409, "The workspace changed. Retry your upload.");
    return json({ materialId: material.id, name: material.name, characters: text.length }, 201);
  });
}
