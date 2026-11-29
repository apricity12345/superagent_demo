import {
  addDays,
  addMonthsClamped,
  isOverdue,
  todayKey,
} from "./date.js";
import { occurrenceDates } from "./recurrence.js";

export const STORAGE_KEY = "todo-calendar-app.v1";
export const SCHEMA_VERSION = 1;

const PRIORITIES = ["none", "high", "medium", "low"];
const REPEATS = ["none", "daily", "weekly", "monthly"];
const REMINDERS = ["none", "at", "10m", "1h"];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

export function createId(prefix = "t") {
  const random =
    globalThis.crypto && typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function emptyState() {
  return { version: SCHEMA_VERSION, tasks: [], series: [] };
}

function isValidDateKey(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (month < 1 || month > 12) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function isValidTime(value) {
  if (typeof value !== "string" || !TIME_PATTERN.test(value)) return false;
  const [hours, minutes] = value.split(":").map(Number);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

function stringOrNull(value) {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Validate and normalize user input for a task. Throws ValidationError. */
export function normalizeInput(input = {}) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) throw new ValidationError("请输入事项标题。");
  if (title.length > 200) throw new ValidationError("标题不能超过 200 个字符。");

  let date = stringOrNull(input.date);
  if (date !== null && !isValidDateKey(date)) {
    throw new ValidationError("日期格式不正确。");
  }
  if (!date) date = null;

  let startTime = stringOrNull(input.startTime);
  let endTime = stringOrNull(input.endTime);
  if (!date) {
    startTime = null;
    endTime = null;
  }
  if (startTime && !isValidTime(startTime)) {
    throw new ValidationError("开始时间格式不正确。");
  }
  if (endTime && !isValidTime(endTime)) {
    throw new ValidationError("结束时间格式不正确。");
  }
  if (endTime && !startTime) {
    throw new ValidationError("请先填写开始时间。");
  }
  if (startTime && endTime && endTime <= startTime) {
    throw new ValidationError("结束时间必须晚于开始时间。");
  }

  const repeat = REPEATS.includes(input.repeat) ? input.repeat : "none";
  if (repeat !== "none" && !date) {
    throw new ValidationError("设置重复前请先选择日期。");
  }

  const reminder = REMINDERS.includes(input.reminder) ? input.reminder : "none";
  if (reminder !== "none" && !startTime) {
    throw new ValidationError("设置提醒前请先填写开始时间。");
  }

  const category =
    typeof input.category === "string" ? input.category.trim().slice(0, 20) : "";

  return {
    title,
    notes: typeof input.notes === "string" ? input.notes.trim() : "",
    date,
    startTime,
    endTime,
    category: category || null,
    priority: PRIORITIES.includes(input.priority) ? input.priority : "none",
    repeat,
    reminder,
  };
}

function taskFields(patch) {
  return {
    title: patch.title,
    notes: patch.notes,
    date: patch.date,
    startTime: patch.startTime,
    endTime: patch.endTime,
    category: patch.category,
    priority: patch.priority,
    reminder: patch.reminder,
  };
}

function taskFromInput(input, now) {
  return {
    id: createId("t"),
    ...normalizeInput(input),
    createdAt: now.toISOString(),
    completed: false,
    completedAt: null,
    seriesId: null,
    occurrenceDate: null,
  };
}

function seriesFromTask(task, now) {
  return {
    id: createId("s"),
    anchorDate: task.date,
    template: {
      title: task.title,
      notes: task.notes,
      startTime: task.startTime,
      endTime: task.endTime,
      category: task.category,
      priority: task.priority,
      repeat: task.repeat,
      reminder: task.reminder,
    },
    createdAt: now.toISOString(),
    generatedUntil: null,
    until: null,
    deletedDates: [],
  };
}

function maxDateKey(a, b) {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}

/** Ensure at least a year of occurrences exist after the series anchor. */
function seriesHorizon(until, anchorDate) {
  return maxDateKey(until, addMonthsClamped(anchorDate, 12));
}

/**
 * Materialize missing occurrences of one series into a draft state.
 * Dates already occupied by an occurrence (including individually moved ones)
 * or explicitly deleted are skipped.
 */
function generateInto(state, series, until, now) {
  if (!series || !series.anchorDate || !series.template?.repeat) return 0;
  if (series.template.repeat === "none") return 0;

  let target = until;
  if (series.until) {
    target = addDays(series.until, -1);
    if (until && until < target) target = until;
  }
  if (!target) return 0;
  if (series.generatedUntil && series.generatedUntil >= target) return 0;

  const deleted = new Set(series.deletedDates || []);
  const existing = new Set(
    state.tasks
      .filter((task) => task.seriesId === series.id)
      .map((task) => task.occurrenceDate),
  );

  let created = 0;
  for (const date of occurrenceDates(
    series.anchorDate,
    series.template.repeat,
    target,
  )) {
    if (existing.has(date) || deleted.has(date)) continue;
    const template = series.template;
    state.tasks.push({
      id: `o_${series.id}_${date}`,
      title: template.title,
      notes: template.notes || "",
      date,
      startTime: template.startTime || null,
      endTime: template.endTime || null,
      category: template.category || null,
      priority: template.priority || "none",
      repeat: template.repeat,
      reminder: template.reminder || "none",
      createdAt: now.toISOString(),
      completed: false,
      completedAt: null,
      seriesId: series.id,
      occurrenceDate: date,
    });
    existing.add(date);
    created += 1;
  }

  series.generatedUntil = target;
  return created;
}

function normalizeStoredTask(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title) return null;
  const date = isValidDateKey(raw.date) ? raw.date : null;
  const startTime = date && isValidTime(raw.startTime) ? raw.startTime : null;
  let endTime = date && isValidTime(raw.endTime) ? raw.endTime : null;
  if (!startTime || (endTime && endTime <= startTime)) endTime = null;
  let repeat = REPEATS.includes(raw.repeat) ? raw.repeat : "none";
  if (repeat !== "none" && !date) repeat = "none";
  let reminder = REMINDERS.includes(raw.reminder) ? raw.reminder : "none";
  if (reminder !== "none" && !startTime) reminder = "none";
  return {
    id: stringOrNull(raw.id) || createId("t"),
    title,
    notes: typeof raw.notes === "string" ? raw.notes : "",
    date,
    startTime,
    endTime,
    category: stringOrNull(raw.category),
    priority: PRIORITIES.includes(raw.priority) ? raw.priority : "none",
    repeat,
    reminder,
    createdAt:
      typeof raw.createdAt === "string" && raw.createdAt
        ? raw.createdAt
        : new Date().toISOString(),
    completed: Boolean(raw.completed),
    completedAt:
      raw.completed && typeof raw.completedAt === "string"
        ? raw.completedAt
        : null,
    seriesId: stringOrNull(raw.seriesId),
    occurrenceDate: isValidDateKey(raw.occurrenceDate)
      ? raw.occurrenceDate
      : null,
  };
}

function normalizeStoredSeries(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!isValidDateKey(raw.anchorDate)) return null;
  const template = raw.template;
  if (!template || typeof template !== "object") return null;
  if (!REPEATS.includes(template.repeat) || template.repeat === "none") {
    return null;
  }
  const date = raw.anchorDate;
  const startTime = isValidTime(template.startTime)
    ? template.startTime
    : null;
  let endTime = isValidTime(template.endTime) ? template.endTime : null;
  if (!startTime || (endTime && endTime <= startTime)) endTime = null;
  return {
    id: stringOrNull(raw.id) || createId("s"),
    anchorDate: date,
    template: {
      title:
        typeof template.title === "string" && template.title.trim()
          ? template.title.trim()
          : "重复事项",
      notes: typeof template.notes === "string" ? template.notes : "",
      startTime,
      endTime,
      category: stringOrNull(template.category),
      priority: PRIORITIES.includes(template.priority)
        ? template.priority
        : "none",
      repeat: template.repeat,
      reminder:
        REMINDERS.includes(template.reminder) && startTime
          ? template.reminder
          : "none",
    },
    createdAt:
      typeof raw.createdAt === "string" && raw.createdAt
        ? raw.createdAt
        : new Date().toISOString(),
    generatedUntil: isValidDateKey(raw.generatedUntil)
      ? raw.generatedUntil
      : null,
    until: isValidDateKey(raw.until) ? raw.until : null,
    deletedDates: Array.isArray(raw.deletedDates)
      ? [...new Set(raw.deletedDates.filter(isValidDateKey))]
      : [],
  };
}

export class TaskStore {
  constructor(storage, options = {}) {
    this.storage = storage;
    this.now = options.now || (() => new Date());
    this.state = this.load();
    try {
      this.ensureOccurrences(this.defaultHorizon());
    } catch {
      // Auto-materializing recurring items is best effort; explicit saves
      // still surface storage failures to the user.
    }
  }

  defaultHorizon() {
    return addMonthsClamped(todayKey(this.now()), 12);
  }

  load() {
    let raw = null;
    try {
      raw = this.storage?.getItem(STORAGE_KEY) ?? null;
    } catch {
      return emptyState();
    }
    if (!raw) return emptyState();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return emptyState();
    }
    if (!parsed || typeof parsed !== "object") return emptyState();
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map(normalizeStoredTask).filter(Boolean)
      : [];
    const series = Array.isArray(parsed.series)
      ? parsed.series.map(normalizeStoredSeries).filter(Boolean)
      : [];
    return { version: SCHEMA_VERSION, tasks, series };
  }

  getTasks() {
    return [...this.state.tasks];
  }

  getSeries() {
    return [...this.state.series];
  }

  getTask(id) {
    return this.state.tasks.find((task) => task.id === id) || null;
  }

  getCategories() {
    const categories = new Set(
      this.state.tasks
        .filter((task) => !task.completed && task.category)
        .map((task) => task.category),
    );
    return [...categories].sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
  }

  commit(mutator) {
    const draft = structuredClone(this.state);
    const result = mutator(draft);
    this.storage.setItem(STORAGE_KEY, JSON.stringify(draft));
    this.state = draft;
    return result;
  }

  ensureOccurrences(until) {
    const draft = structuredClone(this.state);
    let created = 0;
    for (const series of draft.series) {
      created += generateInto(
        draft,
        series,
        seriesHorizon(until, series.anchorDate),
        this.now(),
      );
    }
    if (!created) return 0;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Keep the in-memory occurrences usable; the next explicit save retries.
    }
    this.state = draft;
    return created;
  }

  addTask(input) {
    const now = this.now();
    const task = taskFromInput(input, now);
    return this.commit((draft) => {
      if (task.repeat !== "none" && task.date) {
        const series = seriesFromTask(task, now);
        draft.series.push(series);
        const occurrence = {
          ...task,
          seriesId: series.id,
          occurrenceDate: task.date,
        };
        draft.tasks.push(occurrence);
        generateInto(
          draft,
          series,
          seriesHorizon(this.defaultHorizon(), task.date),
          now,
        );
        return draft.tasks.find((item) => item.id === occurrence.id);
      }
      draft.tasks.push(task);
      return task;
    });
  }

  updateTask(id, input, scope = "single") {
    const now = this.now();
    return this.commit((draft) => {
      const task = draft.tasks.find((item) => item.id === id);
      if (!task) throw new ValidationError("事项不存在或已被删除。");
      const series = task.seriesId
        ? draft.series.find((item) => item.id === task.seriesId)
        : null;

      if (!series) {
        this.applyStandaloneUpdate(draft, task, normalizeInput(input), now);
        return task;
      }

      if (scope === "future" && task.occurrenceDate) {
        return this.applyFutureUpdate(draft, task, series, input, now);
      }

      // Single occurrence: repeat/reminder rules belong to the series and are
      // intentionally not changed through a per-occurrence edit.
      const patch = normalizeInput({ ...input, repeat: "none" });
      Object.assign(task, taskFields(patch), {
        repeat: series.template.repeat,
      });
      return task;
    });
  }

  applyStandaloneUpdate(draft, task, patch, now) {
    if (patch.repeat !== "none" && patch.date) {
      const series = seriesFromTask({ ...task, ...patch }, now);
      draft.series.push(series);
      Object.assign(task, taskFields(patch), {
        repeat: patch.repeat,
        seriesId: series.id,
        occurrenceDate: patch.date,
      });
      generateInto(
        draft,
        series,
        seriesHorizon(this.defaultHorizon(), patch.date),
        now,
      );
    } else {
      Object.assign(task, taskFields(patch), {
        repeat: "none",
        seriesId: null,
        occurrenceDate: null,
      });
    }
    return task;
  }

  applyFutureUpdate(draft, task, series, input, now) {
    const patch = normalizeInput(input);
    const cutoff = task.occurrenceDate;

    if (patch.repeat === "none" || !patch.date) {
      // End the series from this occurrence onward; keep past records and any
      // completed future records as history.
      draft.tasks = draft.tasks.filter(
        (item) =>
          item.id === task.id ||
          !(
            item.seriesId === series.id &&
            item.occurrenceDate >= cutoff &&
            !item.completed
          ),
      );
      series.until = cutoff;
      task.seriesId = null;
      task.occurrenceDate = null;
      Object.assign(task, taskFields(patch), { repeat: "none" });
      return task;
    }

    // Update this occurrence and all future uncompleted occurrences. Completed
    // occurrences stay untouched as records. When neither the date nor the
    // repeat rule changes, keep the series anchor so a monthly series started
    // on the 31st keeps its day-of-month for later months.
    const keepAnchor =
      patch.date === task.date &&
      task.date === task.occurrenceDate &&
      patch.repeat === series.template.repeat;

    draft.tasks = draft.tasks.filter(
      (item) =>
        !(
          item.seriesId === series.id &&
          item.occurrenceDate >= cutoff &&
          !item.completed
        ),
    );
    series.template = {
      ...taskFields(patch),
      repeat: patch.repeat,
    };
    series.anchorDate = keepAnchor ? series.anchorDate : patch.date;
    series.until = null;
    series.generatedUntil = null;
    series.deletedDates = (series.deletedDates || []).filter(
      (date) => date < cutoff,
    );

    const horizon = maxDateKey(
      this.defaultHorizon(),
      addMonthsClamped(patch.date, 12),
    );
    generateInto(draft, series, horizon, now);
    const regeneratedDate = keepAnchor ? cutoff : patch.date;
    return draft.tasks.find(
      (item) =>
        item.seriesId === series.id &&
        item.occurrenceDate === regeneratedDate &&
        !item.completed,
    );
  }

  deleteTask(id, scope = "single") {
    return this.commit((draft) => {
      const task = draft.tasks.find((item) => item.id === id);
      if (!task) return false;
      const series = task.seriesId
        ? draft.series.find((item) => item.id === task.seriesId)
        : null;

      if (series && scope === "future" && task.occurrenceDate) {
        const cutoff = task.occurrenceDate;
        draft.tasks = draft.tasks.filter(
          (item) =>
            !(item.seriesId === series.id && item.occurrenceDate >= cutoff),
        );
        series.until = cutoff;
        if (!draft.tasks.some((item) => item.seriesId === series.id)) {
          draft.series = draft.series.filter((item) => item.id !== series.id);
        }
        return true;
      }

      draft.tasks = draft.tasks.filter((item) => item.id !== id);
      if (series && task.occurrenceDate) {
        if (!series.deletedDates.includes(task.occurrenceDate)) {
          series.deletedDates.push(task.occurrenceDate);
        }
      }
      return true;
    });
  }

  toggleComplete(id) {
    return this.commit((draft) => {
      const task = draft.tasks.find((item) => item.id === id);
      if (!task) throw new ValidationError("事项不存在或已被删除。");
      task.completed = !task.completed;
      task.completedAt = task.completed ? this.now().toISOString() : null;
      return task;
    });
  }

  restoreTask(id) {
    return this.commit((draft) => {
      const task = draft.tasks.find((item) => item.id === id);
      if (!task) throw new ValidationError("事项不存在或已被删除。");
      if (!task.completed) return task;
      task.completed = false;
      task.completedAt = null;
      return task;
    });
  }
}

export function isTaskOverdue(task, now = new Date()) {
  return isOverdue(task, now);
}
