import { expect, test } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { startLocalApp } from "./local-app.js";

const trainingId = "2026-12-28T17:00-kids";
const booking = {
  trainingId,
  participant: "Анна Тестова",
  phone: "+7 (900) 000-00-01",
  email: "parent@example.test",
};

test("запись подтверждается с данными тренировки и занимает место после перезапуска", async ({
  request,
}) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  try {
    const response = await request.post(`${local.url}/api/bookings`, {
      data: { ...booking, date: "2000-01-01", time: "00:00", group: "all" },
    });
    expect(response.status()).toBe(201);
    expect(await response.json()).toEqual({
      status: "confirmed",
      training: { id: trainingId, date: "2026-12-28", time: "17:00", group: "kids" },
    });
    await local.restart();
    const calendar = await request.get(`${local.url}/api/calendar`);
    expect(await calendar.json()).toMatchObject({
      trainings: expect.arrayContaining([expect.objectContaining({ id: trainingId, freeSeats: 7 })]),
    });
  } finally {
    await local.stop();
  }
});

test("неверные и пропущенные контакты получают адресные ошибки", async ({ request }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  try {
    for (const [field, invalid] of [
      ["participant", "Анна123"], ["phone", "abc"], ["email", "parent@"],
      ["participant", "А".repeat(101)], ["phone", " ".repeat(33) + "0"],
      ["email", "a".repeat(254) + "@example.test"],
    ]) {
      for (const value of [undefined, invalid]) {
        const response = await request.post(`${local.url}/api/bookings`, {
          data: { ...booking, [field]: value },
        });
        expect(response.status()).toBe(422);
        expect(await response.json()).toEqual({ errors: { [field]: expect.any(String) } });
      }
    }
    const malformed = await request.post(`${local.url}/api/bookings`, {
      headers: { "Content-Type": "application/json" },
      data: '{"email":"parent@example.test"',
    });
    expect(malformed.status()).toBe(400);
    expect(await malformed.text()).not.toContain(booking.email);
    const calendar = await request.get(`${local.url}/api/calendar`);
    expect((await calendar.json()).trainings[0]).toMatchObject({ freeSeats: 8 });
  } finally {
    await local.stop();
  }
});

test("начавшаяся тренировка и занятие вне календаря недоступны", async ({ request }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T14:00:00Z"));
  try {
    for (const [id, message] of [
      [trainingId, "Тренировка уже началась"],
      ["2027-01-01T18:30-all", "Этой тренировки больше нет"],
      ["2027-01-11T17:00-kids", "Этой тренировки больше нет"],
      ["2026-12-30T17:00-all", "Этой тренировки больше нет"],
    ]) {
      const response = await request.post(`${local.url}/api/bookings`, {
        data: { ...booking, trainingId: id },
      });
      expect(response.status()).toBe(409);
      expect((await response.json()).message).toContain(message);
    }
    const calendar = await request.get(`${local.url}/api/calendar`);
    expect((await calendar.json()).trainings[0]).toMatchObject({ freeSeats: 8 });
  } finally {
    await local.stop();
  }
});

test("из двух одновременных заявок на восьмое место подтверждается ровно одна", async ({ request }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  try {
    /** @param {number} number */
    const submit = (number) => request.post(`${local.url}/api/bookings`, {
      data: { ...booking, email: `parent${number}@example.test` },
    });
    for (let seat = 1; seat <= 7; seat++) {
      expect((await submit(seat)).status()).toBe(201);
    }
    const responses = await Promise.all([submit(8), submit(9)]);
    expect(responses.map((response) => response.status()).sort()).toEqual([201, 409]);
    const refusal = await submit(10);
    expect(refusal.status()).toBe(409);
    expect((await refusal.json()).message).toContain("больше нет мест");
    const calendar = await request.get(`${local.url}/api/calendar`);
    expect((await calendar.json()).trainings[0]).toMatchObject({ freeSeats: 0 });
  } finally {
    await local.stop();
  }
});

test("сбой SQLite после вставки откатывает запись и возвращает общую ошибку", async ({ request }) => {
  const local = await startLocalApp(() => new Date("2026-12-28T13:00:00Z"));
  const database = new DatabaseSync(local.databasePath);
  try {
    database.exec(`
      CREATE TRIGGER simulate_storage_error AFTER INSERT ON bookings
      BEGIN SELECT RAISE(FAIL, 'test database diagnostic'); END;
    `);
    const response = await request.post(`${local.url}/api/bookings`, { data: booking });
    expect(response.status()).toBe(500);
    expect(await response.json()).toEqual({ message: "Не удалось подтвердить запись. Попробуйте ещё раз." });
    const calendar = await request.get(`${local.url}/api/calendar`);
    expect((await calendar.json()).trainings[0]).toMatchObject({ freeSeats: 8 });

    database.exec("DROP TRIGGER simulate_storage_error");
    const retry = await request.post(`${local.url}/api/bookings`, { data: booking });
    expect(retry.status()).toBe(201);
  } finally {
    database.close();
    await local.stop();
  }
});
