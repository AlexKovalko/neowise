import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { classify } from "./mock-ai.mjs";

const html = await readFile(new URL("./index.html", import.meta.url));

const ALLOWED_TOPICS = new Set(["delivery", "pricing", "other"]);
const MODEL_WAIT_MS = 300;

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

function manualReview(response) {
  return json(response, 200, { status: "manual_review", topic: null, draft: null });
}

function isValidText(text) {
  return typeof text === "string" && text.trim().length > 0;
}

function isSuitableModelResult(result) {
  if (result === null || typeof result !== "object" || Array.isArray(result)) return false;
  if (!ALLOWED_TOPICS.has(result.topic)) return false;
  if (typeof result.draft !== "string" || result.draft.trim().length === 0) return false;
  return true;
}

async function readJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(raw);
}

async function handleTriage(request, response) {
  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    return json(response, 400, { status: "invalid_input" });
  }

  if (!body || typeof body !== "object" || !isValidText(body.text)) {
    return json(response, 400, { status: "invalid_input" });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MODEL_WAIT_MS);

  try {
    const raw = await classify(body.text, { signal: controller.signal });
    let result;
    try {
      result = JSON.parse(raw);
    } catch {
      return manualReview(response);
    }
    if (!isSuitableModelResult(result)) {
      return manualReview(response);
    }
    return json(response, 200, {
      status: "ready",
      topic: result.topic,
      draft: result.draft,
    });
  } catch {
    return manualReview(response);
  } finally {
    clearTimeout(timer);
  }
}

createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(html);
    return;
  }
  if (request.method !== "POST" || request.url !== "/api/triage") {
    return json(response, 404, { status: "not_found" });
  }
  try {
    await handleTriage(request, response);
  } catch {
    json(response, 500, { status: "server_error" });
  }
}).listen(Number(process.env.PORT || 3000), "127.0.0.1");
