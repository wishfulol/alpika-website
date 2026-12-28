import { expect, test } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { startLocalApp } from "./local-app.js";

test("посетитель выбирает тренировку с местами и переключает группы", async ({
  page,
}) => {
  const local = await startLocalApp(() => new Date("2026-12-28T14:00:00Z"));
  try {
    const database = new DatabaseSync(local.databasePath);
    try {
      const insert = database.prepare(
        "INSERT INTO bookings (training_id, status) VALUES (?, ?)",
      );
      for (let seat = 0; seat < 8; seat++) {
        insert.run("2026-12-30T17:00-kids", "confirmed");
      }
      insert.run("2027-01-04T17:00-kids", "confirmed");
      insert.run("2027-01-04T17:00-kids", "cancelled");
    } finally {
      database.close();
    }

    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(local.url);
    await page.getByRole("link", { name: "Детские занятия — к расписанию" }).click();
    await expect(page.getByRole("button", { name: "Детские занятия", exact: true })).toHaveAttribute(
      "aria-pressed", "true",
    );
    const started = page.getByRole("listitem").filter({ hasText: "Тренировка началась" });
    await expect(started.getByRole("button", { name: /^Выбрать/ })).toBeDisabled();
    const full = page.getByRole("listitem").filter({ hasText: "Мест нет" });
    await expect(full.getByRole("button", { name: /^Выбрать/ })).toBeDisabled();

    const available = page.getByRole("listitem").filter({ hasText: "Свободно 7 из 8" });
    const choose = available.getByRole("button", { name: /4 января/ });
    await expect(choose).toHaveText("Выбрать");
    await choose.focus();
    await page.keyboard.press("Enter");
    const form = page.getByRole("dialog", { name: "Запись на тренировку" });
    await expect(form).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(form).toBeHidden();
    await expect(choose).toHaveText("Выбрано");
    await expect(choose).toHaveAccessibleName(/^Выбрано:/);
    await expect(choose).toHaveAttribute("aria-pressed", "true");
    await expect(choose).toBeFocused();
    await expect(page.getByRole("status")).toContainText("Выбрана тренировка");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    await page.getByRole("link", { name: "Тренировки для всех — к расписанию" }).click();
    await expect(page.getByRole("button", { name: "Тренировки для всех", exact: true })).toHaveAttribute(
      "aria-pressed", "true",
    );
    await expect(page.getByRole("button", { name: /Выбрать.*28 декабря.*18:30/ })).toBeEnabled();
    await expect(page.getByRole("status")).toBeEmpty();

    await page.getByRole("button", { name: "Детские занятия", exact: true }).click();
    await expect(choose).toHaveText("Выбрать");
    await expect(choose).toHaveAccessibleName(/^Выбрать:/);
    await expect(choose).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("status")).toBeEmpty();
  } finally {
    await local.stop();
  }
});

test("после сбоя календарь записей можно загрузить повторно и увидеть пустое состояние", async ({
  page,
}) => {
  const local = await startLocalApp(() => new Date("2026-12-28T14:00:00Z"));
  try {
    await page.route("**/api/calendar", (route) => route.abort(), { times: 1 });
    await page.goto(local.url);
    const retry = page.getByRole("button", { name: "Повторить загрузку" });
    await expect(retry).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Не удалось загрузить календарь");

    await page.route("**/api/calendar", async (route) => {
      const response = await route.fetch();
      await route.fulfill({ json: { ...await response.json(), trainings: [] } });
    });
    await retry.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("На ближайшие 14 дней тренировок этой группы нет.", {
      exact: false,
    }).filter({ visible: true })).toBeVisible();
    await expect(retry).toBeHidden();
    await expect(page.getByRole("button", {
      name: "Тренировки для всех", exact: true,
    })).toBeFocused();
  } finally {
    await local.stop();
  }
});

test("тренировка, начавшаяся после загрузки страницы, не выбирается", async ({ page }) => {
  let time = "2026-12-28T15:29:59Z";
  const local = await startLocalApp(() => new Date(time));
  try {
    await page.goto(local.url);
    const training = page.getByRole("button", { name: /Выбрать.*28 декабря.*18:30/ });
    await expect(training).toBeEnabled();
    time = "2026-12-28T15:30:00Z";
    await training.click();
    await expect(training).toBeDisabled();
    await expect(training).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("status")).toContainText("Тренировка недоступна");
    await page.getByRole("button", { name: "Детские занятия", exact: true }).click();
    await expect(page.getByRole("status")).toBeEmpty();
  } finally {
    await local.stop();
  }
});

test("при быстрой смене выбора остаётся последняя тренировка", async ({ page }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T15:00:00Z"));
  try {
    await page.goto(local.url);
    const first = page.getByRole("button", { name: /Выбрать.*28 декабря.*18:30/ });
    const second = page.getByRole("button", { name: /Выбр(?:ать|ано).*30 декабря.*18:30/ });
    await expect(first).toBeEnabled();

    // Удерживаем первую проверку доступности, пока посетитель меняет выбор.
    let release = () => {};
    const blocked = new Promise((resolve) => {
      release = () => resolve(undefined);
    });
    await page.route("**/api/calendar", async (route) => {
      await blocked;
      await route.continue().catch(() => undefined);
    }, { times: 1 });
    const firstRequest = page.waitForRequest("**/api/calendar");
    try {
      await first.click();
      await firstRequest;
      await second.click();
      const form = page.getByRole("dialog", { name: "Запись на тренировку" });
      await expect(form.getByText(/30 декабря.*18:30/)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(second).toHaveAttribute("aria-pressed", "true");
      await expect(second).toHaveText("Выбрано");
      await expect(first).toHaveAttribute("aria-pressed", "false");
    } finally {
      release();
    }
  } finally {
    await local.stop();
  }
});

test("при смене выбранной тренировки прежняя кнопка снова предлагает выбор", async ({
  page,
}) => {
  const local = await startLocalApp(() => new Date("2026-12-28T15:00:00Z"));
  try {
    await page.goto(local.url);
    const first = page.getByRole("button", { name: /Выбр(?:ать|ано).*28 декабря.*18:30/ });
    const second = page.getByRole("button", { name: /Выбр(?:ать|ано).*30 декабря.*18:30/ });
    await first.click();
    await expect(page.getByRole("dialog", { name: "Запись на тренировку" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(first).toHaveText("Выбрано");
    await second.click();
    await expect(page.getByRole("dialog", { name: "Запись на тренировку" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(second).toHaveText("Выбрано");
    await expect(first).toHaveText("Выбрать");
  } finally {
    await local.stop();
  }
});

test("при переключении групп календарь обновляет доступность выбранной тренировки", async ({
  page,
}) => {
  let time = "2026-12-28T15:29:59Z";
  const local = await startLocalApp(() => new Date(time));
  try {
    await page.goto(local.url);
    const training = page.getByRole("button", { name: /Выбр(?:ать|ано).*28 декабря.*18:30/ });
    await training.click();
    await expect(page.getByRole("dialog", { name: "Запись на тренировку" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(training).toHaveAttribute("aria-pressed", "true");
    time = "2026-12-28T15:30:00Z";
    await page.getByRole("button", { name: "Детские занятия", exact: true }).click();
    await page.getByRole("button", { name: "Тренировки для всех", exact: true }).click();
    await expect(training).toBeDisabled();
    await expect(training).toHaveAttribute("aria-pressed", "false");
  } finally {
    await local.stop();
  }
});
