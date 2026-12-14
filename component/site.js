// Scroll inside the Streamlit embed without navigating the iframe away from the product page.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener("click", event => {
    const siteHeader = link.hash === "#top"
      ? window.frameElement?.ownerDocument.querySelector(".site-masthead")
      : null;
    const section = siteHeader || document.getElementById(link.hash.slice(1));
    if (!section) return;
    event.preventDefault();
    section.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "start" });
  });
}

// Fit the Streamlit iframe to its content when the host permits same-origin access.
const hostFrame = window.frameElement;
if (hostFrame) {
  const page = document.querySelector(".page");
  const fitFrame = () => {
    const height = `${Math.ceil(page.getBoundingClientRect().height)}px`;
    if (hostFrame.style.height !== height) hostFrame.style.height = height;
  };
  fitFrame();
  hostFrame.scrolling = "no";
  const host = hostFrame.ownerDocument;
  const menu = host.querySelector(".site-menu");
  const links = host.querySelector(".site-products");
  function toggleMenu(open) {
    menu?.setAttribute("aria-expanded", String(open));
    links?.classList.toggle("is-open",open);
  }
  if (menu) {
    menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
    links.onclick = () => toggleMenu(false);
    const dismiss = event => {
      if (event.key === "Escape") {
        toggleMenu(false);
        menu.focus();
      }
    };
    menu.onkeydown = dismiss;
    links.onkeydown = dismiss;
    document.addEventListener("pointerdown", () => toggleMenu(false));
  }
  for (const [target, section] of [[".site-contact","contact"],["[data-about]","about"]]) {
    const anchor = host.querySelector(target);
    if (anchor) anchor.onclick = event => {
      event.preventDefault();
      toggleMenu(false);
      document.getElementById(section).scrollIntoView({
        block: "center", behavior: reducedMotion.matches ? "instant" : "smooth"
      });
    };
  }
  const view = document.body.dataset.view;
  if (view) requestAnimationFrame(() => {
    document.getElementById(view)?.scrollIntoView({behavior:"instant", block:"start"});
  });
  new ResizeObserver(fitFrame).observe(page);
}

const pictures = document.querySelectorAll("[data-pose]");
const galleryButtons = document.querySelectorAll("[data-gallery]");
for (const button of galleryButtons) {
  button.addEventListener("click", () => {
    for (const option of galleryButtons) option.setAttribute("aria-pressed", String(option === button));
    for (const picture of pictures) {
      picture.hidden = button.dataset.gallery !== picture.dataset.pose;
      if (!picture.hidden) document.querySelector(".gallery-caption").textContent = picture.alt;
    }
  });
}

const filmButtons = document.querySelectorAll("[data-film]");
for (const button of filmButtons) {
  button.addEventListener("click", () => {
    for (const option of filmButtons) {
      const panel = document.getElementById(option.getAttribute("aria-controls"));
      option.setAttribute("aria-pressed", String(option === button));
      panel.hidden = option !== button;
      if (panel.hidden) panel.querySelector("video").pause();
    }
  });
}
for (const panel of document.querySelectorAll(".film")) {
  const video = panel.querySelector("video");
  const cover = panel.querySelector(".play-cover");
  // Reuse the gallery render without sending a second copy of it in the iframe.
  const poster = [...pictures].find(picture => picture.dataset.pose === video.dataset.poster);
  if (poster) video.poster = poster.src;
  function showControls() {
    video.controls = true;
    cover.hidden = true;
  }
  video.controls = false;
  cover.addEventListener("click", () => video.play().catch(showControls));
  video.addEventListener("play", showControls);
  video.addEventListener("error", showControls);
  const chapters = [...panel.querySelectorAll("[data-time]")];
  for (const chapter of chapters) {
    chapter.addEventListener("click", () => {
      video.currentTime = Number(chapter.dataset.time);
      video.play().catch(showControls);
    });
  }
  video.addEventListener("timeupdate", () => {
    const active = chapters.filter(item => Number(item.dataset.time) <= video.currentTime).at(-1);
    for (const item of chapters) {
      if (item === active) item.setAttribute("aria-current", "true");
      else item.removeAttribute("aria-current");
    }
  });
}

if (document.getElementById("scene")) {
  const viewButtons = ["perspective", "front"].map(id => document.getElementById(id));
  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      scene.setView(button.id);
      for (const option of viewButtons) option.setAttribute("aria-pressed", String(option === button));
      renderScene();
    });
  }
  let drag = null;
  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    scene.rotate(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
    for (const button of viewButtons) button.setAttribute("aria-pressed", "false");
    renderScene();
  });
  canvas.addEventListener("lostpointercapture", () => { drag = null; });
  new ResizeObserver(renderScene).observe(canvas);

}

// Follow the same routes as the outer Streamlit navigation. New tabs still
// work when the component cannot access the parent document.
for (const link of document.querySelectorAll("[data-route]")) {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const host = hostFrame?.ownerDocument;
    const key = new URLSearchParams(link.getAttribute("href")).get("product");
    const destination = host?.querySelector('[data-product-link="' + key + '"]');
    if (!destination) return;
    event.preventDefault();
    const target = destination.cloneNode(false);
    target.href = link.getAttribute("href");
    target.target = "_self";
    target.click();
  });
}
