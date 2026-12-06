(() => {
  const mast = document.querySelector(".mast");
  const toggle = mast.querySelector(".explore-toggle");
  const panel = document.getElementById("explore-panel");
  const hover = window.matchMedia("(hover: hover) and (pointer: fine)");
  let timer;
  let openedByHover = false;

  function show(open, fromHover = false) {
    clearTimeout(timer);
    openedByHover = open && fromHover;
    mast.toggleAttribute("data-menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    panel.inert = !open;
  }

  toggle.hidden = false;
  panel.hidden = false;
  mast.classList.add("has-explore");
  toggle.addEventListener("click", () => show(panel.inert));
  toggle.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      show(true);
      panel.querySelector("a").focus({preventScroll: true});
    }
  });
  toggle.addEventListener("pointerenter", (event) => {
    clearTimeout(timer);
    if (hover.matches && event.pointerType === "mouse" && panel.inert) {
      timer = setTimeout(() => show(true, true), 150);
    }
  });
  toggle.addEventListener("pointerleave", () => clearTimeout(timer));
  mast.addEventListener("pointerenter", () => clearTimeout(timer));
  mast.addEventListener("pointerleave", () => {
    if (openedByHover && !panel.contains(document.activeElement)) {
      timer = setTimeout(() => show(false), 180);
    }
  });
  mast.addEventListener("pointerover", (event) => {
    if (openedByHover && !panel.contains(event.target) && !toggle.contains(event.target)
        && event.target.closest("a, .appearance")) show(false);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!panel.inert && !panel.contains(event.target) && !toggle.contains(event.target)) show(false);
  });
  document.addEventListener("focusin", (event) => {
    if (!panel.inert && !panel.contains(event.target) && event.target !== toggle) show(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.inert) {
      const returnFocus = panel.contains(document.activeElement) || document.activeElement === toggle;
      show(false);
      if (returnFocus) toggle.focus({preventScroll: true});
    }
  });
  panel.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    if (link.getAttribute("href").startsWith("#")) {
      document.getElementById(link.hash.slice(1))?.focus({preventScroll: true});
    }
    show(false);
  });
  window.addEventListener("pagehide", () => show(false));
})();
