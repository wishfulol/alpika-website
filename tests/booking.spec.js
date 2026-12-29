import { expect, test } from "@playwright/test";
import { startLocalApp } from "./local-app.js";

test("родитель записывает ребёнка с клавиатуры на узком экране", async ({ page }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  try {
    await page.setViewportSize({ width: 320, height: 650 });
    await page.goto(local.url);
    await page.getByRole("button", { name: "Детские занятия", exact: true }).click();
    const choose = page.getByRole("button", { name: /Выбрать.*28 декабря.*17:00/ });
    await choose.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Запись на тренировку" });
    const participant = dialog.getByLabel("Имя участника");
    await expect(participant).toBeFocused();
    await expect(dialog.getByText(/28 декабря.*17:00/)).toBeVisible();
    await expect(dialog.getByText("Детские занятия", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await participant.fill("Анна Тестова");
    const phone = dialog.getByLabel("Телефон родителя");
    const email = dialog.getByLabel("Электронная почта родителя");
    await dialog.getByRole("button", { name: "Записаться" }).click();
    await expect(phone).toBeFocused();
    await expect(phone).toHaveAccessibleDescription("Укажите телефон.");
    await expect(dialog.getByText("✓", { exact: true })).toBeHidden();
    await expect(participant).toHaveValue("Анна Тестова");
    await phone.fill("+7 (900) 000-00-01");
    await email.fill("parent@example.test");
    await page.keyboard.press("Enter");
    const confirmation = page.getByRole("dialog", { name: "Вы записаны!" });
    await expect(confirmation.getByRole("heading")).toBeFocused();
    await expect(confirmation.getByText("✓", { exact: true })).toBeVisible();
    await expect(confirmation.getByText(/28 декабря.*17:00/)).toBeVisible();
    await expect(confirmation.getByText("Детские занятия", { exact: true })).toBeVisible();
    await confirmation.getByRole("button", { name: "Вернуться к календарю" }).click();
    await expect(choose).toBeFocused();
    await expect(choose.locator("..")).toContainText("Свободно 7 из 8");
  } finally {
    await local.stop();
  }
});

test("после начала тренировки календарь обновляется и контакты остаются в черновике", async ({ page }) => {
  let time = "2026-12-28T15:29:59Z";
  const local = await startLocalApp(() => new Date(time));
  try {
    await page.goto(local.url);
    await page.getByRole("button", { name: /Выбрать.*28 декабря.*18:30/ }).click();
    const dialog = page.getByRole("dialog", { name: "Запись на тренировку" });
    await dialog.getByLabel("Имя участника").fill("Анна Тестова");
    await dialog.getByLabel("Телефон для связи").fill("+7 (900) 000-00-01");
    await dialog.getByLabel("Электронная почта").fill("parent@example.test");
    time = "2026-12-28T15:30:00Z";
    await dialog.getByRole("button", { name: "Записаться" }).click();
    const result = page.getByRole("dialog", { name: "Тренировка недоступна" });
    await expect(result.getByText(/Тренировка уже началась/)).toBeVisible();
    await result.getByRole("button", { name: "Вернуться к календарю" }).click();
    await expect(page.getByRole("button", { name: /Выбрать.*28 декабря.*18:30/ })).toBeDisabled();
    await page.getByRole("button", { name: /Выбрать.*30 декабря.*18:30/ }).click();
    await expect(dialog.getByLabel("Имя участника")).toHaveValue("Анна Тестова");
    await expect(dialog.getByLabel("Телефон для связи")).toHaveValue("+7 (900) 000-00-01");
    await expect(dialog.getByLabel("Электронная почта")).toHaveValue("parent@example.test");
  } finally {
    await local.stop();
  }
});

test("при потере ответа подтверждение появляется только после успешного повторного запроса", async ({ page }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T15:00:00Z"));
  try {
    await page.route("**/api/bookings", async (route) => {
      await route.fetch();
      await route.abort();
    }, { times: 1 });
    await page.goto(local.url);
    const choose = page.getByRole("button", { name: /Выбрать.*28 декабря.*18:30/ });
    await choose.click();
    const dialog = page.getByRole("dialog", { name: "Запись на тренировку" });
    await dialog.getByLabel("Имя участника").fill("Анна Тестова");
    await dialog.getByLabel("Телефон для связи").fill("+7 (900) 000-00-01");
    await dialog.getByLabel("Электронная почта").fill("parent@example.test");
    await dialog.getByRole("button", { name: "Записаться" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Не удалось подтвердить запись");
    await expect(dialog.getByLabel("Имя участника")).toHaveValue("Анна Тестова");
    await dialog.getByRole("button", { name: "Записаться" }).click();
    const confirmation = page.getByRole("dialog", { name: "Вы записаны!" });
    await confirmation.getByRole("button", { name: "Вернуться к календарю" }).click();
    await expect(choose.locator("..")).toContainText("Свободно 7 из 8");
  } finally {
    await local.stop();
  }
});
