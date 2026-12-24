// SPDX-License-Identifier: GPL-3.0-or-later
// Keeps pictures, video and sound out of the engine.
//
// A .pptx file is a ZIP package. The engine changes only its XML parts, but
// everything handed to JavaScriptCore has to cross as base64 text. A 215 MB
// lecture with six videos became a 300 million character string, which took
// minutes to read and then ran JavaScriptCore out of memory when the fixed
// copy came back (Chris's "Common UI Elements" deck, 23 December 2026).
//
// So the engine gets a copy in which those parts are present but empty, and
// the original bytes are put back, untouched, into whatever it returns.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

struct DeckPackage {
    private struct Entry {
        let name: String
        let rawName: Data
        /// Only the "name is UTF-8" flag is kept; sizes are always written in the header.
        let flags: UInt16
        let method: UInt16
        let time: UInt16
        let date: UInt16
        let crc: UInt32
        let size: UInt32
        /// Where the entry's bytes (compressed or stored) are in the file.
        let range: Range<Int>
    }

    private let data: Data
    private let entries: [Entry]

    /// Reads the ZIP directory. Nil when the file is not a ZIP this reader
    /// understands (damaged, encrypted, or larger than 4 GB); the engine is
    /// then given the whole file, and explains what is wrong with it.
    init?(_ file: Data) {
        // Offsets below count from 0, which a slice of another Data need not.
        let data = file.startIndex == 0 ? file : Data(file)
        guard let entries = Self.readDirectory(data) else { return nil }
        self.data = data
        self.entries = entries
    }

    /// Parts the engine reads: XML, relationships, old VML drawings, and GIFs
    /// (it looks inside them for animation).
    private static func engineReads(_ name: String) -> Bool {
        let lower = name.lowercased()
        return [".xml", ".rels", ".vml", ".gif"].contains { lower.hasSuffix($0) }
    }

    /// The deck for the engine: every part is there, but those it never reads
    /// are empty. `keeping` names parts to leave in full.
    func engineCopy(keeping: Set<String> = []) -> Data? {
        Self.write(entries.map { entry in
            let whole = Self.engineReads(entry.name) || keeping.contains(entry.name)
            return (entry, whole ? data : nil)
        })
    }

    /// Puts this deck's own bytes back into the parts that are empty in
    /// `output`, a deck the engine made from `engineCopy()`.
    func restoring(_ output: Data) -> Data? {
        guard let made = DeckPackage(output) else { return nil }
        let originals = Dictionary(entries.map { ($0.name, $0) }, uniquingKeysWith: { _, last in last })
        return Self.write(made.entries.map { entry in
            if entry.size == 0, let original = originals[entry.name], original.size > 0 { return (original, data) }
            return (entry, made.data)
        })
    }

    /// Whether `storedPart` can read a part, without reading it.
    func isStored(_ name: String) -> Bool {
        entries.last { $0.name == name }?.method == 0
    }

    /// The bytes of a part that is stored without compression, as PowerPoint
    /// stores pictures. Nil when there is no such part or it is compressed.
    func storedPart(_ name: String) -> Data? {
        guard let entry = entries.last(where: { $0.name == name }), entry.method == 0 else { return nil }
        return data.subdata(in: entry.range)
    }

    // MARK: Reading

    private static func readDirectory(_ data: Data) -> [Entry]? {
        data.withUnsafeBytes { (bytes: UnsafeRawBufferPointer) -> [Entry]? in
            func u16(_ at: Int) -> UInt16 { UInt16(littleEndian: bytes.loadUnaligned(fromByteOffset: at, as: UInt16.self)) }
            func u32(_ at: Int) -> UInt32 { UInt32(littleEndian: bytes.loadUnaligned(fromByteOffset: at, as: UInt32.self)) }

            // The end record is the last thing in the file, before a comment
            // of at most 65,535 bytes.
            guard bytes.count >= 22 else { return nil }
            var end = bytes.count - 22
            let earliest = max(0, end - 0xFFFF)
            while u32(end) != 0x0605_4B50 {
                end -= 1
                if end < earliest { return nil }
            }
            let count = u16(end + 10)
            let directory = u32(end + 16)
            // These values mean the real ones are in a ZIP64 record.
            guard count != 0xFFFF, directory != 0xFFFF_FFFF else { return nil }

            var entries: [Entry] = []
            entries.reserveCapacity(Int(count))
            var at = Int(directory)
            for _ in 0..<Int(count) {
                guard at + 46 <= end, u32(at) == 0x0201_4B50 else { return nil }
                let flags = u16(at + 8)
                let compressed = u32(at + 20)
                let size = u32(at + 24)
                let nameLength = Int(u16(at + 28))
                let next = at + 46 + nameLength + Int(u16(at + 30)) + Int(u16(at + 32))
                let local = Int(u32(at + 42))
                guard flags & 1 == 0, // not encrypted
                      compressed != 0xFFFF_FFFF, size != 0xFFFF_FFFF,
                      next <= end,
                      local + 30 <= bytes.count, u32(local) == 0x0403_4B50
                else { return nil }
                let start = local + 30 + Int(u16(local + 26)) + Int(u16(local + 28))
                guard start + Int(compressed) <= bytes.count else { return nil }
                let rawName = Data(bytes[(at + 46)..<(at + 46 + nameLength)])
                // Without the UTF-8 flag the engine reads names as Latin 1.
                let isUTF8 = flags & 0x0800 != 0
                guard let name = String(data: rawName, encoding: isUTF8 ? .utf8 : .isoLatin1) else { return nil }
                entries.append(Entry(
                    name: name, rawName: rawName, flags: flags & 0x0800, method: u16(at + 10),
                    time: u16(at + 12), date: u16(at + 14), crc: u32(at + 16), size: size,
                    range: start..<(start + Int(compressed))
                ))
                at = next
            }
            return entries
        }
    }

    // MARK: Writing

    /// Writes a ZIP from entries and the data each one's bytes are in. An
    /// entry with no data is written empty. Bytes are copied as they are,
    /// never compressed again. Nil when the result would pass 4 GB.
    private static func write(_ parts: [(entry: Entry, source: Data?)]) -> Data? {
        let total = parts.reduce(22) { sum, part in
            sum + 76 + 2 * part.entry.rawName.count + (part.source == nil ? 0 : part.entry.range.count)
        }
        guard total < 0xFFFF_FFFF, parts.count < 0xFFFF else { return nil }

        var out = Data(capacity: total)
        var directory = Data()
        func put16(_ value: UInt16, _ to: inout Data) { withUnsafeBytes(of: value.littleEndian) { to.append(contentsOf: $0) } }
        func put32(_ value: UInt32, _ to: inout Data) { withUnsafeBytes(of: value.littleEndian) { to.append(contentsOf: $0) } }

        for (entry, source) in parts {
            let offset = UInt32(out.count)
            var fields = Data()
            put16(entry.flags, &fields)
            put16(source == nil ? 0 : entry.method, &fields)
            put16(entry.time, &fields)
            put16(entry.date, &fields)
            put32(source == nil ? 0 : entry.crc, &fields)
            put32(source == nil ? 0 : UInt32(entry.range.count), &fields)
            put32(source == nil ? 0 : entry.size, &fields)
            put16(UInt16(entry.rawName.count), &fields)
            put16(0, &fields) // no extra field

            put32(0x0403_4B50, &out)
            put16(20, &out) // version needed: 2.0
            out.append(fields)
            out.append(entry.rawName)
            if let source { out.append(source[entry.range]) }

            put32(0x0201_4B50, &directory)
            put16(20, &directory)
            put16(20, &directory)
            directory.append(fields)
            put16(0, &directory) // no comment
            put16(0, &directory) // disk 0
            put16(0, &directory)
            put32(0, &directory)
            put32(offset, &directory)
            directory.append(entry.rawName)
        }

        let start = UInt32(out.count)
        out.append(directory)
        put32(0x0605_4B50, &out)
        put16(0, &out)
        put16(0, &out)
        put16(UInt16(parts.count), &out)
        put16(UInt16(parts.count), &out)
        put32(UInt32(directory.count), &out)
        put32(start, &out)
        put16(0, &out)
        return out
    }
}
