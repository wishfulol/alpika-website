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

      await page.getByRole("button", { name: "Выйти" }).click();
      await expect(page).toHaveURL(`${local.url}/admin/login`);
      await page.goto(`${local.url}/admin/register`);
      await expect(page).toHaveURL(`${local.url}/admin/login`);
    } finally {
      await local.stop();
    }
  });
}
