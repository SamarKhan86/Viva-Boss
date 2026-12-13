import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { identity } from "../../lib/viva/store";
import {
  upload,
  getMaterialContext,
  deleteMaterial,
} from "../../lib/documents/material";
import { pdf } from "./pdf";
process.env.VIVA_DATA_DIR = mkdtempSync(join(tmpdir(), "viva-material-"));
function file(name: string, data: BlobPart) {
  const body = new FormData();
  body.append("file", new Blob([data]), name);
  return upload(body);
}
test("PDF pages and isolation, including after deletion", () =>
  identity.run("a", async () => {
    const m = await file(
      "notes.pdf",
      pdf("Queues use FIFO", "Stacks use LIFO"),
    );
    const read = () => getMaterialContext(m.materialId, "stacks");
    assert.equal(read().sources[0].page, 2);
    assert.equal(read().sources.length, 1);
    assert.throws(() => identity.run("b", read), /not_found/);
    assert.throws(
      () => identity.run("b", () => deleteMaterial(m.materialId)),
      /not_found/,
    );
    deleteMaterial(m.materialId);
    assert.throws(read, /not_found/);
  }));
test("blank, malformed, oversized, binary and unsupported files", async () => {
  await assert.rejects(file("scan.pdf", pdf("")), /scanned_or_empty/);
  await assert.rejects(file("bad.pdf", "bad"), /invalid_pdf/);
  await assert.rejects(file("big.txt", "x".repeat(5242881)), /too_large/);
  await assert.rejects(file("a.txt", new Uint8Array([255])), /invalid_text/);
  await assert.rejects(file("a.zip", "data"), /unsupported_file/);
});
test("sections, formulas, relevance and bounded chunks", () =>
  identity.run("a", async () => {
    const m = await upload({
      kind: "lab",
      content:
        "# Circuits\n## Resistance\nV = IR\n" + "resistance ".repeat(1000),
    });
    assert.deepEqual(m.metadata.subtopics, ["Resistance"]);
    assert.deepEqual(m.metadata.formulas, ["V = IR"]);
    const context = getMaterialContext(m.materialId, "Resistance");
    assert.equal(context.sources.length, 3);
    assert.ok(context.sources.every((v) => v.text.length <= 1400));
    assert.equal(getMaterialContext(m.materialId, "trees").sources.length, 0);
  }));
test("all five languages are indexed as inert text", () =>
  identity.run("a", async () => {
    for (const [ext, language] of Object.entries({
      c: "C",
      cpp: "C++",
      java: "Java",
      py: "Python",
      js: "JavaScript",
    })) {
      const m = await file(
        "program." + ext,
        'function hello(){throw Error("never execute")}',
      );
      assert.equal(m.metadata.language, language);
      assert.ok(m.metadata.concepts.includes("hello"));
    }
  }));
test("new questions can reach later chunks and grading can retrieve the exact citation", () =>
  identity.run("a", async () => {
    const m = await upload({ content: "stacks ".repeat(1500) });
    const used = [0, 1, 2];
    const next = getMaterialContext(m.materialId, "stacks", { used })
      .sources[0];
    assert.equal(next.chunk, 3);
    assert.deepEqual(
      getMaterialContext(m.materialId, "", { chunk: 3 }).sources,
      [next],
    );
  }));
