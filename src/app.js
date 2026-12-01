import {
  addMonthsToMonth,
  compareByDue,
  compareScheduled,
  compareUnscheduled,
  daysInMonth,
  formatDateLabel,
  formatMonthTitle,
  formatTimeRange,
  formatTimestamp,
  isDateInMonth,
  isOverdue,
  lastDateOfMonth,
  pad2,
  todayKey,
  WEEKDAYS,
} from "./date.js";
import { repeatLabel } from "./recurrence.js";
import { dueReminders, reminderLabel } from "./reminders.js";
import { TaskStore, ValidationError } from "./store.js";

const store = new TaskStore(window.localStorage);

const root = document.getElementById("view-root");
const headerDate = document.getElementById("header-date");
const statusEl = document.getElementById("app-status");
const toastsEl = document.getElementById("toasts");

const taskDialog = document.getElementById("task-dialog");
const taskForm = document.getElementById("task-form");
const taskDialogTitle = document.getElementById("task-dialog-title");
const titleInput = document.getElementById("task-title");
const notesInput = document.getElementById("task-notes");
const dateInput = document.getElementById("task-date");
const clearDateBtn = document.getElementById("clear-date");
const categoryInput = document.getElementById("task-category");
const categoryOptions = document.getElementById("category-options");
const startInput = document.getElementById("task-start");
const endInput = document.getElementById("task-end");
const repeatInput = document.getElementById("task-repeat");
const reminderInput = document.getElementById("task-reminder");
const repeatHint = document.getElementById("repeat-hint");
const reminderHint = document.getElementById("reminder-hint");
const scopeField = document.getElementById("scope-field");
const deleteTaskBtn = document.getElementById("delete-task");
const formError = document.getElementById("form-error");
const titleError = document.getElementById("title-error");
const endError = document.getElementById("end-error");
const repeatError = document.getElementById("repeat-error");
const reminderError = document.getElementById("reminder-error");

const confirmDialog = document.getElementById("confirm-dialog");
const confirmText = document.getElementById("confirm-text");
const confirmScope = document.getElementById("confirm-scope");
const confirmError = document.getElementById("confirm-error");
const confirmDeleteBtn = document.getElementById("confirm-delete");

const detailDialog = document.getElementById("detail-dialog");
const detailTitle = document.getElementById("detail-title");
const detailBody = document.getElementById("detail-body");
const detailError = document.getElementById("detail-error");
const detailRestoreBtn = document.getElementById("detail-restore");
const detailDeleteBtn = document.getElementById("detail-delete");

const PRIORITY_LABELS = {
  high: "高",
  medium: "中",
  low: "低",
};

const ADD_BUTTON_LABEL = "新建事项";

const VIEWS = new Set(["today", "all", "calendar", "completed"]);
const today = todayKey(new Date());

const ui = {
  view: "today",
  query: "",
  category: "all",
  priority: "all",
  cal: { year: new Date().getFullYear(), monthIndex: new Date().getMonth() },
  selectedDate: today,
};

let formMode = "create";
let editingTask = null;
let confirmState = null;
let detailTask = null;
let renderedDay = today;

const reminded = new Set();
const sessionStart = Date.now();

/* ------------------------------- helpers -------------------------------- */

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

function truncate(text, max) {
  const flat = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

function viewFromHash() {
  const name = window.location.hash.replace(/^#/, "");
  return VIEWS.has(name) ? name : "today";
}

function updateHeaderDate() {
  headerDate.textContent = formatDateLabel(todayKey(new Date()), {
    includeYear: "auto",
  });
}

function updateNav() {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === ui.view) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

function announce(message) {
  statusEl.textContent = "";
  window.setTimeout(() => {
    statusEl.textContent = message;
  }, 30);
}

/* ------------------------------ task rows ------------------------------- */

function priorityBadge(task) {
  if (task.priority === "none" || !PRIORITY_LABELS[task.priority]) return "";
  return `<span class="badge badge-priority-${task.priority}">${PRIORITY_LABELS[task.priority]}优先级</span>`;
}

function renderMeta(task, options = {}) {
  const { showDate = false, showCompleted = false, showCompletedAt = false } =
    options;
  const parts = [];

  if (showDate && task.date) {
    parts.push(
      `<span class="meta-time">${esc(formatDateLabel(task.date))}</span>`,
    );
  }
  if (showDate && !task.date) {
    parts.push('<span class="badge">未排期</span>');
  }
  if (task.date) {
    parts.push(`<span class="meta-time">${esc(formatTimeRange(task))}</span>`);
  }
  if (task.category) {
    parts.push(
      `<span class="badge badge-category">${esc(task.category)}</span>`,
    );
  }
  parts.push(priorityBadge(task));

  if (task.repeat !== "none" && task.date) {
    parts.push(
      `<span class="badge">重复 · ${esc(repeatLabel(task.repeat))}</span>`,
    );
  }
  if (task.reminder !== "none") {
    parts.push(
      `<span class="badge badge-reminder">提醒 · ${esc(reminderLabel(task.reminder))}</span>`,
    );
  }
  if (showCompleted && task.completed) {
    parts.push('<span class="badge badge-done">已完成</span>');
  }
  if (showCompletedAt && task.completedAt) {
    parts.push(
      `<span class="meta-time">完成于 ${esc(formatTimestamp(task.completedAt))}</span>`,
    );
  }
  if (!task.completed && isOverdue(task)) {
    parts.push('<span class="badge badge-overdue">逾期</span>');
  }
  return parts.filter(Boolean).join("");
}

function taskRow(task, options = {}) {
  const overdue = !task.completed && isOverdue(task);
  const checkbox = task.completed
    ? '<span class="check-static" aria-hidden="true">✓</span>'
    : `<label class="check"><input type="checkbox" data-action="toggle" aria-label="完成「${esc(task.title)}」" /></label>`;
  const notes = task.notes
    ? `<span class="task-notes">${esc(truncate(task.notes, 110))}</span>`
    : "";

  return `
    <li class="task-row${task.completed ? " is-completed" : ""}${overdue ? " is-overdue" : ""}" data-id="${esc(task.id)}">
      ${checkbox}
      <button type="button" class="task-main" data-action="open">
        <span class="task-title">${esc(task.title)}</span>
        <span class="task-meta">${renderMeta(task, options)}</span>
        ${notes}
      </button>
    </li>`;
}

function taskSection(title, tasks, options = {}) {
  const rows = tasks.map((task) => taskRow(task, options)).join("");
  return `
    <section class="group${options.overdue ? " group-overdue" : ""}">
      <div class="group-head">
        <h3>${esc(title)}</h3>
        <span class="count" aria-label="${tasks.length} 个事项">${tasks.length}</span>
      </div>
      <ul class="task-list">${rows}</ul>
    </section>`;
}

function emptyState({ title, text, action = "add", addDate = "", addLabel = ADD_BUTTON_LABEL }) {
  const actionHtml =
    action === "clear"
      ? '<button type="button" class="btn ghost" data-action="clear-filters">清除筛选</button>'
      : action === "none"
        ? ""
        : `<button type="button" class="btn primary" data-action="add" data-date="${esc(addDate)}"><span aria-hidden="true">＋</span> ${esc(addLabel)}</button>`;
  return `
    <div class="empty-state">
      <span class="empty-mark" aria-hidden="true">✦</span>
      <p class="empty-title">${esc(title)}</p>
      <p class="muted">${esc(text)}</p>
      ${actionHtml}
    </div>`;
}

/* -------------------------------- today --------------------------------- */

function renderToday() {
  const now = new Date();
  const dayKey = todayKey(now);
  const openTasks = store.getTasks().filter((task) => !task.completed);
  const overdue = openTasks
    .filter((task) => isOverdue(task, now))
    .sort(compareByDue);
  const todayTasks = openTasks
    .filter((task) => task.date === dayKey && !isOverdue(task, now))
    .sort(compareScheduled);
  const total = overdue.length + todayTasks.length;

  root.innerHTML = `
    <div class="view-head">
      <div>
        <p class="eyebrow">今天</p>
        <h2>${esc(formatDateLabel(dayKey, { includeYear: true }))}</h2>
        <p class="muted">${
          total
            ? `${total} 个待处理事项${overdue.length ? ` · ${overdue.length} 个逾期` : ""}`
            : "今天还没有安排"
        }</p>
      </div>
      <button type="button" class="btn primary" data-action="add" data-date="${dayKey}"><span aria-hidden="true">＋</span> ${ADD_BUTTON_LABEL}</button>
    </div>
    ${overdue.length ? taskSection("逾期", overdue, { overdue: true, showDate: true }) : ""}
    ${todayTasks.length ? taskSection("今天", todayTasks) : ""}
    ${
      total === 0
        ? emptyState({
            title: "今天没有待办",
            text: "从一件小事开始安排今天。",
            addDate: dayKey,
          })
        : ""
    }
  `;
}

/* --------------------------------- all ---------------------------------- */

function hasFilters() {
  return (
    ui.query.trim() !== "" || ui.category !== "all" || ui.priority !== "all"
  );
}

function updateClearFiltersState() {
  const button = document.getElementById("clear-filters");
  if (!button) return;
  button.disabled = !hasFilters();
}

function categoryFilterOptions() {
  const categories = store.getCategories();
  if (
    ui.category !== "all" &&
    ui.category !== "__none__" &&
    !categories.includes(ui.category)
  ) {
    ui.category = "all";
  }
  const hasUncategorized = store
    .getTasks()
    .some((task) => !task.completed && !task.category);
  if (ui.category === "__none__" && !hasUncategorized) ui.category = "all";

  const options = ['<option value="all">全部分类</option>'];
  for (const category of categories) {
    options.push(
      `<option value="${esc(category)}"${ui.category === category ? " selected" : ""}>${esc(category)}</option>`,
    );
  }
  if (hasUncategorized) {
    options.push(
      `<option value="__none__"${ui.category === "__none__" ? " selected" : ""}>未分类</option>`,
    );
  }
  return options.join("");
}

function priorityFilterOptions() {
  const options = [
    ["all", "全部优先级"],
    ["high", "高"],
    ["medium", "中"],
    ["low", "低"],
    ["none", "无优先级"],
  ];
  return options
    .map(
      ([value, label]) =>
        `<option value="${value}"${ui.priority === value ? " selected" : ""}>${label}</option>`,
    )
    .join("");
}

function renderAll() {
  root.innerHTML = `
    <div class="view-head">
      <div>
        <p class="eyebrow">全部</p>
        <h2>全部事项</h2>
        <p class="muted">查看所有未完成事项，包含尚未排期的记录。</p>
      </div>
      <button type="button" class="btn primary" data-action="add" data-date=""><span aria-hidden="true">＋</span> ${ADD_BUTTON_LABEL}</button>
    </div>
    <div class="toolbar">
      <div class="search-field">
        <label class="sr-only" for="search">搜索标题或备注</label>
        <input id="search" type="search" placeholder="搜索标题或备注" autocomplete="off" value="${esc(ui.query)}" />
      </div>
      <div class="filter-field">
        <label for="filter-category">分类</label>
        <select id="filter-category">${categoryFilterOptions()}</select>
      </div>
      <div class="filter-field">
        <label for="filter-priority">优先级</label>
        <select id="filter-priority">${priorityFilterOptions()}</select>
      </div>
      <button type="button" id="clear-filters" class="text-btn" data-action="clear-filters"${hasFilters() ? "" : " disabled"}>清除筛选</button>
    </div>
    <p id="result-count" class="result-count"></p>
    <div id="all-results"></div>
  `;
  renderAllResults();
}

function taskMatches(task) {
  const query = ui.query.trim().toLowerCase();
  if (query) {
    const haystack = `${task.title}\n${task.notes}`.toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  if (ui.category !== "all") {
    if (ui.category === "__none__") {
      if (task.category) return false;
    } else if (task.category !== ui.category) {
      return false;
    }
  }
  if (ui.priority !== "all" && task.priority !== ui.priority) return false;
  return true;
}

function dedupeSeries(tasks) {
  const earliest = new Map();
  const standalone = [];
  for (const task of tasks) {
    if (!task.seriesId) {
      standalone.push(task);
      continue;
    }
    const current = earliest.get(task.seriesId);
    if (!current || compareScheduled(task, current) < 0) {
      earliest.set(task.seriesId, task);
    }
  }
  return [...standalone, ...earliest.values()];
}

function renderAllResults() {
  const listEl = document.getElementById("all-results");
  const countEl = document.getElementById("result-count");
  if (!listEl) return;

  const openTasks = store.getTasks().filter((task) => !task.completed);
  const filtered = openTasks.filter(taskMatches);
  const visible = dedupeSeries(filtered);
  const scheduled = visible.filter((task) => task.date).sort(compareScheduled);
  const unscheduled = visible
    .filter((task) => !task.date)
    .sort(compareUnscheduled);

  if (countEl) {
    countEl.textContent = `共 ${visible.length} 个未完成事项`;
  }

  if (!visible.length) {
    if (!openTasks.length) {
      listEl.innerHTML = emptyState({
        title: "还没有事项",
        text: "先记下一件要做的事，日期和备注可以之后再补。",
      });
    } else {
      listEl.innerHTML = emptyState({
        title: "没有匹配的事项",
        text: "试试其他关键词，或清除分类与优先级筛选。",
        action: "clear",
      });
    }
    return;
  }

  listEl.innerHTML = `
    ${scheduled.length ? taskSection("已排期", scheduled, { showDate: true }) : ""}
    ${unscheduled.length ? taskSection("未排期", unscheduled, { showDate: true }) : ""}
  `;
}

function clearFilters() {
  ui.query = "";
  ui.category = "all";
  ui.priority = "all";
  if (ui.view === "all") {
    renderAll();
    document.getElementById("search")?.focus();
  }
}

/* ------------------------------- calendar ------------------------------- */

function ensureCalendarOccurrences(year, monthIndex) {
  try {
    store.ensureOccurrences(lastDateOfMonth(year, monthIndex));
  } catch {
    // Keep the calendar usable even if extra recurring dates cannot be saved.
  }
}

function calendarDayCell(key, dayNumber, tasks, dayKey) {
  const sorted = [...tasks].sort(compareScheduled);
  const dots = sorted
    .slice(0, 3)
    .map(
      (task) =>
        `<span class="cal-dot${task.completed ? " is-completed" : ""}${
          !task.completed && task.priority !== "none"
            ? ` priority-${task.priority}`
            : ""
        }" aria-hidden="true"></span>`,
    )
    .join("");
  const more =
    sorted.length > 3
      ? `<span class="cal-more" aria-hidden="true">+${sorted.length - 3}</span>`
      : "";
  const label = `${formatDateLabel(key, { includeYear: true })}${
    sorted.length ? `，${sorted.length} 个事项` : "，没有事项"
  }`;
  return `
    <td>
      <button
        type="button"
        class="cal-cell${key === dayKey ? " is-today" : ""}${key === ui.selectedDate ? " is-selected" : ""}"
        data-action="select-day"
        data-date="${key}"
        aria-label="${esc(label)}"
        aria-pressed="${key === ui.selectedDate}"
      >
        <span class="cal-daynum">${dayNumber}</span>
        <span class="cal-marks">${dots}${more}</span>
      </button>
    </td>`;
}

function renderCalendar() {
  const { year, monthIndex } = ui.cal;
  ensureCalendarOccurrences(year, monthIndex);

  const tasks = store.getTasks();
  const byDate = new Map();
  for (const task of tasks) {
    if (!task.date) continue;
    if (!byDate.has(task.date)) byDate.set(task.date, []);
    byDate.get(task.date).push(task);
  }

  const dayKey = todayKey();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const totalDays = daysInMonth(year, monthIndex);
  const weeks = [];
  let dayNumber = 1;
  for (let week = 0; dayNumber <= totalDays; week += 1) {
    const cells = [];
    for (let weekday = 0; weekday < 7; weekday += 1) {
      if ((week === 0 && weekday < firstWeekday) || dayNumber > totalDays) {
        cells.push('<td aria-hidden="true"></td>');
        continue;
      }
      const key = `${year}-${pad2(monthIndex + 1)}-${pad2(dayNumber)}`;
      cells.push(
        calendarDayCell(key, dayNumber, byDate.get(key) || [], dayKey),
      );
      dayNumber += 1;
    }
    weeks.push(`<tr>${cells.join("")}</tr>`);
  }

  const selectedTasks = tasks
    .filter((task) => task.date === ui.selectedDate)
    .sort(compareScheduled);
  const selectedLabel = formatDateLabel(ui.selectedDate, { includeYear: true });

  root.innerHTML = `
    <div class="view-head">
      <div>
        <p class="eyebrow">月历</p>
        <h2>${formatMonthTitle(year, monthIndex)}</h2>
        <p class="muted">点击日期查看当天安排，已完成事项会保留在月历中。</p>
      </div>
      <div class="calendar-actions">
        <button type="button" class="btn ghost" data-action="prev-month">‹ 上个月</button>
        <button type="button" class="btn ghost" data-action="go-today">今天</button>
        <button type="button" class="btn ghost" data-action="next-month">下个月 ›</button>
      </div>
    </div>
    <div class="calendar-card">
      <table class="calendar" aria-label="${formatMonthTitle(year, monthIndex)}日历">
        <thead>
          <tr>${WEEKDAYS.map((name) => `<th scope="col">${name.replace("周", "")}</th>`).join("")}</tr>
        </thead>
        <tbody>${weeks.join("")}</tbody>
      </table>
    </div>
    <section class="day-panel" aria-labelledby="day-panel-title">
      <div class="day-panel-head">
        <div>
          <h3 id="day-panel-title">${esc(selectedLabel)}</h3>
          <p class="muted">${selectedTasks.length ? `${selectedTasks.length} 个事项` : "没有安排"}</p>
        </div>
        <button type="button" class="btn primary" data-action="add" data-date="${ui.selectedDate}"><span aria-hidden="true">＋</span> ${ADD_BUTTON_LABEL}</button>
      </div>
      ${
        selectedTasks.length
          ? `<ul class="task-list">${selectedTasks
              .map((task) =>
                taskRow(task, { showCompleted: true, showDate: false }),
              )
              .join("")}</ul>`
          : '<p class="day-panel-empty">这一天没有安排。</p>'
      }
    </section>
  `;
}

function navigateMonth(delta) {
  ui.cal = addMonthsToMonth(ui.cal.year, ui.cal.monthIndex, delta);
  if (!isDateInMonth(ui.selectedDate, ui.cal.year, ui.cal.monthIndex)) {
    ui.selectedDate = `${ui.cal.year}-${pad2(ui.cal.monthIndex + 1)}-01`;
  }
  renderCalendar();
}

function goToToday() {
  const now = new Date();
  ui.cal = { year: now.getFullYear(), monthIndex: now.getMonth() };
  ui.selectedDate = todayKey(now);
  renderCalendar();
}

/* ------------------------------- completed ------------------------------ */

function renderCompleted() {
  const completed = store
    .getTasks()
    .filter((task) => task.completed)
    .sort((a, b) =>
      (b.completedAt || "").localeCompare(a.completedAt || ""),
    );

  root.innerHTML = `
    <div class="view-head">
      <div>
        <p class="eyebrow">已完成</p>
        <h2>已完成事项</h2>
        <p class="muted">按完成时间从近到远显示，可恢复为待办或删除。</p>
      </div>
    </div>
    ${
      completed.length
        ? `<ul class="task-list">${completed
            .map((task) =>
              taskRow(task, { showDate: true, showCompleted: true, showCompletedAt: true }),
            )
            .join("")}</ul>`
        : emptyState({
            title: "还没有已完成的事项",
            text: "完成的事项会在这里留下记录。",
            action: "none",
          })
    }
  `;
}

/* ------------------------------- rendering ------------------------------ */

function renderCurrentView() {
  updateHeaderDate();
  updateNav();
  const day = todayKey();
  renderedDay = day;
  switch (ui.view) {
    case "all":
      renderAll();
      break;
    case "calendar":
      renderCalendar();
      break;
    case "completed":
      renderCompleted();
      break;
    case "today":
    default:
      renderToday();
      break;
  }
}

function refreshCurrentView() {
  renderCurrentView();
}

/* -------------------------------- dialogs ------------------------------- */

function showDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

function fillCategoryOptions() {
  const categories = new Set(["工作", "生活", ...store.getCategories()]);
  categoryOptions.innerHTML = [...categories]
    .map((category) => `<option value="${esc(category)}"></option>`)
    .join("");
}

function clearFieldErrors() {
  formError.hidden = true;
  for (const [input, errorEl] of [
    [titleInput, titleError],
    [endInput, endError],
    [repeatInput, repeatError],
    [reminderInput, reminderError],
  ]) {
    errorEl.hidden = true;
    errorEl.textContent = "";
    input.removeAttribute("aria-invalid");
  }
}

function setFieldError(input, errorEl, message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
  if (input) input.setAttribute("aria-invalid", "true");
}

function currentScope() {
  return (
    taskForm.querySelector('input[name="scope"]:checked')?.value || "single"
  );
}

function applyAvailability() {
  const hasDate = Boolean(dateInput.value);
  const hasStart = Boolean(startInput.value);
  const isSeries = Boolean(editingTask && editingTask.seriesId);
  const lockedRepeat = isSeries && currentScope() === "single";

  startInput.disabled = !hasDate;
  endInput.disabled = !hasDate || !hasStart;
  reminderInput.disabled = !hasDate || !hasStart;
  repeatInput.disabled = !hasDate || lockedRepeat;

  if (!hasDate) {
    repeatHint.textContent = "需先选择日期。";
  } else if (lockedRepeat) {
    repeatHint.textContent = "重复规则需在「本次及以后」中修改。";
  } else {
    repeatHint.textContent = "按首次日期的日、周或月重复。";
  }
  reminderHint.textContent = hasStart
    ? "网页打开时到点提醒一次。"
    : "需先填写开始时间。";
}

function resetDateDependentFields() {
  startInput.value = "";
  endInput.value = "";
  repeatInput.value = "none";
  reminderInput.value = "none";
}

function setPriority(value) {
  const input = taskForm.querySelector(
    `input[name="priority"][value="${value}"]`,
  );
  if (input) input.checked = true;
}

function openCreate(dateKey) {
  formMode = "create";
  editingTask = null;
  taskForm.reset();
  fillCategoryOptions();
  clearFieldErrors();
  scopeField.hidden = true;
  deleteTaskBtn.hidden = true;
  if (dateKey) dateInput.value = dateKey;
  applyAvailability();
  taskDialogTitle.textContent = "新增事项";
  showDialog(taskDialog);
  titleInput.focus();
}

function openEdit(task) {
  formMode = "edit";
  editingTask = task;
  taskForm.reset();
  fillCategoryOptions();
  clearFieldErrors();
  titleInput.value = task.title;
  notesInput.value = task.notes || "";
  dateInput.value = task.date || "";
  startInput.value = task.startTime || "";
  endInput.value = task.endTime || "";
  categoryInput.value = task.category || "";
  repeatInput.value = task.repeat || "none";
  reminderInput.value = task.reminder || "none";
  setPriority(task.priority || "none");
  const singleScope = taskForm.querySelector(
    'input[name="scope"][value="single"]',
  );
  if (singleScope) singleScope.checked = true;
  scopeField.hidden = !task.seriesId;
  deleteTaskBtn.hidden = false;
  applyAvailability();
  taskDialogTitle.textContent = task.seriesId ? "编辑重复事项" : "编辑事项";
  showDialog(taskDialog);
  titleInput.focus();
  titleInput.setSelectionRange(titleInput.value.length, titleInput.value.length);
}

function readForm() {
  const priority =
    taskForm.querySelector('input[name="priority"]:checked')?.value || "none";
  const scope = currentScope();
  const lockedRepeat = Boolean(editingTask && editingTask.seriesId) && scope === "single";
  return {
    title: titleInput.value,
    notes: notesInput.value,
    date: dateInput.value || null,
    startTime: startInput.value || null,
    endTime: endInput.value || null,
    category: categoryInput.value,
    priority,
    repeat: lockedRepeat ? "none" : repeatInput.value || "none",
    reminder: reminderInput.value || "none",
    scope,
  };
}

function validateForm(data) {
  clearFieldErrors();
  let firstInvalid = null;
  if (!data.title.trim()) {
    setFieldError(titleInput, titleError, "请输入事项标题。");
    firstInvalid = titleInput;
  }
  if (data.endTime && !data.startTime) {
    setFieldError(endInput, endError, "请先填写开始时间。");
    firstInvalid = firstInvalid || endInput;
  } else if (
    data.startTime &&
    data.endTime &&
    data.endTime <= data.startTime
  ) {
    setFieldError(endInput, endError, "结束时间必须晚于开始时间。");
    firstInvalid = firstInvalid || endInput;
  }
  if (data.repeat !== "none" && !data.date) {
    setFieldError(repeatInput, repeatError, "设置重复前请先选择日期。");
    firstInvalid = firstInvalid || repeatInput;
  }
  if (data.reminder !== "none" && !data.startTime) {
    setFieldError(reminderInput, reminderError, "设置提醒前请先填写开始时间。");
    firstInvalid = firstInvalid || reminderInput;
  }
  if (firstInvalid) {
    firstInvalid.focus();
    return false;
  }
  return true;
}

function submitTask(data) {
  if (formMode === "create") {
    store.addTask(data);
  } else if (editingTask) {
    store.updateTask(editingTask.id, data, data.scope);
  }
}

/* -------------------------------- confirm ------------------------------- */

function openConfirm(task, source) {
  confirmState = { task, source };
  confirmText.textContent = `确定删除「${task.title}」吗？删除后无法恢复。`;
  confirmScope.hidden = !task.seriesId;
  const single = document.querySelector(
    'input[name="delete-scope"][value="single"]',
  );
  if (single) single.checked = true;
  confirmError.hidden = true;
  showDialog(confirmDialog);
}

/* -------------------------------- detail -------------------------------- */

function openDetail(task) {
  detailTask = task;
  detailTitle.textContent = "事项详情";
  detailBody.innerHTML = `
    <p class="detail-title">${esc(task.title)}</p>
    <div class="detail-meta">${renderMeta(task, { showDate: true, showCompleted: true })}</div>
    ${task.completedAt ? `<p class="detail-line">完成于 ${esc(formatTimestamp(task.completedAt))}</p>` : ""}
    ${task.notes ? `<p class="detail-notes">${esc(task.notes)}</p>` : ""}
    <p class="detail-line">创建于 ${esc(formatTimestamp(task.createdAt))}</p>
  `;
  detailError.hidden = true;
  showDialog(detailDialog);
}

function openTaskById(id) {
  const task = store.getTask(id);
  if (!task) return;
  if (task.completed) {
    openDetail(task);
  } else {
    openEdit(task);
  }
}

/* --------------------------------- toast -------------------------------- */

function showToast({
  label = "提示",
  title,
  meta = "",
  tone = "info",
  actionLabel = "",
  onAction = null,
}) {
  const toast = document.createElement("div");
  toast.className = `toast${tone === "error" ? " is-error" : ""}${
    tone === "reminder" ? " toast-reminder" : ""
  }`;
  toast.innerHTML = `
    <div class="toast-body">
      <p class="toast-label">${esc(label)}</p>
      <p class="toast-title">${esc(title)}</p>
      ${meta ? `<p class="toast-meta">${esc(meta)}</p>` : ""}
    </div>
    <div class="toast-actions">
      ${actionLabel ? '<button type="button" class="text-btn" data-toast-action>查看</button>' : ""}
      <button type="button" class="toast-close" data-toast-close aria-label="关闭提示">×</button>
    </div>
  `;
  toast
    .querySelector("[data-toast-close]")
    .addEventListener("click", () => toast.remove());
  const actionButton = toast.querySelector("[data-toast-action]");
  if (actionButton) {
    actionButton.addEventListener("click", () => {
      onAction?.();
      toast.remove();
    });
  }
  toastsEl.prepend(toast);
  while (toastsEl.children.length > 4) {
    toastsEl.lastElementChild.remove();
  }
}

function showReminderToast(task) {
  showToast({
    label: "网页内提醒",
    title: task.title,
    meta: `${formatDateLabel(task.date)} ${formatTimeRange(task)}`,
    tone: "reminder",
    actionLabel: "查看",
    onAction: () => {
      const current = store.getTask(task.id);
      if (!current) return;
      if (current.completed) {
        openDetail(current);
      } else {
        openEdit(current);
      }
    },
  });
}

/* -------------------------------- events -------------------------------- */

root.addEventListener("click", (event) => {
  const actionEl = event.target.closest("[data-action]");
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === "add") {
    openCreate(actionEl.dataset.date || null);
  } else if (action === "open") {
    const row = actionEl.closest("[data-id]");
    if (row) openTaskById(row.dataset.id);
  } else if (action === "clear-filters") {
    clearFilters();
  } else if (action === "prev-month") {
    navigateMonth(-1);
  } else if (action === "next-month") {
    navigateMonth(1);
  } else if (action === "go-today") {
    goToToday();
  } else if (action === "select-day") {
    ui.selectedDate = actionEl.dataset.date;
    renderCalendar();
  }
});

root.addEventListener("change", (event) => {
  const target = event.target;

  if (target.matches('[data-action="toggle"]')) {
    const row = target.closest("[data-id]");
    if (!row) return;
    try {
      store.toggleComplete(row.dataset.id);
      announce("已标记完成");
      refreshCurrentView();
    } catch {
      target.checked = !target.checked;
      showToast({
        label: "操作失败",
        title: "暂时无法保存完成状态，请重试。",
        tone: "error",
      });
    }
    return;
  }

  if (target.id === "filter-category") {
    ui.category = target.value;
    renderAllResults();
    updateClearFiltersState();
  } else if (target.id === "filter-priority") {
    ui.priority = target.value;
    renderAllResults();
    updateClearFiltersState();
  }
});

root.addEventListener("input", (event) => {
  if (event.target.id === "search") {
    ui.query = event.target.value;
    renderAllResults();
    updateClearFiltersState();
  }
});

/* scope changes affect whether the repeat rule is editable */
taskForm.querySelectorAll('input[name="scope"]').forEach((radio) => {
  radio.addEventListener("change", applyAvailability);
});

dateInput.addEventListener("change", () => {
  if (!dateInput.value) resetDateDependentFields();
  applyAvailability();
});

clearDateBtn.addEventListener("click", () => {
  dateInput.value = "";
  resetDateDependentFields();
  applyAvailability();
  dateInput.focus();
});

startInput.addEventListener("change", () => {
  if (!startInput.value) {
    endInput.value = "";
    reminderInput.value = "none";
  }
  applyAvailability();
});

titleInput.addEventListener("input", () => {
  titleError.hidden = true;
  titleInput.removeAttribute("aria-invalid");
});
endInput.addEventListener("input", () => {
  endError.hidden = true;
  endInput.removeAttribute("aria-invalid");
});
repeatInput.addEventListener("change", () => {
  repeatError.hidden = true;
  repeatInput.removeAttribute("aria-invalid");
});
reminderInput.addEventListener("change", () => {
  reminderError.hidden = true;
  reminderInput.removeAttribute("aria-invalid");
});

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = readForm();
  if (!validateForm(data)) return;
  const submitButton = taskForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  formError.hidden = true;
  try {
    submitTask(data);
    closeDialog(taskDialog);
    announce(formMode === "create" ? "事项已保存" : "事项已更新");
    refreshCurrentView();
  } catch (error) {
    const message =
      error instanceof ValidationError
        ? error.message
        : "保存失败，请重试。你的输入已保留。";
    formError.textContent = message;
    formError.hidden = false;
    announce("保存失败");
  } finally {
    submitButton.disabled = false;
  }
});

deleteTaskBtn.addEventListener("click", () => {
  if (editingTask) openConfirm(editingTask, "edit");
});

confirmDeleteBtn.addEventListener("click", () => {
  if (!confirmState) return;
  const scope =
    confirmDialog.querySelector('input[name="delete-scope"]:checked')?.value ||
    "single";
  try {
    store.deleteTask(confirmState.task.id, scope);
    closeDialog(confirmDialog);
    if (confirmState.source === "edit") closeDialog(taskDialog);
    if (confirmState.source === "detail") closeDialog(detailDialog);
    announce("事项已删除");
    refreshCurrentView();
  } catch {
    confirmError.textContent = "删除失败，请重试。";
    confirmError.hidden = false;
  }
});

detailRestoreBtn.addEventListener("click", () => {
  if (!detailTask) return;
  try {
    store.restoreTask(detailTask.id);
    closeDialog(detailDialog);
    announce("已恢复为待办");
    refreshCurrentView();
  } catch {
    detailError.textContent = "恢复失败，请重试。";
    detailError.hidden = false;
  }
});

detailDeleteBtn.addEventListener("click", () => {
  if (detailTask) openConfirm(detailTask, "detail");
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => closeDialog(taskDialog));
});
document.querySelectorAll("[data-close-confirm]").forEach((button) => {
  button.addEventListener("click", () => closeDialog(confirmDialog));
});
document.querySelectorAll("[data-close-detail]").forEach((button) => {
  button.addEventListener("click", () => closeDialog(detailDialog));
});

window.addEventListener("hashchange", () => {
  ui.view = viewFromHash();
  renderCurrentView();
});

/* ------------------------------- reminders ------------------------------ */

function checkReminders() {
  const now = new Date();
  const day = todayKey(now);
  if (day !== renderedDay) {
    renderedDay = day;
    renderCurrentView();
  }

  const due = dueReminders(store.getTasks(), {
    sessionStart,
    now,
    notified: reminded,
  });
  for (const { task, key } of due) {
    reminded.add(key);
    showReminderToast(task);
    announce(`提醒：${task.title}`);
  }
}

/* --------------------------------- init --------------------------------- */

startInput.setAttribute("aria-describedby", "reminder-hint");
endInput.setAttribute("aria-describedby", "end-error");
repeatInput.setAttribute("aria-describedby", "repeat-hint repeat-error");
reminderInput.setAttribute("aria-describedby", "reminder-hint reminder-error");

fillCategoryOptions();
if (!window.location.hash) {
  window.history.replaceState(null, "", "#today");
}
ui.view = viewFromHash();
renderCurrentView();
window.setTimeout(checkReminders, 800);
window.setInterval(checkReminders, 15000);
