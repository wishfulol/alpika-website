import express from "express";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { validateBookingFields } from "../booking-fields.js";
import { annualHolidays, capacity, weeklySchedule } from "./calendar-settings.js";
import { createAdmin } from "./admin.js";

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

/** @param {string} date @param {string} time @param {string} group */
function trainingId(date, time, group) {
  return `${date}T${time}-${group}`;
}

/** @param {import("express").Response} response @param {string} id */
function confirmBooking(response, id) {
  const [date, slot] = id.split("T");
  const [time, group] = slot.split("-");
  response.status(201).json({ status: "confirmed", training: { id, date, time, group } });
}

/** @param {{databasePath: string, now?: () => Date}} options */
export function createApp({ databasePath, now = () => new Date() }) {
  const database = new DatabaseSync(databasePath);
  database.exec("PRAGMA busy_timeout = 5000");
  try {
    database.exec("BEGIN IMMEDIATE");
    database.exec(`
      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY,
        training_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
        participant TEXT,
        phone TEXT,
        email TEXT,
        created_at TEXT,
        attempt_id TEXT
      ) STRICT;
      CREATE INDEX IF NOT EXISTS bookings_confirmed_by_training
        ON bookings (training_id) WHERE status = 'confirmed';
    `);
    // Сохраняем записи старого календаря, в котором контакты ещё не хранились.
    const columns = new Set(database.prepare("PRAGMA table_info(bookings)").all().map(({ name }) => name));
    for (const column of ["participant", "phone", "email", "created_at", "attempt_id"]) {
      if (!columns.has(column)) database.exec(`ALTER TABLE bookings ADD COLUMN ${column} TEXT`);
    }
    database.exec("CREATE UNIQUE INDEX IF NOT EXISTS bookings_by_attempt ON bookings (attempt_id)");
    database.exec("COMMIT");
  } catch (error) {
    database.close();
    throw error;
  }
  // Идентификаторы начинаются с ISO-даты тренировки, поэтому диапазон
  // идентификаторов включает записи только за эти календарные дни.
  const countBookings = database.prepare(`
    SELECT training_id, COUNT(*) AS occupied
    FROM bookings
    WHERE status = 'confirmed' AND training_id >= ? AND training_id < ?
    GROUP BY training_id
  `);

  /** @param {Date} currentTime */
  function getCalendar(currentTime) {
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
          const id = trainingId(date, start, group);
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
    return {
      from,
      through: dates[13].date,
      capacity,
      weeklySchedule,
      trainings,
    };
  }

  const insertBooking = database.prepare(`
    INSERT INTO bookings (training_id, status, participant, phone, email, created_at, attempt_id)
    VALUES (?, 'confirmed', ?, ?, ?, ?, ?)
  `);
  const findAttempt = database.prepare(`
    SELECT training_id, status, participant, phone, email FROM bookings WHERE attempt_id = ?
  `);

  const app = express();
  const admin = createAdmin(database, now);
  app.use("/api", (_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });
  app.get("/api/calendar", (_request, response) => {
    try {
      response.json(getCalendar(now()));
    } catch {
      console.error("Не удалось загрузить календарь.");
      response.status(500).json({ message: "Не удалось загрузить календарь." });
    }
  });

  const bookingFailure = "Не удалось подтвердить запись. Попробуйте ещё раз.";
  /** @type {import("express").ErrorRequestHandler} */
  const rejectInvalidBody = (error, _request, response, _next) => {
    if (error.status === 413) {
      response.status(413).json({ message: "Данные формы превышают допустимый размер." });
    } else {
      response.status(400).json({ message: "Не удалось прочитать данные формы." });
    }
  };
  /** @type {import("express").RequestHandler} */
  const createBooking = (request, response) => {
    const input = request.body ?? {};
    const { values, errors } = validateBookingFields(input);
    if (Object.keys(errors).length) {
      response.status(422).json({ errors });
      return;
    }
    const attemptId = request.get("Idempotency-Key") ?? null;
    if (attemptId !== null && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(attemptId)) {
      response.status(400).json({ message: "Не удалось прочитать данные формы." });
      return;
    }

    try {
      // Блокировка записи берётся до подсчёта мест, включая другие подключения SQLite.
      database.exec("BEGIN IMMEDIATE");
      try {
        const { participant, phone, email } = values;
        const previous = attemptId === null ? undefined : findAttempt.get(attemptId);
        if (previous) {
          database.exec("COMMIT");
          if (previous.status === "confirmed" && previous.training_id === input.trainingId &&
              previous.participant === participant && previous.phone === phone && previous.email === email) {
            confirmBooking(response, String(previous.training_id));
          } else {
            response.status(400).json({ message: "Не удалось подтвердить эту отправку." });
          }
          return;
        }

        const currentTime = now();
        const training = getCalendar(currentTime).trainings.find(({ id }) => id === input.trainingId);
        const unavailable = !training ? "Этой тренировки больше нет в календаре."
          : training.started ? "Тренировка уже началась."
          : training.freeSeats === 0 ? "На эту тренировку больше нет мест."
          : "";

        if (!training || unavailable) {
          database.exec("ROLLBACK");
          response.status(409).json({ message: `${unavailable} Выберите другую тренировку.` });
          return;
        }

        const { id } = training;
        insertBooking.run(id, participant, phone, email, currentTime.toISOString(), attemptId);
        database.exec("COMMIT");
        confirmBooking(response, id);
      } catch (error) {
        if (database.isTransaction) database.exec("ROLLBACK");
        throw error;
      }
    } catch {
      console.error("Не удалось сохранить запись.");
      response.status(500).json({ message: bookingFailure });
    }
  };
  app.post("/api/bookings", express.json({ limit: "8kb" }), createBooking, rejectInvalidBody);
  app.use("/api/admin", admin.api);
  app.get(["/admin", "/admin/login", "/admin/register", "/admin.html"], admin.page);
  app.use(express.static(fileURLToPath(new URL("../dist-local/", import.meta.url))));
  return { app, close: () => database.close() };
}
