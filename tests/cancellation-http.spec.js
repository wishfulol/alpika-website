import { expect, test as base } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { startLocalApp } from "./local-app.js";

const admin = {
  email: "admin@example.test",
  phone: "+79000000005",
  password: "учебный пароль администратора",
};
const booking = {
  trainingId: "2026-12-28T17:00-kids",
  participant: "Анна Тестова",
  phone: "+79000000001",
  email: "parent@example.test",
};

/** @typedef {import("@playwright/test").APIResponse} APIResponse */
/**
 * @typedef {{
 *   local: Awaited<ReturnType<typeof startLocalApp>>,
 *   submit: (data?: typeof booking) => Promise<APIResponse>,
 *   list: () => Promise<Array<{ id: number, status: string, canCancel: boolean }>>,
 *   freeSeats: () => Promise<number>,
 *   login: () => Promise<APIResponse>,
 *   cancel: (id: number | string, headers?: Record<string, string>) => Promise<APIResponse>,
 *   setTime: (value: Date) => void,
 * }} Scenario
 */

/** @type {import("@playwright/test").TestFixture<Scenario, import("@playwright/test").PlaywrightTestArgs>} */
const scenario = async ({ request }, use) => {
  let time = new Date("2026-12-28T13:00:00Z");
  const local = await startLocalApp(() => time);
  try {
    /** @param {string} path */
    const url = (path) => local.url + path;
    const submit = (data = booking) => request.post(url("/api/bookings"), { data });
    const list = async () => {
      const response = await request.get(url("/api/admin/bookings"));
      expect(response.status()).toBe(200);
      return (await response.json()).bookings;
    };
    const freeSeats = async () => {
      const response = await request.get(url("/api/calendar"));
      expect(response.status()).toBe(200);
      /** @type {{ trainings: Array<{ id: string, freeSeats: number }> }} */
      const { trainings } = await response.json();
      const training = trainings.find(({ id }) => id === booking.trainingId);
      if (!training) throw new Error("Тренировка отсутствует в календаре");
      return training.freeSeats;
    };
    const login = async () => {
      const response = await request.post(url("/api/admin/login"), {
        headers: { Origin: local.url },
        data: { identifier: admin.email, password: admin.password },
      });
      expect(response.status()).toBe(204);
      return response;
    };
    /** @param {number | string} id @param {Record<string, string>} headers */
    const cancel = (id, headers = { Origin: local.url }) =>
      request.post(url(`/api/admin/bookings/${id}/cancel`), { headers });
    /** @param {Date} value */
    const setTime = (value) => { time = value; };

    expect((await request.post(url("/api/admin/register"), {
      headers: { Origin: local.url }, data: admin,
    })).status()).toBe(201);
    expect((await submit()).status()).toBe(201);
    await login();
    await use({ local, submit, list, freeSeats, login, cancel, setTime });
  } finally {
    await local.stop();
  }
};

/** @type {import("@playwright/test").TestType<import("@playwright/test").PlaywrightTestArgs & import("@playwright/test").PlaywrightTestOptions & { scenario: Scenario }, import("@playwright/test").PlaywrightWorkerArgs & import("@playwright/test").PlaywrightWorkerOptions>} */
const test = base.extend({ scenario });

test("отменённая учебная запись сохраняется, а её место сразу занимает другой посетитель", async ({ scenario }) => {
  const { local, submit, list, freeSeats, login, cancel } = scenario;
  const [original] = await list();
  for (let seat = 2; seat <= 8; seat++) {
    expect((await submit({ ...booking, email: `parent${seat}@example.test` })).status()).toBe(201);
  }
  const replacement = { ...booking, participant: "Борис Тестов", email: "other@example.test" };
  expect(await freeSeats()).toBe(0);
  expect((await submit(replacement)).status()).toBe(409);

  expect((await cancel(original.id)).status()).toBe(204);
  expect(await freeSeats()).toBe(1);
  expect((await submit(replacement)).status()).toBe(201);
  expect(await freeSeats()).toBe(0);

  await local.restart();
  await login();
  expect(await list()).toEqual(expect.arrayContaining([
    { ...original, status: "cancelled", canCancel: false },
    expect.objectContaining({ participant: replacement.participant, status: "confirmed" }),
  ]));
});

test("из двух одновременных отмен одной учебной записи проходит только одна", async ({ scenario }) => {
  const { cancel, list, freeSeats } = scenario;
  const [original] = await list();
  const responses = await Promise.all([cancel(original.id), cancel(original.id)]);
  expect(responses.map((response) => response.status()).sort()).toEqual([204, 409]);
  const rejected = responses.find((response) => response.status() === 409);
  expect(await rejected?.json()).toEqual({ message: "Запись уже отменена." });
  expect(await freeSeats()).toBe(8);
});

test("отмена недоступна с минуты начала тренировки и в следующие дни", async ({ scenario }) => {
  const { cancel, list, freeSeats, login, setTime } = scenario;
  const [original] = await list();
  for (const time of ["2026-12-28T14:00:00Z", "2026-12-29T04:00:00Z"]) {
    setTime(new Date(time));
    await login();
    const response = await cancel(original.id);
    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({ message: "Тренировка уже началась." });
    expect(await list()).toEqual([{ ...original, status: "confirmed", canCancel: false }]);
  }
  setTime(new Date("2026-12-28T14:00:00Z"));
  expect(await freeSeats()).toBe(7);
});

test("неверный идентификатор отмены получает понятную ошибку, учебная запись остаётся подтверждённой", async ({ scenario }) => {
  const { cancel, list, freeSeats } = scenario;
  const [original] = await list();
  for (const id of ["1.0", "99999999999999999", "abc"]) {
    const invalid = await cancel(id);
    expect(invalid.status()).toBe(400);
    expect(await invalid.json()).toEqual({ message: "Некорректный номер записи." });
  }
  const missing = await cancel(original.id + 1);
  expect(missing.status()).toBe(404);
  expect(await missing.json()).toEqual({ message: "Запись не найдена." });
  expect(await list()).toEqual([original]);
  expect(await freeSeats()).toBe(7);
});

test("отмена требует свой Origin и действующую сессию", async ({ request, scenario }) => {
  const { local, cancel, list, login, freeSeats, setTime } = scenario;
  const [original] = await list();
  for (const Origin of [undefined, "https://other.example.test"]) {
    const refused = await cancel(original.id, Origin ? { Origin } : {});
    expect(refused.status()).toBe(403);
    expect(await refused.text()).not.toContain(booking.email);
  }

  const origin = { Origin: local.url };
  expect((await request.post(`${local.url}/api/admin/logout`, { headers: origin })).status()).toBe(204);
  const anonymous = await cancel(original.id);
  expect(anonymous.status()).toBe(401);
  expect(await anonymous.text()).not.toContain(booking.email);

  const session = await login();
  const Cookie = session.headers()["set-cookie"].split(";")[0];
  setTime(new Date("2026-12-28T21:00:00Z"));
  const expired = await cancel(original.id, { ...origin, Cookie });
  expect(expired.status()).toBe(401);
  expect(await expired.text()).not.toContain(booking.email);

  setTime(new Date("2026-12-28T13:00:00Z"));
  await login();
  expect(await list()).toEqual([original]);
  expect(await freeSeats()).toBe(7);
});

test("блокировка SQLite оставляет учебную запись подтверждённой и позволяет повторить отмену", async ({ scenario }) => {
  const { local, cancel, list, freeSeats } = scenario;
  const [original] = await list();
  const database = new DatabaseSync(local.databasePath);
  try {
    database.exec("BEGIN IMMEDIATE");
    const failed = await cancel(original.id);
    expect(failed.status()).toBe(500);
    expect(await failed.json()).toEqual({ message: "Не удалось выполнить операцию. Попробуйте ещё раз." });
    expect(await list()).toEqual([original]);
    expect(await freeSeats()).toBe(7);
  } finally {
    database.close();
  }
  expect((await cancel(original.id)).status()).toBe(204);
});
