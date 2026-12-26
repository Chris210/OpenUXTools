// SPDX-License-Identifier: GPL-3.0-or-later
// Lets the tests be built on Linux, where Foundation has no translations.

#if !canImport(Darwin)
extension String {
    init(localized text: String) { self = text }
}
#endif
