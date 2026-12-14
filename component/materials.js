"use strict";

// Scene units and cue times follow the 68 s CNC demonstration. The two
// operator commands meet at the instant when the gripper has cleared the bin.
const bay = 10.715, baseZ = .777, bed = .105, binHeight = .590;
const levelZ = floor => baseZ + .86 * (floor - 1);
const offset = slot => [1.33 * (slot % 8 - 3.5), slot < 8 ? -.746 : .746];
const handover = 41.25, finish = 68;
Object.assign(colors, {
  monitorStand: [69, 93, 119], monitorFoot: [34, 54, 72], monitorRim: [173, 197, 214],
  monitorBlack: [5, 14, 21], powerLed: [53, 255, 177],
  binRim: [152, 186, 211], binSteel: [94, 134, 168], binGold: [255, 185, 45],
  zinc: [225, 235, 244], satin: [197, 213, 230], plateEdge: [105,133,154],
  glint: [249,252,255], slot: [44,62,85],
  frame: [68, 115, 151], binTray: [51, 113, 231], green: [59, 171, 124], teal: [36, 188, 196],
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

// Open-front bins have a shallow retaining lip and a full-height reinforced rim.
// Full stacks stop at .558, below the .590 rim and the gripper crossbar.
function addBin(mesh, x, y, z, item, gold = false, detail = false) {
  const shade = gold ? "binGold" : "binSteel";
  const trim = gold ? "hoist" : "binRim";
  const box = (cx, cy, cz, w, d, h, color) =>
    addBox(mesh, x+cx, y+cy, z+cz, w, d, h, color);
  box(0, 0, .037, 1.2, 1.30, .074, shade);
  box(0, -.621, .13, 1.2, .058, .112, shade);
  box(0, .621, .332, 1.2, .058, .516, shade);
  for (const side of [-1,1]) box(.57*side, -.029, .332, .06, 1.242, .516, shade);
  box(0, -.621, .562, 1.08, .058, .056, trim);
  if (gold) {
    for (const side of [-1,1]) box(.507*side, -.621, .36, .066, .058, .348, shade);
    box(0, -.652, .105, .46, .006, .098, "rail");
    box(0, -.656, .105, .34, .003, .042, "steel");
  }

  // One stack per footprint in the big scene. The inspection view adds pack
  // seams, machined edges and the slotted mounting holes of the top plate.
  for (let index = 0; index < 12; index++) {
    const n = stackHeight(item, index);
    if (!n) continue;
    const dx = index % 2 ? -.26 : .26;
    const dy = (Math.floor(index / 2) - 2.5) * .192;
    const h = n * .16;
    const top = .074 + h;
    const steel = index % 4 < 2 ? "zinc" : "satin";
    if (!gold) {
      // The rails hide the stack ends at this scale. Only the top and front
      // surfaces are visible through the narrow gap between containers.
      const l = x+dx-.243, r = x+dx+.243, f = y+dy-.083, b = y+dy+.083;
      const a = [l,f,z+top], c = [r,f,z+top];
      mesh.push({points:[a,c,[r,b,z+top],[l,b,z+top]],normal:[0,0,1],material:steel});
      if (index < 2 || n > stackHeight(item, index-2)) {
        mesh.push({points:[a,c,[r,f,z+.074],[l,f,z+.074]],normal:[0,-1,0],material:"satin"});
      }
      continue;
    }
    box(dx, dy, .074 + h/2, .486, .166, h, steel);
    if (!detail) continue;
    for (let k = 1; k < n * 5; k++) {
      box(dx, dy - .0835, .074 + k*.032, .483, .002, k % 5 ? .006 : .012, "plateEdge");
    }
    box(dx, dy - .079, top + .001, .482, .008, .002, "glint");
    for (const u of [-.17, -.068, .068, .17]) {
      box(dx + u, dy, top + .001, .065, .048, .002, "glint");
      box(dx + u, dy, top + .003, .061, .038, .002, "slot");
    }
  }
}

function addBinTray(mesh, x, z, tray, skip = -1) {
  addBox(mesh, x, 0, z + bed/2, 10.65, 3.06, bed, "binTray");
  tray.items.forEach((item, slot) => {
    if (slot === skip) return;
    const [dx, dy] = offset(slot);
    addBin(mesh, x + dx, dy, z + bed, item);
  });
}

function loadTrays() {
  loadedTrays.length = 0;
  for (const side of [-1,1]) {
    for (let floor = 1; floor <= 6; floor++) {
      const items = Array.from({length:16}, (_, slot) => createBinStock(side, floor, slot));
      loadedTrays.push({side, floor, items, mesh:null});
    }
  }
}

const selectedTray = () => loadedTrays.find(tray => tray.side === choice.bank && tray.floor === choice.floor);
const selectedItem = () => selectedTray().items[choice.slot];


// The screen sits clear of both the outermost rack and the crane's travel.
const sign = {x:23.65, y:-.5, bottom:1.68, width:11.1, height:6.66};
function addMonitor(mesh) {
  const {x,y,bottom,width,height} = sign;
  const middle = bottom + height/2;
  const box = (dx, dy, dz, w, d, h, color) => addBox(mesh,x+dx,y+dy,dz,w,d,h,color);
  for (const side of [-1,1]) {
    const stand = side * 3.65;
    box(stand, .26,.09,1.6,2.1,.18,"monitorFoot");
    box(stand, .26,.245,.94,.97,.13,"monitorRim");
    box(stand, .26,1.28,.52,.51,2.12,"monitorStand");
    box(stand-.14,-.004,.85,.075,.023,1.12,"binRim");
    for (const dx of [-.59,.59]) box(stand+dx,-.48,.215,.123,.126,.07,"steel");
  }
  box(0,.35,middle,width+.2,.6,height+.24,"monitorStand");
  box(0,.13,middle-.07,width+.51,.26,height+.63,"monitorRim");
  box(0,-.016,middle-.07,width+.42,.04,height+.53,"monitorFoot");
  box(0,-.048,middle,width+.08,.04,height+.08,"monitorBlack");
  box(0,-.052,bottom-.2,1.16,.018,.065,"binRim");
  box(width/2-.32,-.052,bottom-.2,.19,.018,.085,"powerLed");
}

// The warehouse camera is orthographic. Project three corners to map the live
// HTML display precisely onto the metal frame, including while rotating.
function placeMonitor(project) {
  if (!byId("stock-board").inert) return;
  const {x,y,bottom,width,height} = sign;
  const [left, top] = project([x-width/2,y-.07,bottom+height]);
  const [right, high] = project([x+width/2,y-.07,bottom+height]);
  const [, low] = project([x-width/2,y-.07,bottom]);
  const mount = byId("board-mount");
  const matrix = [(right-left)/1200,(high-top)/1200,0,(low-top)/720,left,top];
  mount.style.transform = "matrix(" + matrix.join(",") + ")";
  const [cx, cy] = project([x,y-.75,0]);
  const trigger = byId("open-board");
  trigger.style.left = cx + "px";
  trigger.style.top = "min(" + (cy+12) + "px, 100% - 38px)";
}

const binFrame = [];
addMonitor(binFrame);
const loadedTrays = [];
for (const side of [-1, 1]) {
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
  // The rear row can be fully occluded. Track the projected bin position even
  // when the rack is seen from the front, without drawing cargo through steel.
  drawMarker(ctx, {picked}, project, scale) {
    placeMonitor(project);
    const [x, y] = project([picked[0], picked[1], picked[2] + binHeight/2]);
    const halfW = Math.max(9, scale*(.6*Math.cos(this.yaw) + .65*Math.abs(Math.sin(this.yaw))) + 2);
    const halfH = Math.max(7, .30*scale*Math.cos(this.elevation) + halfW*Math.sin(this.elevation) + 2);
    const length = Math.min(8, halfH*.58);
    ctx.save();
    ctx.beginPath();
    for (const a of [-1,1]) for (const b of [-1,1]) {
      ctx.moveTo(x+a*(halfW-length), y+b*halfH);
      ctx.lineTo(x+a*halfW, y+b*halfH);
      ctx.lineTo(x+a*halfW, y+b*(halfH-length));
    }
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = "#081829be";
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffcf54";
    ctx.stroke();
    ctx.restore();
  }
  buildMesh(s) {
    const mesh = [...binFrame];
    for (const shelf of loadedTrays) {
      if (shelf.side === s.bank && shelf.floor === s.floor) continue;
      if (!shelf.mesh) {
        shelf.mesh = [];
        addBinTray(shelf.mesh, shelf.side * bay, levelZ(shelf.floor), shelf);
      }
      mesh.push(...shelf.mesh);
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
    addBinTray(mesh, s.x, s.z, selectedTray(), s.slot);
    addBin(mesh, ...s.picked, selectedItem(), true);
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
  centerX: 6.7, halfLength: 22.85, halfDepth: 3.8, height: 8.65, widthSpan: 49,
  heightSpan: 12, gridLength: 24, shadows: [[-bay,5.25],[0,5.25],[bay,5.25],[sign.x,5.7]],
});
const initialChoice = {bank:-1, floor:6, slot:6};
let choice = {...initialChoice};
let time = 8, destination = 8, paused = false, animation = 0, previous = 0;
const controls = document.querySelectorAll(".panel [data-bank],.panel [data-floor],.panel [data-slot]");
const steps = [...document.querySelectorAll("#steps li")];
const renderScene = () => scene.render(binPose(time, choice));
const binLabel = ({bank, floor, slot}) => (bank < 0 ? "左库" : "右库") + " " + floor + " 层 · "
  + (slot < 8 ? "前排 " : "后排 ") + (slot%8 + 1) + " 号";
const fullLabel = () => binLabel(choice);
// Use the same bin geometry at a larger scale for inspecting the load.
class BinDetail extends Scene {
  constructor(canvas) {
    super(canvas, {height:binHeight, widthSpan:1.78, heightSpan:1.75, centered:true,
      halfLength:.6, halfDepth:.65, shadows:[], gridLength:0});
    this.yaw = -.32;
    this.elevation = .77;
  }
  labels() { return []; }
  buildMesh(item) {
    const mesh = [];
    addBin(mesh, 0, 0, 0, item, true, true);
    return mesh;
  }
}
const preview = new BinDetail(byId("bin-preview"));
const binDetail = new BinDetail(byId("bin-enlarged"));
const inspect = byId("bin-focus");
function renderBinDetails() {
  const item = selectedItem();
  preview.render(item);
  if (!inspect.hidden) binDetail.render(item);
}
function showDetail(open) {
  inspect.hidden = !open;
  byId("bin-zoom").setAttribute("aria-expanded", String(open));
  if (open) {
    binDetail.render(selectedItem());
    inspect.scrollIntoView({block:"nearest", behavior:"instant"});
    byId("close-focus").focus({preventScroll:true});
  }
}
byId("bin-zoom").onclick = () => showDetail(inspect.hidden);
byId("close-focus").onclick = () => {
  showDetail(false);
  byId("bin-zoom").focus({preventScroll:true});
};
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !inspect.hidden) byId("close-focus").click();
});
for (const button of document.querySelectorAll(".views button")) {
  button.addEventListener("click", () => showDetail(false));
}
const detailResize = new ResizeObserver(renderBinDetails);
detailResize.observe(preview.canvas);
detailResize.observe(binDetail.canvas);
byId("issue").onclick = () => changeStock(-1);
byId("restock").onclick = () => changeStock(1);

const currentStep = () => [13.77,23.98,handover,55.17,finish].findIndex(t => t > time);
function updatePanel() {
  const running = time < destination, waiting = time === handover && !running;
  const phase = currentStep();
  updateBinReading();
  byId("inventory").classList.toggle("is-busy", running || waiting);
  byId("inventory").classList.toggle("is-docked", waiting);
  for (const control of controls) {
    const key = Object.keys(control.dataset)[0];
    control.setAttribute("aria-pressed", String(Number(control.dataset[key]) === choice[key]));
    control.disabled = running || waiting;
  }
  byId("target").textContent = fullLabel();
  byId("bin-zoom").setAttribute("aria-label", "查看" + fullLabel() + "料框特写");
  byId("run").textContent = (destination === finish && running) || waiting ? "放回原位" : "取出料框";
  byId("run").disabled = running;
  byId("pause").disabled = !running;
  byId("pause").textContent = paused ? "继续演示" : "暂停演示";
  byId("status").textContent = paused ? "演示已暂停" : running ? steps[phase].firstElementChild.textContent
    : waiting ? "料框已到交接位" : time === finish ? "整层归库完成" : "等待取框";
  byId("detail").textContent = running ? steps[phase].lastElementChild.textContent
    : waiting ? "可领用或补入连接片，完成后点击“放回原位”。"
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
  const lastStep = currentStep();
  time = Math.min(destination, time + dt * .003);
  if (choice.floor === 1) {
    for (const [a,b] of [[8,13.77],[18.41,23.98],[62.53,67.01]]) {
      if (time >= a && time < b) time = b;
    }
  }
  renderScene();
  if (time === destination || lastStep !== currentStep()) updatePanel();
  updateInventoryLocation();
  byId("progress").value = time - 8;
  if (time < destination) animation = requestAnimationFrame(tick);
}
function refresh() {
  cancelAnimationFrame(animation);
  previous = 0;
  updatePanel();
  updateInventoryLocation(true);
  renderBinDetails();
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
  showDetail(false);
  if (time === handover) destination = finish;
  else { time = 8; destination = handover; }
  refresh();
  const compact = window.matchMedia("(max-width:880px)").matches;
  byId("inventory").scrollIntoView({block:compact ? "start" : "nearest", behavior:"instant"});
};
byId("pause").onclick = () => { paused = !paused; refresh(); };
byId("reset").onclick = () => {
  showDetail(false);
  loadTrays();
  choice = {...initialChoice};
  time = destination = 8;
  paused = false;
  refresh();
};
wireStockBoard();
loadTrays();
refresh();
