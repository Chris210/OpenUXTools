// SPDX-License-Identifier: GPL-3.0-or-later
// Tests for the SUS relay. Run: node --test tools/accessible-slides/feedback/relay/test/relay.test.mjs/relay.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import relay, { validate } from "../src/index.js";

const good = { answers: [4, 2, 4, 1, 4, 2, 5, 1, 4, 2], appVersion: "1.0.9", build: "10", comment: "" };

function post(body, headers = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return new Request("https://relay.example/sus", {
    method: "POST",
    body: text,
    headers: { "content-type": "application/json", ...headers },
  });
}

function env(extra = {}) {
  return { GITHUB_TOKEN: "t", GITHUB_REPO: "o/r", SUS_LIMITER: { limit: async () => ({ success: true }) }, ...extra };
}

function stubGitHub(status = 204) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status });
  };
  return calls;
}

test("validate accepts a good payload and tidies the comment", () => {
  const clean = validate({ ...good, comment: "  ok\r\nthanks\u0007 " });
  assert.deepEqual(clean, { ...good, comment: "ok\nthanks" });
});

test("validate rejects extra fields, bad answers and long comments", () => {
  assert.equal(typeof validate({ ...good, ip: "1.2.3.4" }), "string");
  assert.equal(typeof validate({ ...good, answers: [1, 2, 3] }), "string");
  assert.equal(typeof validate({ ...good, answers: [0, 2, 3, 4, 5, 1, 2, 3, 4, 5] }), "string");
  assert.equal(typeof validate({ ...good, answers: [1.5, 2, 3, 4, 5, 1, 2, 3, 4, 5] }), "string");
  assert.equal(typeof validate({ ...good, appVersion: "macOS 27" }), "string");
  assert.equal(typeof validate({ ...good, comment: "x".repeat(2001) }), "string");
});

test("a good response is passed to GitHub with only the four fields", async () => {
  const calls = stubGitHub();
  const response = await relay.fetch(post(good, { "cf-connecting-ip": "1.2.3.4", "user-agent": "EverySlide" }), env());
  assert.equal(response.status, 204);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.github.com/repos/o/r/dispatches");
  const sent = JSON.parse(calls[0].init.body);
  assert.deepEqual(sent, { event_type: "sus-response", client_payload: good });
  assert.ok(!calls[0].init.body.includes("1.2.3.4"));
});

test("wrong path, method, type, size and JSON are refused", async () => {
  const calls = stubGitHub();
  assert.equal((await relay.fetch(new Request("https://relay.example/"), env())).status, 404);
  assert.equal((await relay.fetch(new Request("https://relay.example/sus"), env())).status, 405);
  assert.equal((await relay.fetch(post(good, { "content-type": "text/plain" }), env())).status, 415);
  assert.equal((await relay.fetch(post({ ...good, comment: "x".repeat(5000) }), env())).status, 413);
  assert.equal((await relay.fetch(post("{not json"), env())).status, 400);
  assert.equal((await relay.fetch(post({ ...good, extra: 1 }), env())).status, 422);
  assert.equal(calls.length, 0);
});

test("rate limit and GitHub failures give clear statuses", async () => {
  stubGitHub();
  const busy = env({ SUS_LIMITER: { limit: async () => ({ success: false }) } });
  assert.equal((await relay.fetch(post(good), busy)).status, 429);
  stubGitHub(401);
  assert.equal((await relay.fetch(post(good), env())).status, 502);
  assert.equal((await relay.fetch(post(good), env({ GITHUB_TOKEN: "" }))).status, 503);
});
