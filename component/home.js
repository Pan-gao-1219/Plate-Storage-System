// One manual carousel. Choosing a product never starts a film or advances a timer.
const showcase = document.querySelector(".showcase");
const productTabs = [...showcase.querySelectorAll("[data-show]")];
const player = showcase.querySelector(".screening");
const film = player.querySelector("video");
const closeFilm = player.querySelector("button");
let current = 0;
let activeTrigger;
function displayProduct(index) {
  current = (index + productTabs.length) % productTabs.length;
  const key = productTabs[current].dataset.show;
  for (const tab of productTabs) tab.setAttribute("aria-pressed", String(key === tab.dataset.show));
  for (const shot of showcase.querySelectorAll("[data-shot]")) shot.setAttribute("aria-hidden", String(shot.dataset.shot !== key));
  for (const copy of showcase.querySelectorAll("[data-key]")) copy.hidden = copy.dataset.key !== key;
}
productTabs.forEach((tab, index) => {
  tab.onclick = () => displayProduct(index);
  tab.onkeydown = event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    displayProduct(current + (event.key === "ArrowRight" ? 1 : -1));
    productTabs[current].focus();
  };
});
for (const arrow of showcase.querySelectorAll("[data-direction]")) {
  arrow.onclick = () => displayProduct(current + Number(arrow.dataset.direction));
}
let touchStart;
showcase.addEventListener("touchstart", e => {
  touchStart = e.touches.length === 1 && player.hidden ? e.touches[0] : null;
}, {passive:true});
showcase.addEventListener("touchend", e => {
  if (!touchStart || !player.hidden) return;
  const dx = e.changedTouches[0].clientX - touchStart.clientX;
  const dy = e.changedTouches[0].clientY - touchStart.clientY;
  if (Math.abs(dx) > Math.max(56, Math.abs(dy)*2)) displayProduct(current + (dx < 0 ? 1 : -1));
  touchStart = null;
}, {passive:true});

const showcaseInner = showcase.querySelector(".showcase-inner");
for (const trigger of showcase.querySelectorAll(".watch")) {
  trigger.onclick = () => {
    activeTrigger = trigger;
    film.src = trigger.dataset.source;
    film.setAttribute("aria-label",trigger.textContent);
    player.hidden = false;
    showcaseInner.inert = true;
    closeFilm.focus({preventScroll:true});
    film.play().catch(() => film.focus({preventScroll:true}));
  };
}
closeFilm.onclick = () => {
  film.pause();
  film.removeAttribute("src");
  film.load();
  player.hidden = true;
  showcaseInner.inert = false;
  activeTrigger?.focus({preventScroll:true});
};
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !player.hidden && !document.fullscreenElement) closeFilm.click();
});
