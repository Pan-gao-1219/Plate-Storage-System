"use strict";

// Scene units and cue times follow the 68 s CNC demonstration. The two
// operator commands meet at the instant when the gripper has cleared the bin.
const bay = 10.715, baseZ = .777, bed = .105, binHeight = .590;
const levelZ = floor => baseZ + .86 * (floor - 1);
const offset = slot => [1.33 * (slot % 8 - 3.5), slot < 8 ? -.746 : .746];
const handover = 41.25, finish = 68;
Object.assign(colors, {
  binRim: [158, 181, 196], binWell: [91, 120, 142], binGold: [255, 185, 45],
  frame: [68, 115, 151], orange: [209, 99, 56], green: [59, 171, 124], teal: [36, 188, 196],
});

function binPose(t, {bank, floor, slot}) {
  const motion = (begin, end) => {
    const q = Math.min(1, Math.max(0, (t - begin) / (end - begin)));
    return q * q * (3 - 2 * q);
  };
  const level = levelZ(floor);
  const deck = baseZ + (level - baseZ) * (motion(8.03,13.1) - motion(19.12,23.38)
    + motion(55.17,58.02) - motion(63.02,67.01));
  const x = bank * bay * (1 - motion(13.77,18.41) + motion(58.54,62.53));
  const z = t >= 18.41 && t <= 58.54 ? deck : level;
  const [dx, dy] = offset(slot);
  const seek = motion(23.98,27.19) - motion(55.18,57.96);
  const cross = motion(34.16,37.24) - motion(45.45,48.99);
  const gx = -2.58 * (1 - seek) + dx * (seek - cross);
  const gy = -3.01 * (1 - seek) + dy * (seek - cross) - 3.04 * cross;
  const holdZ = baseZ + bed + binHeight;
  const gz = 6.035 - (6.035 - holdZ) * (motion(27.68,30.91) - motion(52.47,55.15))
    + (2.45 - holdZ) * (motion(31.80,34.08) - motion(49.49,51.83))
    - (2.45 - .004 - binHeight) * (motion(37.68,40) - motion(42.68,45.04))
    + .38 * (motion(40.53,41.23) - motion(41.51,42.12));
  const grip = motion(31.04,31.56) - motion(40.05,40.4) + motion(42.18,42.53) - motion(51.95,52.34);
  let picked = [x + dx, dy, z + bed];
  if (t >= 40 && t <= 42.68) picked = [0, -3.04, .004];
  else if (t >= 31.8 && t < 51.83) picked = [gx, gy, gz - binHeight];
  return {bank, floor, slot, deck, x, z, gx, gy, gz, grip, picked};
}

function addBin(mesh, x, y, z, gold = false) {
  const shade = gold ? "binGold" : "steel";
  addBox(mesh, x, y, z + binHeight/2, 1.2, 1.30, binHeight, shade);
  addBox(mesh, x, y, z + binHeight + .002, 1.065, 1.16, .004, gold ? "profileCarrier" : "binWell");
  addBox(mesh, x, y - .655, z + .36, .51, .015, .105, gold ? "rail" : "binRim");
}

function addBinTray(mesh, x, z, skip = -1) {
  addBox(mesh, x, 0, z + bed/2, 10.65, 3.06, bed, "orange");
  for (let slot = 0; slot < 16; ++slot) {
    if (slot === skip) continue;
    const [dx, dy] = offset(slot);
    addBin(mesh, x + dx, dy, z + bed);
  }
}

const binFrame = [];
const loadedTrays = [];
for (const side of [-1, 1]) {
  for (let floor = 1; floor <= 6; ++floor) {
    const mesh = [];
    addBinTray(mesh, side * bay, levelZ(floor));
    loadedTrays.push({side, floor, mesh});
  }
  for (const y of [-1.65, 1.65]) {
    for (const dx of [-5.23,-2.62,0,2.62,5.23]) {
      const x = side * bay + dx;
      addBox(binFrame, x, y, 2.92, .125, .15, 5.84, "frame");
      addBox(binFrame, x, y, .06, .29, .30, .12, "rail");
    }
    for (let f = 1; f <= 6; ++f) addBox(binFrame, side * bay, y * .91, levelZ(f)-.057, 10.64, .24, .114, "frame");
  }
  addBox(binFrame, side * 5.438, -.69, 6.55, .19, 5.82, .18, "frame");
  for (const y of [-2.034, 2.034]) {
    addBox(binFrame, side * 5.438, y, 6.09, .44, .48, .43, "frame");
    addBox(binFrame, side * 5.438, y, 6.38, .19, .19, .25, "rail");
    addBox(binFrame, side * 5.56, y * .86, 5.84, .25, .40, .19, "frame");
  }
}
class BinScene extends Scene {
  labels(s) {
    return [[-bay,"左库",s.bank < 0], [0,"中央平台",s.x === 0], [bay,"右库",s.bank > 0]];
  }
  buildMesh(s) {
    const mesh = [...binFrame];
    for (const shelf of loadedTrays) {
      if (shelf.side !== s.bank || shelf.floor !== s.floor) mesh.push(...shelf.mesh);
    }
    const {deck, gx, gy, gz} = s;
    for (const sign of [-1,1]) {
      addBox(mesh, 0, sign * 1.53, deck - .11, 10.70, .23, .22, "green");
      for (const y of [-2.034, 2.034]) {
        const x = sign * 5.438;
        addBox(mesh, x, y, (deck + 6.09)/2, .04, .04, 6.09 - deck, "cable");
        addBox(mesh, x, y * .87, deck - .095, .39, .78, .19, "green");
      }
    }
    for (let i = -4; i <= 4; ++i) addBox(mesh, i*1.29, 0, deck - .08, .16, 3, .16, "green");
    addBinTray(mesh, s.x, s.z, s.slot);
    addBin(mesh, ...s.picked, true);
    addBox(mesh, 0, gy, 6.75, 11.17, .22, .22, "teal");
    addBox(mesh, gx, gy, 6.91, .71, .6, .26, "teal");
    addBox(mesh, gx, gy, (6.64 + gz)/2, .17, .18, 6.64 - gz, "piston");
    addBox(mesh, gx, gy, gz + .135, 1.27, .68, .18, "teal");
    for (const sign of [-1,1]) {
      addBox(mesh, gx + sign * (.645 - .03 * s.grip), gy, gz - .01, .03, .82, .25, "teal");
    }
    return mesh;
  }
}

const byId = id => document.getElementById(id);
const canvas = byId("scene");
const scene = new BinScene(canvas, {
  halfLength: 16.1, halfDepth: 3.8, height: 7.1, widthSpan: 35.7,
  heightSpan: 12, gridLength: 17, shadows: [[-bay,5.25],[0,5.25],[bay,5.25]],
});
const initialChoice = {bank:-1, floor:6, slot:6};
let choice = {...initialChoice};
let time = 8, destination = 8, paused = false, animation = 0, previous = 0;
const controls = document.querySelectorAll("[data-bank],[data-floor],[data-slot]");
const steps = [...document.querySelectorAll("#steps li")];
const renderScene = () => scene.render(binPose(time, choice));
const fullLabel = () => (choice.bank < 0 ? "左库" : "右库") + " " + choice.floor + " 层 · "
  + (choice.slot < 8 ? "前排 " : "后排 ") + (choice.slot%8 + 1) + " 号";
function updatePanel() {
  const running = time < destination, waiting = time === handover;
  const phase = [13.77,23.98,handover,55.17,finish].findIndex(t => t > time);
  for (const control of controls) {
    const key = Object.keys(control.dataset)[0];
    control.setAttribute("aria-pressed", String(Number(control.dataset[key]) === choice[key]));
    control.disabled = running || waiting;
  }
  byId("target").textContent = fullLabel();
  byId("run").textContent = (destination === finish && running) || waiting ? "放回原位" : "取出料框";
  byId("run").disabled = running;
  byId("pause").disabled = !running;
  byId("pause").textContent = paused ? "继续演示" : "暂停演示";
  byId("status").textContent = paused ? "演示已暂停" : running ? steps[phase].firstElementChild.textContent
    : waiting ? "料框已到交接位" : time === finish ? "整层归库完成" : "等待取框";
  byId("detail").textContent = running ? steps[phase].lastElementChild.textContent
    : waiting ? "点击“放回原位”，将这一框送回" + fullLabel() + "。"
    : fullLabel() + "，可切换货架、层位和框号。";
  steps.forEach((item, i) => {
    item.dataset.state = time === finish || (time > 8 && i < phase) ? "done"
      : running && phase === i ? "current" : "";
  });
  byId("progress").value = time - 8;
}
function tick(now) {
  if (paused) return;
  const dt = previous ? Math.min(now - previous, 120) : 0;
  previous = now;
  const last = time;
  time = Math.min(destination, time + dt * .003);
  if (choice.floor === 1) {
    for (const [a,b] of [[8,13.77],[18.41,23.98],[62.53,67.01]]) {
      if (time >= a && time < b) time = b;
    }
  }
  renderScene();
  if (time === destination || [13.77,23.98,handover,55.17].some(t => last < t && t <= time)) updatePanel();
  byId("progress").value = time - 8;
  if (time < destination) animation = requestAnimationFrame(tick);
}
function refresh() {
  cancelAnimationFrame(animation);
  previous = 0;
  updatePanel();
  renderScene();
  if (!paused && time < destination) animation = requestAnimationFrame(tick);
}
for (const control of controls) {
  control.onclick = () => {
    const key = Object.keys(control.dataset)[0];
    choice[key] = Number(control.dataset[key]);
    time = destination = 8;
    refresh();
  };
}
byId("run").onclick = () => {
  if (time === handover) destination = finish;
  else { time = 8; destination = handover; }
  refresh();
};
byId("pause").onclick = () => { paused = !paused; refresh(); };
byId("reset").onclick = () => {
  choice = {...initialChoice};
  time = destination = 8;
  paused = false;
  refresh();
};
refresh();
