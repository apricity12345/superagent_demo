import test from "node:test";
import assert from "node:assert/strict";
import {
  addMonthsClamped,
  compareScheduled,
  daysInMonth,
  formatDateLabel,
  formatTimeRange,
  isOverdue,
  parseDateTime,
  taskDueDate,
  toDateKey,
} from "../../src/date.js";
import { occurrenceDates } from "../../src/recurrence.js";

test("monthly series clamps to the last day of shorter months", () => {
  assert.equal(addMonthsClamped("2027-01-31", 1), "2027-02-28");
  assert.equal(addMonthsClamped("2027-01-31", 2), "2027-03-31");
  assert.equal(addMonthsClamped("2027-01-31", 3), "2027-04-30");
  assert.equal(addMonthsClamped("2027-01-31", -1), "2026-12-31");
  assert.equal(addMonthsClamped("2028-01-31", 1), "2028-02-29");
});

test("daily and weekly occurrences step from the anchor date", () => {
  assert.deepEqual(occurrenceDates("2026-11-29", "daily", "2026-12-02"), [
    "2026-11-29",
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
  ]);
  assert.deepEqual(occurrenceDates("2026-11-29", "weekly", "2026-12-20"), [
    "2026-11-29",
    "2026-12-06",
    "2026-12-13",
    "2026-12-20",
  ]);
});

test("monthly occurrences always use the anchor day-of-month", () => {
  assert.deepEqual(occurrenceDates("2027-01-31", "monthly", "2027-05-31"), [
    "2027-01-31",
    "2027-02-28",
    "2027-03-31",
    "2027-04-30",
    "2027-05-31",
  ]);
});

test("all-day tasks become overdue at the next midnight", () => {
  const task = { date: "2026-11-28", startTime: null, completed: false };
  assert.equal(
    taskDueDate(task).getTime(),
    new Date(2026, 10, 29, 0, 0, 0).getTime(),
  );
  assert.equal(isOverdue(task, new Date(2026, 10, 28, 23, 59)), false);
  assert.equal(isOverdue(task, new Date(2026, 10, 29, 0, 0)), true);
  assert.equal(isOverdue({ ...task, completed: true }, new Date(2026, 10, 29, 12, 0)), false);
});

test("timed tasks use end time, or start time when no end is set", () => {
  const withEnd = {
    date: "2026-11-29",
    startTime: "10:00",
    endTime: "11:00",
    completed: false,
  };
  assert.equal(isOverdue(withEnd, new Date(2026, 10, 29, 10, 30)), false);
  assert.equal(isOverdue(withEnd, new Date(2026, 10, 29, 11, 0)), true);

  const withoutEnd = {
    date: "2026-11-29",
    startTime: "10:00",
    endTime: null,
    completed: false,
  };
  assert.equal(isOverdue(withoutEnd, new Date(2026, 10, 29, 9, 59)), false);
  assert.equal(isOverdue(withoutEnd, new Date(2026, 10, 29, 10, 0)), true);
});

test("sorting puts all-day tasks before timed tasks on the same day", () => {
  const allDay = {
    id: "a",
    date: "2026-11-29",
    startTime: null,
    createdAt: "2026-11-01T00:00:00.000Z",
  };
  const timed = {
    id: "b",
    date: "2026-11-29",
    startTime: "10:00",
    createdAt: "2026-11-01T00:00:00.000Z",
  };
  assert.deepEqual([timed, allDay].sort(compareScheduled), [allDay, timed]);
  assert.equal(
    compareScheduled(
      { ...allDay, date: "2026-11-30" },
      { ...allDay, date: "2026-11-29" },
    ),
    1,
  );
});

test("local helpers format consistently", () => {
  assert.equal(toDateKey(new Date(2026, 10, 9)), "2026-11-09");
  assert.equal(formatTimeRange({ startTime: null }), "全天");
  assert.equal(
    formatTimeRange({ startTime: "09:00", endTime: "10:30" }),
    "09:00–10:30",
  );
  assert.equal(
    parseDateTime("2026-11-29", "08:05").getTime(),
    new Date(2026, 10, 29, 8, 5).getTime(),
  );
  assert.match(formatDateLabel("2026-12-01", { includeYear: true }), /2026年12月1日/);
  assert.equal(daysInMonth(2028, 1), 29);
});
