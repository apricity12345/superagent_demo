import test from "node:test";
import assert from "node:assert/strict";
import {
  dueReminders,
  reminderLabel,
  reminderTime,
} from "../../src/reminders.js";

test("reminder times respect their offsets", () => {
  const base = { date: "2026-11-29", startTime: "10:00", completed: false };
  assert.equal(
    reminderTime({ ...base, reminder: "at" }).getTime(),
    new Date(2026, 10, 29, 10, 0).getTime(),
  );
  assert.equal(
    reminderTime({ ...base, reminder: "10m" }).getTime(),
    new Date(2026, 10, 29, 9, 50).getTime(),
  );
  assert.equal(
    reminderTime({ ...base, reminder: "1h" }).getTime(),
    new Date(2026, 10, 29, 9, 0).getTime(),
  );
  assert.equal(reminderTime({ ...base, reminder: "none" }), null);
  assert.equal(reminderTime({ ...base, completed: true, reminder: "at" }), null);
  assert.equal(reminderTime({ ...base, startTime: null, reminder: "at" }), null);
  assert.equal(reminderLabel("10m"), "提前 10 分钟");
});

test("due reminders fire once within the page session only", () => {
  const task = {
    id: "t1",
    title: "开会",
    date: "2026-11-29",
    startTime: "10:00",
    reminder: "at",
    completed: false,
  };
  const sessionStart = new Date(2026, 10, 29, 9, 59).getTime();
  const now = new Date(2026, 10, 29, 10, 1);

  const due = dueReminders([task], {
    sessionStart,
    now,
    notified: new Set(),
  });
  assert.equal(due.length, 1);
  assert.equal(due[0].task.id, "t1");

  const notified = new Set([due[0].key]);
  assert.equal(
    dueReminders([task], { sessionStart, now, notified }).length,
    0,
  );
});

test("reminders for past times or completed tasks do not fire", () => {
  const pastTask = {
    id: "t1",
    date: "2026-11-29",
    startTime: "09:00",
    reminder: "at",
    completed: false,
  };
  const due = dueReminders([pastTask], {
    sessionStart: new Date(2026, 10, 29, 10, 0).getTime(),
    now: new Date(2026, 10, 29, 10, 1),
    notified: new Set(),
  });
  assert.equal(due.length, 0);

  const completed = { ...pastTask, completed: true };
  assert.equal(
    dueReminders([completed], {
      sessionStart: new Date(2026, 10, 29, 8, 0).getTime(),
      now: new Date(2026, 10, 29, 9, 1),
      notified: new Set(),
    }).length,
    0,
  );
});

test("very late reminders are skipped after the grace period", () => {
  const task = {
    id: "t1",
    date: "2026-11-29",
    startTime: "09:00",
    reminder: "at",
    completed: false,
  };
  const due = dueReminders([task], {
    sessionStart: new Date(2026, 10, 29, 8, 0).getTime(),
    now: new Date(2026, 10, 29, 12, 0),
    notified: new Set(),
  });
  assert.equal(due.length, 0);
});
