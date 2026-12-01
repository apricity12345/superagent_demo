import { expect, test } from "@playwright/test";

async function addTask(page, fields) {
  await page.getByRole("button", { name: /新建事项/ }).first().click();
  const dialog = page.locator("#task-dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("#task-title").fill(fields.title);
  if (fields.notes) await dialog.locator("#task-notes").fill(fields.notes);
  if (fields.date) await dialog.locator("#task-date").fill(fields.date);
  if (fields.startTime) await dialog.locator("#task-start").fill(fields.startTime);
  if (fields.endTime) await dialog.locator("#task-end").fill(fields.endTime);
  if (fields.category) await dialog.locator("#task-category").fill(fields.category);
  if (fields.priority) {
    const priorityLabels = { high: "高", medium: "中", low: "低" };
    await dialog
      .locator(".segmented label")
      .filter({ hasText: new RegExp(`^${priorityLabels[fields.priority]}$`) })
      .click();
  }
  if (fields.repeat) await dialog.locator("#task-repeat").selectOption(fields.repeat);
  if (fields.reminder) {
    await dialog.locator("#task-reminder").selectOption(fields.reminder);
  }
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog).not.toBeVisible();
}

function dateKey(offsetDays = 0) {
  return (page) =>
    page.evaluate((days) => {
      const date = new Date();
      date.setDate(date.getDate() + days);
      const pad = (value) => String(value).padStart(2, "0");
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }, offsetDays);
}

async function gotoMonth(page, year, monthIndex) {
  const title = await page.locator(".view-head h2").innerText();
  const match = title.match(/^(\d{4})年(\d{1,2})月$/);
  const current = {
    year: Number(match[1]),
    monthIndex: Number(match[2]) - 1,
  };
  const delta =
    (year - current.year) * 12 + (monthIndex - current.monthIndex);
  for (let index = 0; index < Math.abs(delta); index += 1) {
    await page
      .getByRole("button", {
        name: delta > 0 ? /下个月/ : /上个月/,
      })
      .click();
  }
  await expect(
    page.locator(".view-head h2", {
      hasText: new RegExp(`^${year}年${monthIndex + 1}月$`),
    }),
  ).toBeVisible();
}

test("top add button keeps the new copy and opens the create form", async ({
  page,
}) => {
  await page.goto("/#today");
  const button = page.locator('.view-head [data-action="add"]');
  await expect(button).toHaveText("＋ 新建事项");
  await expect(button).toHaveAccessibleName("新建事项");
  await button.click();
  await expect(page.locator("#task-dialog")).toBeVisible();
});

test("quick capture in All persists and blank titles are rejected", async ({
  page,
}) => {
  await page.goto("/#all");
  await expect(page.getByRole("heading", { name: "全部事项" })).toBeVisible();

  await addTask(page, { title: "  买牛奶  " });
  await expect(
    page.locator(".task-title", { hasText: "买牛奶" }),
  ).toBeVisible();
  await expect(page.locator(".group-head h3", { hasText: "未排期" })).toBeVisible();

  await page.reload();
  await expect(
    page.locator(".task-title", { hasText: "买牛奶" }),
  ).toBeVisible();

  await page.getByRole("button", { name: /新建事项/ }).first().click();
  const dialog = page.locator("#task-dialog");
  await expect(dialog.locator("#scope-field")).toBeHidden();
  await expect(dialog.locator("#delete-task")).toBeHidden();
  await expect(dialog.locator("#task-title")).toBeFocused();
  await dialog.locator("#task-title").fill("   ");
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog.locator("#title-error")).toHaveText(
    "请输入事项标题。",
  );
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
});

test("calendar add fills the date, and rescheduling moves the item to today", async ({
  page,
}) => {
  await page.goto("/#calendar");
  const tomorrow = await dateKey(1)(page);
  const today = await dateKey(0)(page);

  if ((await page.locator(`.cal-cell[data-date="${tomorrow}"]`).count()) === 0) {
    await page.getByRole("button", { name: /下个月/ }).click();
  }
  await page.locator(`.cal-cell[data-date="${tomorrow}"]`).click();
  await page
    .locator(".day-panel")
    .getByRole("button", { name: /新建事项/ })
    .click();
  const dialog = page.locator("#task-dialog");
  await expect(dialog.locator("#task-date")).toHaveValue(tomorrow);
  await dialog.locator("#task-title").fill("明天的事");
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(
    page.locator(".day-panel .task-title", { hasText: "明天的事" }),
  ).toBeVisible();

  await page
    .locator(".day-panel .task-main", { hasText: "明天的事" })
    .click();
  await expect(dialog).toBeVisible();
  await dialog.locator("#task-date").fill(today);
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(
    page.locator(".day-panel .task-title", { hasText: "明天的事" }),
  ).not.toBeVisible();

  if ((await page.locator(`.cal-cell[data-date="${today}"]`).count()) === 0) {
    await page.getByRole("button", { name: /上个月/ }).click();
  }
  await page.locator(`.cal-cell[data-date="${today}"]`).click();
  await expect(
    page.locator(".day-panel .task-title", { hasText: "明天的事" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "今天" }).click();
  await expect(
    page.locator(".task-title", { hasText: "明天的事" }),
  ).toBeVisible();
});

test("overdue items complete into history and can be restored", async ({
  page,
}) => {
  await page.goto("/#all");
  const yesterday = await dateKey(-1)(page);
  await addTask(page, { title: "昨天的全天事项", date: yesterday });

  await page.getByRole("link", { name: "今天" }).click();
  await expect(page.locator(".group-overdue h3")).toHaveText("逾期");
  const row = page.locator(".task-row", { hasText: "昨天的全天事项" });
  await expect(row.locator(".badge-overdue")).toBeVisible();

  await page
    .getByRole("checkbox", { name: "完成「昨天的全天事项」" })
    .click();
  await expect(
    page.locator(".task-title", { hasText: "昨天的全天事项" }),
  ).not.toBeVisible();

  await page.getByRole("link", { name: "已完成" }).click();
  await expect(
    page.locator(".task-title", { hasText: "昨天的全天事项" }),
  ).toBeVisible();
  await page
    .locator(".task-main", { hasText: "昨天的全天事项" })
    .click();
  const detail = page.locator("#detail-dialog");
  await expect(detail).toBeVisible();
  await expect(detail).toContainText("完成于");
  await detail.getByRole("button", { name: "恢复为待办" }).click();
  await expect(detail).not.toBeVisible();

  await page.getByRole("link", { name: "今天" }).click();
  await expect(page.locator(".group-overdue")).toContainText("昨天的全天事项");
  await expect(
    page.locator(".task-row", { hasText: "昨天的全天事项" }).locator(".badge-overdue"),
  ).toBeVisible();
});

test("monthly series lands on Feb 28 and Mar 31, and deleting one occurrence keeps the next", async ({
  page,
}) => {
  await page.goto("/#all");
  await addTask(page, {
    title: "月度账单",
    date: "2027-01-31",
    repeat: "monthly",
  });

  await page.goto("/#calendar");
  await gotoMonth(page, 2027, 1);
  const february = page.locator('.cal-cell[data-date="2027-02-28"]');
  await expect(february).toHaveAttribute("aria-label", /1 个事项/);
  await february.click();
  await expect(
    page.locator(".day-panel .task-title", { hasText: "月度账单" }),
  ).toBeVisible();

  await gotoMonth(page, 2027, 2);
  const march = page.locator('.cal-cell[data-date="2027-03-31"]');
  await expect(march).toHaveAttribute("aria-label", /1 个事项/);

  await gotoMonth(page, 2027, 1);
  await page.locator('.cal-cell[data-date="2027-02-28"]').click();
  await page.locator(".day-panel .task-main", { hasText: "月度账单" }).click();
  const dialog = page.locator("#task-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("#scope-field")).toBeVisible();
  await expect(dialog.locator("#task-repeat")).toBeDisabled();
  await dialog.getByText("本次及以后", { exact: true }).click();
  await expect(dialog.locator("#task-repeat")).toBeEnabled();
  await dialog.getByText("仅本次", { exact: true }).click();
  await expect(dialog.locator("#task-repeat")).toBeDisabled();
  await dialog.locator("#delete-task").click();
  const confirm = page.locator("#confirm-dialog");
  await expect(confirm).toBeVisible();
  await confirm.locator("#confirm-delete").click();
  await expect(confirm).not.toBeVisible();
  await expect(
    page.locator(".day-panel .task-title", { hasText: "月度账单" }),
  ).not.toBeVisible();

  await gotoMonth(page, 2027, 2);
  await page.locator('.cal-cell[data-date="2027-03-31"]').click();
  await expect(
    page.locator(".day-panel .task-title", { hasText: "月度账单" }),
  ).toBeVisible();
});

test("search and filters combine, and clearing restores all open items", async ({
  page,
}) => {
  await page.goto("/#all");
  const today = await dateKey(0)(page);
  await addTask(page, {
    title: "写周报",
    date: today,
    category: "工作",
    priority: "high",
  });
  await addTask(page, {
    title: "买牛奶",
    notes: "低脂牛奶",
    category: "生活",
    priority: "low",
  });
  await addTask(page, { title: "整理房间" });

  const search = page.locator("#search");
  await search.fill("牛奶");
  await expect(page.locator(".task-title", { hasText: "买牛奶" })).toBeVisible();
  await expect(page.locator(".task-title", { hasText: "写周报" })).not.toBeVisible();

  await page.locator("#filter-category").selectOption("工作");
  await expect(page.getByText("没有匹配的事项")).toBeVisible();

  await search.fill("");
  await expect(page.locator(".task-title", { hasText: "写周报" })).toBeVisible();
  await expect(page.locator(".task-title", { hasText: "买牛奶" })).not.toBeVisible();

  await page.locator("#filter-priority").selectOption("low");
  await expect(page.getByText("没有匹配的事项")).toBeVisible();

  await page.locator("#clear-filters").click();
  await expect(page.locator(".task-title", { hasText: "写周报" })).toBeVisible();
  await expect(page.locator(".task-title", { hasText: "买牛奶" })).toBeVisible();
  await expect(page.locator(".task-title", { hasText: "整理房间" })).toBeVisible();
  await expect(page.locator("#filter-category")).toHaveValue("all");
  await expect(page.locator("#filter-priority")).toHaveValue("all");
});

test("invalid time ranges show a field error and keep the form open", async ({
  page,
}) => {
  await page.goto("/#all");
  const today = await dateKey(0)(page);
  await page.getByRole("button", { name: /新建事项/ }).first().click();
  const dialog = page.locator("#task-dialog");
  await dialog.locator("#task-title").fill("时间错误");
  await dialog.locator("#task-date").fill(today);
  await dialog.locator("#task-start").fill("10:00");
  await dialog.locator("#task-end").fill("09:00");
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog.locator("#end-error")).toHaveText(
    "结束时间必须晚于开始时间。",
  );
  await expect(dialog).toBeVisible();

  await dialog.locator("#task-end").fill("11:00");
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.locator(".task-row", { hasText: "时间错误" }),
  ).toContainText("10:00–11:00");
});

test("a due reminder appears once and opens the task", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-03-01T10:00:00+08:00") });
  await page.goto("/#all");
  await addTask(page, {
    title: "提醒测试",
    date: "2026-03-01",
    startTime: "10:01",
    reminder: "at",
  });

  await page.clock.fastForward(90_000);
  const toast = page.locator(".toast-reminder");
  await expect(toast).toHaveCount(1);
  await expect(toast).toContainText("提醒测试");

  await page.clock.fastForward(60_000);
  await expect(page.locator(".toast-reminder")).toHaveCount(1);

  await toast.getByRole("button", { name: "查看" }).click();
  await expect(page.locator("#task-dialog")).toBeVisible();
  await expect(page.locator("#task-title")).toHaveValue("提醒测试");
});

test("a failed browser save keeps the input and can be retried", async ({
  page,
}) => {
  await page.goto("/#all");
  await page.evaluate(() => {
    window.__originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function patchedSetItem() {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
  });

  await page.getByRole("button", { name: /新建事项/ }).first().click();
  const dialog = page.locator("#task-dialog");
  await dialog.locator("#task-title").fill("失败也要保留");
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog.locator("#form-error")).toHaveText(
    "保存失败，请重试。你的输入已保留。",
  );
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("#task-title")).toHaveValue("失败也要保留");

  await page.evaluate(() => {
    Storage.prototype.setItem = window.__originalSetItem;
  });
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.locator(".task-title", { hasText: "失败也要保留" }),
  ).toBeVisible();
});

test("cancel keeps the item and confirms only after a second delete", async ({
  page,
}) => {
  await page.goto("/#all");
  await addTask(page, { title: "临时事项" });

  await page.locator(".task-main", { hasText: "临时事项" }).click();
  const dialog = page.locator("#task-dialog");
  await dialog.locator("#delete-task").click();
  const confirm = page.locator("#confirm-dialog");
  await expect(confirm).toContainText("临时事项");
  await confirm.getByRole("button", { name: "取消" }).click();
  await expect(confirm).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(
    page.locator(".task-title", { hasText: "临时事项" }),
  ).toBeVisible();

  await page.locator(".task-main", { hasText: "临时事项" }).click();
  await dialog.locator("#delete-task").click();
  await confirm.locator("#confirm-delete").click();
  await expect(confirm).not.toBeVisible();
  await expect(
    page.locator(".task-title", { hasText: "临时事项" }),
  ).not.toBeVisible();
});

test("mobile layout fits the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#today");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: /新建事项/ }).first().click();
  const dialog = page.locator("#task-dialog");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box.width).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "月历" }).click();
  await expect(page.locator(".calendar")).toBeVisible();
  const calendarOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(calendarOverflow).toBeLessThanOrEqual(0);
});
