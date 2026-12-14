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
  const callLink = hostFrame.ownerDocument.querySelector(".site-contact");
  if (callLink) {
    callLink.onclick = event => {
      event.preventDefault();
      document.getElementById("contact").scrollIntoView({
        block: "center", behavior: reducedMotion.matches ? "instant" : "smooth"
      });
    };
  }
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

// The embedded page cannot navigate the top frame in a sandboxed Streamlit app.
// Use the same product links as the masthead, with a new-tab fallback.
for (const card of document.querySelectorAll(".selection-card")) {
  card.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const headerLinks = window.frameElement?.ownerDocument.querySelectorAll("[data-product-link]") || [];
    const link = [...headerLinks].find(item => item.getAttribute("href") === card.getAttribute("href"));
    if (!link) return;
    event.preventDefault();
    link.click();
  });
}
