// SPDX-License-Identifier: GPL-3.0-or-later
// EverySlide SUS relay: a Cloudflare Worker that passes one anonymous
// System Usability Scale response from the app to GitHub.
//
// Why it exists: the app must never hold a GitHub token. The token lives
// here, as a Worker secret, and can do one thing: start the "sus-response"
// workflow in one repository (repository_dispatch).
//
// What it keeps: nothing. It reads only the JSON body. It never reads or
// forwards the sender's IP address, headers, user agent or language, and
// Workers logs are turned off in wrangler.toml.
//
// Abuse protection: POST only, JSON only, 4 KB maximum, a strict schema
// (exactly four fields, nothing else), and a rate limit shared by everyone
// (not per person, so no IP address is used as a key).

const MAX_BYTES = 4096;
const MAX_COMMENT = 2000;
const KEYS = ["answers", "appVersion", "build", "comment"];
const VERSION = /^\d{1,3}\.\d{1,3}(\.\d{1,3})?$/;
const BUILD = /^\d{1,6}$/;
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

function reply(status, error) {
  return new Response(error ? JSON.stringify({ error }) : null, {
    status,
    headers: error ? { "content-type": "application/json" } : {},
  });
}

/** Returns a clean payload, or a string saying what is wrong. */
export function validate(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return "not an object";
  const keys = Object.keys(body).sort();
  if (keys.length !== KEYS.length || keys.some((k, i) => k !== KEYS[i])) return "wrong fields";
  const { answers, appVersion, build, comment } = body;
  if (!Array.isArray(answers) || answers.length !== 10) return "answers must be ten numbers";
  if (!answers.every((a) => Number.isInteger(a) && a >= 1 && a <= 5)) return "answers must be 1 to 5";
  if (typeof appVersion !== "string" || !VERSION.test(appVersion)) return "bad appVersion";
  if (typeof build !== "string" || !BUILD.test(build)) return "bad build";
  if (typeof comment !== "string") return "bad comment";
  const clean = comment.replace(CONTROL, "").replace(/\r\n?/g, "\n").trim();
  if (clean.length > MAX_COMMENT) return "comment too long";
  return { answers, appVersion, build, comment: clean };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/sus") return reply(404, "not found");
    if (request.method !== "POST") return reply(405, "POST only");
    if (!(request.headers.get("content-type") || "").startsWith("application/json")) {
      return reply(415, "JSON only");
    }
    const declared = Number(request.headers.get("content-length") || "0");
    if (declared > MAX_BYTES) return reply(413, "too large");

    // Shared by everyone, so no personal key is needed.
    if (env.SUS_LIMITER) {
      const { success } = await env.SUS_LIMITER.limit({ key: "sus" });
      if (!success) return reply(429, "busy, try again in a minute");
    }

    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BYTES) return reply(413, "too large");
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return reply(400, "not JSON");
    }
    const clean = validate(body);
    if (typeof clean === "string") return reply(422, clean);

    if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return reply(503, "relay not set up");
    const response = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`, {
      method: "POST",
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        "content-type": "application/json",
        "user-agent": "everyslide-sus-relay",
        "x-github-api-version": "2022-11-28",
      },
      body: JSON.stringify({ event_type: "sus-response", client_payload: clean }),
    });
    if (response.status !== 204) return reply(502, "could not save, try again later");
    return reply(204);
  },
};
