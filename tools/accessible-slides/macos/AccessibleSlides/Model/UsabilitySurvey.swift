// SPDX-License-Identifier: GPL-3.0-or-later
// Help › User Testing…: the System Usability Scale (SUS) questionnaire.
//
// The ten statements are Brooke's (1996) standard wording, kept in English
// in every language: the scale's published scores rely on that wording, and
// a translation of our own would not be validated. Everything around them is
// translated as usual.
//
// What is sent, and only when the person chooses Submit: the ten answers,
// the optional comment, the app version and the build number. Nothing about
// the person, their Mac, their language or their slides. The request goes to
// the relay (tools/accessible-slides/feedback/relay), which holds the only
// GitHub token; the app holds none. The relay adds nothing; GitHub saves the
// response with the date only (no time).

import Foundation
import Observation

enum SUS {
    /// Brooke (1996), items 1 to 10. Not translated (see above).
    static let items: [String] = [
        "I think that I would like to use this system frequently.",
        "I found the system unnecessarily complex.",
        "I thought the system was easy to use.",
        "I think that I would need the support of a technical person to be able to use this system.",
        "I found the various functions in this system were well integrated.",
        "I thought there was too much inconsistency in this system.",
        "I would imagine that most people would learn to use this system very quickly.",
        "I found the system very cumbersome to use.",
        "I felt very confident using the system.",
        "I needed to learn a lot of things before I could get going with this system.",
    ]

    /// The longest comment the relay accepts.
    static let maxComment = 2000

    /// Brooke (1996): odd items score (answer − 1), even items (5 − answer);
    /// the total × 2.5 gives 0 to 100. Only used in tests and for checking;
    /// the spreadsheet does its own scoring.
    static func score(_ answers: [Int]) -> Double {
        var total = 0
        for (index, answer) in answers.enumerated() {
            total += index.isMultiple(of: 2) ? answer - 1 : 5 - answer
        }
        return Double(total) * 2.5
    }
}

/// The answers so far. Kept on this Mac only (in the app's settings) until
/// they are sent, so closing the window or quitting loses nothing.
struct SUSDraft: Codable, Equatable {
    var answers: [Int?] = Array(repeating: nil, count: SUS.items.count)
    var comment = ""
}

/// Exactly what is sent. Nothing else goes in the request body.
struct SUSPayload: Encodable, Equatable {
    let answers: [Int]
    let appVersion: String
    let build: String
    let comment: String
}

enum SUSSendError: Error, Equatable {
    /// No relay address in this build.
    case notSetUp
    /// No internet connection, or the relay could not be reached.
    case offline
    /// Too many responses in the last minute (rate limit).
    case busy
    /// The relay or GitHub refused or failed.
    case failed
}

@MainActor
@Observable
final class UsabilitySurvey {
    enum Phase: Equatable {
        case answering
        case sending
        case sent
        case failed(SUSSendError)
    }

    private static let draftKey = "susDraft"
    private static let sentVersionKey = "susSentVersion"

    var draft: SUSDraft { didSet { save() } }
    private(set) var phase: Phase = .answering
    /// The app version a response was last sent from, if any. Kept on this
    /// Mac only, so the window can say so; it is never sent.
    private(set) var sentVersion: String?

    private let defaults: UserDefaults
    private let endpoint: URL?
    private let session: URLSession

    init(defaults: UserDefaults = .standard, endpoint: URL? = AppInfo.susEndpoint, session: URLSession? = nil) {
        self.defaults = defaults
        self.endpoint = endpoint
        if let data = defaults.data(forKey: Self.draftKey),
           let saved = try? JSONDecoder().decode(SUSDraft.self, from: data),
           saved.answers.count == SUS.items.count {
            draft = saved
        } else {
            draft = SUSDraft()
        }
        sentVersion = defaults.string(forKey: Self.sentVersionKey)
        // An ephemeral session: no cookies, no cache, nothing kept.
        self.session = session ?? URLSession(configuration: .ephemeral)
    }

    /// False while this build has no relay address. The window then says so
    /// before anyone answers, keeps the answers on this Mac and turns Submit
    /// off, so it never claims to have sent anything.
    var canSend: Bool { endpoint != nil }

    var answeredCount: Int { draft.answers.compactMap { $0 }.count }
    var isComplete: Bool { answeredCount == SUS.items.count }

    func answer(_ index: Int) -> Int? { draft.answers[index] }

    func setAnswer(_ index: Int, _ value: Int?) {
        draft.answers[index] = value
        if case .failed = phase { phase = .answering }
    }

    var payload: SUSPayload? {
        let answers = draft.answers.compactMap { $0 }
        guard answers.count == SUS.items.count else { return nil }
        let comment = String(draft.comment.trimmingCharacters(in: .whitespacesAndNewlines).prefix(SUS.maxComment))
        return SUSPayload(answers: answers, appVersion: AppInfo.version, build: AppInfo.build, comment: comment)
    }

    /// Sends the answers. On failure the answers stay, ready to try again.
    func submit() async {
        guard phase != .sending, let payload else { return }
        guard let endpoint else { phase = .failed(.notSetUp); return }
        phase = .sending
        var request = URLRequest(url: endpoint, timeoutInterval: 20)
        request.httpMethod = "POST"
        request.httpBody = try? JSONEncoder().encode(payload)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        // Replace the headers macOS would add, which name the macOS and
        // CFNetwork versions and the person's preferred languages.
        request.setValue("EverySlide", forHTTPHeaderField: "User-Agent")
        request.setValue("en", forHTTPHeaderField: "Accept-Language")
        do {
            let (_, response) = try await session.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            switch status {
            case 200..<300:
                defaults.removeObject(forKey: Self.draftKey)
                defaults.set(AppInfo.version, forKey: Self.sentVersionKey)
                sentVersion = AppInfo.version
                draft = SUSDraft()
                phase = .sent
            case 429:
                phase = .failed(.busy)
            default:
                phase = .failed(.failed)
            }
        } catch {
            phase = .failed(.offline)
        }
    }

    /// After the thank-you message: a fresh, empty questionnaire.
    func startAgain() {
        phase = .answering
    }

    private func save() {
        if draft == SUSDraft() {
            defaults.removeObject(forKey: Self.draftKey)
        } else if let data = try? JSONEncoder().encode(draft) {
            defaults.set(data, forKey: Self.draftKey)
        }
    }
}
