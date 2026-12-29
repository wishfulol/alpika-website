/// <reference types="vite/client" />

import { mountPhotoGallery } from "./photo-gallery.js";

const mobileMenu = document.querySelector(".mobile-nav");
const menuToggle = mobileMenu?.querySelector("summary");
const mobileNav = mobileMenu?.querySelector("nav");

if (mobileMenu && menuToggle && mobileNav) {
  const closeMenu = () => {
    mobileMenu.removeAttribute("open");
    mobileNav.inert = true;
  };
  mobileMenu.addEventListener("toggle", () => {
    mobileNav.inert = !mobileMenu.hasAttribute("open");
  });
  mobileMenu.addEventListener("keydown", (event) => {
    if (
      !(event instanceof KeyboardEvent) ||
      event.key !== "Escape" ||
      !mobileMenu.hasAttribute("open")
    )
      return;
    closeMenu();
    menuToggle.focus();
  });

  mobileMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.target instanceof Node && !mobileMenu.contains(event.target)) {
      closeMenu();
    }
  });

  matchMedia("(max-width: 940px)").addEventListener("change", closeMenu);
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
    if (!active) panel.classList.remove("schedule-entered");
    button.setAttribute("aria-pressed", String(active));
  }
  if (changed) {
    selectedPanel.classList.add("schedule-entered");
    refreshCalendar?.();
  }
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
  adminLink.className = "contact-link";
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

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
mountPhotoGallery(reducedMotion);

if ("IntersectionObserver" in window) {
  let anchorScroll = false;
  let scrollTimeout = 0;
  const endAnchorScroll = () => {
    anchorScroll = false;
    clearTimeout(scrollTimeout);
  };
  document.addEventListener("scrollend", endAnchorScroll);
  const sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || anchorScroll) continue;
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

  const blocks = document.querySelectorAll(".section > .shell, .contacts > .shell");
  /** @param {string} hash */
  const skipReveal = (hash) => {
    if (!hash) return;
    for (const block of blocks) {
      if (`#${block.parentElement?.id}` !== hash) continue;
      sectionObserver.unobserve(block);
      block.classList.remove("section-entered");
    }
  };
  for (const block of blocks) {
    if (block.getBoundingClientRect().top >= window.innerHeight) sectionObserver.observe(block);
  }
  skipReveal(location.hash);
  window.addEventListener("hashchange", () => skipReveal(location.hash));
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || event.defaultPrevented || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute("download")) return;
    if (!document.getElementById(link.hash.slice(1))) return;
    skipReveal(link.hash);
    endAnchorScroll();
    if (!reducedMotion.matches) {
      anchorScroll = true;
      scrollTimeout = window.setTimeout(endAnchorScroll, 1000);
    }
  });
}
