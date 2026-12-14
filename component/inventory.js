"use strict";

// Each original rack position owns its stock even while its tray or bin is moving.
// Sample weights are in whole grams, with the empty bin already tared.
const packSize = 10;
const maxPacks = 36;
function createBinStock(bank, floor, slot) {
  const column = slot % 8;
  const row = Math.floor(slot / 8);
  const position = floor + column + row + (bank === 1 ? 1 : 0);
  const [sku, grams] = [["LJ-100",120], ["LJ-150",150], ["LJ-200",180]][position % 3];
  const packs = maxPacks - position % 4;
  return {sku, grams, net: packs * packSize * grams};
}
const pieceCount = item => Math.round(item.net / item.grams);

// Each stack is three packs high. The first pack removed is near the front.
function stackHeight(item, index) {
  const remaining = pieceCount(item) / packSize;
  return Math.max(0, Math.min(3, remaining - (11 - index) * 3));
}

function inventoryLocation(t, running) {
  if (!running && t === handover) return "交接位 · 可领用或补货";
  if (!running) return t === finish ? "已归位" : "在架";
  if (t < 13.77) return "在架 · 平台对层";
  if (t < 18.41) return "整层移出";
  if (t < 23.98) return "下降至第一层";
  if (t < 31.80) return "第一层 · 抓取定位";
  if (t < 40) return "单框移至交接位";
  if (t < handover) return "交接位 · 松爪";
  if (t < 42.68) return "交接位 · 重新抓取";
  if (t < 51.83) return "单框放回活动架";
  if (t < 55.17) return "第一层 · 抓取机退出";
  if (t < 58.54) return "整层返回目标层";
  if (t < 62.53) return "活动架归位";
  return "已归位 · 平台复位";
}

function setReading(id, value) {
  const el = byId(id);
  if (el.textContent !== String(value)) el.textContent = value;
}

function updateInventoryLocation(force = false) {
  const text = (paused ? "暂停 · " : "") + inventoryLocation(time, time < destination);
  if (!force && byId("board-phase").textContent === text) return;
  const atDock = time >= 40 && time < 42.68;
  const travelling = time >= 13.77 && time < 62.53;
  setReading("board-phase", text);
  updateStockBoard(travelling, atDock);
}

function updateTransferControls() {
  const count = pieceCount(selectedItem());
  const enabled = time === handover && destination === handover;
  byId("issue").disabled = !enabled || count < packSize;
  byId("restock").disabled = !enabled || count >= maxPacks * packSize;
  setReading("transfer-hint", !enabled ? "料框到达交接位后可操作"
    : count === 0 ? "料框已空，可补货" : count === maxPacks * packSize ? "满框，可领用" : "每次操作 10 片");
}

function changeStock(direction) {
  if (time !== handover || destination !== handover) return;
  const item = selectedItem();
  const next = pieceCount(item) + direction * packSize;
  if (next < 0 || next > maxPacks * packSize) return;
  item.net = next * item.grams;
  selectedTray().mesh = null;
  refresh();
}

// The rack-side preview and the inventory grid share the same bin records.
// The original bank, floor and slot identify a bin throughout the transfer.
const stockCells = [...document.querySelectorAll("#stock-board [data-cell]")].map(button => {
  const {bank, floor, slot} = button.dataset;
  return {button, bank:+bank, floor:+floor, slot:+slot,
    code:button.querySelector(".part-code"), count:button.querySelector("b")};
});

function updateStockBoard(travelling, atDock) {
  const locked = time < destination || time === handover;
  let sum = 0;
  for (const cell of stockCells) {
    const {button, bank, floor, slot} = cell;
    const tray = loadedTrays.find(t => t.side === bank && t.floor === floor);
    const item = tray.items[slot];
    const count = pieceCount(item);
    sum += count;
    const onTray = bank === choice.bank && floor === choice.floor;
    const active = onTray && slot === choice.slot;
    const state = active && atDock ? "dock" : onTray && travelling ? "moving" : "rack";
    if (cell.item !== item || cell.amount !== count) {
      cell.item = item;
      cell.amount = count;
      cell.code.textContent = item.sku;
      cell.count.textContent = count;
      button.dataset.model = item.sku;
      const label = binLabel(cell) + " · 桥架连接片 " + item.sku + " · " + count + " 片";
      button.setAttribute("aria-label", label);
      button.title = label;
    }
    if (cell.active !== active) {
      if (active) revealBank(button.closest(".board-bank"));
      button.setAttribute("aria-pressed", String(active));
      button.tabIndex = active ? 0 : -1;
      cell.active = active;
    }
    if (button.dataset.state !== state) button.dataset.state = state;
    if (button.disabled !== locked) button.disabled = locked;
  }
  setReading("stock-total", sum.toLocaleString("zh-CN"));
  setReading("board-selection", fullLabel());
  const item = selectedItem();
  setReading("board-sku", item.sku + " · " + pieceCount(item) + " 片 · " + (item.net / 1000).toFixed(1) + " kg");
  paintRackDisplay();
}

// Small displays stack the two banks in the same scrollable map.
function revealBank(bank) {
  const map = byId("bank-map");
  if (map.scrollHeight > map.clientHeight) map.scrollTop = bank.offsetTop;
}

// The distant monitor only needs a low-detail texture. Draw it when stock or
// transfer state changes, and reuse it while the camera and gripper move.
function paintRackDisplay() {
  const ctx = byId("screen-glass").getContext("2d");
  ctx.fillStyle = "#071827";
  ctx.fillRect(0, 0, 1200, 720);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = "bold 40px sans-serif";
  ctx.fillStyle = "#e6f5ff";
  ctx.fillText("全库库存", 20, 38);
  ctx.textAlign = "right";
  ctx.fillStyle = "#71dec9";
  ctx.fillText(byId("stock-total").textContent + " 片", 1180, 38);
  ctx.textAlign = "center";
  ctx.font = "bold 26px sans-serif";
  for (const x of [18,610]) {
    ctx.fillStyle = "#123d5b";
    ctx.fillRect(x, 76, 572, 36);
    ctx.fillStyle = "#e6f5ff";
    ctx.fillText(x === 18 ? "左库" : "右库", x+31, 94);
    for (let i = 0; i < 8; i++) ctx.fillText(i+1, x+95+i*64, 94);
    for (let i = 0; i < 6; i++) ctx.fillText(6-i, x+31, 158+i*90);
  }
  ctx.font = "bold 30px sans-serif";
  for (const {bank, floor, slot, button, active, amount} of stockCells) {
    const x = (bank < 0 ? 80 : 672) + (slot%8)*64;
    const y = 116 + (6-floor)*90 + (slot < 8 ? 43 : 0);
    ctx.fillStyle = active ? "#ffc453" : button.dataset.state === "moving" ? "#0873b9" : "#10314a";
    ctx.fillRect(x, y, 61, 40);
    ctx.fillStyle = active ? "#071827" : "#d3eeff";
    ctx.fillText(amount, x+30, y+21);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffc453";
  ctx.fillText(fullLabel(), 22, 685);
  ctx.textAlign = "right";
  ctx.fillStyle = "#8cebdc";
  ctx.fillText(byId("board-phase").textContent, 1178, 685);
}

function wireStockBoard() {
  const map = byId("bank-map");
  const [left, right] = map.querySelectorAll(".board-bank");
  const showingRight = () => map.scrollTop > (map.scrollHeight - map.clientHeight) / 2;
  map.onscroll = () => setReading("jump-bank", showingRight() ? "左库 ↑" : "右库 ↓");
  byId("jump-bank").onclick = () => revealBank(showingRight() ? left : right);
  byId("board-mount").onclick = byId("open-board").onclick = () => {
    const active = stockCells.find(cell => cell.active).button;
    revealBank(active.closest(".board-bank"));
    byId("stock-board").scrollIntoView({block:"nearest", behavior:"instant"});
    if (!active.disabled) active.focus({preventScroll:true});
  };
  for (const {button, bank, floor, slot} of stockCells) {
    button.onclick = () => {
      if (time < destination || time === handover) return;
      choice = {bank, floor, slot};
      time = destination = 8;
      refresh();
    };
    button.onkeydown = event => {
      const delta = {ArrowUp:-16, ArrowDown:16, ArrowLeft:-1, ArrowRight:1}[event.key];
      if (!delta) return;
      event.preventDefault();
      const row = (6 - floor) * 2 + (slot < 8 ? 1 : 0);
      const column = (bank === 1 ? 8 : 0) + slot%8;
      const index = row * 16 + column + delta;
      if (index < 0 || index >= 192 || (Math.abs(delta) === 1 && Math.floor(index/16) !== row)) return;
      const next = stockCells.find(c => c.bank === (index%16 < 8 ? -1 : 1)
        && c.floor === 6 - Math.floor(index/32) && c.slot === (Math.floor(index/16)%2 ? 0 : 8) + index%8);
      next.button.click();
      next.button.focus();
    };
  }
}
