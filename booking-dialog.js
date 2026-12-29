import { bookingFieldLimits, bookingFieldNames, validateBookingFields } from "./booking-fields.js";

/** @typedef {import("./calendar.js").Training} Training */
/** @typedef {ReturnType<typeof validateBookingFields>["errors"]} FieldErrors */

/** @param {{refresh: () => void, restoreFocus: (id: string) => void}} callbacks */
export function mountBookingDialog({ refresh, restoreFocus }) {
  const dialog = document.createElement("dialog");
  dialog.className = "booking-dialog";
  dialog.setAttribute("aria-labelledby", "booking-title");
  dialog.innerHTML = `
    <button class="close" type="button" aria-label="Закрыть окно">×</button>
    <span class="booking-success" aria-hidden="true" hidden>✓</span>
    <h2 id="booking-title" tabindex="-1"></h2>
    <p class="booking-summary"><strong></strong><br><span></span></p>
    <form novalidate>
      <label for="booking-participant">Имя участника</label>
      <input id="booking-participant" name="participant" required maxlength="${bookingFieldLimits.participant}"
        autocomplete="off" aria-describedby="booking-participant-error">
      <p class="booking-field-error" id="booking-participant-error"></p>
      <label for="booking-phone">Телефон для связи</label>
      <input id="booking-phone" name="phone" type="tel" required maxlength="${bookingFieldLimits.phone}"
        autocomplete="tel" aria-describedby="booking-phone-error">
      <p class="booking-field-error" id="booking-phone-error"></p>
      <label for="booking-email">Электронная почта</label>
      <input id="booking-email" name="email" type="email" required maxlength="${bookingFieldLimits.email}"
        autocomplete="email" aria-describedby="booking-email-error">
      <p class="booking-field-error" id="booking-email-error"></p>
      <p class="booking-submit-error" role="alert" tabindex="-1"></p>
      <button class="button" type="submit">Записаться</button>
    </form>
    <div class="booking-result" hidden>
      <p></p>
      <button class="button" type="button">Вернуться к календарю</button>
    </div>`;
  document.body.append(dialog);

  const title = /** @type {HTMLElement} */ (dialog.querySelector("#booking-title"));
  const success = /** @type {HTMLElement} */ (dialog.querySelector(".booking-success"));
  const summaryGroup = /** @type {HTMLElement} */ (dialog.querySelector(".booking-summary strong"));
  const summaryTime = /** @type {HTMLElement} */ (dialog.querySelector(".booking-summary span"));
  const form = /** @type {HTMLFormElement} */ (dialog.querySelector("form"));
  const submit = /** @type {HTMLButtonElement} */ (form.querySelector('button[type="submit"]'));
  const close = /** @type {HTMLButtonElement} */ (dialog.querySelector(".close"));
  const submitError = /** @type {HTMLElement} */ (form.querySelector(".booking-submit-error"));
  const result = /** @type {HTMLElement} */ (dialog.querySelector(".booking-result"));
  const resultMessage = /** @type {HTMLElement} */ (result.querySelector("p"));
  const fields = bookingFieldNames.map((name) => ({
    name,
    input: /** @type {HTMLInputElement} */ (form.elements.namedItem(name)),
    error: /** @type {HTMLElement} */ (form.querySelector(`#booking-${name}-error`)),
  }));
  const phoneLabel = /** @type {HTMLLabelElement} */ (form.querySelector('[for="booking-phone"]'));
  const emailLabel = /** @type {HTMLLabelElement} */ (form.querySelector('[for="booking-email"]'));
  let trainingId = "";
  let submitting = false;
  let keepDraft = false;
  /** @type {{payload: string, key: string} | undefined} */
  let attempt;

  /** @param {FieldErrors} errors */
  function showFieldErrors(errors) {
    for (const { name, input, error } of fields) {
      error.textContent = errors[name] ?? "";
      if (errors[name]) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    fields.find(({ name }) => errors[name])?.input.focus();
  }

  /** @param {string} heading @param {string} [message] */
  function showResult(heading, message = "") {
    title.textContent = heading;
    resultMessage.textContent = message;
    result.hidden = false;
    form.hidden = true;
    title.focus();
    refresh();
  }

  close.addEventListener("click", () => dialog.close());
  result.querySelector("button")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("cancel", (event) => {
    if (submitting) event.preventDefault();
  });
  dialog.addEventListener("close", () => restoreFocus(trainingId));
  for (const { input, error } of fields) {
    input.addEventListener("input", () => {
      error.textContent = "";
      input.removeAttribute("aria-invalid");
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting || form.hidden) return;
    submitError.textContent = "";
    const { values, errors } = validateBookingFields(Object.fromEntries(new FormData(form)));
    showFieldErrors(errors);
    if (Object.keys(errors).length) return;

    submitting = true;
    submit.disabled = true;
    close.disabled = true;
    for (const { input } of fields) input.readOnly = true;
    submit.textContent = "Отправляем…";
    try {
      const payload = JSON.stringify({ trainingId, ...values });
      if (attempt?.payload !== payload) attempt = { payload, key: crypto.randomUUID() };
      const response = await fetch("./api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.key },
        body: payload,
        signal: AbortSignal.timeout(12000),
      });
      const data = await response.json();
      if (response.status === 201 && data.status === "confirmed" && data.training?.id === trainingId) {
        attempt = undefined;
        keepDraft = false;
        form.reset();
        success.hidden = false;
        dialog.classList.add("booking-confirmed");
        showResult("Вы записаны!");
      } else if (response.status === 409 && typeof data.message === "string") {
        keepDraft = true;
        showResult("Тренировка недоступна", data.message);
      } else if (response.status === 422 && data.errors) {
        showFieldErrors(data.errors);
      } else {
        throw new Error("Booking was not confirmed");
      }
    } catch {
      keepDraft = true;
      submitError.textContent = "Не удалось подтвердить запись. Проверьте соединение и попробуйте ещё раз.";
      submitError.focus();
    } finally {
      submitting = false;
      submit.disabled = false;
      close.disabled = false;
      for (const { input } of fields) input.readOnly = false;
      submit.textContent = "Записаться";
    }
  });

  /** @param {Training} training @param {string} group @param {string} dateAndTime */
  return function openBooking(training, group, dateAndTime) {
    trainingId = training.id;
    title.textContent = "Запись на тренировку";
    success.hidden = true;
    dialog.classList.remove("booking-confirmed");
    summaryGroup.textContent = group;
    summaryTime.textContent = dateAndTime;
    phoneLabel.textContent = training.group === "kids" ? "Телефон родителя" : "Телефон для связи";
    emailLabel.textContent = training.group === "kids" ? "Электронная почта родителя" : "Электронная почта";
    if (!keepDraft) form.reset();
    keepDraft = false;
    showFieldErrors({});
    submitError.textContent = "";
    form.hidden = false;
    result.hidden = true;
    dialog.showModal();
    fields[0].input.focus();
  };
}
