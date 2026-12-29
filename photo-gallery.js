/** @param {MediaQueryList} reducedMotion */
export function mountPhotoGallery(reducedMotion) {
  const photoDialog = document.getElementById("photo-dialog");
  const enlargedPhoto = photoDialog?.querySelector("img");
  const photoStatus = photoDialog?.querySelector('[role="status"]');
  const [previousPhoto, nextPhoto] = photoDialog?.querySelectorAll(".photo-controls button") ?? [];

  if (!(photoDialog instanceof HTMLDialogElement) || !enlargedPhoto || !photoStatus ||
      !previousPhoto || !nextPhoto || typeof photoDialog.showModal !== "function") return;
  /** @type {HTMLAnchorElement | undefined} */
  let opener;
  let pressedBackdrop = false;
  let current = 0;
  let requested = 0;
  let requestVersion = 0;
  /** @type {Animation | undefined} */
  let photoFade;
  const photos = [...document.querySelectorAll(".gallery a")].flatMap((link) => {
    const thumbnail = link.querySelector("img");
    return link instanceof HTMLAnchorElement && thumbnail ? [{ link, thumbnail }] : [];
  });

  const updatePhotoControls = () => {
    previousPhoto.setAttribute("aria-disabled", String(requested === 0));
    nextPhoto.setAttribute("aria-disabled", String(requested === photos.length - 1));
  };

  /** @param {number} index */
  const showPhoto = (index) => {
    current = index;
    const { link, thumbnail } = photos[index];
    photoFade?.cancel();
    enlargedPhoto.src = link.href;
    enlargedPhoto.alt = thumbnail.alt;
    photoStatus.textContent = `${index + 1} / ${photos.length}`;
  };

  /** @param {number} step */
  const switchPhoto = async (step) => {
    const index = requested + step;
    if (index < 0 || index >= photos.length) return;
    requested = index;
    updatePhotoControls();
    const version = ++requestVersion;
    if (index === current) return;
    const incoming = new Image();
    incoming.src = photos[index].link.href;
    try {
      await incoming.decode();
    } catch {
      if (version !== requestVersion || !photoDialog.open) return;
      requested = current;
      updatePhotoControls();
      photoStatus.textContent = "Фото не загрузилось";
      return;
    }
    if (version !== requestVersion || !photoDialog.open) return;
    showPhoto(index);
    if (!reducedMotion.matches) {
      photoFade = enlargedPhoto.animate([{ opacity: 0.25 }, { opacity: 1 }], 150);
    }
  };

  previousPhoto.addEventListener("click", () => void switchPhoto(-1));
  nextPhoto.addEventListener("click", () => void switchPhoto(1));
  photoDialog.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    void switchPhoto(event.key === "ArrowLeft" ? -1 : 1);
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) photoFade?.cancel();
  });

  photos.forEach(({ link }, index) => {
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
      requestVersion++;
      requested = index;
      showPhoto(index);
      updatePhotoControls();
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
    requestVersion++;
    pressedBackdrop = false;
    opener?.focus({ preventScroll: true });
    opener = undefined;
  });
}
