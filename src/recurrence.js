import { addDays, daysInMonth, pad2 } from "./date.js";

export const REPEAT_OPTIONS = [
  { value: "none", label: "不重复" },
  { value: "daily", label: "每天" },
  { value: "weekly", label: "每周" },
  { value: "monthly", label: "每月" },
];

const REPEAT_LABELS = Object.fromEntries(
  REPEAT_OPTIONS.map((option) => [option.value, option.label]),
);

const MAX_OCCURRENCES = 20000;

export function repeatLabel(repeat) {
  return REPEAT_LABELS[repeat] || "";
}

/**
 * Dates of a recurring series from its first date through `endInclusive`.
 * Weekly repeats on the weekday of the anchor. Monthly repeats on the
 * anchor day-of-month, clamped to the last day of shorter months.
 */
export function occurrenceDates(anchorDate, repeat, endInclusive) {
  if (!anchorDate || !endInclusive || anchorDate > endInclusive) return [];
  const dates = [];

  if (repeat === "daily" || repeat === "weekly") {
    const step = repeat === "daily" ? 1 : 7;
    let cursor = anchorDate;
    while (cursor <= endInclusive && dates.length < MAX_OCCURRENCES) {
      dates.push(cursor);
      cursor = addDays(cursor, step);
    }
    return dates;
  }

  if (repeat === "monthly") {
    const [year, month, day] = anchorDate.split("-").map(Number);
    let offset = 0;
    while (dates.length < MAX_OCCURRENCES) {
      const total = year * 12 + (month - 1) + offset;
      const targetYear = Math.floor(total / 12);
      const targetMonth = ((total % 12) + 12) % 12;
      const targetDay = Math.min(day, daysInMonth(targetYear, targetMonth));
      const key = `${targetYear}-${pad2(targetMonth + 1)}-${pad2(targetDay)}`;
      if (key > endInclusive) break;
      dates.push(key);
      offset += 1;
    }
    return dates;
  }

  return [];
}
