import assert from 'node:assert/strict';
import test from 'node:test';

import {
  THEME_STORAGE_KEY,
  applyTheme,
  createThemeController,
  nextTheme,
  normalizeTheme,
  readStoredTheme,
  resolveInitialTheme,
  writeStoredTheme,
} from '../js/theme.js';

function createRoot() {
  return { dataset: {}, style: {} };
}

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
  };
}

test('normalizeTheme only accepts light and dark', () => {
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme('LIGHT'), 'light');
  assert.equal(normalizeTheme('  dark  '), 'dark');
  assert.equal(normalizeTheme('sepia'), null);
  assert.equal(normalizeTheme(''), null);
  assert.equal(normalizeTheme(null), null);
  assert.equal(normalizeTheme(42), null);
});

test('nextTheme flips a valid theme and defaults to dark', () => {
  assert.equal(nextTheme('light'), 'dark');
  assert.equal(nextTheme('dark'), 'light');
  assert.equal(nextTheme(undefined), 'dark');
  assert.equal(nextTheme('unknown'), 'dark');
});

test('resolveInitialTheme prefers the stored choice over the OS', () => {
  assert.equal(resolveInitialTheme({ stored: 'dark', prefersDark: false }), 'dark');
  assert.equal(resolveInitialTheme({ stored: 'light', prefersDark: true }), 'light');
});

test('resolveInitialTheme falls back to the OS preference', () => {
  assert.equal(resolveInitialTheme({ stored: null, prefersDark: true }), 'dark');
  assert.equal(resolveInitialTheme({ stored: 'neon', prefersDark: false }), 'light');
  assert.equal(resolveInitialTheme(), 'light');
});

test('readStoredTheme reads valid values and tolerates broken storage', () => {
  assert.equal(readStoredTheme(createStorage({ [THEME_STORAGE_KEY]: 'dark' })), 'dark');
  assert.equal(readStoredTheme(createStorage({ [THEME_STORAGE_KEY]: 'neon' })), null);
  assert.equal(readStoredTheme(null), null);
  assert.equal(
    readStoredTheme({
      getItem() {
        throw new Error('storage disabled');
      },
    }),
    null,
  );
});

test('writeStoredTheme persists the choice and reports failures', () => {
  const storage = createStorage();
  assert.equal(writeStoredTheme(storage, 'dark'), true);
  assert.equal(storage.getItem(THEME_STORAGE_KEY), 'dark');
  assert.equal(writeStoredTheme(null, 'dark'), false);
  assert.equal(
    writeStoredTheme(
      {
        setItem() {
          throw new Error('quota exceeded');
        },
      },
      'light',
    ),
    false,
  );
});

test('applyTheme writes data-theme and color-scheme', () => {
  const root = createRoot();
  applyTheme(root, 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(root.style.colorScheme, 'dark');

  const bareRoot = { dataset: {} };
  assert.doesNotThrow(() => applyTheme(bareRoot, 'light'));
  assert.equal(bareRoot.dataset.theme, 'light');

  assert.doesNotThrow(() => applyTheme(null, 'light'));
});

test('theme controller resolves an existing document theme first', () => {
  const root = createRoot();
  root.dataset.theme = 'dark';
  const storage = createStorage({ [THEME_STORAGE_KEY]: 'light' });
  const seen = [];
  const controller = createThemeController({
    root,
    storage,
    mediaQuery: { matches: false },
    onChange: (theme) => seen.push(theme),
  });

  assert.equal(controller.current, 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.deepEqual(seen, ['dark']);
});

test('theme controller resolves stored and system preferences when the DOM is untouched', () => {
  const storedRoot = createRoot();
  const stored = createThemeController({
    root: storedRoot,
    storage: createStorage({ [THEME_STORAGE_KEY]: 'light' }),
    mediaQuery: { matches: true },
  });
  assert.equal(stored.current, 'light');

  const systemRoot = createRoot();
  const system = createThemeController({
    root: systemRoot,
    storage: null,
    mediaQuery: { matches: true },
  });
  assert.equal(system.current, 'dark');
  assert.equal(systemRoot.dataset.theme, 'dark');
});

test('toggling flips the theme, persists it and notifies once', () => {
  const root = createRoot();
  const storage = createStorage();
  const seen = [];
  const controller = createThemeController({
    root,
    storage,
    mediaQuery: { matches: false },
    onChange: (theme) => seen.push(theme),
  });

  assert.equal(controller.current, 'light');
  assert.equal(controller.toggle(), 'dark');
  assert.equal(storage.getItem(THEME_STORAGE_KEY), 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(controller.toggle(), 'light');
  assert.equal(storage.getItem(THEME_STORAGE_KEY), 'light');
  assert.deepEqual(seen, ['light', 'dark', 'light']);
});

test('toggling still works when storage throws', () => {
  const controller = createThemeController({
    root: createRoot(),
    storage: {
      getItem() {
        throw new Error('disabled');
      },
      setItem() {
        throw new Error('disabled');
      },
    },
    mediaQuery: { matches: false },
  });

  assert.equal(controller.toggle(), 'dark');
  assert.equal(controller.current, 'dark');
});

test('set applies explicit themes and ignores invalid values', () => {
  const root = createRoot();
  const controller = createThemeController({
    root,
    storage: createStorage(),
    mediaQuery: { matches: false },
  });

  assert.equal(controller.set('dark'), 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(controller.set('sepia'), 'dark');
  assert.equal(controller.set('light'), 'light');
  assert.equal(root.dataset.theme, 'light');
});
