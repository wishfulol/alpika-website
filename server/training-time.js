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

/** @param {Date} time */
export function trainingClock(time) {
  return { date: localDate.format(time), time: localTime.format(time) };
}

/**
 * @param {{date: string | null, time: string | null}} training
 * @param {ReturnType<typeof trainingClock>} clock
 */
export function isUpcomingTraining(training, clock) {
  return training.date !== null && training.time !== null &&
    (training.date > clock.date || (training.date === clock.date && training.time > clock.time));
}
