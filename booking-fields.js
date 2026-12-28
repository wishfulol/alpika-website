/** @param {unknown} value */
function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

export const bookingFieldNames = /** @type {const} */ (["participant", "phone", "email"]);
export const bookingFieldLimits = { participant: 100, phone: 32, email: 254 };

/** @param {string} email */
function isEmailAddress(email) {
  const [local, domain, extra] = email.split("@");
  if (!domain || extra !== undefined || local.length > 64) return false;
  const allowedLocalPart = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i;
  const allowedDomainLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
  const labels = domain.split(".");
  return local.split(".").every((part) => allowedLocalPart.test(part)) &&
    labels.length > 1 && labels.every((label) => allowedDomainLabel.test(label));
}

/** @param {string} phone */
export function phoneError(phone) {
  if (!phone) return "Укажите телефон.";
  if (phone.length > bookingFieldLimits.phone ||
      !/^\+?(?:\d+[ -]?)?(?:\(\d+\)[ -]?)?\d+(?:[ -]\d+)*$/.test(phone) ||
      !/^\d{10,15}$/.test(phone.replace(/\D/g, ""))) {
    return "Введите телефон из 10–15 цифр, например +7 (900) 000-00-01.";
  }
  return "";
}

/** @param {{ phone?: unknown, email?: unknown }} input */
export function validateContactFields(input) {
  const phone = text(input.phone);
  const email = text(input.email);
  /** @type {{ phone?: string, email?: string }} */
  const errors = {};
  const invalidPhone = phoneError(phone);
  if (invalidPhone) errors.phone = invalidPhone;
  if (!email) errors.email = "Укажите электронную почту.";
  else if (email.length > bookingFieldLimits.email || !isEmailAddress(email)) {
    errors.email = `Введите адрес в формате name@example.ru, до ${bookingFieldLimits.email} символов.`;
  }

  return { values: { phone, email }, errors };
}

/** @param {Partial<Record<(typeof bookingFieldNames)[number], unknown>>} input */
export function validateBookingFields(input) {
  const participant = text(input.participant);
  const contacts = validateContactFields(input);
  /** @type {typeof contacts.errors & { participant?: string }} */
  const errors = {};
  if (!participant) errors.participant = "Укажите имя участника.";
  else if (participant.length > bookingFieldLimits.participant || !/^\p{L}[\p{L}\p{M} .’'\p{Pd}]*$/u.test(participant)) {
    errors.participant = `Введите имя буквами, до ${bookingFieldLimits.participant} символов.`;
  }
  return { values: { participant, ...contacts.values }, errors: { ...errors, ...contacts.errors } };
}
