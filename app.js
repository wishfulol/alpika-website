/// <reference types="vite/client" />

const mobileMenu = document.querySelector(".mobile-nav");
const menuToggle = mobileMenu?.querySelector("summary");

if (mobileMenu && menuToggle) {
  mobileMenu.addEventListener("keydown", (event) => {
    if (
      !(event instanceof KeyboardEvent) ||
      event.key !== "Escape" ||
      !mobileMenu.hasAttribute("open")
    )
      return;
    mobileMenu.removeAttribute("open");
    menuToggle.focus();
  });

  mobileMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => mobileMenu.removeAttribute("open"));
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.target instanceof Node && !mobileMenu.contains(event.target)) {
      mobileMenu.removeAttribute("open");
    }
  });

  matchMedia("(max-width: 940px)").addEventListener("change", () => {
    mobileMenu.removeAttribute("open");
  });
}

const groupTabs = document.querySelector(".group-tabs");
const scheduleGroups = [
  ...document.querySelectorAll(".group-tabs button"),
].flatMap((button) => {
  const panel = document.getElementById(
    button.getAttribute("aria-controls") ?? "",
  );
  return panel ? [{ button, panel }] : [];
});

/** @type {(() => void) | undefined} */
let refreshCalendar;

/** @param {HTMLElement} selectedPanel */
function showScheduleGroup(selectedPanel) {
  const changed = selectedPanel.hidden;
  for (const { button, panel } of scheduleGroups) {
    const active = panel === selectedPanel;
    panel.hidden = !active;
    button.setAttribute("aria-pressed", String(active));
  }
  if (changed) refreshCalendar?.();
}

const initialPanel = scheduleGroups[0]?.panel;
if (groupTabs && initialPanel) {
  showScheduleGroup(initialPanel);
  groupTabs.removeAttribute("hidden");

  for (const { button, panel } of scheduleGroups) {
    button.addEventListener("click", () => showScheduleGroup(panel));
  }

  document.querySelectorAll("[data-schedule-group]").forEach((card) => {
    const panelId = card.getAttribute("data-schedule-group");
    const group = scheduleGroups.find(({ panel }) => panel.id === panelId);
    if (!group) return;
    card.querySelectorAll('a[href="#schedule"]').forEach((link) => {
      link.addEventListener("click", () => showScheduleGroup(group.panel));
    });
  });
}

if (import.meta.env.MODE === "calendar") {
  const adminLink = document.createElement("a");
  adminLink.className = "contact-phone";
  adminLink.href = "/admin";
  adminLink.textContent = "Панель администратора";
  document.querySelector(".footer-end")?.append(adminLink);

  const period = document.querySelector(".schedule-period");
  if (period) {
    import("./calendar.js").then(({ mountCalendar }) => {
      refreshCalendar = mountCalendar(scheduleGroups, period);
    });
  }
}

const photoDialog = document.getElementById("photo-dialog");
const enlargedPhoto = photoDialog?.querySelector("img");

if (
  photoDialog instanceof HTMLDialogElement &&
  enlargedPhoto &&
  typeof photoDialog.showModal === "function"
) {
  /** @type {HTMLAnchorElement | undefined} */
  let opener;
  let pressedBackdrop = false;

  document.querySelectorAll(".gallery a").forEach((link) => {
    if (!(link instanceof HTMLAnchorElement)) return;
    const thumbnail = link.querySelector("img");
    if (!thumbnail) return;

    link.addEventListener("click", (event) => {
      if (
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;

      event.preventDefault();
      opener = link;
      enlargedPhoto.src = link.href;
      enlargedPhoto.alt = thumbnail.alt;
      photoDialog.showModal();
    });
  });

  photoDialog.addEventListener("pointerdown", (event) => {
    pressedBackdrop = event.target === photoDialog;
  });
  photoDialog.addEventListener("click", (event) => {
    if (pressedBackdrop && event.target === photoDialog) photoDialog.close();
  });
  photoDialog.addEventListener("close", () => {
    if (photoDialog.open) return;
    pressedBackdrop = false;
    opener?.focus({ preventScroll: true });
    opener = undefined;
  });
}

if ("IntersectionObserver" in window) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const block = entry.target;
      sectionObserver.unobserve(block);
      if (reducedMotion.matches || block.matches(":focus-within")) continue;

      block.classList.add("section-entered");
      const animationListeners = new AbortController();
      const finish = () => {
        block.classList.remove("section-entered");
        animationListeners.abort();
      };
      for (const event of ["animationend", "animationcancel", "focusin"]) {
        block.addEventListener(event, finish, {
          signal: animationListeners.signal,
        });
      }
    }
  });

  document
    .querySelectorAll(".section > .shell, .contacts > .shell")
    .forEach((block) => {
      if (block.getBoundingClientRect().top >= window.innerHeight)
        sectionObserver.observe(block);
    });
}
