import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Pick an ephemeral free port by binding briefly, then release it. */
export async function freePort() {
  const { createServer } = await import("node:net");
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  server.close();
  await once(server, "close");
  return port;
}

/**
 * Start server.mjs on a free port. Returns { baseUrl, stop }.
 * Polls until GET / responds or times out.
 */
export async function startServer({ timeoutMs = 5_000 } = {}) {
  const port = await freePort();
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const started = Date.now();
  let lastError;

  while (Date.now() - started < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`server exited early with code ${child.exitCode}`);
    }
    try {
      const res = await fetch(`${baseUrl}/`);
      if (res.ok) {
        return {
          baseUrl,
          async stop() {
            child.kill("SIGTERM");
            await Promise.race([once(child, "exit"), delay(2_000)]);
            if (child.exitCode === null) child.kill("SIGKILL");
          },
        };
      }
    } catch (err) {
      lastError = err;
    }
    await delay(50);
  }

  child.kill("SIGKILL");
  throw new Error(`server did not become ready: ${lastError?.message ?? "unknown"}`);
}

export async function postTriage(baseUrl, body, { raw = false } = {}) {
  const init = {
    method: "POST",
    headers: raw ? undefined : { "Content-Type": "application/json" },
    body: raw ? body : JSON.stringify(body),
  };
  const res = await fetch(`${baseUrl}/api/triage`, init);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}
