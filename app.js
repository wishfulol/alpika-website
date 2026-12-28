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
const scheduleGroups = [...document.querySelectorAll(".group-tabs button")].map(
  (button) => ({
    button,
    panel: document.getElementById(button.getAttribute("aria-controls") ?? ""),
  }),
);

/** @param {string} groupId */
function showScheduleGroup(groupId) {
  for (const { button, panel } of scheduleGroups) {
    if (!panel) continue;
    const active = panel.id === groupId;
    panel.hidden = !active;
    button.setAttribute("aria-pressed", String(active));
  }
}

if (groupTabs) {
  showScheduleGroup("schedule-all");
  groupTabs.removeAttribute("hidden");

  for (const { button, panel } of scheduleGroups) {
    if (panel)
      button.addEventListener("click", () => showScheduleGroup(panel.id));
  }

  document.querySelectorAll("[data-group-link]").forEach((link) => {
    link.addEventListener("click", () => {
      showScheduleGroup("schedule-" + link.getAttribute("data-group-link"));
    });
  });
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
  const sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("section-entered");
      sectionObserver.unobserve(entry.target);
    }
  });

  document
    .querySelectorAll(".section > .shell, .contacts > .shell")
    .forEach((block) => {
      if (block.getBoundingClientRect().top >= window.innerHeight)
        sectionObserver.observe(block);
    });
}
