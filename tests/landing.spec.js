import { expect, test } from "@playwright/test";

test("публичная сборка показывает справочное расписание без формы и запросов к API", async ({ page }) => {
  /** @type {string[]} */
  const apiRequests = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.includes("/api/")) apiRequests.push(request.url());
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Детские занятия", exact: true }).click();
  await expect(page.getByText("Понедельник, среда", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Выбрать/ })).toHaveCount(0);
  await expect(page.locator(".booking-dialog")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Панель администратора" })).toHaveCount(0);
  const adminPage = await page.request.get("./admin.html", { headers: { Accept: "application/json" } });
  expect(adminPage.status()).toBe(404);
  expect(apiRequests).toEqual([]);
});

test("справочная страница доступна без JavaScript", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await page.goto("./");
    await expect(page.getByText("Учебный проект для портфолио", { exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await expect(page).toHaveTitle("Альпика — клуб скалолазания в Йошкар-Оле");
    await expect(page.locator("meta[name=description]")).toHaveAttribute(
      "content",
      /скалолазания/,
    );
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      /Свои люди\s*на стене/,
      "Найдите свою трассу",
      "Что нужно для старта",
      "Расписание тренировок",
      "На стене и рядом",
      "Частые вопросы",
      "Клуб «Альпика»",
    ]);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /На стену.*За своим/,
    );
    await expect(page.locator("main img")).toHaveCount(9);
    await expect(
      page.locator('main img[alt=""], main img:not([alt])'),
    ).toHaveCount(0);
    await expect(page.getByRole("link", { name: /684-21-93/ })).toHaveAttribute(
      "href",
      "tel:+79276842193",
    );
    await expect(
      page
        .getByRole("navigation", { name: "Соцсети и карта" })
        .getByRole("link"),
    ).toHaveCount(3);
    await expect(
      page.getByRole("link", { name: "Уточнить во ВКонтакте" }),
    ).toHaveAttribute("href", "https://vk.ru/alpica");
    const [photo] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.headers()["content-type"]?.startsWith("image/jpeg") &&
          response.request().isNavigationRequest(),
      ),
      page
        .getByRole("link", { name: /^Увеличить фото/ })
        .first()
        .click(),
    ]);
    expect(photo.ok()).toBe(true);
  } finally {
    await page.close();
  }
});

test("публичный лендинг даёт поисковикам и соцсетям адрес страницы и доступные ресурсы", async ({ page }) => {
  const portfolio = "https://wishfulol.github.io/alpika-website/";
  await page.goto("./");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", portfolio);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", portfolio);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", await page.title());
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /скалолазания/);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute("content", /Скалолаз/);
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(image).toMatch(/^https:\/\/wishfulol\.github\.io\/alpika-website\//);
  const favicon = await page.locator('link[rel="icon"]').getAttribute("href");
  const imagePath = new URL(image ?? "", portfolio).href.slice(portfolio.length);
  const imageResponse = await page.request.get(imagePath);
  expect(imageResponse.ok()).toBe(true);
  expect(imageResponse.headers()["content-type"]).toMatch(/^image\//);
  const faviconURL = new URL(favicon ?? "", page.url());
  expect(faviconURL.pathname).toBe("/alpika-website/favicon.svg");
  expect((await page.request.get(faviconURL.href)).headers()["content-type"]).toMatch(/^image\/svg\+xml/);
  const sitemap = await page.request.get("sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain(`<loc>${portfolio}</loc>`);
});

test("клавиатура открывает мобильную навигацию и ответы FAQ", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("./");

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "К содержанию" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const menu = page.locator('summary[aria-label="Меню"]');
  await menu.focus();
  await page.keyboard.press("Space");
  const nav = page.getByRole("navigation", { name: "Мобильная навигация" });
  await expect(nav).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(nav.getByRole("link", { name: "О клубе" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();

  await page.keyboard.press("Enter");
  const schedule = nav.getByRole("link", { name: "Расписание" });
  await schedule.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#schedule$/);
  await expect(nav).toBeHidden();
  await expect(page.locator("#schedule")).toBeFocused();

  const question = page.getByText("Можно прийти без опыта?", { exact: true });
  await question.focus();
  await expect(question).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Да. Выберите тренировку для всех", { exact: false }),
  ).toBeVisible();
  await page.keyboard.press("Space");
  await expect(
    page.getByText("Да. Выберите тренировку для всех", { exact: false }),
  ).toBeHidden();
});

test("по адресу проекта загружаются латиница и кириллица обоих шрифтов", async ({ page }) => {
  await page.goto("./");
  const loaded = await page.evaluate(async () => {
    const faces = await Promise.all([
      document.fonts.load('700 18px "Unbounded"', "Альпика"),
      document.fonts.load('700 18px "Unbounded"', "Alpika"),
      document.fonts.load('400 18px "Golos Text"', "Альпика"),
      document.fonts.load('400 18px "Golos Text"', "Alpika"),
    ]);
    return faces.map((group) => group.map((face) => face.status));
  });
  expect(loaded).toEqual([["loaded"], ["loaded"], ["loaded"], ["loaded"]]);
});

test("пять фотографий открываются с клавиатуры и возвращают фокус", async ({
  page,
}) => {
  await page.goto("./");
  const photos = page.getByRole("link", { name: /^Увеличить фото/ });
  await expect(photos).toHaveCount(5);

  const dialog = page.getByRole("dialog", { name: "Фотография" });
  for (const [index, photo] of (await photos.all()).entries()) {
    await photo.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    const image = dialog.getByRole("img");
    await expect(image).toHaveAttribute(
      "src",
      new RegExp(`alpika-gallery-0${index + 2}[^/]*\\.jpg$`),
    );
    await expect(image).toHaveJSProperty("complete", true);
    await expect
      .poll(() =>
        image.evaluate(
          (img) => img instanceof HTMLImageElement && img.naturalWidth,
        ),
      )
      .toBeGreaterThan(0);
    const close = dialog.getByRole("button", { name: "Закрыть фотографию" });
    await expect(close).toBeFocused();
    await page.keyboard.press(index % 2 ? "Enter" : "Escape");
    await expect(dialog).toBeHidden();
    await expect(photo).toBeFocused();
  }
});

test("карточка направления открывает нужное справочное расписание", async ({
  page,
}) => {
  await page.goto("./");
  await page
    .getByRole("link", { name: "Детские занятия — к расписанию" })
    .click();
  await expect(page).toHaveURL(/#schedule$/);
  const children = page.getByRole("button", { name: "Детские занятия" });
  await expect(children).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("17:00", { exact: true })).toBeVisible();
  await expect(page.getByText("18:30", { exact: true })).toBeHidden();

  const everyone = page.getByRole("button", { name: "Тренировки для всех" });
  await everyone.focus();
  await page.keyboard.press("Space");
  await expect(everyone).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("18:30", { exact: true })).toBeVisible();
  await expect(page.getByText("17:00", { exact: true })).toBeHidden();
});

test("галерея переключает пять кадров стрелками и кнопками с остановкой на краях", async ({ page }) => {
  await page.goto("./");
  const thumbnails = page.getByRole("link", { name: /^Увеличить фото/ });
  const first = thumbnails.first();
  await first.click();
  const dialog = page.getByRole("dialog", { name: "Фотография" });
  const previous = dialog.getByRole("button", { name: "Предыдущее фото" });
  const next = dialog.getByRole("button", { name: "Следующее фото" });
  const photo = dialog.getByRole("img");
  await expect(previous).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(photo).toHaveAttribute("src", /alpika-gallery-02\.jpg$/);
  for (const index of [3, 4, 5, 6]) {
    await page.keyboard.press("ArrowRight");
    await expect(photo).toHaveAttribute("src", new RegExp(`alpika-gallery-0${index}\\.jpg$`));
  }
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(photo).toHaveAttribute("src", /alpika-gallery-05\.jpg$/);
  await next.click();
  await expect(photo).toHaveAttribute("src", /alpika-gallery-06\.jpg$/);
  await expect(next).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(first).toBeFocused();
});

for (const width of [280, 320, 390, 768, 940, 941, 1440]) {
  test(`лендинг помещается в экран шириной ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("./");
    await page.evaluate(() => document.fonts.ready);
    for (const image of await page.locator("main img").all()) {
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          image.evaluate(
            (img) => img instanceof HTMLImageElement && img.naturalWidth,
          ),
        )
        .toBeGreaterThan(0);
    }
    await expect(
      page
        .getByRole("link", { name: "Смотреть расписание", exact: true })
        .first(),
    ).toBeVisible();
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(width);
  });
}

test("кнопка расписания видна на первом экране при небольшой высоте", async ({
  page,
}) => {
  await page.goto("./");
  await page.evaluate(() => document.fonts.ready);
  const cta = page
    .getByRole("link", { name: "Смотреть расписание", exact: true })
    .first();
  for (const [width, height] of [
    [568, 320],
    [844, 390],
    [390, 400],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(cta).toBeInViewport({ ratio: 1 });
  }
});

test("блок галереи появляется при прокрутке", async ({ page }) => {
  await page.goto("./");
  const gallery = page.locator("#gallery");
  await gallery.evaluate((section) => {
    section.addEventListener(
      "animationstart",
      () => (section.dataset.animated = "true"),
      { once: true },
    );
    section.scrollIntoView({ behavior: "instant" });
  });
  await expect(gallery).toHaveAttribute("data-animated", "true");
});

test("при уменьшенном движении содержимое видно сразу и фотографии не масштабируются", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  expect(await page.getByRole("heading", { level: 1 }).evaluate((heading) =>
    heading.getAnimations({ subtree: true }).length,
  )).toBe(0);
  const photo = page.getByRole("link", { name: /^Увеличить фото/ }).first();
  await photo.hover();
  await expect(photo.locator("img")).toHaveCSS("scale", "none");
  const gallery = page.locator("#gallery");
  await expect(gallery.getByRole("heading")).toBeInViewport();
  expect(
    await gallery.evaluate(
      (section) => section.getAnimations({ subtree: true }).length,
    ),
  ).toBe(0);
  await photo.click();
  const dialog = page.getByRole("dialog", { name: "Фотография" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /alpika-gallery-03\.jpg$/);
  expect(await dialog.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0);
});
