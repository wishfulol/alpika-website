/** @typedef {{id: string, date: string, time: string, group: "all" | "kids", started: boolean, freeSeats: number}} Training */
/** @typedef {{from: string, through: string, capacity: number, trainings: Training[]}} Calendar */

const shortDate = new Intl.DateTimeFormat("ru", {
  timeZone: "UTC", day: "numeric", month: "long",
});
const fullDate = new Intl.DateTimeFormat("ru", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long",
});

/** @param {string} date */
function calendarDate(date) {
  return new Date(`${date}T00:00:00Z`);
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
    return { panel, list, empty, name: button.textContent?.trim() ?? "" };
  });

  let pending = false;
  /** @type {string | undefined} */
  let selectedId;

  /** @param {Training} training @param {string} groupName */
  function trainingButton(training, groupName) {
    const button = document.createElement("button");
    button.className = "button training-button";
    button.type = "button";
    button.textContent = "Выбрать";
    button.setAttribute(
      "aria-label",
      `Выбрать: ${groupName}, ${fullDate.format(calendarDate(training.date))}, ${training.time}`,
    );
    button.disabled = training.started || training.freeSeats === 0;
    button.dataset.trainingId = training.id;
    button.setAttribute("aria-pressed", String(training.id === selectedId));
    button.addEventListener("click", () => void loadCalendar(training.id));
    return button;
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
        date.textContent = fullDate.format(calendarDate(training.date));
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
    if (pending) return;
    pending = true;
    if (!requestedId) status.textContent = "Загружаем тренировки…";
    try {
      const response = await fetch("./api/calendar");
      if (!response.ok) throw new Error("Calendar request failed");
      /** @type {Calendar} */
      const calendar = await response.json();
      const requested = calendar.trainings.find(({ id }) => id === requestedId);
      if (requestedId) {
        selectedId = requested && !requested.started && requested.freeSeats > 0
          ? requestedId
          : undefined;
      }
      const focused = document.activeElement;
      const focusedTraining = focused instanceof HTMLButtonElement
        ? focused.dataset.trainingId
        : undefined;
      period.textContent = `${shortDate.format(calendarDate(calendar.from))} — ${shortDate.format(calendarDate(calendar.through))} · Йошкар-Ола`;
      const buttons = render(calendar);
      retry.hidden = true;
      if (requestedId && selectedId && requested) {
        const group = panels.find(({ panel }) => panel.id === `schedule-${requested.group}`);
        status.textContent = `Выбрана тренировка «${group?.name}», ${fullDate.format(calendarDate(requested.date))}, ${requested.time}.`;
      } else {
        status.textContent = requestedId ? "Тренировка недоступна. Выберите другую." : "";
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
    } catch {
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
      pending = false;
    }
  }

  retry.addEventListener("click", () => void loadCalendar());
  void loadCalendar();
}
