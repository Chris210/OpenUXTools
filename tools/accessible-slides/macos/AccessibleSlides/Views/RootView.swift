// SPDX-License-Identifier: GPL-3.0-or-later
// Window layout: sidebar (app name, steps in Pro, privacy note, Settings,
// Help) and the current screen. The Automatic/Pro switch sits at the top right.

import SwiftUI

struct RootView: View {
    private static let top = "top-of-screen"
    @Environment(AppModel.self) private var model
    @AppStorage("textScale") private var textScale = 1.0

    var body: some View {
        @Bindable var model = model
        NavigationSplitView {
            Sidebar()
                .navigationSplitViewColumnWidth(min: 220, ideal: 248, max: 300)
        } detail: {
            ScrollViewReader { proxy in
                ScrollView {
                    Color.clear.frame(height: 0).id(Self.top)
                    Group {
                        switch model.mode {
                        case .pro: ProScreens()
                        case .automatic: AutomaticScreens()
                        }
                    }
                    .padding(.horizontal, OUX.space6)
                    .padding(.vertical, OUX.space5)
                    .frame(maxWidth: 1200, alignment: .leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                // Every new step or screen starts at the top, wherever the
                // last one was scrolled to.
                .onChange(of: model.step) { proxy.scrollTo(Self.top, anchor: .top) }
                .onChange(of: model.automaticStage) { proxy.scrollTo(Self.top, anchor: .top) }
                .onChange(of: model.mode) { proxy.scrollTo(Self.top, anchor: .top) }
                .pinnedStepActions()
            }
            .background(OUX.background)
            .overlay(alignment: .top) {
                if model.isBusy {
                    ProgressView().progressViewStyle(.linear).accessibilityLabel("Working")
                }
            }
        }
        .navigationTitle(model.windowTitle)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                ModeSwitch()
            }
        }
        .environment(\.ouxTextScale, textScale)
        .frame(minWidth: 640, minHeight: 512)
        .confirmationDialog(
            "Switch to \(model.pendingMode?.label ?? "") Mode?",
            isPresented: Binding(get: { model.pendingMode != nil }, set: { if !$0 && model.pendingMode != nil { model.cancelModeSwitch() } }),
            titleVisibility: .visible
        ) {
            Button("Switch to \(model.pendingMode?.label ?? "")") { model.confirmModeSwitch() }
            Button("Cancel", role: .cancel) { model.cancelModeSwitch() }
        } message: {
            Text(model.pendingMode == .automatic
                ? "Automatic Mode applies every change without asking. Your file stays open and the original is not changed."
                : "Pro Mode lets you check each change before you export. Your file stays open and the original is not changed.")
        }
        .confirmationDialog(
            "Go back to the start?",
            isPresented: $model.confirmingGoHome,
            titleVisibility: .visible
        ) {
            Button("Close File and Go to Start") { model.closeFile() }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This closes \(model.fileURL?.lastPathComponent ?? String(localized: "the file")). Your original file is not changed, and nothing you have not exported is saved.")
        }
        .sheet(item: $model.saved) { saved in
            SavedSheet(saved: saved)
        }
    }
}

struct ModeSwitch: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        HStack(spacing: OUX.space2) {
            Picker("Mode", selection: Binding(get: { model.mode }, set: { model.requestMode($0) })) {
                ForEach(Mode.allCases) { Text($0.label).tag($0) }
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            // The segmented control moves as soon as it is clicked. Rebuilding
            // it after a cancelled switch puts it back on the real mode.
            .id(model.modeControlVersion)
            .accessibilityLabel("Mode")
            .help("Automatic Mode applies every fix for you. Pro Mode lets you check each change.")
        }
    }
}

struct Sidebar: View {
    @Environment(AppModel.self) private var model
    @Environment(\.openWindow) private var openWindow
    @State private var showPrivacy = false

    private var logo: some View {
        HStack(spacing: OUX.space3) {
            // Goes grey with the traffic lights when the window is not in use.
            WindowActive { active in
                Text("Aa")
                    .ouxFont(.bodyLarge, weight: .bold)
                    .foregroundStyle(.white)
                    .frame(width: 36, height: 36)
                    .background(RoundedRectangle(cornerRadius: OUX.radiusMedium).fill(active ? OUX.accentFill : OUX.inactiveFill))
            }
            .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                Text("Accessible Slides").ouxFont(.body, weight: .bold)
                Text("(beta)").ouxFont(.small).foregroundStyle(OUX.textMuted)
            }
        }
        .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
        .contentShape(Rectangle())
    }

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space2) {
            // On the start page the logo is just a heading: there is nowhere
            // to go back to, so it neither presses nor reads as a button.
            if model.fileURL == nil {
                logo
                    .padding(.bottom, OUX.space5)
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel("Accessible Slides (beta)")
            } else {
                Button(action: model.requestGoHome) { logo }
                    .buttonStyle(.plain)
                    .padding(.bottom, OUX.space5)
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel("Accessible Slides (beta)")
                    .accessibilityHint("Goes back to the start page.")
                    .accessibilityAddTraits(.isButton)
                    .help("Go back to the start page")
            }

            if model.mode == .pro {
                Text("Steps").ouxFont(.small, weight: .bold).foregroundStyle(OUX.textMuted)
                    .accessibilityAddTraits(.isHeader)
                ForEach(ProStep.allCases) { step in
                    StepRow(step: step)
                }
            }

            Spacer(minLength: OUX.space5)

            // Opens a sheet that explains how slides are kept private.
            Button { showPrivacy = true } label: {
                HStack(alignment: .firstTextBaseline, spacing: OUX.space2) {
                    Label("Works offline. Your files never leave this device.", systemImage: "lock")
                    Spacer(minLength: 0)
                    Image(systemName: "info.circle").accessibilityHidden(true)
                }
                .ouxFont(.small)
                .foregroundStyle(OUX.textMuted)
                .padding(OUX.space3)
                .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
                .background(RoundedRectangle(cornerRadius: OUX.radiusMedium).fill(OUX.surfaceSunken))
                .contentShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text("Works offline. Your files never leave this device."))
            .accessibilityHint(Text("Shows how your slides are kept private"))
            .help(Text("How your slides are kept private"))
            .sheet(isPresented: $showPrivacy) { PrivacySheet() }

            SettingsLink {
                Label("Settings…", systemImage: "gearshape")
                    .ouxFont(.body, weight: .semibold)
                    .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            // Same place on every screen (WCAG 2.2 SC 3.2.6 Consistent Help).
            Button {
                openWindow(id: "help")
            } label: {
                Label("Help and Sources", systemImage: "questionmark.circle")
                    .ouxFont(.body, weight: .semibold)
                    .frame(maxWidth: .infinity, minHeight: OUX.targetMinimum, alignment: .leading)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
        .padding(OUX.space3)
    }
}

private struct StepRow: View {
    @Environment(AppModel.self) private var model
    let step: ProStep

    var body: some View {
        WindowActive { active in StepRowContent(step: step, windowActive: active) }
    }
}

/// When the window is not in use, the current step's number and highlight go
/// grey with the system chrome (no opacity fades, so contrast holds with
/// Reduce Transparency). The words "Current step" still mark it.
private struct StepRowContent: View {
    @Environment(AppModel.self) private var model
    let step: ProStep
    let windowActive: Bool

    private var isDone: Bool { step != model.step && (step < model.furthestStep || step < model.step) }

    private var state: (label: String, colour: Color) {
        if step == model.step { return (String(localized: "Current step"), windowActive ? OUX.accentText : OUX.textMuted) }
        if isDone { return (String(localized: "Done"), OUX.success) }
        return ("", OUX.textMuted)
    }

    private var reachable: Bool { model.fileURL != nil && step <= model.furthestStep }

    var body: some View {
        Button {
            model.go(to: step)
        } label: {
            HStack(spacing: OUX.space3) {
                ZStack {
                    if step == model.step {
                        Circle().fill(windowActive ? OUX.accentFill : OUX.inactiveFill)
                    } else if isDone {
                        Circle().fill(OUX.successFill)
                    } else {
                        Circle().strokeBorder(OUX.border, lineWidth: 1.5)
                    }
                    Text("\(step.rawValue + 1)")
                        .ouxFont(.small, weight: .bold)
                        .foregroundStyle(step == model.step || isDone ? Color.white : OUX.text)
                }
                .frame(width: 26, height: 26)
                .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text(step.title).ouxFont(.body, weight: .semibold)
                    if !state.label.isEmpty {
                        Text(state.label).ouxFont(.small).foregroundStyle(state.colour)
                    }
                }
                Spacer()
            }
            .padding(.horizontal, OUX.space2)
            .frame(minHeight: OUX.targetMinimum)
            .background(
                RoundedRectangle(cornerRadius: OUX.radiusMedium)
                    .fill(step == model.step ? (windowActive ? Color.accentColor.opacity(0.12) : OUX.inactiveHighlight) : .clear)
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!reachable)
        .accessibilityLabel("Step \(step.rawValue + 1), \(step.title)")
        .accessibilityValue(state.label)
        .accessibilityAddTraits(step == model.step ? .isSelected : [])
    }
}

/// Tells its content whether the window is in use (key or main), so custom
/// colours can go quiet with the system chrome when it is not.
struct WindowActive<Content: View>: View {
    @ViewBuilder let content: (Bool) -> Content

    var body: some View {
        if #available(macOS 15.0, *) {
            AppearsActiveReader(content: content)
        } else {
            ControlActiveReader(content: content)
        }
    }
}

@available(macOS 15.0, *)
private struct AppearsActiveReader<Content: View>: View {
    @Environment(\.appearsActive) private var appearsActive
    let content: (Bool) -> Content
    var body: some View { content(appearsActive) }
}

private struct ControlActiveReader<Content: View>: View {
    @Environment(\.controlActiveState) private var state
    let content: (Bool) -> Content
    var body: some View { content(state != .inactive) }
}

