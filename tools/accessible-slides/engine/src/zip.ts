// SPDX-License-Identifier: GPL-3.0-or-later
// Reads and writes the ZIP file a .pptx is, doing as little work as possible.
//
// Unpacking and packing every part took about a third of the time of a
// one-slide preview. Here a part is unpacked only when it is asked for, and a
// part nobody changed goes into the new file exactly as it was packed in the
// old one, without being unpacked or packed again.

import { deflateSync, inflateSync, strFromU8, strToU8, unzipSync } from 'fflate';

interface Entry {
  /** The name's bytes as they are in the file. */
  rawName: Uint8Array;
  /** Only the "name is UTF-8" flag. */
  flags: number;
  method: number; // 0 stored, 8 deflated
  time: number; // DOS time and date
  crc: number;
  size: number;
  /** The part as packed. */
  packed: Uint8Array;
}

const UTF8_NAME = 0x0800;

let crcTable: Int32Array | undefined;

function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Int32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
      crcTable[i] = c;
    }
  }
  const table = crcTable;
  let crc = -1;
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]!) & 255]! ^ (crc >>> 8);
  return ~crc >>> 0;
}

/** Now, as the ZIP format writes it (local time, to two seconds). */
function dosTime(): number {
  const d = new Date();
  return (((d.getFullYear() - 1980) << 25) | ((d.getMonth() + 1) << 21) | (d.getDate() << 16) | (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) >>> 0;
}

/** Reads the ZIP directory, or null where the file needs the fuller reader in fflate (ZIP64, or a damaged file it can explain). */
function readDirectory(bytes: Uint8Array): Map<string, Entry> | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  const earliest = Math.max(0, end - 0xffff);
  while (end >= earliest && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < earliest) return null;
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (count === 0xffff || at === 0xffffffff) return null;
  const entries = new Map<string, Entry>();
  for (let i = 0; i < count; i++) {
    if (at + 46 > end || view.getUint32(at, true) !== 0x02014b50) return null;
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const packedSize = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const next = at + 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (flags & 1 || (method !== 0 && method !== 8) || packedSize === 0xffffffff || size === 0xffffffff || next > end) return null;
    if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) return null;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    // A deflated part cannot be more than 1,032 times its packed size.
    if (start + packedSize > bytes.length || (method === 8 && size > packedSize * 1032)) return null;
    const rawName = bytes.subarray(at + 46, at + 46 + nameLength);
    entries.set(strFromU8(rawName, !(flags & UTF8_NAME)), {
      rawName, flags: flags & UTF8_NAME, method, time: view.getUint32(at + 12, true), crc: view.getUint32(at + 16, true), size, packed: bytes.subarray(start, start + packedSize),
    });
    at = next;
  }
  return entries;
}

export class Zip {
  private readonly entries: Map<string, Entry>;
  /** Parts unpacked so far, and parts added or replaced. */
  private readonly unpacked = new Map<string, Uint8Array>();
  private readonly changed = new Set<string>();

  /** Throws when the bytes are not a ZIP file. */
  constructor(bytes: Uint8Array) {
    const entries = readDirectory(bytes);
    this.entries = entries ?? new Map();
    if (!entries) for (const [name, data] of Object.entries(unzipSync(bytes))) this.set(name, data);
  }

  /** Part names, in the order of the file; added parts come last. */
  names(): string[] {
    return [...new Set([...this.entries.keys(), ...this.unpacked.keys()])];
  }

  has(name: string): boolean {
    return this.entries.has(name) || this.unpacked.has(name);
  }

  get(name: string): Uint8Array | undefined {
    const ready = this.unpacked.get(name);
    if (ready) return ready;
    const entry = this.entries.get(name);
    if (!entry) return undefined;
    const data = entry.method === 0 ? entry.packed : inflateSync(entry.packed, { out: new Uint8Array(entry.size) });
    this.unpacked.set(name, data);
    return data;
  }

  set(name: string, data: Uint8Array): void {
    this.unpacked.set(name, data);
    this.changed.add(name);
  }

  /**
   * Writes a ZIP file of the named parts (all of them if left out). Parts in
   * `replaced` take those bytes; `store` says which new bytes are written
   * without packing.
   */
  write(store: (name: string) => boolean, names = this.names(), replaced?: Map<string, Uint8Array>): Uint8Array {
    const now = dosTime();
    const out = names.map((name): Entry => {
      const data = replaced?.get(name) ?? (this.changed.has(name) ? this.unpacked.get(name)! : undefined);
      if (!data) return this.entries.get(name)!;
      const rawName = strToU8(name);
      const stored = data.length === 0 || store(name);
      return { rawName, flags: rawName.length === name.length ? 0 : UTF8_NAME, method: stored ? 0 : 8, time: now, crc: crc32(data), size: data.length, packed: stored ? data : deflateSync(data, { level: 6 }) };
    });
    const directorySize = out.reduce((n, e) => n + 46 + e.rawName.length, 0);
    const total = out.reduce((n, e) => n + 30 + e.rawName.length + e.packed.length, directorySize + 22);
    if (total >= 0xffffffff || out.length >= 0xffff) throw new Error('The presentation is too large.');
    const bytes = new Uint8Array(total);
    const view = new DataView(bytes.buffer);
    let at = 0;
    let directory = total - 22 - directorySize;
    const directoryStart = directory;
    // The fields both headers share, from "version needed" to the name's length.
    const fields = (to: number, e: Entry) => {
      view.setUint16(to, 20, true);
      view.setUint16(to + 2, e.flags, true);
      view.setUint16(to + 4, e.method, true);
      view.setUint32(to + 6, e.time, true);
      view.setUint32(to + 10, e.crc, true);
      view.setUint32(to + 14, e.packed.length, true);
      view.setUint32(to + 18, e.size, true);
      view.setUint16(to + 22, e.rawName.length, true);
    };
    for (const e of out) {
      view.setUint32(directory, 0x02014b50, true);
      view.setUint16(directory + 4, 20, true);
      fields(directory + 6, e);
      view.setUint32(directory + 42, at, true);
      bytes.set(e.rawName, directory + 46);
      directory += 46 + e.rawName.length;
      view.setUint32(at, 0x04034b50, true);
      fields(at + 4, e);
      bytes.set(e.rawName, at + 30);
      bytes.set(e.packed, at + 30 + e.rawName.length);
      at += 30 + e.rawName.length + e.packed.length;
    }
    view.setUint32(directory, 0x06054b50, true);
    view.setUint16(directory + 8, out.length, true);
    view.setUint16(directory + 10, out.length, true);
    view.setUint32(directory + 12, directorySize, true);
    view.setUint32(directory + 16, directoryStart, true);
    return bytes;
  }
}
