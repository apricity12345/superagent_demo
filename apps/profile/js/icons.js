/**
 * Inline SVG icon set.
 *
 * Keeping icons as inline SVG means the page stays dependency-free, works
 * offline and lets `currentColor` pick up the active theme automatically.
 */

const stroke = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

const ICONS = {
  sun: `<svg class="icon icon-sun" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/></svg>`,
  moon: `<svg class="icon icon-moon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>`,
  menu: `<svg class="icon icon-menu" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  close: `<svg class="icon icon-close" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  arrowRight: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M4 12h16M14 6l6 6-6 6"/></svg>`,
  arrowUpRight: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M7 17 17 7M8 7h9v9"/></svg>`,
  arrowUp: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M12 20V4M6 10l6-6 6 6"/></svg>`,
  github: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>`,
  mail: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.8 6.8 7.3 5.2a1.5 1.5 0 0 0 1.8 0l7.3-5.2"/></svg>`,
  x: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.3 22h-6.6l-5.2-6.8L5.6 22H2.4l7.3-8.3L2 2h6.8l4.7 6.2L18.9 2Zm-1.1 18h1.8L7.3 3.9H5.4L17.8 20Z"/></svg>`,
  pin: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M20 10c0 5.2-8 12-8 12S4 15.2 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  target: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>`,
  sparkles: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></svg>`,
  briefcase: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12.5h18"/></svg>`,
  layout: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M9 21V9"/></svg>`,
  server: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/></svg>`,
  sliders: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/></svg>`,
  copy: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>`,
  check: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="m4 12 5 5L20 6"/></svg>`,
  zap: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>`,
  layers: `<svg class="icon" viewBox="0 0 24 24" ${stroke} aria-hidden="true" focusable="false"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg>`,
};

const cache = new Map();

/**
 * Return the SVG markup for a known icon, or an empty string for unknown ones.
 * @param {string} name
 * @returns {string}
 */
export function icon(name) {
  if (typeof name !== 'string') return '';
  if (!cache.has(name)) cache.set(name, ICONS[name] ?? '');
  return cache.get(name);
}

export const ICON_NAMES = Object.freeze(Object.keys(ICONS));
