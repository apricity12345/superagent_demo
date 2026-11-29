/**
 * Page bootstrap: render data-driven sections and wire up the small
 * interactions (theme, mobile nav, copy email, scroll effects).
 */

import { profile, stats, facts, skillGroups, projects } from './content.js';
import {
  renderStats,
  renderFacts,
  renderSkillGroups,
  renderProjects,
  renderSocials,
} from './render.js';
import { createThemeController, readStoredTheme } from './theme.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function renderContent() {
  const statsRoot = $('#stats');
  if (statsRoot) statsRoot.innerHTML = renderStats(stats);

  const factsRoot = $('#facts');
  if (factsRoot) factsRoot.innerHTML = renderFacts(facts);

  const skillsRoot = $('#skill-groups');
  if (skillsRoot) skillsRoot.innerHTML = renderSkillGroups(skillGroups);

  const projectsRoot = $('#projects-grid');
  if (projectsRoot) projectsRoot.innerHTML = renderProjects(projects);

  const socialsRoot = $('#socials');
  if (socialsRoot) socialsRoot.innerHTML = renderSocials(profile.socials);

  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  const emailLink = $('#contact-email');
  if (emailLink) {
    emailLink.href = `mailto:${profile.email}`;
    emailLink.textContent = profile.email;
  }
  const copyButton = $('#copy-email');
  if (copyButton) copyButton.dataset.copy = profile.email;
}

function setupTheme() {
  const toggle = $('#theme-toggle');
  const meta = $('meta[name="theme-color"]');
  const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;

  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
    // Storage can be blocked (private mode, embedded previews); themes still work.
  }

  const controller = createThemeController({
    root: document.documentElement,
    storage,
    mediaQuery,
    onChange(theme) {
      const dark = theme === 'dark';
      if (toggle) {
        toggle.setAttribute('aria-pressed', String(dark));
        toggle.setAttribute(
          'aria-label',
          dark ? '切换到浅色主题' : '切换到深色主题',
        );
        toggle.title = dark ? '切换到浅色主题' : '切换到深色主题';
      }
      if (meta) meta.content = dark ? '#08090d' : '#f6f6f8';
    },
  });

  toggle?.addEventListener('click', () => {
    controller.toggle();
  });

  // Follow the OS while the visitor has not made an explicit choice.
  mediaQuery?.addEventListener?.('change', (event) => {
    if (readStoredTheme(storage)) return;
    controller.set(event.matches ? 'dark' : 'light');
  });

  return controller;
}

function setupNavigation() {
  const toggle = $('#nav-toggle');
  const nav = $('#site-nav');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
    nav.dataset.open = String(open);
    document.body.classList.toggle('nav-open', open);
  };
  const close = () => setOpen(false);

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  $$('a', nav).forEach((link) => link.addEventListener('click', close));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  window.matchMedia?.('(min-width: 761px)')?.addEventListener?.('change', (event) => {
    if (event.matches) close();
  });
}

function setupScrollEffects() {
  const header = $('.site-header');
  if (header) {
    const sync = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    sync();
    window.addEventListener('scroll', sync, { passive: true });
  }

  const revealTargets = $$('[data-reveal]');
  const reducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  if (!revealTargets.length) return;

  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealTargets.forEach((element) => element.classList.add('is-revealed'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, instance) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        instance.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -48px 0px' },
  );

  revealTargets.forEach((element) => {
    const siblings = element.parentElement
      ? Array.from(element.parentElement.children).filter((child) =>
          child.hasAttribute('data-reveal'),
        )
      : [];
    const index = Math.max(0, siblings.indexOf(element));
    element.style.transitionDelay = `${Math.min(index, 5) * 70}ms`;
    observer.observe(element);
  });
}

function setupActiveSection() {
  const links = $$('.site-nav a[href^="#"]');
  if (!links.length) return;

  const sections = links
    .map((link) => document.getElementById(link.getAttribute('href').slice(1)))
    .filter(Boolean);
  if (!sections.length) return;

  const header = $('.site-header');

  const update = () => {
    const threshold = (header?.offsetHeight ?? 0) + 140;
    let activeId = null;
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= threshold) activeId = section.id;
    }
    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) activeId = sections[sections.length - 1].id;

    links.forEach((link) => {
      if (link.getAttribute('href') === `#${activeId}`) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
}

let toastTimer = 0;

function showToast(message) {
  const toast = $('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2200);
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the legacy path
    }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand?.('copy') ?? false;
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

function setupCopyEmail() {
  const button = $('#copy-email');
  if (!button) return;
  const label = $('[data-copy-label]', button);
  const original = label?.textContent ?? '复制邮箱';

  button.addEventListener('click', async () => {
    const email = button.dataset.copy || profile.email;
    const copied = await copyText(email);
    if (!copied) {
      showToast('复制失败，请手动选择邮箱地址');
      return;
    }
    button.classList.add('is-copied');
    if (label) label.textContent = '已复制';
    showToast(`邮箱已复制：${email}`);
    window.setTimeout(() => {
      button.classList.remove('is-copied');
      if (label) label.textContent = original;
    }, 2000);
  });
}

function init() {
  renderContent();
  document.documentElement.classList.add('js');

  setupTheme();
  setupNavigation();
  setupActiveSection();
  setupScrollEffects();
  setupCopyEmail();
}

init();
