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

function updateInventoryLocation() {
  const text = (paused ? "暂停 · " : "") + inventoryLocation(time, time < destination);
  if (byId("bin-state").textContent === text) return;
  const atDock = time >= 40 && time < 42.68;
  const travelling = time >= 13.77 && time < 62.53;
  setReading("bin-state", text);
  byId("bin-state").dataset.phase = paused ? "paused" : atDock ? "dock" : travelling ? "moving" : "rack";
  const onTray = travelling ? selectedTray().items.length : 0;
  setReading("on-shelf", loadedTrays.length * selectedTray().items.length - onTray);
  setReading("in-transit", onTray - Number(atDock));
  setReading("at-dock", Number(atDock));
}

function updateBinReading() {
  const item = selectedItem();
  const count = pieceCount(item);
  setReading("piece-count", count);
  setReading("sku", item.sku);
  setReading("piece-weight", item.grams);
  setReading("net-weight", (item.net / 1000).toFixed(1));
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
