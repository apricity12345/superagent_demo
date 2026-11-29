/**
 * Pure HTML renderers.
 *
 * Every function takes plain data and returns a string so it can be unit
 * tested in Node without a DOM. All user-editable values are escaped and links
 * are filtered through `sanitizeUrl`.
 */

import { icon } from './icons.js';

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const ACCENTS = new Set(['indigo', 'teal', 'rose']);

/**
 * Escape a value for safe interpolation into HTML text or attributes.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

/**
 * Allow only http(s), mailto, in-page anchors and root-relative paths.
 * @param {unknown} value
 * @returns {string} a safe URL, or an empty string when rejected
 */
export function sanitizeUrl(value) {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  if (!url) return '';
  if (url.startsWith('#')) return url;
  if (/^https?:\/\//i.test(url) || /^mailto:/i.test(url)) return url;
  if (/^\/(?!\/)/.test(url)) return url;
  return '';
}

/**
 * First latin character of a title, used for the decorative cover mark.
 * @param {unknown} title
 * @returns {string}
 */
export function initials(title) {
  const cleaned = String(title ?? '').trim();
  if (!cleaned) return '?';
  const latin = cleaned.match(/[A-Za-z0-9]/);
  return (latin ? latin[0] : cleaned[0]).toUpperCase();
}

function accentClass(accent) {
  return ACCENTS.has(accent) ? accent : 'indigo';
}

function externalAttributes(url) {
  return /^https?:\/\//i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function renderLevel(value) {
  const level = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  const dots = Array.from({ length: 5 }, (_, index) => {
    const on = index < level ? ' is-on' : '';
    return `<span class="level-dot${on}"></span>`;
  }).join('');
  return `<span class="level" role="img" aria-label="熟练度 ${level} / 5">${dots}</span>`;
}

/**
 * @param {Array<{ value: string, label: string }>} items
 * @returns {string}
 */
export function renderStats(items = []) {
  return items
    .map(
      (item) => `<div class="stat">
        <span class="stat-value">${escapeHtml(item.value)}</span>
        <span class="stat-label">${escapeHtml(item.label)}</span>
      </div>`,
    )
    .join('');
}

/**
 * @param {Array<{ label: string, value: string, icon: string }>} items
 * @returns {string}
 */
export function renderFacts(items = []) {
  return items
    .map(
      (item) => `<li>
        <span class="fact-icon">${icon(item.icon)}</span>
        <span>
          <span class="fact-label">${escapeHtml(item.label)}</span>
          <span class="fact-value">${escapeHtml(item.value)}</span>
        </span>
      </li>`,
    )
    .join('');
}

/**
 * @param {Array<{ title: string, description: string, icon: string, accent: string, skills: Array<{ name: string, level: number }> }>} groups
 * @returns {string}
 */
export function renderSkillGroups(groups = []) {
  return groups
    .map(
      (group) => `<article class="skill-card" data-reveal>
        <div class="skill-card-head">
          <span class="skill-icon accent-${accentClass(group.accent)}">${icon(group.icon)}</span>
          <div>
            <h3>${escapeHtml(group.title)}</h3>
            <p>${escapeHtml(group.description)}</p>
          </div>
        </div>
        <ul class="skill-list">
          ${(group.skills ?? [])
            .map(
              (skill) => `<li class="skill-row">
                <span class="skill-name">${escapeHtml(skill.name)}</span>
                ${renderLevel(skill.level)}
              </li>`,
            )
            .join('')}
        </ul>
      </article>`,
    )
    .join('');
}

function renderProjectLink(url, label, iconName) {
  const safeUrl = sanitizeUrl(url);
  if (!safeUrl) return '';
  return `<a class="text-link" href="${escapeHtml(safeUrl)}"${externalAttributes(safeUrl)}>${escapeHtml(label)}${icon(iconName)}</a>`;
}

/**
 * @param {Array<Record<string, any>>} items
 * @returns {string}
 */
export function renderProjects(items = []) {
  return items
    .map((project, index) => {
      const demoUrl = sanitizeUrl(project.links?.demo);
      const title = demoUrl
        ? `<a href="${escapeHtml(demoUrl)}"${externalAttributes(demoUrl)}>${escapeHtml(project.title)}</a>`
        : escapeHtml(project.title);
      const tags = (project.tags ?? [])
        .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
        .join('');
      const links = [
        renderProjectLink(project.links?.demo, '在线预览', 'arrowUpRight'),
        renderProjectLink(project.links?.repo, '源码', 'github'),
      ]
        .filter(Boolean)
        .join('');
      const featured = project.featured ? ' is-featured' : '';

      return `<article class="project-card${featured}" data-reveal>
        <div class="project-cover accent-${accentClass(project.accent)}" aria-hidden="true">
          <span class="cover-grid"></span>
          <span class="cover-index">${String(index + 1).padStart(2, '0')}</span>
          <span class="cover-mark">${escapeHtml(initials(project.title))}</span>
          <span class="cover-caption">CASE STUDY</span>
        </div>
        <div class="project-body">
          <div class="project-meta">
            <span>${escapeHtml(project.year)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(project.role)}</span>
            ${project.featured ? '<span class="badge">精选</span>' : ''}
          </div>
          <h3>${title}</h3>
          <p class="project-desc">${escapeHtml(project.description)}</p>
          <ul class="tag-list">${tags}</ul>
          <div class="project-links">${links}</div>
        </div>
      </article>`;
    })
    .join('');
}

/**
 * @param {Array<{ label: string, handle: string, url: string, icon: string }>} items
 * @returns {string}
 */
export function renderSocials(items = []) {
  return items
    .map((social) => {
      const url = sanitizeUrl(social.url);
      if (!url) return '';
      return `<a class="social-link" href="${escapeHtml(url)}"${externalAttributes(url)}>
        ${icon(social.icon)}
        <span>${escapeHtml(social.label)}</span>
        <span class="social-handle">${escapeHtml(social.handle)}</span>
      </a>`;
    })
    .filter(Boolean)
    .join('');
}
