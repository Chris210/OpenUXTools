// SPDX-License-Identifier: GPL-3.0-or-later
// A fix profile saved as a file (.json), so colleagues can share it: which
// changes are on, and the settings that go with them. Save to File… and the
// copy saved beside an export both use this, so either can be loaded.
//
// Foundation only, so it can be tested without a Mac (macos/Tests).

import Foundation

enum ProfileFile {
    static func data<Settings: Encodable>(enabled: [String: Bool], settings: Settings) throws -> Data {
        let values = try JSONSerialization.jsonObject(with: JSONEncoder().encode(settings))
        return try JSONSerialization.data(withJSONObject: ["enabled": enabled, "settings": values], options: [.prettyPrinted, .sortedKeys])
    }

    /// Reads a profile. Settings the file does not have, as in files from
    /// earlier versions, keep their `current` value. Throws when the file is
    /// not a fix profile.
    static func read<Settings: Codable>(_ data: Data, current: Settings) throws -> (enabled: [String: Bool], settings: Settings) {
        guard let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              object["enabled"] is [String: Any] || object["settings"] is [String: Any]
        else { throw CocoaError(.fileReadCorruptFile) }
        var enabled: [String: Bool] = [:]
        for (id, value) in object["enabled"] as? [String: Any] ?? [:] {
            // Profiles saved beside an export used to hold 1 and 0.
            if let on = value as? Bool { enabled[id] = on } else if let number = value as? NSNumber { enabled[id] = number.boolValue }
        }
        var values = try JSONSerialization.jsonObject(with: JSONEncoder().encode(current)) as? [String: Any] ?? [:]
        values.merge(object["settings"] as? [String: Any] ?? [:]) { _, file in file }
        guard let settings = try? JSONDecoder().decode(Settings.self, from: JSONSerialization.data(withJSONObject: values))
        else { throw CocoaError(.fileReadCorruptFile) }
        return (enabled, settings)
    }
}
