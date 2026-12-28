/** @param {unknown} value */
function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

export const bookingFieldNames = /** @type {const} */ (["participant", "phone", "email"]);

/** @param {Partial<Record<(typeof bookingFieldNames)[number], unknown>>} input */
export function validateBookingFields(input) {
  const participant = text(input.participant);
  const phone = text(input.phone);
  const email = text(input.email);
  /** @type {Partial<Record<(typeof bookingFieldNames)[number], string>>} */
  const errors = {};

  if (!participant) errors.participant = "Укажите имя участника.";
  else if (participant.length > 100 || !/^\p{L}[\p{L}\p{M} .’'\p{Pd}]*$/u.test(participant)) {
    errors.participant = "Введите имя буквами, до 100 символов.";
  }

  if (!phone) errors.phone = "Укажите телефон.";
  else if (phone.length > 32 || !/^\+?[0-9 ()-]+$/.test(phone) ||
      !/^\d{10,15}$/.test(phone.replace(/\D/g, ""))) {
    errors.phone = "Введите телефон из 10–15 цифр, например +7 (900) 000-00-01.";
  }

  if (!email) errors.email = "Укажите электронную почту.";
  else if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email)) {
    errors.email = "Введите адрес в формате name@example.ru, до 254 символов.";
  }

  return { values: { participant, phone, email }, errors };
}
