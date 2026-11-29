const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export function pad2(value) {
  return String(value).padStart(2, "0");
}

export function toDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function todayKey(now = new Date()) {
  return toDateKey(now);
}

export function addDays(key, amount) {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

export function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Adds calendar months to a date key while clamping to the last day of the
 * target month. Always measured from the supplied (anchor) date, so a
 * monthly series starting on the 31st yields 2/28, 3/31, 4/30 ...
 */
export function addMonthsClamped(key, amount) {
  const base = fromDateKey(key);
  const day = base.getDate();
  const totalMonths = base.getFullYear() * 12 + base.getMonth() + amount;
  const year = Math.floor(totalMonths / 12);
  const month = ((totalMonths % 12) + 12) % 12;
  const dayInTarget = Math.min(day, daysInMonth(year, month));
  return `${year}-${pad2(month + 1)}-${pad2(dayInTarget)}`;
}

export function addMonthsToMonth(year, monthIndex, amount) {
  const total = year * 12 + monthIndex + amount;
  return { year: Math.floor(total / 12), monthIndex: ((total % 12) + 12) % 12 };
}

export function parseDateTime(dateKey, time) {
  const date = fromDateKey(dateKey);
  const [hours, minutes] = time.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function startDateTime(task) {
  if (!task.date || !task.startTime) return null;
  return parseDateTime(task.date, task.startTime);
}

/**
 * Moment a task becomes overdue:
 * - all-day tasks at 00:00 of the following day;
 * - timed tasks at their end time, or start time when no end is set.
 */
export function taskDueDate(task) {
  if (!task.date) return null;
  if (!task.startTime) {
    const due = fromDateKey(addDays(task.date, 1));
    due.setHours(0, 0, 0, 0);
    return due;
  }
  return parseDateTime(task.date, task.endTime || task.startTime);
}

export function isOverdue(task, now = new Date()) {
  if (task.completed || !task.date) return false;
  const due = taskDueDate(task);
  return due !== null && now.getTime() >= due.getTime();
}

export function startOfDay(date = new Date()) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function compareScheduled(a, b) {
  if (!a.date && !b.date) return (a.createdAt || "").localeCompare(b.createdAt || "");
  if (!a.date) return 1;
  if (!b.date) return -1;
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const aAllDay = !a.startTime;
  const bAllDay = !b.startTime;
  if (aAllDay !== bAllDay) return aAllDay ? -1 : 1;
  if ((a.startTime || "") !== (b.startTime || "")) {
    return (a.startTime || "").localeCompare(b.startTime || "");
  }
  return (a.createdAt || "").localeCompare(b.createdAt || "");
}

export function compareByDue(a, b) {
  const dueA = taskDueDate(a);
  const dueB = taskDueDate(b);
  const timeA = dueA ? dueA.getTime() : Number.MAX_SAFE_INTEGER;
  const timeB = dueB ? dueB.getTime() : Number.MAX_SAFE_INTEGER;
  if (timeA !== timeB) return timeA - timeB;
  return compareScheduled(a, b);
}

export function compareUnscheduled(a, b) {
  const created = (b.createdAt || "").localeCompare(a.createdAt || "");
  if (created !== 0) return created;
  return (b.id || "").localeCompare(a.id || "");
}

export function formatDateLabel(key, options = {}) {
  const { includeYear = "auto", showWeekday = true } = options;
  const date = fromDateKey(key);
  const now = new Date();
  const withYear =
    includeYear === true ||
    (includeYear === "auto" && date.getFullYear() !== now.getFullYear());
  const datePart = withYear
    ? `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
    : `${date.getMonth() + 1}月${date.getDate()}日`;
  const parts = [datePart];
  if (showWeekday) parts.push(WEEKDAYS[date.getDay()]);
  return parts.join(" ");
}

export function formatMonthTitle(year, monthIndex) {
  return `${year}年${monthIndex + 1}月`;
}

export function formatTimeRange(task) {
  if (!task.startTime) return "全天";
  return task.endTime ? `${task.startTime}–${task.endTime}` : task.startTime;
}

export function formatTimestamp(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const datePart =
    date.getFullYear() === now.getFullYear()
      ? `${date.getMonth() + 1}月${date.getDate()}日`
      : `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
  return `${datePart} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function isDateInMonth(key, year, monthIndex) {
  const date = fromDateKey(key);
  return date.getFullYear() === year && date.getMonth() === monthIndex;
}

export function lastDateOfMonth(year, monthIndex) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(daysInMonth(year, monthIndex))}`;
}

export { DAY_MS };
