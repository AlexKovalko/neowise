/**
 * Frontend-observable checks for triage UI (TASK / README).
 * Exercises page markup + client script with a minimal DOM + fetch stub.
 *
 * Run: node --test
 */
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./helpers.mjs";

function extractInlineModule(html) {
  const match = html.match(/<script\s+type="module">([\s\S]*?)<\/script>/i);
  assert.ok(match, "index.html must include an inline module script");
  return match[1];
}

/** Minimal DOM enough to run the page submit handler. */
function createDomHarness() {
  const listeners = new Map();
  const message = { value: "" };
  const result = {
    textContent: "",
    innerHTML: "",
  };

  const form = {
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(handler);
    },
    async submit() {
      const event = { preventDefault() {} };
      for (const handler of listeners.get("submit") ?? []) {
        await handler(event);
      }
    },
  };

  const document = {
    querySelector(sel) {
      if (sel === "form") return form;
      if (sel === "#message") return message;
      if (sel === "#result") return result;
      return null;
    },
  };

  return { document, message, result, form };
}

function shownText(result) {
  return `${result.textContent}\n${result.innerHTML}`;
}

describe("frontend triage UI", () => {
  let baseUrl;
  let stop;
  let html;

  before(async () => {
    ({ baseUrl, stop } = await startServer());
    html = await (await fetch(`${baseUrl}/`)).text();
  });

  after(async () => {
    await stop?.();
  });

  it("serves a page with message input and a live result region", () => {
    assert.match(html, /id=["']message["']/i);
    assert.match(html, /id=["']result["']/i);
    assert.match(html, /aria-live/i);
  });

  it("on ready shows topic and draft to the manager", async () => {
    const { document, message, result, form } = createDomHarness();
    message.value = "Вопрос по доставке";

    const readyBody = {
      status: "ready",
      topic: "delivery",
      draft: "Спасибо, уточним срок доставки.",
    };

    const fetchStub = async () => ({
      ok: true,
      status: 200,
      async json() {
        return readyBody;
      },
    });

    const source = extractInlineModule(html);
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const run = new AsyncFunction("document", "fetch", source);
    await run(document, fetchStub);
    await form.submit();

    const shown = shownText(result);
    assert.match(shown, /delivery/i, "topic must be visible on ready");
    assert.match(
      shown,
      /Спасибо, уточним срок доставки/i,
      "draft must be visible on ready",
    );
  });

  it("on manual_review shows a clear message and clears previous draft", async () => {
    const { document, message, result, form } = createDomHarness();

    const responses = [
      {
        status: "ready",
        topic: "pricing",
        draft: "Предыдущий черновик ответа клиенту",
      },
      {
        status: "manual_review",
        topic: null,
        draft: null,
      },
    ];

    const fetchStub = async () => {
      const body = responses.shift();
      return {
        ok: true,
        status: 200,
        async json() {
          return body;
        },
      };
    };

    const source = extractInlineModule(html);
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const run = new AsyncFunction("document", "fetch", source);
    await run(document, fetchStub);

    message.value = "успешная заявка";
    await form.submit();
    assert.match(
      shownText(result),
      /Предыдущий черновик ответа клиенту/,
      "precondition: draft from ready must appear first",
    );

    message.value = "сбой [error]";
    await form.submit();
    const shown = shownText(result);

    assert.doesNotMatch(
      shown,
      /Предыдущий черновик ответа клиенту/,
      "previous draft must be cleared on manual_review",
    );

    // Clear manager-facing copy (not merely dumping status/null JSON fields).
    assert.match(
      shown,
      /ручн|менеджер|не удалось|повтор|оператор|проверьте|вручную|позже|недоступ/i,
      "manual_review must show a clear human-readable message for the manager",
    );
  });
});
