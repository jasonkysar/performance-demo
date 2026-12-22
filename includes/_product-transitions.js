(() => {
  const root = document.documentElement;
  const isPLP = root.classList.contains("page-plp");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let selectedLink;
  let entrance;

  const clearEntrance = () => root.classList.remove("plp-enter-pending", "plp-grid-enter");
  const onReady = (callback) => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback, { once: true });
    } else {
      callback();
    }
  };

  // Hide only when we can reveal the grid with a same-document transition.
  if (isPLP && document.startViewTransition && !reducedMotion.matches) {
    root.classList.add("plp-enter-pending");
  }

  function revealGrid() {
    if (!root.classList.contains("plp-enter-pending")) return;
    if (reducedMotion.matches) return clearEntrance();
    root.classList.add("plp-grid-enter");
    entrance = document.startViewTransition(() => root.classList.remove("plp-enter-pending"));
    entrance.finished.finally(clearEntrance).catch(() => {});
    entrance.ready.catch(() => {});
  }

  function matchTile(url) {
    if (!url) return null;
    const path = new URL(url, location.href).pathname;
    if (selectedLink && new URL(selectedLink.href).pathname === path) return selectedLink;
    return [...document.querySelectorAll(".ProductTile a.stretched")]
      .find((link) => new URL(link.href).pathname === path);
  }

  function shareImage(link, transition) {
    const image = link?.closest(".ProductTile")?.querySelector("picture img");
    if (!image) return;
    image.style.viewTransitionName = "product-image";
    transition.finished.finally(() => image.style.removeProperty("view-transition-name")).catch(() => {});
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.(".ProductTile a.stretched");
    if (link && !event.defaultPrevented && event.button === 0 &&
        !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      selectedLink = link;
    }
  });

  window.addEventListener("pageswap", (event) => {
    entrance?.skipTransition();
    clearEntrance();
    if (!event.viewTransition) return;
    if (reducedMotion.matches) return event.viewTransition.skipTransition();
    if (isPLP) shareImage(matchTile(event.activation?.entry?.url), event.viewTransition);
  });

  // This listener must be installed by a synchronous script in the head.
  window.addEventListener("pagereveal", (event) => {
    if (reducedMotion.matches) {
      clearEntrance();
      event.viewTransition?.skipTransition();
      return;
    }
    if (!isPLP) return;
    if (event.viewTransition) {
      clearEntrance();
      const from = window.navigation?.activation?.from?.url;
      const link = matchTile(from);
      if (link) {
        // Restore the clicked image when navigating back from its PDP.
        shareImage(link, event.viewTransition);
      } else {
        root.classList.add("plp-grid-enter");
        event.viewTransition.finished.finally(clearEntrance).catch(() => {});
      }
    } else {
      onReady(revealGrid);
    }
  });

  if (!("onpagereveal" in window)) onReady(revealGrid);
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      entrance?.skipTransition();
      clearEntrance();
    }
  });
})();
