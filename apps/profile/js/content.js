/**
 * Site content.
 *
 * This is demo content for the homepage: replace the profile, links, skills and
 * projects below with your own. Sections that live in `index.html` (hero copy,
 * about text) should be edited there.
 */

export const profile = {
  name: '林澈',
  latin: 'LIN CHE',
  role: '全栈工程师',
  tagline: '把复杂的想法，做成简单好用的产品。',
  location: '杭州 · 中国',
  availability: '开放远程合作',
  email: 'hello@linche.dev',
  socials: [
    {
      id: 'github',
      label: 'GitHub',
      handle: '@linche',
      url: 'https://github.com/linche',
      icon: 'github',
    },
    {
      id: 'email',
      label: '邮箱',
      handle: 'hello@linche.dev',
      url: 'mailto:hello@linche.dev',
      icon: 'mail',
    },
    {
      id: 'x',
      label: 'X / Twitter',
      handle: '@linche_dev',
      url: 'https://x.com/linche_dev',
      icon: 'x',
    },
  ],
};

/** Small numbers shown under the about copy. */
export const stats = [
  { value: '5+', label: '年开发经验' },
  { value: '30+', label: '交付项目' },
  { value: '12', label: '开源仓库' },
];

/** Skill groups, rendered as cards. `level` is 1–5. */
export const skillGroups = [
  {
    id: 'frontend',
    title: '前端开发',
    description: '把设计稿还原成有呼吸感的界面，也关注可访问性与性能。',
    icon: 'layout',
    accent: 'indigo',
    skills: [
      { name: 'TypeScript', level: 5 },
      { name: 'React', level: 5 },
      { name: 'Next.js', level: 4 },
      { name: 'CSS / 设计系统', level: 4 },
      { name: 'Vue', level: 3 },
    ],
  },
  {
    id: 'backend',
    title: '服务端',
    description: '从 API 设计到数据建模，让系统在真实流量下保持稳定。',
    icon: 'server',
    accent: 'teal',
    skills: [
      { name: 'Node.js', level: 5 },
      { name: 'Python', level: 4 },
      { name: 'PostgreSQL', level: 4 },
      { name: 'Redis', level: 3 },
      { name: 'Go', level: 3 },
    ],
  },
  {
    id: 'engineering',
    title: '工程化',
    description: '用自动化替代重复劳动，让团队把时间花在真正重要的事上。',
    icon: 'sliders',
    accent: 'rose',
    skills: [
      { name: 'Vite', level: 4 },
      { name: 'Docker', level: 4 },
      { name: 'CI / CD', level: 4 },
      { name: '自动化测试', level: 4 },
      { name: '可观测性', level: 3 },
    ],
  },
];

/** Project cards. `featured` cards span the full grid width. */
export const projects = [
  {
    id: 'atlas',
    title: 'Atlas 数据看板',
    description:
      '可组合的实时数据看板：拖拽布局、30+ 图表类型，以及一套面向业务同学的查询构建器。',
    tags: ['TypeScript', 'React', 'D3', 'WebSocket'],
    year: '2025',
    role: '独立开发',
    accent: 'indigo',
    featured: true,
    links: {
      demo: 'https://atlas.example.com',
      repo: 'https://github.com/linche/atlas',
    },
  },
  {
    id: 'inkdrop',
    title: 'Inkdrop 笔记同步',
    description: '本地优先的 Markdown 笔记工具，用 CRDT 做多端合并，端到端加密同步。',
    tags: ['Node.js', 'SQLite', 'CRDT'],
    year: '2024',
    role: '2 人协作',
    accent: 'teal',
    featured: false,
    links: {
      demo: 'https://inkdrop.example.com',
      repo: 'https://github.com/linche/inkdrop',
    },
  },
  {
    id: 'pulse',
    title: 'Pulse 性能监控',
    description:
      '轻量级前端性能采集 SDK，核心包 gzip 后小于 3KB，支持 Web Vitals 与自定义指标。',
    tags: ['TypeScript', 'Rollup', 'Web Vitals'],
    year: '2024',
    role: '开源维护',
    accent: 'rose',
    featured: false,
    links: {
      repo: 'https://github.com/linche/pulse',
    },
  },
];

/** Facts listed in the "about" card. */
export const facts = [
  { label: '坐标', value: '杭州 · 中国', icon: 'pin' },
  { label: '专注', value: 'Web 体验 / 工程效率', icon: 'target' },
  { label: '正在', value: '独立产品与开源', icon: 'sparkles' },
  { label: '状态', value: '开放远程合作', icon: 'briefcase' },
];
