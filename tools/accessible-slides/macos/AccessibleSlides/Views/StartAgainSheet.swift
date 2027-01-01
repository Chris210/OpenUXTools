// SPDX-License-Identifier: GPL-3.0-or-later
// The box that asks before the open deck is let go, for Start Again in the
// sidebar and in Automatic, and for File › Close File when the answers
// could not be saved.

import SwiftUI

struct StartAgainSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.ouxTextScale) private var scale

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space5) {
            VStack(alignment: .leading, spacing: OUX.space2) {
                Text("Start again?").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                Text("EverySlide will forget this presentation, your alt text, your slide titles and the changes you undid. Your original file is safe.")
                    .ouxFont(.body)
                    .foregroundStyle(OUX.textMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            WrapRow(packing: .trailing) {
                // Esc keeps the work. Start Again has no Return shortcut, so
                // a stray key press never loses anything.
                Button { model.isAskingToStartAgain = false } label: { Text("Keep Working").controlText() }
                    .keyboardShortcut(.cancelAction)
                    .accessibilityIdentifier("start-again-cancel")
                Button(role: .destructive) { model.closeFile() } label: { Text("Start Again").controlText() }
                    .foregroundStyle(OUX.danger)
                    .accessibilityIdentifier("start-again-confirm")
            }
            .controlSize(.large)
        }
        .padding(OUX.space5)
        .frame(width: 480 * min(scale, 1.4))
    }
}
