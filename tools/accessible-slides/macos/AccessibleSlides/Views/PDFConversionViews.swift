// SPDX-License-Identifier: GPL-3.0-or-later
// What the Import screen offers when someone drops or chooses a PDF. A PDF has
// lost the slide titles, reading order and structure that the checks depend
// on, so the original deck stays the recommended choice. Converting the PDF
// with LibreOffice is offered as a second choice, with a warning, and only
// happens when the person presses the button. The PDF itself is never changed.

import SwiftUI

struct PDFConversionOffer: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        if model.pdfToConvert != nil {
            // Checked each time the view is drawn, so installing LibreOffice
            // and coming back to the window is enough.
            let hasLibreOffice = OfficeConverter.isAvailable
            VStack(alignment: .leading, spacing: OUX.space4) {
                Text("What you can do").ouxFont(.bodyLarge, weight: .bold)
                    .accessibilityAddTraits(.isHeader)

                // First and recommended: the original slide deck.
                VStack(alignment: .leading, spacing: OUX.space2) {
                    Label {
                        Text("Recommended: choose the original presentation").ouxFont(.body, weight: .semibold)
                    } icon: {
                        Image(systemName: "checkmark.circle").foregroundStyle(OUX.accentText)
                    }
                    Text("Use the PowerPoint, Keynote, OpenDocument or Slide Show file the PDF was made from. It keeps the slide titles, reading order and structure, so the accessible copy is much better.")
                        .ouxFont(.body)
                        .fixedSize(horizontal: false, vertical: true)
                    Button(action: model.chooseFile) { Text("Choose Original File…").controlText() }
                        .controlSize(.large)
                        .disabled(model.isBusy)
                }
                .accessibilityElement(children: .contain)

                Divider()

                // Second: convert the PDF anyway, with the warning beside the button.
                VStack(alignment: .leading, spacing: OUX.space2) {
                    Label {
                        Text("Or convert the PDF to slides").ouxFont(.body, weight: .semibold)
                    } icon: {
                        Image(systemName: "exclamationmark.triangle").foregroundStyle(OUX.warning)
                    }
                    Text(LibreOfficeLink.text(String(localized: "Converting a PDF is unreliable. LibreOffice has to guess the slides from the PDF, so slide titles will be missing, text may become separate loose boxes, the reading order may be wrong and the layout may change. Check every slide carefully before you share the copy.")))
                        .ouxFont(.body)
                        .fixedSize(horizontal: false, vertical: true)
                    if !hasLibreOffice {
                        Text(LibreOfficeLink.text(String(localized: "Converting needs LibreOffice, which is free. Install it, then press Convert PDF Anyway.")))
                            .ouxFont(.body)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    WrapRow {
                        // Button to progress: shows "Converting…" while LibreOffice works.
                        Button { model.convertPDF() } label: {
                            WorkingLabel(title: String(localized: "Convert PDF Anyway"), workingTitle: String(localized: "Converting…"), isWorking: model.isBusy)
                        }
                        .controlSize(.large)
                        .allowsHitTesting(!model.isBusy)
                        if !hasLibreOffice {
                            Link("Get LibreOffice", destination: OfficeConverter.downloadPage)
                        }
                    }
                    Text("Your PDF is not changed, and nothing leaves this Mac.")
                        .ouxFont(.small)
                        .foregroundStyle(OUX.textMuted)
                }
                .accessibilityElement(children: .contain)
            }
            .multilineTextAlignment(.leading)
            .readableLinks()
            .padding(OUX.space5)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(OUX.surfaceSunken, in: RoundedRectangle(cornerRadius: OUX.radiusMedium))
        }
    }
}

/// Shown after a PDF has been converted, wherever the person reviews the copy.
struct ConvertedFromPDFNote: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        // In the list of copies, and then in the presentation itself.
        if model.convertedFromPDF || model.batch?.items.contains(where: { DeckOpening.route(for: $0.file.url) == .pdf }) == true {
            Callout(symbol: "exclamationmark.triangle",
                    title: String(localized: "Converted from a PDF"),
                    text: String(localized: "This presentation was made from a PDF, so its slide titles, reading order and structure were guessed. Text may be in separate boxes and the layout may have changed. Check every slide carefully before you share the copy. The report says so too."))
        }
    }
}
