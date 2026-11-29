# 个人主页

一个**零依赖**的个人主页 / 作品集，使用原生 HTML、CSS 与 ES Modules 手写。包含首屏、关于我、技能、项目卡片、联系方式，以及跟随系统偏好的浅色 / 深色主题切换。

## 预览

浅色主题：

![浅色主题完整页面](docs/screenshots/after-light-desktop-full.jpg)

深色主题：

![深色主题完整页面](docs/screenshots/after-dark-desktop-full.jpg)

## 特性

- **零依赖**：没有框架、没有构建步骤、没有第三方运行时；`package.json` 中没有任何 dependency。
- **完整内容分区**：首屏 Hero、关于我、技能、项目卡片、联系方式。
- **浅色 / 深色主题**：首次访问跟随系统偏好，手动切换后写入 `localStorage`，刷新不闪屏。
- **响应式布局**：桌面双栏、平板与手机单栏，移动端折叠导航。
- **可访问性**：语义化结构、跳过导航链接、可见焦点、`aria` 状态、`prefers-reduced-motion` 支持。
- **渐进增强**：核心文案写在 HTML 中；无 JavaScript 时仍可阅读首屏与关于我。
- **单测**：使用 Node 内置 `node:test`，覆盖主题逻辑、HTML 渲染、内容数据与静态服务器路径校验。

## 快速开始

需要 Node.js 20 或更高版本。

```bash
npm run dev
# 打开 http://127.0.0.1:4173
```

也可以使用任意静态文件服务器，例如：

```bash
python3 -m http.server 4173
```

> 页面使用 ES Modules，需要通过 HTTP 访问；直接双击 `index.html`（`file://`）会被浏览器的模块跨域策略拦截。

## 测试

```bash
npm test
```

无需安装任何依赖。测试覆盖：

| 文件 | 覆盖内容 |
| --- | --- |
| `test/theme.test.js` | 主题归一化、初始化优先级、切换与持久化、存储异常降级 |
| `test/render.test.js` | HTML 转义、URL 白名单、技能 / 项目 / 社交链接渲染 |
| `test/content.test.js` | 内容数据结构、唯一性、技能等级、链接安全性 |
| `test/server.test.js` | 开发服务器路径解析与目录穿越防护 |

## 项目结构

```text
.
├── index.html               # 语义化页面结构
├── css/style.css            # 设计令牌、布局、主题与响应式样式
├── js/
│   ├── content.js           # 个人资料、技能、项目、社交链接（主要编辑入口）
│   ├── icons.js             # 内联 SVG 图标集
│   ├── render.js            # 纯函数 HTML 渲染器（含转义与 URL 校验）
│   ├── theme.js             # 可测试的主题核心
│   └── main.js              # 页面渲染与交互装配
├── scripts/serve.js         # 零依赖静态服务器（npm run dev）
├── test/                    # node:test 单测
└── .github/workflows/ci.yml # CI：push / PR 时运行 npm test
```

## 自定义

1. 编辑 `js/content.js`：个人资料、技能分组、项目与联系方式。
2. 编辑 `index.html`：首屏标题与关于我的正文。
3. 编辑 `css/style.css` 顶部 `:root` 中的设计令牌（颜色、圆角、字体）即可换肤。
4. 把 `docs/screenshots/` 替换成自己的截图。

项目里的姓名、邮箱和链接均为演示数据，请替换为真实信息。

## 设计说明

- 主题色使用 CSS `light-dark()` 与 `color-scheme` 表达，一套令牌同时驱动两套主题。
- 首屏 `<head>` 中的内联脚本在首次绘制前解析主题，避免深色模式闪白。
- 技能与项目卡片由 `js/content.js` 数据驱动，渲染函数是纯函数，便于单测。
- 所有外部链接经 `sanitizeUrl` 过滤并统一转义，避免 `javascript:` 等不安全协议。

## 浏览器支持

最近两个版本的 Chrome、Edge、Firefox、Safari。需要支持 ES Modules、CSS `light-dark()` 与 `color-scheme`。
