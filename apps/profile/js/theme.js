/**
 * Theme core.
 *
 * Kept DOM-light and dependency-free so the same logic can be unit tested with
 * plain objects and wired to the real document from `js/main.js`.
 */

export const THEME_STORAGE_KEY = 'personal-homepage-theme';
export const THEMES = Object.freeze(['light', 'dark']);

/**
 * @param {unknown} value
 * @returns {'light' | 'dark' | null}
 */
export function normalizeTheme(value) {
  if (typeof value !== 'string') return null;
  const candidate = value.trim().toLowerCase();
  return THEMES.includes(candidate) ? candidate : null;
}

/**
 * @param {'light' | 'dark' | string | null | undefined} theme
 * @returns {'light' | 'dark'}
 */
export function nextTheme(theme) {
  return normalizeTheme(theme) === 'dark' ? 'light' : 'dark';
}

/**
 * Stored choice wins; otherwise follow the operating system preference.
 * @param {{ stored?: unknown, prefersDark?: boolean }} [options]
 * @returns {'light' | 'dark'}
 */
export function resolveInitialTheme({ stored, prefersDark = false } = {}) {
  return normalizeTheme(stored) ?? (prefersDark ? 'dark' : 'light');
}

/** @param {{ getItem(key: string): string | null } | null | undefined} storage */
export function readStoredTheme(storage) {
  if (!storage) return null;
  try {
    return normalizeTheme(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * @param {{ setItem(key: string, value: string): void } | null | undefined} storage
 * @param {'light' | 'dark'} theme
 * @returns {boolean} whether the preference could be persisted
 */
export function writeStoredTheme(storage, theme) {
  if (!storage) return false;
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

/**
 * Apply a theme to a document root-like object.
 * @param {{ dataset?: Record<string, string>, style?: Record<string, string> } | null | undefined} root
 * @param {'light' | 'dark'} theme
 */
export function applyTheme(root, theme) {
  if (!root) return;
  if (root.dataset) root.dataset.theme = theme;
  if (root.style) root.style.colorScheme = theme;
}

/**
 * Create a controller that owns the current theme and the toggle behaviour.
 *
 * @param {{
 *   root?: { dataset?: Record<string, string>, style?: Record<string, string> },
 *   storage?: { getItem(key: string): string | null, setItem(key: string, value: string): void } | null,
 *   mediaQuery?: { matches?: boolean } | null,
 *   onChange?: (theme: 'light' | 'dark') => void,
 * }} [options]
 */
export function createThemeController({ root, storage, mediaQuery, onChange } = {}) {
  const stored = readStoredTheme(storage);
  const prefersDark = Boolean(mediaQuery?.matches);
  let current =
    normalizeTheme(root?.dataset?.theme) ??
    resolveInitialTheme({ stored, prefersDark });

  const commit = (theme) => {
    current = theme;
    applyTheme(root, theme);
    onChange?.(theme);
  };

  // Apply immediately without persisting: the inline head script already
  // resolved the first paint, this keeps the controller and DOM in sync.
  applyTheme(root, current);
  onChange?.(current);

  return {
    get current() {
      return current;
    },
    /** Toggle and persist the new choice. */
    toggle() {
      const theme = nextTheme(current);
      writeStoredTheme(storage, theme);
      commit(theme);
      return theme;
    },
    /** Set an explicit theme. Invalid values are ignored. */
    set(theme) {
      const normalized = normalizeTheme(theme);
      if (normalized) commit(normalized);
      return current;
    },
  };
}
