import { expect, test } from "@playwright/test";
import { startLocalApp } from "./local-app.js";

for (const width of [360, 1280]) {
  test(`регистрация, вход, просмотр учебных записей и выход при ширине ${width}px`, async ({ page, request }) => {
    const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
    const password = "учебный пароль администратора";
    try {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(local.url);
      await page.getByRole("link", { name: "Панель администратора" }).click();
      await expect(page).toHaveURL(`${local.url}/admin/register`);
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "К содержанию" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main")).toBeFocused();
      await page.getByLabel("Электронная почта").fill("admin@example.test");
      await page.getByLabel("Телефон", { exact: true }).fill("+7 900 000-00-05");
      await page.getByLabel("Пароль", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Создать учётную запись" }).click();

      await expect(page).toHaveURL(`${local.url}/admin/login`);
      await page.getByLabel("Электронная почта или телефон").fill("+79000000005");
      await page.getByLabel("Пароль").fill("другой пароль");
      await page.getByRole("button", { name: "Войти" }).click();
      await expect(page.getByRole("alert")).toHaveText("Неверная электронная почта, телефон или пароль.");
      await page.getByLabel("Пароль").fill(password);
      await page.getByRole("button", { name: "Войти" }).click();
      await expect(page).toHaveURL(`${local.url}/admin`);
      await expect(page.getByText("Записей пока нет.")).toBeVisible();
      expect(await page.evaluate(() => document.cookie)).not.toContain("alpika_admin");

      const saved = await request.post(`${local.url}/api/bookings`, { data: {
        trainingId: "2026-12-28T17:00-kids",
        participant: "Анна Тестова",
        phone: "+7 (900) 000-00-01",
        email: `${"a".repeat(64)}@example.test`,
      } });
      expect(saved.status()).toBe(201);
      await page.reload();
      const booking = page.getByRole("listitem").filter({ hasText: "Анна Тестова" });
      for (const text of [
        "Детские занятия", "28 декабря 2026 г.", "17:00", "Подтверждена",
        "+7 (900) 000-00-01", `${"a".repeat(64)}@example.test`,
      ]) {
        await expect(booking.getByText(text, { exact: true })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

      const cancel = booking.getByRole("button", { name: "Отменить запись" });
      await cancel.focus();
      await page.keyboard.press("Enter");
      const confirmation = page.getByRole("dialog", { name: "Отменить запись?" });
      await expect(confirmation).toBeVisible();
      await expect(confirmation.getByRole("button", { name: "Оставить запись" })).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(confirmation).toBeHidden();
      await expect(cancel).toBeFocused();
      await expect(booking.getByText("Подтверждена", { exact: true })).toBeVisible();

      await cancel.click();
      await confirmation.getByRole("button", { name: "Отменить запись" }).click();
      await expect(confirmation).toBeHidden();
      await expect(booking.getByText("Отменена", { exact: true })).toBeVisible();
      await expect(cancel).toHaveCount(0);

      await page.getByRole("button", { name: "Выйти" }).click();
      await expect(page).toHaveURL(`${local.url}/admin/login`);
      await page.goto(`${local.url}/admin/register`);
      await expect(page).toHaveURL(`${local.url}/admin/login`);
    } finally {
      await local.stop();
    }
  });
}

/** @param {import("@playwright/test").APIRequestContext} request @param {string} url */
async function signInAsAdmin(request, url) {
  const headers = { Origin: url };
  const password = "учебный пароль администратора";
  expect((await request.post(`${url}/api/admin/register`, {
    headers, data: { email: "admin@example.test", phone: "+79000000005", password },
  })).status()).toBe(201);
  expect((await request.post(`${url}/api/admin/login`, {
    headers, data: { identifier: "admin@example.test", password },
  })).status()).toBe(204);
}

const trainingBooking = {
  trainingId: "2026-12-28T17:00-kids",
  participant: "Анна Тестова",
  phone: "+79000000001",
  email: "parent@example.test",
};

test("панель сообщает о сбое сети и отказе при отмене после начала тренировки", async ({ page }) => {
  let time = new Date("2026-12-28T13:00:00Z");
  const local = await startLocalApp(() => time);
  try {
    await signInAsAdmin(page.request, local.url);
    expect((await page.request.post(`${local.url}/api/bookings`, { data: trainingBooking })).status()).toBe(201);
    await page.goto(`${local.url}/admin`);

    await page.getByRole("button", { name: "Отменить запись" }).click();
    const dialog = page.getByRole("dialog", { name: "Отменить запись?" });
    const submit = dialog.getByRole("button", { name: "Отменить запись" });
    const cancellation = "**/api/admin/bookings/*/cancel";
    await page.route(cancellation, (route) => route.abort());
    await submit.click();
    await expect(dialog.getByRole("alert")).toHaveText("Не удалось связаться с сервером. Попробуйте ещё раз.");
    await page.unroute(cancellation);

    time = new Date("2026-12-28T14:00:00Z");
    await submit.click();
    await expect(dialog.getByRole("alert")).toHaveText("Тренировка уже началась.");
    await dialog.getByRole("button", { name: "Оставить запись" }).click();
    await expect(page.getByText("Подтверждена", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Отменить запись" })).toHaveCount(0);
  } finally {
    await local.stop();
  }
});

test("открытый календарь показывает место, освобождённое в панели", async ({ page, context }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  try {
    await signInAsAdmin(page.request, local.url);
    for (let seat = 1; seat <= 8; seat++) {
      expect((await page.request.post(`${local.url}/api/bookings`, {
        data: { ...trainingBooking, email: `parent${seat}@example.test` },
      })).status()).toBe(201);
    }
    await page.goto(local.url);
    await page.getByRole("button", { name: "Детские занятия", exact: true }).click();
    const training = page.getByRole("listitem").filter({ hasText: "17:00 · Мест нет" });
    await expect(training.getByRole("button")).toBeDisabled();

    const adminPage = await context.newPage();
    await adminPage.goto(`${local.url}/admin`);
    const booking = adminPage.getByRole("listitem").filter({ hasText: "parent1@example.test" });
    await booking.getByRole("button", { name: "Отменить запись" }).click();
    await adminPage.getByRole("dialog").getByRole("button", { name: "Отменить запись" }).click();
    await expect(booking.getByText("Отменена", { exact: true })).toBeVisible();

    const available = page.getByRole("listitem").filter({ hasText: "17:00 · Свободно 1 из 8" });
    await expect(available.getByRole("button")).toBeEnabled();
  } finally {
    await local.stop();
  }
});
