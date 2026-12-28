// Недельное расписание из утверждённого лендинга: https://vk.ru/alpica
// Дни недели: 0 — воскресенье, 6 — суббота.
/** @type {ReadonlyArray<{weekday: number, time: string, group: "all" | "kids"}>} */
export const weeklySchedule = [
  { weekday: 0, time: "11:30", group: "all" },
  { weekday: 1, time: "17:00", group: "kids" },
  { weekday: 1, time: "18:30", group: "all" },
  { weekday: 3, time: "17:00", group: "kids" },
  { weekday: 3, time: "18:30", group: "all" },
  { weekday: 5, time: "18:30", group: "all" },
];

export const annualHolidays = new Set(["12-31", "01-01", "01-02", "01-03"]);
export const capacity = 8;
