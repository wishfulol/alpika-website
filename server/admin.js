import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import { phoneError, validateContactFields } from "../booking-fields.js";
import { readTrainingId } from "./training-id.js";
import { isUpcomingTraining, trainingClock } from "./training-time.js";
import { readJsonBody } from "./json-body.js";

const passwordOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const adminHtml = fileURLToPath(new URL("../dist-local/admin.html", import.meta.url));

/**
 * @param {unknown} status
 * @param {ReturnType<typeof readTrainingId>} training
 * @param {ReturnType<typeof trainingClock>} clock
 */
function cancellationRefusal(status, training, clock) {
  if (status !== "confirmed") return "Запись уже отменена.";
  if (!training.date) return "Эту запись невозможно отменить.";
  if (!isUpcomingTraining(training, clock)) return "Тренировка уже началась.";
  return "";
}

/** @param {string} password @param {Uint8Array} salt */
function hashPassword(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, passwordOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

/** @param {string} phone */
function normalizePhone(phone) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && !phone.startsWith("+")) return `7${digits}`;
  return /^8\d{10}$/.test(digits) && !phone.startsWith("+") ? `7${digits.slice(1)}` : digits;
}

/** @param {import("node:sqlite").DatabaseSync} database @param {() => Date} now */
export function createAdmin(database, now) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS administrator (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      salt BLOB NOT NULL,
      password_hash BLOB NOT NULL
    ) STRICT
  `);
  const findAdmin = database.prepare("SELECT email, phone, salt, password_hash FROM administrator WHERE id = 1");
  const insertAdmin = database.prepare(`
    INSERT INTO administrator (id, email, phone, salt, password_hash)
    VALUES (1, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING
  `);
  const listBookings = database.prepare(`
    SELECT id, training_id AS trainingId, participant, phone, email, status FROM bookings
    ORDER BY training_id DESC, id DESC
  `);
  const markBookingCancelled = database.prepare(`
    UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ?
  `);
  const findBooking = database.prepare("SELECT training_id, status FROM bookings WHERE id = ?");

  /** @param {number} id */
  function cancelBooking(id) {
    // Проверяем время и состояние после получения блокировки на запись.
    database.exec("BEGIN IMMEDIATE");
    try {
      const booking = findBooking.get(id);
      if (!booking) return { status: 404, message: "Запись не найдена." };
      const currentTime = now();
      const training = readTrainingId(String(booking.training_id));
      const message = cancellationRefusal(booking.status, training, trainingClock(currentTime));
      if (message) return { status: 409, message };
      markBookingCancelled.run(currentTime.toISOString(), id);
      database.exec("COMMIT");
    } finally {
      if (database.isTransaction) database.exec("ROLLBACK");
    }
  }
  const api = express.Router();
  const loginError = "Неверная электронная почта, телефон или пароль.";
  const setupClosed = "Учётная запись администратора уже создана.";
  const sessionLifetime = 8 * 60 * 60 * 1000;
  const cookieName = "alpika_admin";
  const tokenBytes = 32;
  const sessionCookie = new RegExp(`(?:^|;\\s*)${cookieName}=([a-f0-9]{${tokenBytes * 2}})(?=;|$)`);
  /** @type {Map<string, number>} */
  const sessions = new Map();

  /** @param {import("express").Request} request */
  function sessionToken(request) {
    return sessionCookie.exec(request.get("Cookie") ?? "")?.[1] ?? "";
  }

  /** @param {import("express").Request} request */
  function cookieOptions(request) {
    return /** @type {const} */ ({ httpOnly: true, sameSite: "strict", secure: request.secure, path: "/" });
  }

  /** @param {import("express").Request} request */
  function hasSession(request) {
    const token = sessionToken(request);
    const expiry = sessions.get(token);
    if (expiry === undefined) return false;
    if (now().getTime() < expiry) return true;
    sessions.delete(token);
    return false;
  }

  api.use((request, response, next) => {
    if (request.method === "POST") {
      // Проверяем источник по заголовку браузера и разрешаем только локальный адрес.
      const origin = `${request.protocol}://${request.get("Host")}`;
      if (request.get("Origin") !== origin || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        response.status(403).json({ message: "Запрос отклонён. Откройте панель с локального адреса." });
        return;
      }
    }
    next();
  });
  api.post("/register", readJsonBody, async (request, response) => {
    if (findAdmin.get()) {
      response.status(409).json({ message: setupClosed });
      return;
    }
    const input = request.body ?? {};
    const { values, errors: contactErrors } = validateContactFields(input);
    const { password } = input;
    const validPassword = typeof password === "string" && password.length >= 15 &&
      password.length <= 128 && password.trim();
    if (Object.keys(contactErrors).length || !validPassword) {
      const errors = validPassword ? contactErrors
        : { ...contactErrors, password: "Введите пароль длиной от 15 до 128 символов." };
      response.status(422).json({ errors });
      return;
    }
    const salt = randomBytes(16);
    const hash = await hashPassword(password, salt);
    const result = insertAdmin.run(values.email.toLowerCase(), normalizePhone(values.phone), salt, hash);
    if (!result.changes) {
      response.status(409).json({ message: setupClosed });
      return;
    }
    response.sendStatus(201);
  });

  /** @type {import("express").RequestHandler} */
  const requireSession = (request, response, next) => {
    if (hasSession(request)) next();
    else response.status(401).json({ message: "Войдите в панель администратора." });
  };
  api.get("/bookings", requireSession, (_request, response) => {
    const clock = trainingClock(now());
    const bookings = listBookings.all().map(({ trainingId, ...booking }) => {
      const training = readTrainingId(String(trainingId));
      return {
        ...booking,
        training,
        canCancel: !cancellationRefusal(booking.status, training, clock),
      };
    });
    response.json({ bookings });
  });
  api.post("/bookings/:id/cancel", requireSession, (request, response) => {
    const rawId = request.params.id;
    const id = Number(rawId);
    if (typeof rawId !== "string" || !/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(id)) {
      response.status(400).json({ message: "Некорректный номер записи." });
      return;
    }
    const failure = cancelBooking(id);
    if (failure) response.status(failure.status).json({ message: failure.message });
    else response.sendStatus(204);
  });
  api.post("/logout", requireSession, (request, response) => {
    sessions.delete(sessionToken(request));
    response.clearCookie(cookieName, cookieOptions(request)).sendStatus(204);
  });

  api.post("/login", readJsonBody, async (request, response) => {
    const { identifier, password } = request.body ?? {};
    const validInput = typeof identifier === "string" && identifier.length <= 254 &&
      typeof password === "string" && password.length <= 128;
    const admin = validInput ? findAdmin.get() : undefined;
    if (admin && admin.salt instanceof Uint8Array && admin.password_hash instanceof Uint8Array) {
      const id = identifier.trim();
      const matchesIdentifier = id.toLowerCase() === admin.email ||
        (!phoneError(id) && normalizePhone(id) === admin.phone);
      const hash = await hashPassword(password, admin.salt);
      if (timingSafeEqual(hash, admin.password_hash) && matchesIdentifier) {
        const time = now().getTime();
        for (const [token, expiry] of sessions) {
          if (expiry <= time) sessions.delete(token);
        }
        sessions.delete(sessionToken(request));
        const token = randomBytes(tokenBytes).toString("hex");
        sessions.set(token, time + sessionLifetime);
        response.cookie(cookieName, token, { ...cookieOptions(request), maxAge: sessionLifetime }).sendStatus(204);
        return;
      }
    }
    response.status(401).json({ message: loginError });
  });

  /** @type {import("express").ErrorRequestHandler} */
  const onError = (_error, request, response, _next) => {
    console.error("Не удалось выполнить операцию администратора.");
    const message = "Не удалось выполнить операцию. Попробуйте ещё раз.";
    if (response.headersSent) response.destroy();
    else if (request.baseUrl === "/api/admin") response.status(500).json({ message });
    else response.status(500).type("text").send(message);
  };
  api.use(onError);

  /** @type {import("express").RequestHandler} */
  const page = (request, response) => {
    response.set("Cache-Control", "no-store");
    const destination = hasSession(request) ? "/admin"
      : findAdmin.get() ? "/admin/login" : "/admin/register";
    if (request.path.replace(/\/$/, "") !== destination) {
      response.redirect(destination);
      return;
    }
    response.set({
      "Content-Security-Policy": "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
      "Referrer-Policy": "no-referrer",
    });
    response.sendFile(adminHtml);
  };
  return { api, page, onError };
}
