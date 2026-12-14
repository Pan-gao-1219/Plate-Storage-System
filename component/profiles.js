"use strict";

const profileGeometry = {
  heights: Array.from({ length: 5 }, (_, index) => .68 + .785 * index),
  rackX: 5.25,
  standX: -7.21,
  limitX: -2.8,
  carrierLength: 9.4,
  profileLength: 11.8,
};

const profileStepEnds = [2, 4.8, 8, 16.4, 22.4];
const setup = [
  ["插杆选层", "人工抽出黄色横杆，插入所选层的孔位。同层作业沿用原孔位。"],
  ["小车接架", "小车沿轨道靠近，横杆向上托住活动架前端。"],
  ["沿轨牵出", "小车后退，活动架沿滚轮移至限位，后端留在货架上。"],
];
const profileModes = {
  take: {
    title: "取料",
    steps: [...setup,
      ["吊出型材", "行吊沿长度方向将型材拉出，尾部让开上层后再向上吊离。"],
      ["空架归位", "小车送回空架，横杆卸载，小车退回。"],
    ],
  },
  place: {
    title: "放料",
    steps: [...setup,
      ["吊入型材", "行吊将型材落在活动架滚轮上，沿长度方向送入。"],
      ["带料归位", "小车将带料活动架送回目标层，再卸载退回。"],
    ],
  },
};

function profilePoint(pose, dx, dy, dz) {
  // Pitch about the rear guide wheel. Its axle stays at the selected tier.
  const tail = profileGeometry.carrierLength / 2;
  const c = Math.cos(pose.pitch), s = Math.sin(pose.pitch);
  return [pose.x + tail + (dx - tail) * c + dz * s, dy,
    pose.z - (dx - tail) * s + dz * c];
}

const cargoBed = .20;
const cargoHeight = .256;

function profileExchange(time, carrier, parked) {
  const { limitX, rackX, profileLength } = profileGeometry;
  const clearX = rackX - profileLength - .34;
  const rolled = smooth(time, 7.60, 9.05);
  const raised = smooth(time, 9.05, 10.60);
  const leaving = smooth(time, 10.60, 12.15);
  const cargo = {
    x: limitX + (clearX - limitX) * rolled + (-42 - clearX) * leaving,
    z: carrier.z + 2.3 * raised, pitch: 0,
  };
  const attach = smooth(time, 6.95, 7.60);
  const approach = smooth(time, 6.2, 6.95);
  const returnTrip = smooth(time, 12.15, 14.6);
  const stow = 1 - smooth(time, 12.15, 12.60);
  const rigged = attach * stow;
  const x = parked.x + (cargo.x - parked.x) * approach * (1 - returnTrip);
  const pickupZ = cargo.z + cargoBed + cargoHeight;
  const workZ = pickupZ + 1.25;
  const yokeZ = parked.yokeZ + (workZ - parked.yokeZ) * rigged;
  return {
    cargo: time < 12.15 ? cargo : null,
    crane: { x, yokeZ, anchorX: x,
      anchorZ: yokeZ - .12 + (pickupZ - yokeZ + .12) * rigged,
      span: 1.74 * rigged, width: 1.01 - .35 * rigged, mode: "cargo" },
  };
}

function readProfileScene(stock, job, highlight, barIndex = 0) {
  const {heights, rackX, standX, limitX, carrierLength} = profileGeometry;
  const oldZ = heights[barIndex];
  const base = {stock, highlight, barY: 0, barZ: oldZ - .055, cartX: standX, guide: 0};
  if (!job) return base;

  const {index, time, mode} = job;
  const [ready, contact, atLimit, returnAt, end] = profileStepEnds;
  const z = heights[index];
  if (index !== barIndex) {
    base.barY = -3.22 * (smooth(time, 0, .58) - smooth(time, 1.37, ready));
    base.barZ += (z - oldZ) * smooth(time, .58, 1.37);
  }
  // On return the roller-supported carrier follows the identical reverse path.
  const haul = time <= returnAt ? Math.min(time, atLimit)
    : atLimit - (atLimit - ready) * (time - returnAt) / (end - returnAt);
  const approach = smooth(haul, ready, 4.13);
  const travel = smooth(haul, contact, 7.7);
  const tipRise = .058 * (smooth(haul, 4.38, contact) - smooth(haul, 7.7, atLimit));
  const carrier = {x: rackX + (limitX - rackX) * travel, z,
    pitch: Math.asin(tipRise / carrierLength)};
  base.cartX = standX + (rackX - limitX) * (approach - travel);
  base.guide = .055 * smooth(haul, 4.13, 4.38) + tipRise * (carrierLength - .29) / carrierLength;
  base.barZ += base.guide;
  const state = {...base, target: job, carrier};
  if (time >= atLimit && time <= returnAt) {
    const localTime = 6.2 + (mode === "take" ? time - atLimit : returnAt - time);
    return {...state, ...profileExchange(localTime, carrier, {x: limitX, yokeZ: heights.at(-1)+1.1})};
  }
  const loaded = mode === "take" ? time < atLimit : time > returnAt;
  return {...state, cargo: loaded ? carrier : null};
}

function addProfileRack(mesh) {
  const { heights, rackX } = profileGeometry;
  const top = heights.at(-1) + .80;
  for (const offset of [-3.8, 0, 3.8]) {
    const x = rackX + offset;
    for (const y of [-1.23, 1.23]) {
      addBox(mesh, x, y, .052, .40, .34, .104, "rail");
      addBox(mesh, x, y, top / 2, .17, .16, top, "rack");
    }
    addBox(mesh, x, 0, top - .065, .13, 2.52, .13, "rack");
  }
  for (const z of heights) {
    for (const sign of [-1, 1]) {
      addBox(mesh, rackX, sign * 1.19, z - .12, 7.8, .145, .20, "rack");
      const y = sign * .88;
      addBox(mesh, rackX, y, z - .174, 7.9, .16, .078, "rail");
      addReceiverRollers(mesh, y, z, rackX, [-3.70, -2.1, -.7, .7, 2.1, 3.5]);
      // The tail guide remains captured even with just the last part of the carrier in the bay.
      addBox(mesh, 5.70, sign * .78, z - .207, 9.00, .11, .054, "rail");
      addBox(mesh, profileGeometry.limitX + profileGeometry.carrierLength / 2 - .13,
        sign * .78, z - .145, .08, .11, .075, "marker");
    }
  }
}

function addCart(mesh, x, guide) {
  const {heights} = profileGeometry;
  const top = heights.at(-1) + .32;
  for (const y of [-1.25, 1.25]) {
    for (const dx of [-1.22, .22]) addProfileWheel(mesh, x+dx, y, .163, .103, .16);
    addBox(mesh, x-.5, y, .29, 1.77, .30, .12, "rail");
    addBox(mesh, x-.35, y, 1.3, .15, .19, 2.0, "lift");
    addBox(mesh, x-.35, y, 2.43+guide/2, .09, .12, .26+guide, "piston");
    addBox(mesh, x-.21, y, 2.60+guide, .43, .14, .09, "rail");
    for (const sign of [-1,1]) {
      addBox(mesh, x+sign*.16, y, (top+.35)/2 + guide, .10, .22, top-.35, "frameBlue");
    }
    let bottom = .35;
    for (const level of [...heights, top+.225]) {
      const upper = level-.225;
      addBox(mesh, x, y, (bottom+upper)/2+guide, .22, .22, upper-bottom, "frameBlue");
      bottom = level-.025;
    }
  }
  addBox(mesh, x-1.22, 0, .30, .17, 2.6, .10, "rail");
}

function addProfileWheel(mesh, x, y, centerZ, radius, width) {
  const wheel = [];
  addCylinder(wheel, 0, 0, -width / 2, width / 2, radius, "roller");
  for (const face of wheel) {
    mesh.push({ material: face.material,
      points: face.points.map(([a, b, c]) => [x + a, y + c, centerZ - b]),
      normal: [face.normal[0], face.normal[2], -face.normal[1]] });
  }
}

function makeCarrier(material) {
  const mesh = [];
  const half = profileGeometry.carrierLength / 2;
  for (const sign of [-1, 1]) {
    addBox(mesh, 0, sign * .88, .075, 2 * half, .13, .15, material);
    for (const dx of [-4.56, -1.54, 1.54, 4.56]) {
      addBox(mesh, dx, sign * .92, .237, .10, .13, .24, material);
    }
    addBox(mesh, -half + .055, sign * .97, .14, .11, .17, .06, material);
    addBox(mesh, half - .04, sign * .78, -.018, .12, .08, .15, material);
    addProfileWheel(mesh, half, sign * .78, -.09, .09, .105);
  }
  for (const x of [-4.40, -2.20, 0, 2.20, 4.40]) {
    addBox(mesh, x, 0, .058, .14, 1.76, .075, material);
    addProfileWheel(mesh, x, 0, cargoBed - .066, .066, 1.67);
  }
  return mesh;
}

function makeProfiles() {
  const mesh = [];
  const { profileLength } = profileGeometry;
  for (const y of [-.625, -.388, .388, .625]) {
    addBox(mesh, 0, y, cargoBed + cargoHeight / 2, profileLength, .065, cargoHeight - .056, "profileSteel");
    for (const z of [cargoBed + .014, cargoBed + cargoHeight - .014]) {
      addBox(mesh, 0, y, z, profileLength, .18, .028, "profileSteel");
    }
  }
  return mesh;
}

function addPosedPart(mesh, part, pose) {
  const c = Math.cos(pose.pitch), s = Math.sin(pose.pitch);
  for (const { points, normal: [nx, ny, nz], material } of part) {
    mesh.push({ material, points: points.map(([x, y, z]) => profilePoint(pose, x, y, z)),
      normal: [nx * c + nz * s, ny, -nx * s + nz * c] });
  }
}

// Draw the round line in three dimensions so end slings remain visible in both views.
function addProfileLine(mesh, start, end) {
  const dx = end[0] - start[0], dy = end[1] - start[1], dz = end[2] - start[2];
  const length = Math.hypot(dx, dy, dz);
  if (length < .001) return;
  const axis = [dx / length, dy / length, dz / length];
  const cross = ([a,b,c], [d,e,f]) => [b*f-c*e, c*d-a*f, a*e-b*d];
  const side = cross(axis, Math.abs(axis[1]) < .85 ? [0,1,0] : [1,0,0]);
  const n = Math.hypot(...side);
  const u = side.map(value => value / n), v = cross(axis, u);
  const ring = [u, v, u.map(x => -x), v.map(x => -x)];
  const offset = (point, radial) => point.map((value, i) => value + .026 * radial[i]);
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    mesh.push({ material: "cable", normal: a.map((value, j) => (value + b[j]) / Math.SQRT2),
      points: [offset(start, a), offset(start, b), offset(end, b), offset(end, a)] });
  }
}

function addProfileCrane(mesh, crane) {
  const { x, yokeZ, anchorX, anchorZ, span, width } = crane;
  addProfileLine(mesh, [x, 0, yokeZ + .65], [x, 0, yokeZ + 15]);
  addBox(mesh, x, 0, yokeZ + .63, .20, .23, .25, "profileStand");
  addBox(mesh, x, 0, yokeZ, .14, 2.1, .10, "hoist");
  for (const sign of [-1, 1]) {
    addProfileLine(mesh, [x, 0, yokeZ + .54], [x, sign, yokeZ + .035]);
    const top = [x, sign, yokeZ - .04];
    const offsets = span > .018 ? [-span, span] : [0];
    for (const dx of offsets) {
      addProfileLine(mesh, top, [anchorX + dx, sign * width, anchorZ]);
    }
  }
  if (crane.mode === "cargo" && span > .08) {
    for (const dx of [-span, span]) {
      addBox(mesh, anchorX + dx, 0, anchorZ + .027, .085, 2 * width, .054, "hoist");
    }
  }
}

const fixedProfileMesh = [];
addProfileRack(fixedProfileMesh);
colors.frameBlue = [74,165,197];
colors.yellowBar = [255,204,39];
for (const y of [-1.25,1.25]) addBox(fixedProfileMesh, -3.84, y, .03, 10.20, .15, .06, "roller");
const profileCarrierMesh = makeCarrier("profileCarrier");
const selectedCarrierMesh = makeCarrier("profileSelected");
const profileLoadMesh = makeProfiles();
const storedProfileParts = profileGeometry.heights.map(z => {
  const pose = { x: profileGeometry.rackX, z, pitch: 0 };
  const rack = [], selected = [], load = [];
  addPosedPart(rack, profileCarrierMesh, pose);
  addPosedPart(selected, selectedCarrierMesh, pose);
  addPosedPart(load, profileLoadMesh, pose);
  return { rack, selected, load };
});
const profileView = {
  halfLength: 13.55, halfDepth: 1.6, height: 6.85, widthSpan: 28.5,
  heightSpan: 9.3, gridLength: 14, shadows: [[5.25, 4.15]],
};

class ProfileScene extends Scene {
  constructor(canvas) {
    super(canvas, profileView);
  }

  buildMesh(state) {
    const mesh = [...fixedProfileMesh];
    const x = state.cartX;
    addCart(mesh, x, state.guide);
    addBox(mesh, x, state.barY, state.barZ - .07, .175, 3.1, .14, "yellowBar");
    addBox(mesh, x, state.barY - 1.55, state.barZ - .07, .25, .08, .21, "yellowBar");
    for (const [index, parts] of storedProfileParts.entries()) {
      if (state.target?.index === index) continue;
      mesh.push(...(state.highlight?.index === index ? parts.selected : parts.rack));
      if (state.stock.rack[index]) mesh.push(...parts.load);
    }
    if (state.carrier) addPosedPart(mesh, selectedCarrierMesh, state.carrier);
    if (state.cargo) addPosedPart(mesh, profileLoadMesh, state.cargo);
    if (state.crane) addProfileCrane(mesh, state.crane);
    return mesh;
  }

  labels(state) {
    return [[profileGeometry.standX, "轨道小车 · 插杆", !!state.target],
      [profileGeometry.rackX, "型材存放架", !!state.target]];
  }
}
