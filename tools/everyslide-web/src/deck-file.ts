// SPDX-License-Identifier: GPL-3.0-or-later
// Opens a deck without reading its pictures, video and sound, which are nearly
// all of a large file. The engine gets the deck with those parts empty, and
// they are put back from the file on disk afterwards. The Mac app does the
// same (DeckPackage.swift), and the engine's large-media tests hold the engine
// to never needing them.

import { inflateSync, ZipPassThrough } from 'fflate';

/** Parts the engine reads. The same rule as DeckPackage.engineReads and large-media.test.mjs. */
const engineReads = (name: string) => /\.(xml|rels|vml|gif)$/i.test(name);

interface Entry {
  name: string;
  /** From the flags to the length of the name, as both of the ZIP's headers hold them. */
  fields: Uint8Array<ArrayBuffer>;
  rawName: Uint8Array<ArrayBuffer>;
  method: number;
  size: number;
  /** The part as packed. */
  packed: Blob;
}

const PIECE = 8_000_000;
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const viewOf = (bytes: Uint8Array<ArrayBuffer>) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** The ZIP's directory and where it starts, or null when it has none that is simple enough to use here (ZIP64, or not a ZIP). */
async function directoryOf(file: Blob): Promise<{ start: number; count: number; bytes: Uint8Array<ArrayBuffer> } | null> {
  const from = Math.max(0, file.size - 22 - 0xffff);
  const tail = await bytesOf(file.slice(from));
  const view = viewOf(tail);
  let end = tail.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return null;
  const count = view.getUint16(end + 10, true);
  const start = view.getUint32(end + 16, true);
  if (count === 0xffff || start === 0xffffffff || start > from + end) return null;
  return { start, count, bytes: await bytesOf(file.slice(start, from + end)) };
}

/** Every part in the file's order, with none of them read. */
async function entriesOf(file: Blob, { start: directoryStart, count, bytes }: NonNullable<Awaited<ReturnType<typeof directoryOf>>>): Promise<Entry[] | null> {
  const view = viewOf(bytes);
  const found: (Omit<Entry, 'packed'> & { local: number; packedSize: number })[] = [];
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) return null;
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const packedSize = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameEnd = at + 46 + view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    if (flags & 1 || (method !== 0 && method !== 8) || packedSize === 0xffffffff || size === 0xffffffff || local === 0xffffffff) return null;
    // A deflated part cannot be more than 1,032 times its packed size.
    if (nameEnd > bytes.length || local + 30 + packedSize > directoryStart || (method === 8 && size > packedSize * 1032)) return null;
    const rawName = bytes.slice(at + 46, nameEnd);
    const fields = bytes.slice(at + 8, at + 30);
    // Only "the name is UTF-8" is kept: sizes are written in the header, not after the part.
    viewOf(fields).setUint16(0, flags & 0x0800, true);
    found.push({ name: new TextDecoder(flags & 0x0800 ? 'utf-8' : 'latin1').decode(rawName), fields, rawName, method, size, local, packedSize });
    at = nameEnd + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  const headers = await Promise.all(found.map(({ local }) => bytesOf(file.slice(local, local + 30))));
  const entries = found.map(({ local, packedSize, ...entry }, i) => {
    const header = viewOf(headers[i]!);
    if (header.byteLength < 30 || header.getUint32(0, true) !== 0x04034b50) return null;
    const start = local + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    return start + packedSize > directoryStart ? null : { ...entry, packed: file.slice(start, start + packedSize) };
  });
  return entries.includes(null) ? null : (entries as Entry[]);
}

/** The same part with nothing in it. */
function emptied(entry: Entry): Entry {
  const fields = entry.fields.slice();
  fields.fill(0, 2, 4); // stored, not packed
  fields.fill(0, 8, 20); // checksum and sizes
  return { ...entry, fields, method: 0, size: 0, packed: new Blob() };
}

/** A ZIP file of these parts. Parts still on disk are not read into memory. */
function zipOf(entries: Entry[]): Blob {
  const out: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let at = 0;
  let directorySize = 0;
  for (const { fields, rawName, packed } of entries) {
    const local = new Uint8Array(30);
    viewOf(local).setUint32(0, 0x04034b50, true);
    viewOf(local).setUint16(4, 20, true);
    local.set(fields, 6);
    const listed = new Uint8Array(46);
    viewOf(listed).setUint32(0, 0x02014b50, true);
    viewOf(listed).setUint16(4, 20, true);
    viewOf(listed).setUint16(6, 20, true);
    listed.set(fields, 8);
    viewOf(listed).setUint32(42, at, true);
    out.push(local, rawName, packed);
    directory.push(listed, rawName);
    at += 30 + rawName.length + packed.size;
    directorySize += 46 + rawName.length;
  }
  // shortcut: a copy over 4 GB needs the ZIP64 format too, add both if anyone has such a deck.
  if (at + directorySize >= 0xffffffff || entries.length >= 0xffff) throw new RangeError('The presentation is over 4 GB.');
  const end = new Uint8Array(22);
  const view = viewOf(end);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, entries.length, true);
  view.setUint16(10, entries.length, true);
  view.setUint32(12, directorySize, true);
  view.setUint32(16, at, true);
  return new Blob([...out, ...directory, end]);
}

/** Files put together in one ZIP. Each is read a piece at a time, for its checksum only. */
export async function zipFiles(files: { name: string; file: Blob }[], now = new Date()): Promise<Blob> {
  const entries: Entry[] = [];
  for (const { name, file } of files) {
    const sum = new ZipPassThrough(name);
    sum.ondata = () => {};
    for (let at = 0; at < file.size; at += PIECE) sum.push(await bytesOf(file.slice(at, at + PIECE)));
    sum.push(new Uint8Array(), true);
    const rawName = new TextEncoder().encode(name);
    const fields = new Uint8Array(22);
    const view = viewOf(fields);
    view.setUint16(0, 0x0800, true); // the name is UTF-8
    view.setUint16(4, (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), true);
    view.setUint16(6, ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), true);
    view.setUint32(8, sum.crc, true);
    view.setUint32(12, file.size, true);
    view.setUint32(16, file.size, true);
    view.setUint16(20, rawName.length, true);
    entries.push({ name, fields, rawName, method: 0, size: file.size, packed: file });
  }
  return zipOf(entries);
}

async function readZip(file: Blob): Promise<Entry[] | null> {
  const directory = await directoryOf(file);
  return directory && entriesOf(file, directory);
}

/** Thrown when the file on disk is no longer the one that was opened. */
export class FileChanged extends Error {}

export class DeckFile {
  private readonly file: Blob;
  /** The deck for the engine: whole, or with pictures, video and sound empty. */
  readonly light: Uint8Array<ArrayBuffer>;
  /** Every part of the file, or null when it was read whole. */
  private readonly parts: Map<string, Entry> | null;
  private readonly directory: Uint8Array<ArrayBuffer> | null;

  private constructor(file: Blob, light: Uint8Array<ArrayBuffer>, parts: DeckFile['parts'] = null, directory: DeckFile['directory'] = null) {
    this.file = file;
    this.light = light;
    this.parts = parts;
    this.directory = directory;
  }

  static async open(file: Blob): Promise<DeckFile> {
    const directory = await directoryOf(file);
    const entries = directory && (await entriesOf(file, directory));
    // The engine reads the file whole, or says what is wrong with it.
    // shortcut: a ZIP over 4 GB has a longer directory (ZIP64) that is not read here. Browsers can't hold one that size whole.
    if (!entries && file.size > 1_500_000_000) throw new RangeError('The presentation is over 4 GB.');
    if (!entries) return new DeckFile(file, await bytesOf(file));
    const light = zipOf(entries.map((entry) => (engineReads(entry.name) ? entry : emptied(entry))));
    return new DeckFile(file, await bytesOf(light), new Map(entries.map((entry) => [entry.name, entry])), directory.bytes);
  }

  /** Stops before parts of two different files are mixed. A saved PowerPoint file always has a new directory. */
  async checkUnchanged(): Promise<void> {
    if (!this.directory) return;
    const now = await directoryOf(this.file);
    if (now?.bytes.length !== this.directory.length || now.bytes.some((byte, i) => byte !== this.directory![i])) throw new FileChanged('The file has changed since it was opened.');
  }

  /** What the engine made from the light deck, with the pictures, video and sound put back. */
  async filled(made: Uint8Array<ArrayBuffer>): Promise<Blob> {
    const file = new Blob([made]);
    if (!this.parts) return file;
    const entries = await readZip(file);
    if (!entries) throw new Error('The copy could not be read back.');
    return zipOf(entries.map((entry) => (entry.size === 0 && !engineReads(entry.name) && this.parts!.get(entry.name)) || entry));
  }

  /** One part, unpacked. */
  async part(name: string): Promise<Uint8Array<ArrayBuffer> | null> {
    const entry = (this.parts ?? new Map((await readZip(this.file))?.map((e) => [e.name, e]))).get(name);
    if (!entry) return null;
    const packed = await bytesOf(entry.packed);
    return entry.method === 0 ? packed : (inflateSync(packed, { out: new Uint8Array(entry.size) }) as Uint8Array<ArrayBuffer>);
  }
}
