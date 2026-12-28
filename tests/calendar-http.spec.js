import { expect, test } from "@playwright/test";
import { startLocalApp } from "./local-app.js";

test("календарь записей обеих групп охватывает 14 дней по времени Йошкар-Олы", async ({
  request,
}) => {
  let time = "2026-12-27T20:59:59Z";
  const local = await startLocalApp(() => new Date(time));
  try {
    const before = await request.get(`${local.url}/api/calendar`);
    expect(await before.json()).toMatchObject({
      from: "2026-12-27",
      through: "2027-01-09",
    });

    time = "2026-12-27T21:00:00Z";
    const response = await request.get(`${local.url}/api/calendar`);
    expect(response.ok()).toBe(true);
    expect(response.headers()["cache-control"]).toContain("no-store");
    const { from, through, capacity, trainings } = await response.json();
    expect({ from, through, capacity }).toEqual({
      from: "2026-12-28",
      through: "2027-01-10",
      capacity: 8,
    });
    expect(trainings).toEqual([
      expectedTraining("2026-12-28", "17:00", "kids"),
      expectedTraining("2026-12-28", "18:30", "all"),
      expectedTraining("2026-12-30", "17:00", "kids"),
      expectedTraining("2026-12-30", "18:30", "all"),
      expectedTraining("2027-01-04", "17:00", "kids"),
      expectedTraining("2027-01-04", "18:30", "all"),
      expectedTraining("2027-01-06", "17:00", "kids"),
      expectedTraining("2027-01-06", "18:30", "all"),
      expectedTraining("2027-01-08", "18:30", "all"),
      expectedTraining("2027-01-10", "11:30", "all"),
    ]);
  } finally {
    await local.stop();
  }
});

test("выбор тренировки недоступен с момента её начала", async ({ request }) => {
  let time = "2026-12-28T13:59:59Z";
  const local = await startLocalApp(() => new Date(time));
  try {
    const before = await request.get(`${local.url}/api/calendar`);
    expect((await before.json()).trainings[0]).toMatchObject({
      id: "2026-12-28T17:00-kids",
      started: false,
    });
    time = "2026-12-28T14:00:00Z";
    const atStart = await request.get(`${local.url}/api/calendar`);
    expect((await atStart.json()).trainings.slice(0, 2)).toMatchObject([
      { id: "2026-12-28T17:00-kids", started: true },
      { id: "2026-12-28T18:30-all", started: false },
    ]);
  } finally {
    await local.stop();
  }
});

for (const date of ["2023-12-30", "2024-12-30", "2025-12-30"]) {
  test(`ежегодные выходные пропускаются в календаре с ${date}`, async ({
    request,
  }) => {
    const local = await startLocalApp(() => new Date(`${date}T09:00:00Z`));
    try {
      const response = await request.get(`${local.url}/api/calendar`);
      expect(response.ok()).toBe(true);
      /** @type {{trainings: {date: string}[]}} */
      const { trainings } = await response.json();
      expect(trainings.length).toBeGreaterThan(0);
      expect(trainings.map((training) => training.date.slice(5))).not.toEqual(
        expect.arrayContaining([expect.stringMatching(/^(12-31|01-0[1-3])$/)]),
      );
    } finally {
      await local.stop();
    }
  });
}

/** @param {string} date @param {string} time @param {string} group */
function expectedTraining(date, time, group) {
  return {
    id: `${date}T${time}-${group}`,
    date,
    time,
    group,
    started: false,
    freeSeats: 8,
  };
}
