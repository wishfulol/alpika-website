/** @typedef {{id: string, date: string | null, time: string | null, group: "all" | "kids" | null}} Training */
/** @typedef {{id: number, canCancel: boolean, training: Training, participant: string | null, phone: string | null, email: string | null, status: "confirmed" | "cancelled"}} Booking */

const networkError = "Не удалось связаться с сервером. Попробуйте ещё раз.";
const dateFormat = new Intl.DateTimeFormat("ru", {
  dateStyle: "long",
  timeZone: "UTC",
});

/** @param {HTMLFormElement} form @param {boolean} registering */
function mountForm(form, registering) {
  const alert = form.querySelector('[role="alert"]');
  const button = form.querySelector("button");
  if (!alert || !button) return;

  form.addEventListener("input", (event) => {
    if (event.target instanceof HTMLInputElement) event.target.removeAttribute("aria-invalid");
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    alert.textContent = "";
    form.querySelectorAll("[aria-invalid]").forEach((input) => input.removeAttribute("aria-invalid"));
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (response.ok || (registering && response.status === 409)) {
        location.replace(registering ? "/admin/login" : "/admin");
        return;
      }
      const { errors, message } = await response.json();
      if (errors) {
        alert.textContent = Object.values(errors).join(" ");
        const invalid = Array.from(form.querySelectorAll("input")).filter((input) => errors[input.name]);
        invalid.forEach((input) => input.setAttribute("aria-invalid", "true"));
        invalid[0]?.focus();
      } else {
        alert.textContent = message;
      }
    } catch {
      alert.textContent = networkError;
    } finally {
      button.disabled = false;
    }
  });
}

/**
 * @param {Booking} booking
 * @param {(id: number, onSuccess: () => void) => void} confirmCancellation
 */
function bookingCard({ id, canCancel, training, participant, phone, email, status }, confirmCancellation) {
  const card = document.createElement("li");
  card.className = "admin-record";
  const heading = document.createElement("div");
  heading.className = "record-heading";
  const slot = document.createElement("div");
  const group = document.createElement("h3");
  group.textContent = training.group === "kids" ? "Детские занятия"
    : training.group === "all" ? "Тренировки для всех" : "Тренировка";
  const when = document.createElement("p");
  const date = document.createElement("span");
  const time = document.createElement("span");
  const parsedDate = new Date(`${training.date}T00:00:00Z`);
  date.textContent = Number.isFinite(parsedDate.getTime()) ? dateFormat.format(parsedDate) : training.id;
  time.textContent = training.time ?? "";
  when.append(date, time);
  slot.append(group, when);
  const badge = document.createElement("span");
  badge.className = "record-status";
  /** @param {Booking["status"]} bookingStatus */
  function showStatus(bookingStatus) {
    const cancelled = bookingStatus === "cancelled";
    badge.classList.toggle("cancelled", cancelled);
    badge.textContent = cancelled ? "Отменена" : "Подтверждена";
  }
  showStatus(status);
  heading.append(slot, badge);
  const details = document.createElement("dl");
  for (const [label, value] of [["Участник", participant], ["Телефон", phone], ["Электронная почта", email]]) {
    const item = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value ?? "Не указано";
    item.append(term, description);
    details.append(item);
  }
  card.append(heading, details);
  if (canCancel) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button outline record-cancel";
    button.textContent = "Отменить запись";
    button.addEventListener("click", () => confirmCancellation(id, () => {
      button.remove();
      showStatus("cancelled");
      badge.classList.add("status-updated");
      badge.tabIndex = -1;
      badge.focus();
    }));
    card.append(button);
  }
  return card;
}

function mountBookings() {
  const records = document.getElementById("records");
  const status = document.getElementById("records-status");
  const logoutError = document.getElementById("logout-error");
  const logout = document.getElementById("logout");
  const retry = document.getElementById("retry");
  const dialog = document.querySelector("dialog#cancel-booking");
  const form = dialog?.querySelector("form");
  const cancellationError = form?.querySelector('[role="alert"]');
  const confirm = form?.querySelector('button[type="submit"]');
  const keep = form?.querySelector('button[type="button"]');
  if (!records || !status || !logoutError || !(logout instanceof HTMLButtonElement) || !retry ||
      !(dialog instanceof HTMLDialogElement) || !form || !cancellationError ||
      !(confirm instanceof HTMLButtonElement) || !(keep instanceof HTMLButtonElement)) return;

  const calendarUpdates = new BroadcastChannel("alpika:booking-cancelled");
  /** @type {{ id: number, onSuccess: () => void } | undefined} */
  let selected;
  let refreshAfterClose = false;
  /** @param {number} id @param {() => void} onSuccess */
  const confirmCancellation = (id, onSuccess) => {
    selected = { id, onSuccess };
    refreshAfterClose = false;
    cancellationError.textContent = "";
    dialog.showModal();
  };
  keep.addEventListener("click", () => dialog.close());
  dialog.addEventListener("cancel", (event) => {
    if (confirm.disabled) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    selected = undefined;
    if (refreshAfterClose) {
      void load();
      status.focus();
    }
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!selected || confirm.disabled) return;
    const { id, onSuccess } = selected;
    confirm.disabled = keep.disabled = true;
    cancellationError.textContent = "";
    try {
      const response = await fetch(`/api/admin/bookings/${id}/cancel`, {
        method: "POST",
        signal: AbortSignal.timeout(10000),
      });
      if (response.status === 401) {
        records.replaceChildren();
        location.replace("/admin/login?session=expired");
      } else if (response.status === 204) {
        dialog.close();
        onSuccess();
        status.textContent = "Запись отменена.";
        calendarUpdates.postMessage(null);
      } else {
        cancellationError.textContent = (await response.json()).message;
        refreshAfterClose = response.status === 409 || response.status === 404;
      }
    } catch {
      cancellationError.textContent = networkError;
    } finally {
      confirm.disabled = keep.disabled = false;
    }
  });

  async function load() {
    if (!status || !records || !retry) return;
    retry.hidden = true;
    status.textContent = "Загружаем записи…";
    try {
      const response = await fetch("/api/admin/bookings");
      if (response.status === 401) {
        location.replace("/admin/login");
        return;
      }
      if (!response.ok) throw new Error();
      /** @type {{ bookings: Booking[] }} */
      const { bookings } = await response.json();
      status.textContent = bookings.length ? "" : "Записей пока нет.";
      records.replaceChildren(...bookings.map((booking) => bookingCard(booking, confirmCancellation)));
    } catch {
      status.textContent = "Не удалось загрузить записи. Попробуйте ещё раз.";
      retry.hidden = false;
    }
  }
  retry.addEventListener("click", load);
  logout.addEventListener("click", async () => {
    logout.disabled = true;
    logoutError.textContent = "";
    try {
      const response = await fetch("/api/admin/logout", { method: "POST" });
      if (response.ok || response.status === 401) {
        records.replaceChildren();
        location.replace("/admin/login");
        return;
      }
      logoutError.textContent = (await response.json()).message;
    } catch {
      logoutError.textContent = networkError;
    } finally {
      logout.disabled = false;
    }
  });
  window.addEventListener("pagehide", () => records.replaceChildren());
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) load();
  });
  load();
}

const path = location.pathname.replace(/\/$/, "");
if (path === "/admin") {
  document.querySelector(".admin-auth")?.remove();
  document.getElementById("bookings")?.removeAttribute("hidden");
  document.title = "Записи на тренировки · Альпика";
  mountBookings();
} else {
  document.getElementById("bookings")?.remove();
  const registering = path === "/admin/register";
  document.getElementById(registering ? "login" : "register")?.remove();
  const section = document.getElementById(registering ? "register" : "login");
  const form = section?.querySelector("form");
  document.querySelector(".admin-auth")?.removeAttribute("hidden");
  section?.removeAttribute("hidden");
  document.title = registering ? "Первичная регистрация · Альпика" : "Вход в панель · Альпика";
  if (!registering && new URLSearchParams(location.search).get("session") === "expired") {
    const alert = form?.querySelector('[role="alert"]');
    if (alert) alert.textContent = "Сессия завершилась. Войдите снова.";
  }
  if (form) mountForm(form, registering);
}
