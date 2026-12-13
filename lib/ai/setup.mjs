import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { stdin, stdout } from "node:process";
import { appendFileSync, existsSync, lstatSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

async function promptKey() {
  if (!stdin.isTTY || !stdout.isTTY)
    throw Error("Run setup in an interactive terminal.");
  const silent = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  const rl = createInterface({
    input: stdin,
    output: silent,
    terminal: true,
    historySize: 0,
  });
  stdout.write("Paste your OpenAI API key (hidden) and press Enter: ");
  try {
    return (await rl.question("")).trim();
  } finally {
    rl.close();
    stdout.write("\n");
  }
}

async function setup() {
  const path = ".env.local";
  if (existsSync(path) && !lstatSync(path).isFile())
    throw Error("Expected a regular .env.local file.");
  const original = existsSync(path) ? readFileSync(path, "utf8") : "";
  const local = parseEnv(original);
  const existing = process.env.OPENAI_API_KEY || local.OPENAI_API_KEY;
  const key = existing || (await promptKey());
  if (!/^sk-[a-zA-Z0-9_-]+$/.test(key))
    throw Error("Invalid key format. Nothing saved.");
  const model =
    process.env.OPENAI_MODEL || local.OPENAI_MODEL || "gpt-4.1-mini";
  const response = await fetch(
    "https://api.openai.com/v1/models/" + encodeURIComponent(model),
    {
      headers: { Authorization: "Bearer " + key },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok)
    throw Error(
      "OpenAI model access check failed (HTTP " +
        response.status +
        "). Nothing saved.",
    );
  if (!existing) {
    if (existsSync(path) && readFileSync(path, "utf8") !== original)
      throw Error("Configuration changed. Retry setup.");
    appendFileSync(
      path,
      (original && !original.endsWith("\n") ? "\n" : "") +
        "OPENAI_API_KEY=" +
        key +
        "\n",
      { mode: 0o600 },
    );
    console.log("Key saved in .env.local.");
  }
  console.log(
    "OpenAI model access verified. Restart the server and use demo: false.",
  );
}
setup().catch((error) => {
  console.error(
    error.constructor === Error
      ? error.message
      : "Setup failed. Check your connection and local file permissions.",
  );
  process.exitCode = 1;
});
