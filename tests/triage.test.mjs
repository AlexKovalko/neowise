import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer, postTriage } from "./helpers.mjs";

const ALLOWED_TOPICS = new Set(["delivery", "pricing", "other"]);

describe("POST /api/triage", () => {
  let baseUrl;
  let stop;

  before(async () => {
    ({ baseUrl, stop } = await startServer());
  });

  after(async () => {
    await stop?.();
  });

  describe("invalid input → 400 invalid_input", () => {
    it("rejects empty text", async () => {
      const { status, json } = await postTriage(baseUrl, { text: "" });
      assert.equal(status, 400);
      assert.deepEqual(json, { status: "invalid_input" });
    });

    it("rejects missing text", async () => {
      const { status, json } = await postTriage(baseUrl, {});
      assert.equal(status, 400);
      assert.deepEqual(json, { status: "invalid_input" });
    });

    it("rejects non-string text", async () => {
      const { status, json } = await postTriage(baseUrl, { text: 42 });
      assert.equal(status, 400);
      assert.deepEqual(json, { status: "invalid_input" });
    });

    it("rejects whitespace-only text", async () => {
      const { status, json } = await postTriage(baseUrl, { text: "   " });
      assert.equal(status, 400);
      assert.deepEqual(json, { status: "invalid_input" });
    });

    it("rejects malformed JSON", async () => {
      const { status, json } = await postTriage(baseUrl, "{not-json", { raw: true });
      assert.equal(status, 400);
      assert.deepEqual(json, { status: "invalid_input" });
    });
  });

  describe("success → 200 ready with topic and draft", () => {
    it("returns ready with allowed topic and non-empty draft for ordinary text", async () => {
      const { status, json } = await postTriage(baseUrl, {
        text: "Вопрос по доставке заказа",
      });
      assert.equal(status, 200);
      assert.equal(json.status, "ready");
      assert.ok(ALLOWED_TOPICS.has(json.topic), `unexpected topic: ${json.topic}`);
      assert.equal(typeof json.draft, "string");
      assert.ok(json.draft.trim().length > 0, "draft must be non-empty");
    });

    it("maps pricing-related text to an allowed topic", async () => {
      const { status, json } = await postTriage(baseUrl, {
        text: "Какая цена и стоимость тарифа?",
      });
      assert.equal(status, 200);
      assert.equal(json.status, "ready");
      assert.ok(ALLOWED_TOPICS.has(json.topic));
      assert.ok(typeof json.draft === "string" && json.draft.trim().length > 0);
    });
  });

  describe("model failure paths → 200 manual_review", () => {
    it("returns manual_review on [error] marker", async () => {
      const { status, json } = await postTriage(baseUrl, {
        text: "заявка [error]",
      });
      assert.equal(status, 200);
      assert.deepEqual(json, {
        status: "manual_review",
        topic: null,
        draft: null,
      });
    });

    it("returns manual_review on [timeout] within the 300ms model wait limit", async () => {
      const started = Date.now();
      const { status, json } = await postTriage(baseUrl, {
        text: "заявка [timeout]",
      });
      const elapsed = Date.now() - started;
      assert.equal(status, 200);
      assert.deepEqual(json, {
        status: "manual_review",
        topic: null,
        draft: null,
      });
      // Model wait is capped at 300ms; allow overhead for process/IO.
      assert.ok(
        elapsed < 900,
        `expected timeout path to finish well under mock 1200ms delay, got ${elapsed}ms`,
      );
    });

    it("returns manual_review on [bad-json] unsuitable response", async () => {
      const { status, json } = await postTriage(baseUrl, {
        text: "заявка [bad-json]",
      });
      assert.equal(status, 200);
      assert.deepEqual(json, {
        status: "manual_review",
        topic: null,
        draft: null,
      });
    });

    it("returns manual_review on [bad-topic] unsuitable response", async () => {
      const { status, json } = await postTriage(baseUrl, {
        text: "заявка [bad-topic]",
      });
      assert.equal(status, 200);
      assert.deepEqual(json, {
        status: "manual_review",
        topic: null,
        draft: null,
      });
    });

    it("returns manual_review on [empty-draft] unsuitable response", async () => {
      const { status, json } = await postTriage(baseUrl, {
        text: "заявка [empty-draft]",
      });
      assert.equal(status, 200);
      assert.deepEqual(json, {
        status: "manual_review",
        topic: null,
        draft: null,
      });
    });
  });
});
