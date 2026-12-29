import { mountBookingDialog } from "./booking-dialog.js";

/** @typedef {{id: string, date: string, time: string, group: "all" | "kids", started: boolean, freeSeats: number}} Training */
/** @typedef {{weekday: number, time: string, group: Training["group"]}} WeeklySlot */
/** @typedef {{from: string, through: string, capacity: number, weeklySchedule: WeeklySlot[], trainings: Training[]}} Calendar */

const shortDate = new Intl.DateTimeFormat("ru", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
});
const fullDate = new Intl.DateTimeFormat("ru", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const rowDate = new Intl.DateTimeFormat("ru", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});
const weekdays = [
  "Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота",
];

/** @param {string} date */
function calendarDate(date) {
  return new Date(`${date}T00:00:00Z`);
}

/** @param {Training} training */
function isSelectable(training) {
  return !training.started && training.freeSeats > 0;
}

/**
 * @param {{button: Element, panel: HTMLElement}[]} groups
 * @param {Element} period
 */
export function mountCalendar(groups, period) {
  period.textContent = "Ближайшие 14 дней · Йошкар-Ола";

  const status = document.createElement("p");
  status.className = "calendar-status";
  status.setAttribute("role", "status");
  status.tabIndex = -1;
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "button";
  retry.textContent = "Повторить загрузку";
  retry.hidden = true;
  period.parentElement?.after(status, retry);

  const panels = groups.map(({ button, panel }) => {
    const list = document.createElement("ul");
    list.className = "calendar-list";
    const empty = document.createElement("p");
    empty.className = "calendar-empty";
    empty.textContent = "На ближайшие 14 дней тренировок этой группы нет. Посмотрите другую группу.";
    empty.hidden = true;

    const reference = panel.querySelector(".schedule-times");
    if (reference) {
      const details = document.createElement("details");
      details.className = "calendar-reference";
      const summary = document.createElement("summary");
      summary.textContent = "Справочное недельное расписание";
      reference.replaceWith(list, empty, details);
      details.append(summary, reference);
    }
    return { panel, list, empty, reference, name: button.textContent?.trim() ?? "" };
  });

  /** @type {AbortController | undefined} */
  let loadController;
  let loaded = false;
  let refreshNeeded = false;
  /** @type {string | undefined} */
  let selectedId;
  const openBooking = mountBookingDialog({
    refresh() {
      selectedId = undefined;
      void loadCalendar();
    },
    restoreFocus(id) {
      const active = panels.find(({ panel }) => !panel.hidden);
      const button = active?.list.querySelector(`button[data-training-id="${CSS.escape(id)}"]:enabled`);
      if (button instanceof HTMLElement) button.focus();
      else if (!retry.hidden) retry.focus();
      else {
        const groupButton = groups.find(({ panel }) => !panel.hidden)?.button;
        if (groupButton instanceof HTMLElement) groupButton.focus();
      }
    },
  });

  /** @param {HTMLButtonElement} button @param {boolean} selected */
  function showSelection(button, selected) {
    const label = selected ? "Выбрано" : "Выбрать";
    button.textContent = label;
    button.setAttribute("aria-label", `${label}: ${button.dataset.trainingLabel}`);
    button.setAttribute("aria-pressed", String(selected));
  }

  /** @param {Training} training @param {string} groupName */
  function trainingButton(training, groupName) {
    const button = document.createElement("button");
    button.className = "button training-button";
    button.type = "button";
    button.disabled = !isSelectable(training);
    button.dataset.trainingId = training.id;
    button.dataset.trainingLabel = `${groupName}, ${fullDate.format(calendarDate(training.date))}, ${training.time}`;
    showSelection(button, training.id === selectedId);
    button.addEventListener("click", () => void loadCalendar(training.id));
    return button;
  }

  /** @param {WeeklySlot[]} schedule */
  function updateReference(schedule) {
    for (const { panel, reference } of panels) {
      if (!reference) continue;
      const slots = schedule.filter(({ group }) => panel.id === `schedule-${group}`);
      reference.replaceChildren();
      for (const { weekday, time } of slots) {
        const row = document.createElement("div");
        const day = document.createElement("dt");
        day.textContent = weekdays[weekday];
        const value = document.createElement("dd");
        value.textContent = time;
        row.append(day, value);
        reference.append(row);
      }
    }
  }

  /** @param {Calendar} calendar */
  function render(calendar) {
    /** @type {Map<string, HTMLButtonElement>} */
    const buttons = new Map();
    for (const { panel, list, empty, name } of panels) {
      const trainings = calendar.trainings.filter(
        ({ group }) => panel.id === `schedule-${group}`,
      );
      list.replaceChildren();
      empty.hidden = trainings.length > 0;
      for (const training of trainings) {
        const row = document.createElement("li");
        row.className = "training";
        const date = document.createElement("time");
        date.className = "training-date";
        date.dateTime = training.date;
        date.textContent = rowDate.format(calendarDate(training.date));
        const info = document.createElement("div");
        info.className = "training-info";
        const group = document.createElement("strong");
        group.textContent = name;
        const availability = document.createElement("p");
        availability.textContent = training.started
          ? `${training.time} · Тренировка началась`
          : training.freeSeats === 0
            ? `${training.time} · Мест нет`
            : `${training.time} · Свободно ${training.freeSeats} из ${calendar.capacity}`;
        info.append(group, availability);
        const button = trainingButton(training, name);
        buttons.set(training.id, button);
        row.append(date, info, button);
        list.append(row);
      }
    }
    return buttons;
  }

  /** @param {string} [requestedId] */
  async function loadCalendar(requestedId) {
    loadController?.abort();
    loadController = new AbortController();
    const { signal } = loadController;
    if (requestedId) status.textContent = "Проверяем доступность тренировки…";
    else if (!loaded) status.textContent = "Загружаем тренировки…";
    try {
      const response = await fetch("./api/calendar", {
        signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      });
      if (!response.ok) throw new Error("Calendar request failed");
      /** @type {Calendar} */
      const calendar = await response.json();
      if (signal.aborted) return;
      const desiredId = requestedId ?? selectedId;
      const selected = calendar.trainings.find(({ id }) => id === desiredId);
      selectedId = selected && isSelectable(selected) ? selected.id : undefined;
      const selectedGroup = panels.find(({ panel }) => panel.id === `schedule-${selected?.group}`)?.name ?? "";
      const selectedDate = selected ? fullDate.format(calendarDate(selected.date)) : "";
      const focused = document.activeElement;
      const focusedTraining = focused instanceof HTMLButtonElement
        ? focused.dataset.trainingId
        : undefined;
      period.textContent = `${shortDate.format(calendarDate(calendar.from))} — ${shortDate.format(calendarDate(calendar.through))} · Йошкар-Ола`;
      const buttons = render(calendar);
      if (!loaded) updateReference(calendar.weeklySchedule);
      loaded = true;
      retry.hidden = true;
      if (selectedId && selected) {
        status.textContent = `Выбрана тренировка «${selectedGroup}», ${selectedDate}, ${selected.time}.`;
      } else if (desiredId) {
        const reason = !selected ? "Занятия больше нет в календаре."
          : selected.started ? "Занятие уже началось."
          : "Свободных мест больше нет.";
        status.textContent = `Тренировка недоступна. ${reason} Выберите другую.`;
      } else {
        status.textContent = "";
      }

      if (focusedTraining) {
        const button = buttons.get(focusedTraining);
        if (button && !button.disabled) {
          button.focus({ preventScroll: true });
        } else {
          status.focus();
        }
      } else if (focused === retry) {
        const groupButton = groups.find(({ panel }) => !panel.hidden)?.button;
        if (groupButton instanceof HTMLElement) groupButton.focus();
      }
      if (requestedId && selectedId && selected) {
        openBooking(selected, selectedGroup, `${selectedDate} · ${selected.time}`);
      }
    } catch {
      if (signal.aborted) return;
      selectedId = undefined;
      const restoreFocus = panels.some(({ list }) => list.contains(document.activeElement));
      for (const { list, empty } of panels) {
        list.replaceChildren();
        empty.hidden = true;
      }
      status.textContent = "Не удалось загрузить календарь. Попробуйте ещё раз.";
      retry.hidden = false;
      if (restoreFocus) retry.focus();
    } finally {
      if (loadController?.signal === signal) {
        loadController = undefined;
        if (refreshNeeded) {
          refreshNeeded = false;
          void loadCalendar();
        }
      }
    }
  }

  retry.addEventListener("click", () => void loadCalendar());
  const calendarUpdates = new BroadcastChannel("alpika:booking-cancelled");
  calendarUpdates.addEventListener("message", () => {
    if (loadController) refreshNeeded = true;
    else void loadCalendar();
  });
  void loadCalendar();
  return () => {
    selectedId = undefined;
    for (const { list } of panels) {
      const selectedButton = list.querySelector("button[aria-pressed='true']");
      if (selectedButton instanceof HTMLButtonElement) showSelection(selectedButton, false);
    }
    if (loaded && retry.hidden) status.textContent = "";
    void loadCalendar();
  };
}
