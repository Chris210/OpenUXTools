// SPDX-License-Identifier: GPL-3.0-or-later
// The desktop shell only hosts the web build. Keep tool logic in TypeScript
// so the web and desktop versions stay identical.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running the Open UX Tools desktop app");
}
