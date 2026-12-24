// SPDX-License-Identifier: GPL-3.0-or-later
// Base64 without atob/btoa, which JavaScriptCore does not provide. Newer
// versions (Safari 18.2, so macOS 15.2) have Uint8Array.fromBase64 and
// toBase64, which are many times faster and are used where they exist.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Uint8Array(128);
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET.charCodeAt(i)] = i;

interface NativeBase64 {
  fromBase64?: (text: string) => Uint8Array;
  prototype: { toBase64?: (this: Uint8Array) => string };
}
const native = Uint8Array as unknown as NativeBase64;

/** Two characters for every 12 bits, so three bytes take two look-ups. Made on first use. */
let pairs: string[] | undefined;

export function encodeBase64(bytes: Uint8Array): string {
  if (native.prototype.toBase64) return native.prototype.toBase64.call(bytes);
  return encodeInScript(bytes);
}

export function decodeBase64(text: string): Uint8Array {
  if (native.fromBase64) {
    try {
      return native.fromBase64(text);
    } catch {
      // Stray characters, which the decoder below skips.
    }
  }
  return decodeInScript(text);
}

export function encodeInScript(bytes: Uint8Array): string {
  if (!pairs) {
    pairs = [];
    for (const a of ALPHABET) for (const b of ALPHABET) pairs.push(a + b);
  }
  const parts: string[] = [];
  let chunk = '';
  const whole = bytes.length - (bytes.length % 3);
  for (let i = 0; i < whole; i += 3) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
    chunk += pairs[n >> 12]! + pairs[n & 4095]!;
    if (chunk.length > 8192) {
      parts.push(chunk);
      chunk = '';
    }
  }
  if (whole < bytes.length) {
    const two = whole + 1 < bytes.length;
    const n = (bytes[whole]! << 16) | (two ? bytes[whole + 1]! << 8 : 0);
    chunk += pairs[n >> 12]! + (two ? ALPHABET[(n >> 6) & 63]! : '=') + '=';
  }
  parts.push(chunk);
  return parts.join('');
}

export function decodeInScript(text: string): Uint8Array {
  const clean = /[^A-Za-z0-9+/]/.test(text) ? text.replace(/[^A-Za-z0-9+/]+/g, '') : text;
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  const whole = clean.length - (clean.length % 4);
  let o = 0;
  let i = 0;
  for (; i < whole; i += 4) {
    const n = (LOOKUP[clean.charCodeAt(i)]! << 18) | (LOOKUP[clean.charCodeAt(i + 1)]! << 12) | (LOOKUP[clean.charCodeAt(i + 2)]! << 6) | LOOKUP[clean.charCodeAt(i + 3)]!;
    out[o] = n >> 16;
    out[o + 1] = n >> 8;
    out[o + 2] = n;
    o += 3;
  }
  if (o < out.length) {
    const n = (LOOKUP[clean.charCodeAt(i)]! << 18) | (LOOKUP[clean.charCodeAt(i + 1)]! << 12) | (i + 2 < clean.length ? LOOKUP[clean.charCodeAt(i + 2)]! << 6 : 0);
    out[o++] = n >> 16;
    if (o < out.length) out[o] = n >> 8;
  }
  return out;
}
