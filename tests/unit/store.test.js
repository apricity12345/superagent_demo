import test from "node:test";
import assert from "node:assert/strict";
import {
  STORAGE_KEY,
  TaskStore,
  ValidationError,
  isTaskOverdue,
} from "../../src/store.js";

class MemoryStorage {
  constructor() {
    this.data = new Map();
    this.failNext = false;
  }

  getItem(key) {
    return this.data.has(key) ? this.data.get(key) : null;
  }

  setItem(key, value) {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("QuotaExceededError");
    }
    this.data.set(key, String(value));
  }
}

const FIXED_NOW = new Date(2026, 10, 29, 10, 0, 0);

function makeStore(storage = new MemoryStorage()) {
  return new TaskStore(storage, { now: () => new Date(FIXED_NOW) });
}

function titlesAt(store, date) {
  return store
    .getTasks()
    .filter((task) => task.date === date)
    .map((task) => task.title);
}

test("adds trimmed tasks and rejects blank titles", () => {
  const store = makeStore();
  const task = store.addTask({ title: "  买牛奶  ", notes: "  低脂  " });
  assert.equal(task.title, "买牛奶");
  assert.equal(task.notes, "低脂");
  assert.equal(store.getTasks().length, 1);
  assert.throws(() => store.addTask({ title: "   " }), ValidationError);
});

test("persists tasks across store instances", () => {
  const storage = new MemoryStorage();
  const first = makeStore(storage);
  first.addTask({ title: "刷新后还在", date: "2026-11-29" });

  const second = makeStore(storage);
  assert.equal(second.getTasks().length, 1);
  assert.equal(second.getTasks()[0].title, "刷新后还在");
  assert.ok(storage.getItem(STORAGE_KEY));
});

test("completing and restoring keeps the original date and overdue state", () => {
  const store = makeStore();
  const task = store.addTask({ title: "昨天的全天事项", date: "2026-11-28" });
  assert.equal(isTaskOverdue(task, FIXED_NOW), true);

  store.toggleComplete(task.id);
  const completed = store.getTask(task.id);
  assert.equal(completed.completed, true);
  assert.ok(completed.completedAt);

  store.restoreTask(task.id);
  const restored = store.getTask(task.id);
  assert.equal(restored.completed, false);
  assert.equal(restored.completedAt, null);
  assert.equal(restored.date, "2026-11-28");
  assert.equal(isTaskOverdue(restored, FIXED_NOW), true);
});

test("monthly series follows 31 -> 28 -> 31 and single deletion keeps later items", () => {
  const store = makeStore();
  store.addTask({
    title: "月度账单",
    date: "2027-01-31",
    repeat: "monthly",
  });

  assert.deepEqual(titlesAt(store, "2027-02-28"), ["月度账单"]);
  assert.deepEqual(titlesAt(store, "2027-03-31"), ["月度账单"]);
  assert.deepEqual(titlesAt(store, "2027-04-30"), ["月度账单"]);

  const february = store
    .getTasks()
    .find((task) => task.date === "2027-02-28");
  store.deleteTask(february.id, "single");

  assert.deepEqual(titlesAt(store, "2027-02-28"), []);
  assert.deepEqual(titlesAt(store, "2027-03-31"), ["月度账单"]);

  store.ensureOccurrences("2028-12-31");
  assert.deepEqual(titlesAt(store, "2027-02-28"), []);
  assert.deepEqual(titlesAt(store, "2027-03-31"), ["月度账单"]);
});

test("future edits update later occurrences and keep earlier ones", () => {
  const store = makeStore();
  store.addTask({ title: "旧标题", date: "2026-11-29", repeat: "daily" });
  const decemberFirst = store
    .getTasks()
    .find((task) => task.date === "2026-12-01");

  store.updateTask(
    decemberFirst.id,
    { title: "新标题", date: "2026-12-01", repeat: "daily" },
    "future",
  );

  assert.deepEqual(titlesAt(store, "2026-11-29"), ["旧标题"]);
  assert.deepEqual(titlesAt(store, "2026-11-30"), ["旧标题"]);
  assert.deepEqual(titlesAt(store, "2026-12-01"), ["新标题"]);
  assert.deepEqual(titlesAt(store, "2026-12-02"), ["新标题"]);

  const occurrenceDates = store
    .getTasks()
    .filter((task) => task.seriesId)
    .map((task) => task.occurrenceDate);
  assert.equal(new Set(occurrenceDates).size, occurrenceDates.length);
});

test("a future monthly edit keeps the original day-of-month anchor", () => {
  const store = makeStore();
  store.addTask({
    title: "旧账单",
    date: "2027-01-31",
    repeat: "monthly",
  });
  const february = store
    .getTasks()
    .find((task) => task.date === "2027-02-28");

  store.updateTask(
    february.id,
    { title: "新账单", date: "2027-02-28", repeat: "monthly" },
    "future",
  );

  assert.deepEqual(titlesAt(store, "2027-01-31"), ["旧账单"]);
  assert.deepEqual(titlesAt(store, "2027-02-28"), ["新账单"]);
  assert.deepEqual(titlesAt(store, "2027-03-31"), ["新账单"]);
  assert.deepEqual(titlesAt(store, "2027-03-28"), []);
});

test("a series starting far in the future still gets a year of occurrences", () => {
  const store = makeStore();
  store.addTask({ title: "未来习惯", date: "2030-01-01", repeat: "daily" });
  assert.deepEqual(titlesAt(store, "2030-01-02"), ["未来习惯"]);
  assert.deepEqual(titlesAt(store, "2030-12-31"), ["未来习惯"]);
});

test("ending a series from one occurrence stops future generation", () => {
  const store = makeStore();
  store.addTask({ title: "每天", date: "2026-11-29", repeat: "daily" });
  const decemberFirst = store
    .getTasks()
    .find((task) => task.date === "2026-12-01");

  store.updateTask(
    decemberFirst.id,
    { title: "最后一天", date: "2026-12-01", repeat: "none" },
    "future",
  );

  assert.deepEqual(titlesAt(store, "2026-11-30"), ["每天"]);
  assert.deepEqual(titlesAt(store, "2026-12-01"), ["最后一天"]);
  assert.deepEqual(titlesAt(store, "2026-12-02"), []);
  assert.equal(store.getTask(decemberFirst.id).seriesId, null);

  store.ensureOccurrences("2028-12-31");
  assert.deepEqual(titlesAt(store, "2026-12-02"), []);
});

test("deleting this and future occurrences keeps history and stops generation", () => {
  const store = makeStore();
  store.addTask({ title: "晨跑", date: "2026-11-29", repeat: "daily" });
  const decemberFirst = store
    .getTasks()
    .find((task) => task.date === "2026-12-01");

  store.deleteTask(decemberFirst.id, "future");

  assert.deepEqual(titlesAt(store, "2026-11-30"), ["晨跑"]);
  assert.deepEqual(titlesAt(store, "2026-12-01"), []);
  assert.deepEqual(titlesAt(store, "2026-12-02"), []);

  store.ensureOccurrences("2028-12-31");
  assert.deepEqual(titlesAt(store, "2026-12-02"), []);
});

test("a failed write leaves the previous state untouched and can be retried", () => {
  const storage = new MemoryStorage();
  const store = makeStore(storage);
  store.addTask({ title: "已有事项" });
  storage.failNext = true;

  assert.throws(() => store.addTask({ title: "保存失败" }), /QuotaExceededError/);
  assert.equal(store.getTasks().length, 1);
  assert.equal(store.getTasks()[0].title, "已有事项");

  store.addTask({ title: "重试成功" });
  assert.equal(store.getTasks().length, 2);
});

test("validates times, repeat prerequisites and reminder prerequisites", () => {
  const store = makeStore();
  assert.throws(
    () =>
      store.addTask({
        title: "时间错误",
        date: "2026-11-29",
        startTime: "10:00",
        endTime: "09:00",
      }),
    /结束时间必须晚于开始时间/,
  );
  assert.throws(
    () => store.addTask({ title: "无日期重复", repeat: "daily" }),
    /设置重复前请先选择日期/,
  );
  assert.throws(
    () => store.addTask({ title: "无开始提醒", reminder: "at" }),
    /设置提醒前请先填写开始时间/,
  );
});
