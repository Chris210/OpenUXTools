// Open UX Tools: shared runtime helpers.
// SPDX-License-Identifier: GPL-3.0-or-later

export type ThemeChoice = 'system' | 'light' | 'dark';

const THEME_KEY = 'oux-theme';

/** True when running inside the Tauri desktop app rather than a browser. */
export function isDesktopApp(): boolean {
  return '__TAURI_INTERNALS__' in window;
}

/** Read the saved theme. Stored on this device only, never sent anywhere. */
export function getTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Storage can be unavailable (private browsing); fall back to system.
  }
  return 'system';
}

export function setTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = choice;
  }
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Ignore storage errors: the choice still applies for this visit.
  }
}

/**
 * Wire up a <select> as a theme picker. Its options must have the values
 * "system", "light" and "dark".
 */
export function initThemePicker(select: HTMLSelectElement): void {
  select.value = getTheme();
  select.addEventListener('change', () => {
    setTheme(select.value as ThemeChoice);
  });
}

/**
 * Register the offline service worker in production web builds. Skipped in
 * development and in the desktop app, where files are already local.
 */
export function registerOffline(): void {
  if (import.meta.env.DEV || isDesktopApp()) return;
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
      console.warn('Offline support could not be enabled.', error);
    });
  });
}

/**
 * Announce a message to screen reader users through a polite live region.
 * Creates the region on first use.
 */
export function announce(message: string): void {
  let region = document.getElementById('oux-live-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'oux-live-region';
    region.className = 'oux-visually-hidden';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  region.textContent = '';
  // A short delay makes repeated identical messages announce reliably.
  window.setTimeout(() => {
    if (region) region.textContent = message;
  }, 50);
}

/** Apply the saved theme and enable offline support. Call once at start-up. */
export function initTool(): void {
  setTheme(getTheme());
  registerOffline();
}
