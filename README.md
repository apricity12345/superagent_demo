# 待办与日程

个人待办与日程网页版，按单人使用设计：打开网页即可记下待办、安排今天、在月历中规划后续。事项保存在当前浏览器的 `localStorage` 中，不需要账号或后端。

界面零框架、零运行时依赖，源码由原生 HTML / CSS / ES Module 组成。

## 功能

- **今天**：按「逾期」「今天」分组显示未完成事项；可直接勾选完成或打开编辑。
- **全部**：查看全部未完成事项（含未排期），按标题或备注搜索，并按分类、优先级组合筛选。
- **月历**：切换月份、返回今天；点击日期查看当天事项，从该日期新增会自动填入日期；已完成事项保留并显示完成状态。
- **已完成**：按完成时间从近到远显示，可打开详情、恢复为待办或删除。
- **字段**：标题（必填）、多行备注、日期、开始/结束时间、分类、优先级、重复、网页内提醒。
- **重复**：每天、每周、每月。每周按首次日期的星期几；每月按首次日期的日号，短月落在最后一天（例如 1 月 31 日 → 2 月 28 日 → 3 月 31 日）。每次可单独完成、改期或删除；编辑/删除可选择「仅本次」或「本次及以后」。
- **网页内提醒**：开始时、提前 10 分钟或提前 1 小时；仅在网页打开时提醒，每次提醒只出现一次；重新打开网页只安排后续提醒。
- **本地保存**：刷新或重新打开浏览器后，事项和完成记录仍在。清除站点数据会移除全部事项。
- **可用性**：适配电脑与手机浏览器，表单和主要按钮支持键盘操作，逾期/完成状态有文字标识。

## 运行

环境要求：Node.js 20+（仅用于本地静态服务器和测试，页面本身不需要构建）。

```bash
npm install
npm start
```

打开终端输出的地址（默认 <http://127.0.0.1:4173>）。可用 `PORT=8080 npm start` 指定端口。

> 请通过静态服务器访问。直接双击 `index.html`（`file://`）时，浏览器会因 ES Module 的跨域限制而无法加载脚本。

## 测试

```bash
npm test          # 单元测试：日期/逾期、重复规则、存储、提醒
npx playwright install chromium   # 首次运行端到端测试前执行一次
npm run test:e2e  # 端到端测试：新增/改期/逾期/完成恢复/重复/筛选/提醒/保存失败/移动端
```

端到端测试会自动在 4399 端口启动临时静态服务器。

## 目录

```
index.html            页面结构与表单/弹窗
assets/styles.css     设计样式与响应式布局
src/app.js            视图渲染、交互、提醒调度
src/date.js           本地日期、逾期判定、排序、格式化
src/recurrence.js     每日/每周/每月重复日期计算
src/store.js          数据模型、localStorage 持久化、重复事项生成
src/reminders.js      提醒触发时间与去重
server.mjs            零依赖本地静态服务器
tests/unit/           Node 单元测试
tests/e2e/            Playwright 端到端测试
```

## 数据

- 存储键：`todo-calendar-app.v1`
- 数据只存在于当前浏览器，不会上传到任何服务器。
- 重复事项会在本地按需生成未来若干个月的实例；删除「仅本次」会用排除记录避免再次生成。

## 截图

| 今天 | 月历 |
| --- | --- |
| ![今天](docs/screenshots/today-desktop.png) | ![月历](docs/screenshots/calendar-desktop.png) |

| 全部 | 已完成 |
| --- | --- |
| ![全部](docs/screenshots/all-desktop.png) | ![已完成](docs/screenshots/completed-desktop.png) |

编辑表单与移动端：

![编辑事项](docs/screenshots/edit-dialog.png)

![移动端](docs/screenshots/today-mobile.png)

## 仓库结构

本仓库包含两个独立项目：

- **待办与日程**（根目录）：`index.html`、`src/`、`tests/`，运行 `npm start` 或 `npm test`。
- **个人主页 / 作品集**（`apps/profile/`）：零依赖静态站，运行方式见 [apps/profile/README.md](apps/profile/README.md)。
