// SPDX-License-Identifier: GPL-3.0-or-later
// Checks for DeckPackage: a deck goes to the engine without its pictures and
// video, and they come back byte for byte. Run with `sh Tests/run.sh`.
//
// Usage: tests <sample deck.pptx> <folder>. Decks written to the folder are
// then opened by `unzip -t` in run.sh, an independent check of the format.

import Foundation

var count = 0
var failures = 0
func check(_ passed: Bool, _ name: String) {
    count += 1
    if !passed { failures += 1; print("FAILED: \(name)") }
}

let sample = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
let folder = URL(fileURLWithPath: CommandLine.arguments[2])

/// A ZIP of stored parts, made by hand so the test does not depend on the code it checks.
func zip(_ parts: [(name: String, data: Data)], flags: UInt16 = 0, comment: String = "") -> Data {
    func le16(_ v: Int) -> Data { Data([UInt8(v & 255), UInt8(v >> 8 & 255)]) }
    func le32(_ v: Int) -> Data { le16(v & 0xFFFF) + le16(v >> 16) }
    func join(_ pieces: [Data]) -> Data { pieces.reduce(Data(), +) }
    let zero = le16(0)
    var out = Data(), directory = Data()
    for (name, data) in parts {
        let rawName = Data(name.utf8)
        let size = le32(data.count)
        let fields = join([le16(Int(flags)), zero, le32(0), le32(Int(crc(data))), size, size, le16(rawName.count), zero])
        directory += join([le32(0x02014B50), le16(20), le16(20), fields, zero, zero, zero, le32(0), le32(out.count), rawName])
        out += join([le32(0x04034B50), le16(20), fields, rawName, data])
    }
    let total = le16(parts.count)
    let end = join([le32(0x06054B50), le32(0), total, total, le32(directory.count), le32(out.count), le16(comment.utf8.count), Data(comment.utf8)])
    return join([out, directory, end])
}

let crcTable: [UInt32] = (0..<256).map { n in (0..<8).reduce(UInt32(n)) { c, _ in c & 1 == 1 ? 0xEDB8_8320 ^ (c >> 1) : c >> 1 } }
func crc(_ data: Data) -> UInt32 {
    ~data.reduce(~UInt32(0)) { c, byte in crcTable[Int((c ^ UInt32(byte)) & 255)] ^ (c >> 8) }
}

let video = Data((0..<3_000_000).map { UInt8(truncatingIfNeeded: $0 &* 31 >> 3) })
let picture = Data("a picture".utf8)
let animation = Data("GIF89a".utf8)
let slide = Data("<p:sld/>".utf8)
let deck = zip([("ppt/slides/slide1.xml", slide), ("ppt/media/media1.mp4", video), ("ppt/media/image1.PNG", picture), ("ppt/media/image2.gif", animation), ("ppt/media/empty.png", Data())])

// MARK: Leaving parts out

let package = DeckPackage(deck)
check(package != nil, "a deck opens")
let light = package?.engineCopy() ?? Data()
check(light.count < 2_000, "the engine's copy is small: \(light.count) bytes")
let lightPackage = DeckPackage(light)
check(lightPackage?.storedPart("ppt/media/media1.mp4") == Data(), "the video is there, but empty")
check(lightPackage?.storedPart("ppt/media/image1.PNG") == Data(), "so is the picture, whatever the case of its extension")
check(lightPackage?.storedPart("ppt/media/image2.gif") == animation, "GIFs stay, to be checked for animation")
check(lightPackage?.storedPart("ppt/slides/slide1.xml") == slide, "slides stay")
let kept = package?.engineCopy(keeping: ["ppt/media/image1.PNG"]).flatMap { DeckPackage($0) }
check(kept?.storedPart("ppt/media/image1.PNG") == picture, "a part asked for is kept")
check(kept?.storedPart("ppt/media/media1.mp4") == Data(), "and the others are not")

// MARK: Putting them back

let fixedSlide = Data("<p:sld>fixed</p:sld>".utf8)
let output = zip([("ppt/slides/slide1.xml", fixedSlide), ("ppt/slides/slide2.xml", slide), ("ppt/media/media1.mp4", Data()), ("ppt/media/image1.PNG", Data()), ("ppt/media/empty.png", Data())])
let whole = package?.restoring(output)
let restored = whole.flatMap { DeckPackage($0) }
check(restored?.storedPart("ppt/media/media1.mp4") == video, "the video comes back byte for byte")
check(restored?.storedPart("ppt/media/image1.PNG") == picture, "the picture comes back")
check(restored?.storedPart("ppt/slides/slide1.xml") == fixedSlide, "the engine's change is kept")
check(restored?.storedPart("ppt/slides/slide2.xml") == slide, "a slide the engine added is kept")
check(restored?.storedPart("ppt/media/image2.gif") == nil, "a part the engine left out stays out")
check(restored?.storedPart("ppt/media/empty.png") == Data(), "a part that was always empty stays empty")
check(package?.restoring(Data("not a zip".utf8)) == nil, "an unreadable result is refused")

// MARK: Other files

check(DeckPackage(Data()) == nil, "an empty file is refused")
check(DeckPackage(Data(deck.dropLast(30))) == nil, "a cut-off file is refused")
check(DeckPackage(zip([("a.xml", slide)], flags: 1)) == nil, "an encrypted file is refused")
check(package?.isStored("ppt/media/media1.mp4") == true, "a stored part can be read here")
check(package?.isStored("ppt/media/missing.png") == false, "a missing one cannot")
check(DeckPackage(zip([("a.xml", slide)], comment: "a comment"))?.storedPart("a.xml") == slide, "a file with a comment opens")
check(DeckPackage((Data([1, 2, 3]) + deck).dropFirst(3))?.storedPart("ppt/media/image1.PNG") == picture, "part of a longer Data opens")

// MARK: A real PowerPoint file

let real = DeckPackage(sample)
let realLight = real?.engineCopy()
check(realLight.map { $0.count < sample.count } ?? false, "the sample deck gets smaller")
let realWhole = realLight.flatMap { real?.restoring($0) }
check(realWhole != nil, "the sample deck is put back together")

try whole?.write(to: folder.appendingPathComponent("made.zip"))
try realLight?.write(to: folder.appendingPathComponent("light.zip"))
try realWhole?.write(to: folder.appendingPathComponent("whole.zip"))

print(failures == 0 ? "All \(count) checks passed." : "\(failures) of \(count) checks failed.")
exit(failures == 0 ? 0 : 1)
