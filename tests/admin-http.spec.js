import { expect, test } from "@playwright/test";
import { startLocalApp } from "./local-app.js";

const admin = {
  email: "Admin@example.test",
  phone: "+7 (900) 000-00-05",
  password: "учебный пароль администратора",
};

test("одновременная регистрация создаёт одну учётную запись, повторная закрыта после перезапуска", async ({
  request,
}) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  /** @param {Partial<typeof admin>} data */
  const register = (data) => request.post(`${local.url}/api/admin/register`, {
    headers: { Origin: local.url },
    data,
  });
  try {
    expect((await register({ ...admin, phone: "abc" })).status()).toBe(422);
    const accounts = [admin, { ...admin, email: "other@example.test", phone: "+79000000006" }];
    const responses = await Promise.all(accounts.map(register));
    const statuses = responses.map((response) => response.status());
    expect([...statuses].sort()).toEqual([201, 409]);
    expect((await register(admin)).status()).toBe(409);

    await local.restart();
    expect((await register(admin)).status()).toBe(409);
    for (const [index, account] of accounts.entries()) {
      const login = await request.post(`${local.url}/api/admin/login`, {
        headers: { Origin: local.url },
        data: { identifier: account.email, password: account.password },
      });
      expect(login.status()).toBe(statuses[index] === 201 ? 204 : 401);
    }
  } finally {
    await local.stop();
  }
});

test("оба идентификатора дают доступ к учебным записям, просроченная cookie отклоняется", async ({
  request,
}) => {
  let time = new Date("2026-12-28T13:00:00Z");
  const local = await startLocalApp(() => time);
  const trainingId = "2026-12-28T17:00-kids";
  const booking = {
    trainingId,
    participant: "Анна Тестова",
    email: "participant@example.test",
    phone: "+7 (900) 000-00-01",
  };
  try {
    const saved = await request.post(`${local.url}/api/bookings`, { data: booking });
    expect(saved.status()).toBe(201);
    expect(await saved.text()).not.toContain(booking.email);
    await request.post(`${local.url}/api/admin/register`, { headers: { Origin: local.url }, data: admin });
    await local.restart();

    const bookings = `${local.url}/api/admin/bookings`;
    const denied = await request.get(bookings);
    expect(denied.status()).toBe(401);
    expect(await denied.text()).not.toContain(booking.email);
    const login = (/** @type {string} */ identifier, password = admin.password) =>
      request.post(`${local.url}/api/admin/login`, {
        headers: { Origin: local.url }, data: { identifier, password },
      });
    const wrongPassword = await login(admin.email, "неверный пароль");
    const wrongIdentifier = await login("unknown@example.test");
    expect(wrongPassword.status()).toBe(401);
    expect(wrongIdentifier.status()).toBe(401);
    expect(await wrongPassword.json()).toEqual(await wrongIdentifier.json());

    expect((await login("ADMIN@example.test")).status()).toBe(204);
    expect(await (await request.get(bookings)).json()).toEqual({ bookings: [{
      id: expect.any(Number),
      canCancel: true,
      participant: booking.participant,
      email: booking.email,
      phone: booking.phone,
      training: { id: trainingId, date: "2026-12-28", time: "17:00", group: "kids" },
      status: "confirmed",
    }] });
    const byPhone = await login("8 900 000-00-05");
    expect(byPhone.status()).toBe(204);
    const cookie = byPhone.headers()["set-cookie"];
    expect(cookie).toMatch(/; HttpOnly; SameSite=Strict$/);
    expect((await request.get(bookings)).headers()["cache-control"]).toBe("no-store");

    time = new Date(time.getTime() + 8 * 60 * 60 * 1000);
    const expired = await request.get(bookings, { headers: { Cookie: cookie.split(";")[0] } });
    expect(expired.status()).toBe(401);
    expect(await expired.text()).not.toContain(booking.email);
  } finally {
    await local.stop();
  }
});

test("выход требует локальный Origin и отзывает даже сохранённую копию cookie", async ({ request }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  try {
    const headers = { Origin: local.url };
    await request.post(`${local.url}/api/admin/register`, { headers, data: admin });
    const login = await request.post(`${local.url}/api/admin/login`, {
      headers, data: { identifier: admin.email, password: admin.password },
    });
    expect(login.status()).toBe(204);
    const Cookie = login.headers()["set-cookie"].split(";")[0];
    const logout = `${local.url}/api/admin/logout`;
    const bookings = `${local.url}/api/admin/bookings`;
    for (const Origin of [undefined, "http://localhost:1234", "https://other.example.test"]) {
      expect((await request.post(logout, { headers: Origin ? { Cookie, Origin } : { Cookie } })).status()).toBe(403);
    }
    expect((await request.get(bookings)).status()).toBe(200);
    expect((await request.post(logout, { headers })).status()).toBe(204);
    expect((await request.get(bookings, { headers: { Cookie } })).status()).toBe(401);
    expect((await request.post(logout, { headers: { ...headers, Cookie } })).status()).toBe(401);
  } finally {
    await local.stop();
  }
});
