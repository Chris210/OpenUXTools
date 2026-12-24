// SPDX-License-Identifier: GPL-3.0-or-later
// The report formats to save beside the copy, for Export, the Save dialog
// and Settings.

import SwiftUI

/// The accessibility report can be saved as any of these, all from the same findings.
enum ReportFormat: String, CaseIterable, Identifiable {
    case html, csv, pdf
    var id: String { rawValue }

    /// PDF is made from the HTML report by LibreOffice.
    var isAvailable: Bool { self != .pdf || OfficeConverter.isAvailable }

    var label: String {
        switch self {
        case .html: String(localized: "Web page (HTML)")
        case .csv: String(localized: "Spreadsheet (CSV)")
        case .pdf: isAvailable ? "PDF" : String(localized: "PDF (needs LibreOffice)")
        }
    }

    /// The formats chosen in Settings. Earlier versions had HTML only, on or off.
    static var saved: Set<ReportFormat> {
        guard let names = UserDefaults.standard.stringArray(forKey: "reportFormats") else {
            return UserDefaults.standard.bool(forKey: "includeReportByDefault") ? [.html] : []
        }
        return Set(names.compactMap(ReportFormat.init(rawValue:)))
    }
}

struct ReportFormatToggles: View {
    @Binding var selection: Set<ReportFormat>

    var body: some View {
        ForEach(ReportFormat.allCases) { format in
            Toggle(format.label, isOn: Binding(
                get: { selection.contains(format) && format.isAvailable },
                set: { if $0 { selection.insert(format) } else { selection.remove(format) } }
            ))
            .disabled(!format.isAvailable)
        }
    }
}
