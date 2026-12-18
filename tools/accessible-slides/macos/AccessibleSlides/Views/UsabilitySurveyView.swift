// SPDX-License-Identifier: GPL-3.0-or-later
// Help › User Testing…: the anonymous System Usability Scale questionnaire.
// See Model/UsabilitySurvey.swift for what is sent and why.

import SwiftUI

struct UsabilitySurveyView: View {
    @Environment(UsabilitySurvey.self) private var survey
    @AppStorage("textScale") private var textScale = 1.0

    var body: some View {
        Group {
            if survey.phase == .sent {
                ThankYouView()
            } else {
                QuestionnaireView()
            }
        }
        .environment(\.ouxTextScale, textScale)
        .background(OUX.background)
        .frame(minWidth: 560, minHeight: 480)
    }
}

// MARK: - Questionnaire

private struct QuestionnaireView: View {
    @Environment(UsabilitySurvey.self) private var survey

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: OUX.space5) {
                VStack(alignment: .leading, spacing: OUX.space2) {
                    Text("User testing").ouxFont(.title).accessibilityAddTraits(.isHeader)
                    Text("Ten short statements about EverySlide, then space for any further comments. It takes about two minutes.")
                        .ouxFont(.bodyLarge).foregroundStyle(OUX.textMuted).readableWidth()
                }

                // Before the relay is live: say so before anyone answers.
                if !survey.canSend {
                    Callout(symbol: "exclamationmark.triangle", text: SubmitBar.notSetUpMessage)
                }

                Callout(
                    symbol: "lock.shield",
                    title: String(localized: "Your feedback is anonymous"),
                    text: String(localized: "This questionnaire helps us develop EverySlide. It does not ask who you are. When you choose Submit, the app sends only your answers, your comment and the app’s version number. It sends nothing about you, your Mac or your slides. Your response is saved in a private spreadsheet with the date, but not the time.")
                )

                VStack(alignment: .leading, spacing: OUX.space2) {
                    Text("How much do you agree?").ouxFont(.heading).accessibilityAddTraits(.isHeader)
                    Text("For each statement, choose a number from 1 (strongly disagree) to 5 (strongly agree). Answer with your first reaction. If you are not sure, choose 3. The statements are the System Usability Scale, a standard questionnaire, so they are in English and say “system” for the app.")
                        .ouxFont(.body).readableWidth()
                }

                VStack(alignment: .leading, spacing: OUX.space3) {
                    ForEach(SUS.items.indices, id: \.self) { index in
                        QuestionCard(index: index)
                    }
                }

                CommentBox()
            }
            .padding(OUX.space6)
            .frame(maxWidth: OUX.measure + 2 * OUX.space6, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            SubmitBar()
        }
    }
}

/// One statement with its five radio buttons. The radio group is the
/// standard macOS control: Tab reaches it, the arrow keys choose, and
/// VoiceOver reads the question number, the statement and the choice.
private struct QuestionCard: View {
    @Environment(UsabilitySurvey.self) private var survey
    let index: Int

    var body: some View {
        let number = index + 1
        let total = SUS.items.count
        let statement = SUS.items[index]
        Card {
            VStack(alignment: .leading, spacing: OUX.space3) {
                Text("Statement \(number) of \(total)")
                    .ouxFont(.small, weight: .bold)
                    .foregroundStyle(OUX.textMuted)
                    .accessibilityHidden(true)
                Text(verbatim: statement)
                    .ouxFont(.bodyLarge)
                    .readableWidth()
                    .accessibilityHidden(true)
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: OUX.space4) {
                        anchor(String(localized: "Strongly disagree"))
                        scale(number: number, total: total, statement: statement)
                        anchor(String(localized: "Strongly agree"))
                    }
                    // Narrow windows and large text: the words go above.
                    VStack(alignment: .leading, spacing: OUX.space2) {
                        Text("1 is strongly disagree and 5 is strongly agree.")
                            .ouxFont(.small).foregroundStyle(OUX.textMuted)
                            .accessibilityHidden(true)
                        scale(number: number, total: total, statement: statement)
                    }
                }
            }
            .padding(OUX.space4)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func anchor(_ text: String) -> some View {
        Text(text)
            .ouxFont(.small)
            .foregroundStyle(OUX.textMuted)
            .fixedSize()
            .accessibilityHidden(true)
    }

    private func scale(number: Int, total: Int, statement: String) -> some View {
        Picker(selection: Binding(
            get: { survey.answer(index) },
            set: { survey.setAnswer(index, $0) }
        )) {
            ForEach(1...5, id: \.self) { value in
                Text(verbatim: "\(value)")
                    .ouxFont(.body)
                    .tag(Optional(value))
            }
        } label: {
            Text("Statement \(number) of \(total): \(statement)")
        }
        .pickerStyle(.radioGroup)
        .horizontalRadioGroupLayout()
        .labelsHidden()
        .fixedSize()
        .accessibilityLabel(Text("Statement \(number) of \(total): \(statement)"))
        .accessibilityHint(Text("1 is strongly disagree and 5 is strongly agree."))
    }
}

private struct CommentBox: View {
    @Environment(UsabilitySurvey.self) private var survey
    @FocusState private var focused: Bool

    var body: some View {
        @Bindable var survey = survey
        VStack(alignment: .leading, spacing: OUX.space2) {
            Text("Any further comments").ouxFont(.heading).accessibilityAddTraits(.isHeader)
            Text("Optional. Please do not include your name, email address or anything else that could identify you or anyone else.")
                .ouxFont(.body).readableWidth()
            TextEditor(text: Binding(
                get: { survey.draft.comment },
                set: { survey.draft.comment = String($0.prefix(SUS.maxComment)) }
            ))
            .font(.custom(OUX.fontFamily, size: 15))
            .lineSpacing(6)
            .scrollContentBackground(.hidden)
            .padding(OUX.space2)
            .frame(minHeight: 120)
            .background(OUX.surface)
            .clipShape(RoundedRectangle(cornerRadius: OUX.radiusMedium))
            .overlay(RoundedRectangle(cornerRadius: OUX.radiusMedium).strokeBorder(OUX.border))
            .focused($focused)
            .accessibilityLabel(Text("Any further comments"))
            .accessibilityHint(Text("Optional. Please do not include your name, email address or anything else that could identify you or anyone else."))
            Text("\(survey.draft.comment.count) of \(SUS.maxComment) characters")
                .ouxFont(.small).foregroundStyle(OUX.textMuted)
                .accessibilityHidden(!focused)
        }
    }
}

/// The bar pinned to the bottom of the window: progress, any error, and
/// Submit. Frosted like the main window's bar; solid with Reduce Transparency.
private struct SubmitBar: View {
    @Environment(UsabilitySurvey.self) private var survey
    @AccessibilityFocusState private var errorFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: OUX.space3) {
            if case .failed(let error) = survey.phase {
                HStack(alignment: .firstTextBaseline, spacing: OUX.space3) {
                    Image(systemName: "exclamationmark.triangle").foregroundStyle(OUX.warning).accessibilityHidden(true)
                    Text(message(for: error)).ouxFont(.body).frame(maxWidth: .infinity, alignment: .leading)
                }
                .accessibilityElement(children: .combine)
                .accessibilityFocused($errorFocused)
            }
            HStack(spacing: OUX.space4) {
                Text("\(survey.answeredCount) of \(SUS.items.count) answered")
                    .ouxFont(.body)
                    .foregroundStyle(OUX.textMuted)
                Spacer(minLength: OUX.space3)
                Button {
                    Task { await survey.submit() }
                } label: {
                    WorkingLabel(
                        title: isRetry ? String(localized: "Try Again") : String(localized: "Submit"),
                        workingTitle: String(localized: "Sending…"),
                        isWorking: survey.phase == .sending
                    )
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
                .keyboardShortcut(.defaultAction)
                .disabled(!survey.canSend || !survey.isComplete || survey.phase == .sending)
                .help(submitHelp)
                .accessibilityHint(Text(submitHelp))
            }
        }
        .padding(.horizontal, OUX.space6)
        .padding(.vertical, OUX.space3)
        .background {
            VStack(spacing: 0) {
                Divider()
                Rectangle().fill(.bar)
            }
            .ignoresSafeArea()
        }
        .solidWithReduceTransparency()
        .onChange(of: survey.phase) { _, phase in
            if case .failed = phase {
                errorFocused = true
                AccessibilityNotification.Announcement(message(for: errorOf(phase))).post()
            }
        }
    }

    static var notSetUpMessage: String {
        String(localized: "Sending feedback is not set up in this version of EverySlide. Your answers are kept on this Mac.")
    }

    private var submitHelp: String {
        if !survey.canSend { return Self.notSetUpMessage }
        return survey.isComplete ? String(localized: "Sends your anonymous answers.") : String(localized: "Answer all ten statements first.")
    }

    private var isRetry: Bool {
        if case .failed(let error) = survey.phase, error != .notSetUp { return true }
        return false
    }

    private func errorOf(_ phase: UsabilitySurvey.Phase) -> SUSSendError {
        if case .failed(let error) = phase { return error }
        return .failed
    }

    private func message(for error: SUSSendError) -> String {
        switch error {
        case .offline:
            String(localized: "Your answers could not be sent. Check that you are connected to the internet, then try again. Your answers are kept on this Mac until they are sent.")
        case .busy:
            String(localized: "Lots of people are sending feedback right now. Please try again in a minute. Your answers are kept on this Mac until they are sent.")
        case .failed:
            String(localized: "Something went wrong while saving your answers. Please try again later. Your answers are kept on this Mac until they are sent.")
        case .notSetUp:
            Self.notSetUpMessage
        }
    }
}

// MARK: - Thank you

private struct ThankYouView: View {
    @Environment(UsabilitySurvey.self) private var survey
    @Environment(\.dismissWindow) private var dismissWindow
    @AccessibilityFocusState private var focused: Bool

    var body: some View {
        VStack(spacing: OUX.space4) {
            Image(systemName: "checkmark.circle")
                .font(.system(size: 48))
                .foregroundStyle(OUX.success)
                .accessibilityHidden(true)
            Text("Thank you for your anonymous feedback")
                .ouxFont(.title)
                .multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
                .accessibilityFocused($focused)
            Text("Your answers have been sent. They will help make EverySlide better for everyone.")
                .ouxFont(.bodyLarge)
                .foregroundStyle(OUX.textMuted)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 480)
            Button {
                survey.startAgain()
                dismissWindow(id: "user-testing")
            } label: {
                Text("Done")
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .keyboardShortcut(.defaultAction)
        }
        .padding(OUX.space6)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .onAppear {
            focused = true
            AccessibilityNotification.Announcement(String(localized: "Thank you for your anonymous feedback")).post()
        }
    }
}
