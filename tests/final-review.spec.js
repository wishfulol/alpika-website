import { expect, test } from "@playwright/test";
import { startLocalApp } from "./local-app.js";

test("учебная запись переживает перезапуск, а её место после отмены занимает другой участник", async ({ page }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  const password = "учебный пароль администратора";
  try {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto(`${local.url}/admin`);
    await expect(page).toHaveURL(`${local.url}/admin/register`);
    await page.getByLabel("Электронная почта").fill("admin@example.test");
    await page.getByLabel("Телефон", { exact: true }).fill("+79000000005");
    await page.getByLabel("Пароль", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Создать учётную запись" }).click();
    await expect(page).toHaveURL(`${local.url}/admin/login`);

    const book = async (/** @type {string} */ name, /** @type {string} */ email) => {
      await page.goto(local.url);
      await page.getByRole("button", { name: "Детские занятия", exact: true }).click();
      const choose = page.getByRole("button", { name: /Выбрать.*28 декабря.*17:00/ });
      const training = page.getByRole("listitem").filter({ has: choose });
      await expect(training).toContainText("Свободно 8 из 8");
      await choose.click();
      const dialog = page.getByRole("dialog", { name: "Запись на тренировку" });
      await dialog.getByLabel("Имя участника").fill(name);
      await dialog.getByLabel("Телефон родителя").fill("+79000000001");
      await dialog.getByLabel("Электронная почта родителя").fill(email);
      await dialog.getByRole("button", { name: "Записаться" }).click();
      const confirmation = page.getByRole("dialog", { name: "Вы записаны!" });
      await expect(confirmation.getByText(/28 декабря.*17:00/)).toBeVisible();
      await confirmation.getByRole("button", { name: "Вернуться к календарю" }).click();
      await expect(training).toContainText("Свободно 7 из 8");
    };

    await book("Анна Тестова", "anna@example.test");
    await local.restart();
    await page.goto(`${local.url}/admin`);
    await expect(page).toHaveURL(`${local.url}/admin/login`);
    await page.getByLabel("Электронная почта или телефон").fill("admin@example.test");
    await page.getByLabel("Пароль").fill(password);
    await page.getByRole("button", { name: "Войти" }).click();

    const saved = page.getByRole("listitem").filter({ hasText: "Анна Тестова" });
    await expect(saved.getByText("Подтверждена", { exact: true })).toBeVisible();
    await saved.getByRole("button", { name: "Отменить запись" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Отменить запись" }).click();
    await expect(saved.getByText("Отменена", { exact: true })).toBeVisible();
    await book("Борис Тестов", "boris@example.test");

    await page.goto(`${local.url}/admin`);
    await expect(saved.getByText("Отменена", { exact: true })).toBeVisible();
    const replacement = page.getByRole("listitem").filter({ hasText: "Борис Тестов" });
    await expect(replacement.getByText("Подтверждена", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Выйти" }).click();
    await expect(page).toHaveURL(`${local.url}/admin/login`);
    await page.goto(`${local.url}/admin`);
    await expect(page).toHaveURL(`${local.url}/admin/login`);
  } finally {
    await local.stop();
  }
});

for (const width of [390, 768, 1440]) {
  test(`обе версии работают без горизонтальной прокрутки и ошибок при ширине ${width}px`, async ({ page, baseURL }) => {
    const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
    /** @type {string[]} */
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    try {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const { url, hasCalendar } of [
        { url: baseURL ?? "", hasCalendar: false },
        { url: local.url, hasCalendar: true },
      ]) {
        await page.goto(url);
        await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
        await page.keyboard.press("Tab");
        const skip = page.getByRole("link", { name: "К содержанию" });
        await expect(skip).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page.getByRole("main")).toBeFocused();
        const kids = page.getByRole("button", { name: "Детские занятия", exact: true });
        await kids.focus();
        await page.keyboard.press("Enter");
        await expect(kids).toHaveAttribute("aria-pressed", "true");
        if (hasCalendar) {
          const choose = page.getByRole("button", { name: /Выбра(?:ть|но).*28 декабря.*17:00/ });
          await choose.focus();
          await page.keyboard.press("Enter");
          const dialog = page.getByRole("dialog", { name: "Запись на тренировку" });
          await expect(dialog.getByLabel("Имя участника")).toBeFocused();
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
          await page.keyboard.press("Escape");
          await expect(choose).toBeFocused();
        } else {
          await expect(page.getByText("Понедельник, среда", { exact: true })).toBeVisible();
          await expect(page.getByRole("button", { name: /^Выбрать/ })).toHaveCount(0);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
      expect(errors).toEqual([]);
    } finally {
      await local.stop();
    }
  });
}
