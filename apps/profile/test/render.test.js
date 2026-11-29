import assert from 'node:assert/strict';
import test from 'node:test';

import {
  escapeHtml,
  initials,
  renderFacts,
  renderLevel,
  renderProjects,
  renderSkillGroups,
  renderSocials,
  renderStats,
  sanitizeUrl,
} from '../js/render.js';

test('escapeHtml escapes text and attributes', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assert.equal(escapeHtml("Tom & Jerry's"), 'Tom &amp; Jerry&#39;s');
  assert.equal(escapeHtml(0), '0');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
});

test('sanitizeUrl allows safe schemes and rejects executable URLs', () => {
  assert.equal(sanitizeUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  assert.equal(sanitizeUrl('http://example.com'), 'http://example.com');
  assert.equal(sanitizeUrl('mailto:hello@example.com'), 'mailto:hello@example.com');
  assert.equal(sanitizeUrl('#projects'), '#projects');
  assert.equal(sanitizeUrl('/about'), '/about');
  assert.equal(sanitizeUrl('  https://example.com  '), 'https://example.com');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('JavaScript:alert(1)'), '');
  assert.equal(sanitizeUrl('data:text/html,<script>'), '');
  assert.equal(sanitizeUrl('//evil.example.com'), '');
  assert.equal(sanitizeUrl('relative/path'), '');
  assert.equal(sanitizeUrl(''), '');
  assert.equal(sanitizeUrl(null), '');
});

test('initials picks the first latin character', () => {
  assert.equal(initials('Atlas 数据看板'), 'A');
  assert.equal(initials('pulse'), 'P');
  assert.equal(initials('数据看板'), '数');
  assert.equal(initials(''), '?');
  assert.equal(initials(null), '?');
});

test('renderLevel clamps to five dots and exposes an aria label', () => {
  const markup = renderLevel(3);
  assert.match(markup, /aria-label="熟练度 3 \/ 5"/);
  assert.equal((markup.match(/level-dot/g) ?? []).length, 5);
  assert.equal((markup.match(/level-dot is-on/g) ?? []).length, 3);

  assert.match(renderLevel(9), /熟练度 5 \/ 5/);
  assert.match(renderLevel(-2), /熟练度 0 \/ 5/);
  assert.match(renderLevel('4'), /熟练度 4 \/ 5/);
});

test('renderStats renders escaped values', () => {
  const markup = renderStats([{ value: '5+', label: '年<经验>' }]);
  assert.match(markup, /class="stat-value">5\+</);
  assert.match(markup, /年&lt;经验&gt;/);
});

test('renderFacts includes icons and escaped values', () => {
  const markup = renderFacts([{ label: '坐标', value: '杭州', icon: 'pin' }]);
  assert.match(markup, /class="fact-icon"/);
  assert.match(markup, /<svg/);
  assert.match(markup, /杭州/);
});

test('renderSkillGroups renders cards, accent fallback and levels', () => {
  const markup = renderSkillGroups([
    {
      title: '前端 <开发>',
      description: '描述',
      icon: 'layout',
      accent: 'unknown',
      skills: [
        { name: 'TypeScript', level: 5 },
        { name: 'React', level: 3 },
      ],
    },
  ]);

  assert.match(markup, /class="skill-card"/);
  assert.match(markup, /accent-indigo/);
  assert.match(markup, /前端 &lt;开发&gt;/);
  assert.match(markup, /TypeScript/);
  assert.equal((markup.match(/level-dot is-on/g) ?? []).length, 8);
});

test('renderProjects renders featured cards, tags and safe links', () => {
  const markup = renderProjects([
    {
      title: 'Atlas <看板>',
      description: '实时数据看板',
      tags: ['React', 'D3'],
      year: '2025',
      role: '独立开发',
      accent: 'indigo',
      featured: true,
      links: {
        demo: 'https://atlas.example.com',
        repo: 'https://github.com/example/atlas',
      },
    },
  ]);

  assert.match(markup, /project-card is-featured/);
  assert.match(markup, /accent-indigo/);
  assert.match(markup, /badge">精选/);
  assert.match(markup, /Atlas &lt;看板&gt;/);
  assert.match(markup, /href="https:\/\/atlas\.example\.com"/);
  assert.match(markup, /target="_blank" rel="noopener noreferrer"/);
  assert.match(markup, /class="tag">React</);
  assert.match(markup, /cover-mark">A</);
});

test('renderProjects drops unsafe links and escapes attribute values', () => {
  const markup = renderProjects([
    {
      title: '危险项目',
      description: 'x',
      tags: [],
      year: '2024',
      role: '测试',
      featured: false,
      links: { demo: 'javascript:alert(1)', repo: 'https://example.com/?q="onmouseover="alert(1)' },
    },
  ]);

  assert.doesNotMatch(markup, /javascript:/i);
  assert.doesNotMatch(markup, /onmouseover="alert/);
  assert.match(markup, /href="https:\/\/example\.com\/\?q=&quot;onmouseover=&quot;alert\(1\)"/);
  assert.doesNotMatch(markup, /project-card is-featured/);
});

test('renderProjects falls back to plain text titles when no demo link exists', () => {
  const markup = renderProjects([
    {
      title: 'Pulse',
      description: 'x',
      tags: [],
      year: '2024',
      role: '开源',
      featured: false,
      links: {},
    },
  ]);

  assert.match(markup, /<h3>Pulse<\/h3>/);
  assert.doesNotMatch(markup, /href="javascript:/);
});

test('renderSocials renders safe links and skips invalid entries', () => {
  const markup = renderSocials([
    { label: 'GitHub', handle: '@linche', url: 'https://github.com/linche', icon: 'github' },
    { label: 'Email', handle: 'hi@linche.dev', url: 'mailto:hi@linche.dev', icon: 'mail' },
    { label: 'Bad', handle: 'bad', url: 'javascript:alert(1)', icon: 'x' },
  ]);

  assert.match(markup, /social-link/);
  assert.match(markup, /github\.com\/linche/);
  assert.match(markup, /mailto:hi@linche\.dev/);
  assert.doesNotMatch(markup, /javascript:/);
  assert.equal((markup.match(/class="social-link"/g) ?? []).length, 2);
});
