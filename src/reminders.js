import { parseDateTime } from "./date.js";

export const REMINDER_OPTIONS = [
  { value: "none", label: "关闭" },
  { value: "at", label: "开始时" },
  { value: "10m", label: "提前 10 分钟" },
  { value: "1h", label: "提前 1 小时" },
];

const OFFSETS = {
  none: null,
  at: 0,
  "10m": 10 * 60 * 1000,
  "1h": 60 * 60 * 1000,
};

export function reminderLabel(value) {
  return REMINDER_OPTIONS.find((option) => option.value === value)?.label || "";
}

export function reminderOffsetMs(value) {
  return value in OFFSETS ? OFFSETS[value] : null;
}

/** Time at which a task's in-page reminder should fire, or null. */
export function reminderTime(task) {
  if (!task || task.completed) return null;
  if (!task.date || !task.startTime) return null;
  const offset = reminderOffsetMs(task.reminder);
  if (offset === null) return null;
  const start = parseDateTime(task.date, task.startTime);
  return new Date(start.getTime() - offset);
}

/**
 * Reminders that should fire now.
 * - only future reminders at page load (sessionStart filters the past);
 * - each task/time pair fires at most once (notified set);
 * - reminds only while the page is open, tolerating a short polling delay.
 */
export function dueReminders(
  tasks,
  { sessionStart, now, notified, graceMs = 15 * 60 * 1000 },
) {
  const due = [];
  const nowMs = now.getTime();
  for (const task of tasks) {
    const at = reminderTime(task);
    if (!at) continue;
    const atMs = at.getTime();
    if (atMs > nowMs) continue;
    if (atMs < sessionStart) continue;
    if (nowMs - atMs > graceMs) continue;
    const key = `${task.id}@${atMs}`;
    if (notified.has(key)) continue;
    due.push({ task, key, at });
  }
  return due;
}
