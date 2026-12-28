import express from "express";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { annualHolidays, capacity, weeklySchedule } from "./calendar-settings.js";

const localDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Moscow",
  dateStyle: "short",
});
const localTime = new Intl.DateTimeFormat("ru", {
  timeZone: "Europe/Moscow",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** @param {{databasePath: string, now?: () => Date}} options */
export function createApp({ databasePath, now = () => new Date() }) {
  const database = new DatabaseSync(databasePath);
  database.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY,
      training_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled'))
    ) STRICT;
    CREATE INDEX IF NOT EXISTS bookings_confirmed_by_training
      ON bookings (training_id) WHERE status = 'confirmed';
  `);
  // Идентификаторы начинаются с ISO-даты тренировки, поэтому диапазон
  // идентификаторов включает записи только за эти календарные дни.
  const countBookings = database.prepare(`
    SELECT training_id, COUNT(*) AS occupied
    FROM bookings
    WHERE status = 'confirmed' AND training_id >= ? AND training_id < ?
    GROUP BY training_id
  `);

  const app = express();
  app.get("/api/calendar", (_request, response) => {
    response.set("Cache-Control", "no-store");
    try {
      const currentTime = now();
      const from = localDate.format(currentTime);
      const time = localTime.format(currentTime);

      // UTC используется как шкала календарных дат после определения
      // текущей даты Йошкар-Олы, независимо от часового пояса компьютера.
      const day = new Date(`${from}T00:00:00Z`);
      const dates = Array.from({ length: 14 }, () => {
        const date = day.toISOString().slice(0, 10);
        const weekday = day.getUTCDay();
        day.setUTCDate(day.getUTCDate() + 1);
        return { date, weekday };
      });
      const endExclusive = day.toISOString().slice(0, 10);
      const occupied = new Map(
        countBookings.all(from, endExclusive).map((row) => [
          String(row.training_id),
          Number(row.occupied),
        ]),
      );
      const trainings = dates.flatMap(({ date, weekday }) => {
        if (annualHolidays.has(date.slice(5))) return [];
        return weeklySchedule
          .filter((slot) => slot.weekday === weekday)
          .map(({ time: start, group }) => {
            const id = `${date}T${start}-${group}`;
            return {
              id,
              date,
              time: start,
              group,
              started: date === from && start <= time,
              freeSeats: Math.max(0, capacity - (occupied.get(id) ?? 0)),
            };
          });
      });
      response.json({
        from,
        through: dates[13].date,
        capacity,
        weeklySchedule,
        trainings,
      });
    } catch (error) {
      console.error("Не удалось загрузить календарь", error);
      response.status(500).json({ message: "Не удалось загрузить календарь." });
    }
  });
  app.use(express.static(fileURLToPath(new URL("../dist-local/", import.meta.url))));
  return { app, close: () => database.close() };
}
