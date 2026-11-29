/**
 * Theme preference management (Light / Dark mode) with localStorage persistence
 * and system prefers-color-scheme fallback.
 */

export const THEME_STORAGE_KEY = 'ttm-theme';

/**
 * Resolves the active theme given a stored localStorage value and system dark preference.
 */
export function resolveInitialTheme(storedValue, prefersDark = false) {
  if (storedValue === 'light' || storedValue === 'dark') {
    return storedValue;
  }
  return prefersDark ? 'dark' : 'light';
}

/**
 * Returns the opposite theme mode.
 */
export function getNextTheme(currentTheme) {
  return currentTheme === 'dark' ? 'light' : 'dark';
}

/**
 * Applies the given theme to document.documentElement and syncs toggle button ARIA state.
 */
export function applyTheme(theme, options = {}) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  const root = document.documentElement;

  if (options.animate) {
    root.classList.add('theme-transitioning');
    window.setTimeout(() => {
      root.classList.remove('theme-transitioning');
    }, 260);
  }

  root.setAttribute('data-theme', normalized);
  root.style.colorScheme = normalized;

  const toggleBtn = document.getElementById('themeToggleBtn');
  if (toggleBtn) {
    const isDark = normalized === 'dark';
    toggleBtn.setAttribute('aria-pressed', String(isDark));
    toggleBtn.setAttribute(
      'aria-label',
      isDark ? 'Switch to light mode' : 'Switch to dark mode'
    );
    toggleBtn.setAttribute(
      'title',
      isDark ? 'Switch to light mode' : 'Switch to dark mode'
    );
  }

  return normalized;
}

/**
 * Persists user theme choice to localStorage safely.
 */
export function saveThemePreference(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Reads stored theme preference safely.
 */
export function readStoredThemePreference() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Initializes the theme state and binds the header theme toggle button.
 */
export function initThemeController() {
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = resolveInitialTheme(readStoredThemePreference(), prefersDark);
  applyTheme(initialTheme, { animate: false });

  const toggleBtn = document.getElementById('themeToggleBtn');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = getNextTheme(current);
      applyTheme(next, { animate: true });
      saveThemePreference(next);
    });
  }

  // Follow OS theme changes only when user has not explicitly persisted a preference
  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (event) => {
      if (!readStoredThemePreference()) {
        applyTheme(event.matches ? 'dark' : 'light', { animate: true });
      }
    };
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleSystemChange);
    }
  }
}
