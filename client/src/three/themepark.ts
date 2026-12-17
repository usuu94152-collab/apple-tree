// Theme park at golden hour: a roller coaster with a lift hill, drops and a helix,
// a Ferris wheel, a carousel, snack stands, an entrance gate - and now and then fireworks.
import * as THREE from "three";
import {
  C,
  Instancer,
  canvasTexture,
  lowStud,
  mesh,
  plastic,
  roundBox,
} from "./kit";
import { Stage } from "./stage";
import { Vehicle } from "./train";
import { shadowSun, skyBackground } from "./stationStage";
import { play } from "../game/sound";

const PY = 3.6,
  RAIL_Y = 0,
  CAR_LEN = 3.8,
  GAP = 0.5,
  PLAT = { x0: -20, x1: 9, z0: 16.4, z1: 23.6 };

// The coaster circuit (a closed, smooth curve through these points).
const POINTS: [number, number, number][] = [
  [-26, 3, 14],
  [-6, 3, 14],
  [10, 3, 14],
  [21, 3.4, 10],
  [26, 6, 1],
  [26, 30, -24],
  [23, 32.5, -31],
  [13, 9, -38],
  [0, 4, -35],
  [-12, 17, -31],
  [-25, 6, -24],
  [-37, 9, -14],
  [-42, 14, -2],
  [-36, 18, 6],
  [-44, 11, 4],
  [-40, 5, 12],
];
const curve = new THREE.CatmullRomCurve3(
  POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
  "centripetal",
);
const LOOP = curve.getLength();
const SAMPLES = 900;
const heights: number[] = [];
for (let i = 0; i <= SAMPLES; i++)
  heights.push(curve.getPointAt(i / SAMPLES).y);
const nearestS = (x: number, y: number, z: number) => {
  let best = 0,
    bd = Infinity;
  const v = new THREE.Vector3(x, y, z);
  for (let i = 0; i < SAMPLES; i++) {
    const d = curve.getPointAt(i / SAMPLES).distanceToSquared(v);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return (best / SAMPLES) * LOOP;
};
const STOP = nearestS(3, 3, 14);
const LIFT = nearestS(26, 6, 1);
const CREST = (heights.indexOf(Math.max(...heights)) / SAMPLES) * LOOP;
const TOP = Math.max(...heights);
const mod = (a: number) => ((a % LOOP) + LOOP) % LOOP;

const UP = new THREE.Vector3(0, 1, 0);
function frameAt(s: number) {
  const u = mod(s) / LOOP;
  const p = curve.getPointAt(u),
    t = curve.getTangentAt(u);
  const t2 = curve.getTangentAt(mod(s + 2) / LOOP);
  const yaw = Math.atan2(-t.z, t.x),
    yaw2 = Math.atan2(-t2.z, t2.x);
  let turn = yaw2 - yaw;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  // Lean into the turns, and climb or dive with the track.
  const bank = THREE.MathUtils.clamp(-turn * 2.4, -0.7, 0.7);
  return {
    p,
    t,
    yaw,
    climb: Math.asin(THREE.MathUtils.clamp(t.y, -1, 1)),
    bank,
  };
}
function ride(s: number) {
  const f = frameAt(s);
  return {
    x: f.p.x,
    z: f.p.z,
    y: f.p.y,
    yaw: f.yaw,
    roll: f.climb,
    pitch: f.bank,
  };
}
/** Slow out of the station, slow up the chain, then gravity does the rest. */
function speedAt(s: number) {
  const d = mod(s - STOP),
    dLift = mod(LIFT - STOP),
    dCrest = mod(CREST - STOP);
  if (d < dLift) return 0.8;
  if (d < dCrest) return 0.55;
  const y = heights[Math.round((mod(s) / LOOP) * SAMPLES)] ?? 3;
  return Math.min(2.4, 0.75 + 0.32 * Math.sqrt(Math.max(0, TOP - y + 1)));
}

const glow = (color: string, k = 2.5) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: k,
    roughness: 0.4,
  });

/** One coaster car with two seats side by side. Local: forward +x, platform side +z. */
export function buildCoasterCar(color: string, lead: boolean): Vehicle {
  const g = new THREE.Group();
  g.rotation.order = "YXZ";
  const chassis = mesh(
    roundBox(CAR_LEN - 0.2, 0.5, 2.4, 0.15),
    plastic(C.darkGray),
  );
  chassis.position.y = 0.5;
  g.add(chassis);
  const wheels: THREE.Mesh[] = [];
  for (const x of [-1.2, 1.2])
    for (const z of [-1.1, 1.1]) {
      const w = mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12).rotateX(Math.PI / 2),
        plastic(C.lightGray, { metal: 0.6 }),
      );
      w.position.set(x, 0.3, z);
      g.add(w);
      wheels.push(w);
    }
  const tub = mesh(
    roundBox(CAR_LEN, 1.4, 2.9, 0.5),
    plastic(color, { rough: 0.2 }),
  );
  tub.position.y = 1.35;
  g.add(tub);
  const stripe = mesh(
    roundBox(CAR_LEN + 0.05, 0.25, 2.95, 0.1),
    plastic(C.white),
    false,
  );
  stripe.position.y = 1.55;
  g.add(stripe);
  const back = mesh(
    roundBox(0.45, 1.5, 2.6, 0.2),
    plastic(color, { rough: 0.2 }),
  );
  back.position.set(-CAR_LEN / 2 + 0.3, 2.5, 0);
  g.add(back);
  const bar = mesh(roundBox(0.25, 0.25, 2.3, 0.1), plastic(C.yellow));
  bar.position.set(0.7, 2.45, 0);
  g.add(bar);
  if (lead) {
    const nose = mesh(
      roundBox(1.5, 1.8, 2.9, 0.6),
      plastic(color, { rough: 0.2 }),
    );
    nose.position.set(CAR_LEN / 2 + 0.55, 1.6, 0);
    g.add(nose);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.4),
      new THREE.MeshStandardMaterial({
        map: canvasTexture(256, 150, (c) => {
          c.fillStyle = "#ffffff";
          for (const x of [78, 178]) {
            c.beginPath();
            c.arc(x, 58, 30, 0, Math.PI * 2);
            c.fill();
          }
          c.fillStyle = "#1b2a34";
          for (const x of [84, 184]) {
            c.beginPath();
            c.arc(x, 62, 15, 0, Math.PI * 2);
            c.fill();
          }
          c.strokeStyle = "#1b2a34";
          c.lineWidth = 10;
          c.lineCap = "round";
          c.beginPath();
          c.arc(128, 92, 38, 0.2, Math.PI - 0.2);
          c.stroke();
        }),
        transparent: true,
        roughness: 0.4,
      }),
    );
    face.rotation.y = Math.PI / 2;
    face.position.set(CAR_LEN / 2 + 1.31, 1.75, 0);
    g.add(face);
  }
  return {
    group: g,
    length: CAR_LEN + (lead ? 1.2 : 0),
    wheels,
    seats: [
      new THREE.Vector3(-0.2, -0.1, 0.72),
      new THREE.Vector3(-0.2, -0.1, -0.72),
    ],
    seatYaw: [Math.PI / 2, Math.PI / 2],
  };
}

export function themeparkStage(): Stage {
  const root = new THREE.Group(),
    inst = new Instancer();
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = root,
    cast = true,
  ) => {
    const m = mesh(geo, mat, cast);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const X0 = -64,
    X1 = 64,
    Z0 = -56,
    Z1 = 36;
  const table = mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({ color: "#8a6446", roughness: 0.75 }),
    false,
    true,
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -3.8;
  root.add(table);
  add(
    roundBox(X1 - X0, 3.2, Z1 - Z0, 0.2),
    plastic(C.darkGray),
    0,
    -2.0,
    (Z0 + Z1) / 2,
  );
  add(
    roundBox(X1 - X0, 0.4, Z1 - Z0, 0.05),
    plastic("#6fbf5f"),
    0,
    -0.2,
    (Z0 + Z1) / 2,
  );

  // Paved promenade along the front and a path to the rides.
  const paved = (x: number, z: number) =>
    z > 24 ||
    (Math.abs(x - 30) < 4 && z > -26) ||
    (Math.abs(z - 4) < 3.5 && x > 8 && x < 50);
  for (let x = X0 + 1; x < X1; x += 2)
    for (let z = Z0 + 1; z < Z1; z += 2)
      if (paved(x, z))
        inst.add(
          "pave" + ((x + z) % 4 === 0 ? "a" : "b"),
          roundBox(1.94, 0.2, 1.94, 0.04, 1),
          plastic((x + z) % 4 === 0 ? "#f1dcb8" : "#e6cfa6", { rough: 0.6 }),
          [x, 0.1, z],
          [0, 0, 0],
          [1, 1, 1],
          false,
        );
      else
        for (const dx of [-0.5, 0.5])
          for (const dz of [-0.5, 0.5])
            inst.add(
              "stud",
              lowStud,
              plastic("#6fbf5f"),
              [x + dx, 0, z + dz],
              [0, 0, 0],
              [1, 1, 1],
              false,
            );

  // Coaster track: two red rails, a grey spine, ties and white supports.
  const left: THREE.Vector3[] = [],
    right: THREE.Vector3[] = [],
    spine: THREE.Vector3[] = [];
  const tie = roundBox(0.4, 0.25, 2.6, 0.05, 1),
    tmp = new THREE.Object3D();
  for (let s = 0; s < LOOP; s += 1) {
    const f = frameAt(s);
    const lat = new THREE.Vector3()
      .crossVectors(f.t, UP)
      .normalize()
      .applyAxisAngle(f.t, f.bank);
    const nrm = new THREE.Vector3().crossVectors(lat, f.t).normalize();
    left.push(f.p.clone().addScaledVector(lat, 1.05).addScaledVector(nrm, 0.1));
    right.push(
      f.p.clone().addScaledVector(lat, -1.05).addScaledVector(nrm, 0.1),
    );
    spine.push(f.p.clone().addScaledVector(nrm, -0.45));
    if (Math.round(s) % 2 === 0) {
      tmp.position.copy(f.p).addScaledVector(nrm, -0.1);
      tmp.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(f.t, nrm, lat),
      );
      tmp.scale.set(1, 1, 1);
      tmp.updateMatrix();
      const e = new THREE.Euler().setFromQuaternion(tmp.quaternion);
      inst.add(
        "tie",
        tie,
        plastic(C.darkGray),
        [tmp.position.x, tmp.position.y, tmp.position.z],
        [e.x, e.y, e.z],
        [1, 1, 1],
      );
    }
    if (Math.round(s) % 5 === 0 && f.p.y > 2) {
      const h = f.p.y - 0.7;
      inst.add(
        "support",
        new THREE.CylinderGeometry(0.28, 0.32, 1, 8),
        plastic("#f4f4f4"),
        [f.p.x, h / 2, f.p.z],
        [0, 0, 0],
        [1, h, 1],
      );
      inst.add(
        "foot",
        roundBox(1.2, 0.4, 1.2, 0.08, 1),
        plastic(C.darkGray),
        [f.p.x, 0.2, f.p.z],
        [0, 0, 0],
        [1, 1, 1],
        false,
      );
    }
  }
  const tube = (pts: THREE.Vector3[], r: number, color: string) =>
    root.add(
      mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(pts, true),
          pts.length * 2,
          r,
          8,
          true,
        ),
        plastic(color, { rough: 0.25, metal: 0.3 }),
      ),
    );
  tube(left, 0.2, C.brightRed);
  tube(right, 0.2, C.brightRed);
  tube(spine, 0.32, "#9aa1a7");

  // Station: raised platform with steps, a striped canopy over the back, an operator's booth.
  const pw = PLAT.x1 - PLAT.x0,
    pd = PLAT.z1 - PLAT.z0;
  add(
    roundBox(pw, PY - 0.2, pd, 0.1),
    plastic("#8a5a3a"),
    (PLAT.x0 + PLAT.x1) / 2,
    (PY - 0.2) / 2,
    (PLAT.z0 + PLAT.z1) / 2,
  );
  for (let x = PLAT.x0 + 1; x < PLAT.x1; x += 2)
    inst.add(
      "deck",
      roundBox(1.94, 0.2, pd - 0.4, 0.04, 1),
      plastic(x % 4 === 1 ? "#d9a066" : "#c98d55", { rough: 0.6 }),
      [x, PY - 0.1, (PLAT.z0 + PLAT.z1) / 2],
      [0, 0, 0],
      [1, 1, 1],
      false,
    );
  for (let x = PLAT.x0 + 0.5; x < PLAT.x1; x += 1) {
    inst.add(
      "edge",
      roundBox(0.98, 0.2, 0.98, 0.04, 1),
      plastic(C.yellow),
      [x, PY - 0.1, PLAT.z0 + 0.5],
      [0, 0, 0],
      [1, 1, 1],
      false,
    );
    inst.add(
      "edgeStud",
      lowStud,
      plastic(C.yellow),
      [x, PY, PLAT.z0 + 0.5],
      [0, 0, 0],
      [1, 1, 1],
      false,
    );
  }
  for (let i = 0; i < 6; i++)
    add(
      roundBox(1.2, PY - i * 0.6, 5, 0.05),
      plastic("#8a5a3a"),
      PLAT.x1 + 0.6 + i * 1.2,
      (PY - i * 0.6) / 2,
      20,
    );
  const stripes = (a: string, b: string, n = 8) =>
    canvasTexture(256, 32, (c) => {
      for (let i = 0; i < n; i++) {
        c.fillStyle = i % 2 ? b : a;
        c.fillRect((i * 256) / n, 0, 256 / n, 32);
      }
    });
  for (const x of [PLAT.x0 + 0.6, (PLAT.x0 + PLAT.x1) / 2, PLAT.x1 - 0.6])
    add(
      roundBox(0.5, 7.5, 0.5, 0.1),
      plastic(C.white),
      x,
      PY + 3.75,
      PLAT.z1 - 0.5,
    );
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(pw + 1, 0.4, 4.5),
    new THREE.MeshStandardMaterial({
      map: stripes(C.brightRed, "#ffffff", 14),
      roughness: 0.5,
    }),
  );
  canopy.position.set((PLAT.x0 + PLAT.x1) / 2, PY + 7.6, PLAT.z1 - 1.6);
  canopy.rotation.x = -0.18;
  canopy.castShadow = true;
  root.add(canopy);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 2.4),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(512, 104, (c) => {
        c.fillStyle = "#1f3b8f";
        c.fillRect(0, 0, 512, 104);
        c.fillStyle = "#ffd23f";
        c.font = "bold 66px Jua, 'Apple SD Gothic Neo', sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("🎢 슝슝 코스터", 256, 56);
      }),
      toneMapped: false,
    }),
  );
  sign.position.set((PLAT.x0 + PLAT.x1) / 2, PY + 9.3, PLAT.z1 - 0.3);
  root.add(sign);

  // Ferris wheel at the back left.
  const wheel = new THREE.Group();
  const WC = new THREE.Vector3(-40, 27, -36),
    WR = 19;
  wheel.position.copy(WC);
  root.add(wheel);
  for (const z of [-1.4, 1.4]) {
    const rim = mesh(
      new THREE.TorusGeometry(WR, 0.4, 10, 64),
      plastic(C.white),
    );
    rim.position.z = z;
    wheel.add(rim);
  }
  const bulbs: THREE.MeshStandardMaterial[] = [];
  const BULB = ["#ffe066", "#ff7ad9", "#6ff0ff", "#9dff7a"];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2,
      m = glow(BULB[i % 4], 2.2);
    const b = mesh(new THREE.SphereGeometry(0.35, 8, 6), m, false);
    b.position.set(Math.cos(a) * WR, Math.sin(a) * WR, 1.8);
    wheel.add(b);
    bulbs.push(m);
  }
  const cabins: THREE.Group[] = [];
  const CAB = [C.brightRed, C.yellow, C.blue, "#2fa86b", "#ff6fa8", C.orange];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = mesh(roundBox(WR, 0.3, 0.3, 0.05), plastic("#dfe3e6"));
    spoke.position.set((Math.cos(a) * WR) / 2, (Math.sin(a) * WR) / 2, 0);
    spoke.rotation.z = a;
    wheel.add(spoke);
    const hang = new THREE.Group();
    hang.position.set(Math.cos(a) * WR, Math.sin(a) * WR, 0);
    wheel.add(hang);
    const cab = mesh(roundBox(3, 2.6, 2.6, 0.5), plastic(CAB[i % CAB.length]));
    cab.position.y = -2.2;
    hang.add(cab);
    const roofC = mesh(roundBox(3.3, 0.4, 2.9, 0.15), plastic(C.white));
    roofC.position.y = -0.7;
    hang.add(roofC);
    cabins.push(hang);
  }
  add(roundBox(2, 2, 2, 0.3), plastic(C.white), 0, 0, 0, wheel);
  for (const sx of [-1, 1])
    for (const z of [-3.5, 3.5]) {
      const leg = mesh(roundBox(1, WC.y + 2, 1, 0.2), plastic("#dfe3e6"));
      leg.position.set(WC.x + sx * 7, WC.y / 2 - 0.5, WC.z + z);
      leg.rotation.z = -sx * 0.26;
      root.add(leg);
    }

  // Carousel on the right.
  const caro = new THREE.Group();
  caro.position.set(40, 0, -14);
  root.add(caro);
  add(
    new THREE.CylinderGeometry(9, 9.4, 1.2, 40),
    plastic("#f4e4c1"),
    0,
    0.6,
    0,
    caro,
  );
  const spin = new THREE.Group();
  spin.position.y = 1.2;
  caro.add(spin);
  add(
    new THREE.CylinderGeometry(8.4, 8.4, 0.4, 40),
    plastic("#c0392b"),
    0,
    0.2,
    0,
    spin,
  );
  add(
    new THREE.CylinderGeometry(1.4, 1.4, 9, 20),
    plastic("#ffd23f", { metal: 0.3 }),
    0,
    4.5,
    0,
    spin,
  );
  const horses: THREE.Group[] = [];
  const HORSE = [C.white, "#f7b6c8", "#bfe6f7", "#fff1a8"];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const hg = new THREE.Group();
    hg.position.set(Math.cos(a) * 6, 0, Math.sin(a) * 6);
    hg.rotation.y = -a;
    spin.add(hg);
    add(
      new THREE.CylinderGeometry(0.15, 0.15, 9, 8),
      plastic("#ffd23f", { metal: 0.5 }),
      0,
      4.5,
      0,
      hg,
    );
    const horse = new THREE.Group();
    hg.add(horse);
    const col = plastic(HORSE[i % 4]);
    add(roundBox(0.9, 1.1, 2.6, 0.4), col, 0, 2.8, 0, horse);
    add(roundBox(0.7, 1.4, 0.8, 0.3), col, 0, 3.6, 1.3, horse).rotation.x =
      -0.5;
    add(roundBox(0.6, 0.6, 1.0, 0.2), col, 0, 4.2, 1.8, horse);
    for (const [x, z] of [
      [-0.3, 0.9],
      [0.3, 0.9],
      [-0.3, -0.9],
      [0.3, -0.9],
    ])
      add(roundBox(0.25, 1.4, 0.25, 0.08), col, x, 1.7, z, horse);
    add(
      roundBox(0.95, 0.3, 1.0, 0.1),
      plastic(C.brightRed),
      0,
      3.45,
      -0.2,
      horse,
    );
    horses.push(horse);
  }
  const top = new THREE.Mesh(
    new THREE.ConeGeometry(10, 4.5, 40, 1, true),
    new THREE.MeshStandardMaterial({
      map: stripes(C.brightRed, "#fff3c4", 20),
      side: THREE.DoubleSide,
      roughness: 0.5,
    }),
  );
  top.position.y = 11.6;
  top.castShadow = true;
  spin.add(top);
  const caroBulbs: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2,
      m = glow(BULB[i % 4], 2);
    add(
      new THREE.SphereGeometry(0.3, 8, 6),
      m,
      Math.cos(a) * 9.8,
      9.3,
      Math.sin(a) * 9.8,
      spin,
      false,
    );
    caroBulbs.push(m);
  }
  add(
    new THREE.SphereGeometry(0.6, 12, 8),
    plastic(C.yellow, { metal: 0.5 }),
    0,
    14.2,
    0,
    spin,
  );

  // Entrance gate, snack stands, balloons and bunting.
  const gate = new THREE.Group();
  gate.position.set(40, 0, 30);
  root.add(gate);
  for (const x of [-7, 7]) {
    add(roundBox(3, 12, 3, 0.3), plastic("#1f3b8f"), x, 6, 0, gate);
    add(
      new THREE.ConeGeometry(2.4, 3, 4),
      plastic(C.brightRed),
      x,
      13.5,
      0,
      gate,
    ).rotation.y = Math.PI / 4;
  }
  add(roundBox(17, 2.6, 1.2, 0.3), plastic(C.yellow), 0, 11, 0, gate);
  const gateSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 2.2),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(512, 80, (c) => {
        c.fillStyle = "#ffd23f";
        c.fillRect(0, 0, 512, 80);
        c.fillStyle = "#c0392b";
        c.font = "bold 60px Jua, 'Apple SD Gothic Neo', sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("🎡 슝슝랜드 🎠", 256, 44);
      }),
      toneMapped: false,
    }),
  );
  gateSign.position.set(0, 11, 0.62);
  gate.add(gateSign);
  const stand = (
    x: number,
    z: number,
    a: string,
    b: string,
    label: string,
    item: string,
  ) => {
    const s = new THREE.Group();
    s.position.set(x, 0, z);
    root.add(s);
    add(roundBox(6, 3.4, 4, 0.2), plastic(C.white), 0, 1.7, 0, s);
    add(roundBox(6.2, 0.6, 4.2, 0.1), plastic(a), 0, 3.4, 0, s);
    for (const px of [-2.8, 2.8])
      add(
        new THREE.CylinderGeometry(0.15, 0.15, 3, 8),
        plastic(C.white),
        px,
        5,
        1.8,
        s,
      );
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(7, 0.3, 5),
      new THREE.MeshStandardMaterial({
        map: stripes(a, b, 10),
        roughness: 0.5,
      }),
    );
    roof.position.set(0, 6.6, 0.4);
    roof.rotation.x = 0.2;
    roof.castShadow = true;
    s.add(roof);
    const t = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 1.2),
      new THREE.MeshBasicMaterial({
        map: canvasTexture(256, 64, (c) => {
          c.fillStyle = "#ffffff";
          c.fillRect(0, 0, 256, 64);
          c.fillStyle = a;
          c.font = "bold 38px Jua, 'Apple SD Gothic Neo', sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(label, 128, 34);
        }),
        toneMapped: false,
      }),
    );
    t.position.set(0, 2.6, 2.02);
    s.add(t);
    if (item === "popcorn")
      for (let i = 0; i < 10; i++)
        inst.add(
          "pop",
          new THREE.SphereGeometry(0.35, 6, 5),
          plastic("#fff3c4"),
          [x - 1.5 + (i % 5) * 0.7, 3.9, z + (i < 5 ? -0.4 : 0.4)],
          [0, 0, 0],
          [1, 1, 1],
          false,
        );
    if (item === "candy")
      for (const dx of [-1.6, 0, 1.6]) {
        add(
          new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6),
          plastic(C.white),
          x + dx,
          4.3,
          z,
          root,
          false,
        );
        add(
          new THREE.SphereGeometry(0.75, 12, 10),
          plastic("#ffb3d9", { rough: 0.9 }),
          x + dx,
          5.2,
          z,
          root,
          false,
        );
      }
  };
  stand(-34, 28, C.brightRed, "#ffffff", "🍿 팝콘", "popcorn");
  stand(-50, 26, "#ff6fa8", "#ffffff", "🍭 솜사탕", "candy");
  stand(22, 29, "#4a90c8", "#ffffff", "🍦 아이스크림", "");
  // Balloon seller's bunch.
  const BAL = [
    C.brightRed,
    C.yellow,
    C.blue,
    "#2fa86b",
    "#ff6fa8",
    C.orange,
    "#8e5cd9",
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const bx = 30 + Math.cos(a) * 1.2,
      bz = 27 + Math.sin(a) * 1.2,
      by = 8 + (i % 3) * 0.9;
    add(
      new THREE.CylinderGeometry(0.03, 0.03, by - 2, 4),
      plastic(C.white),
      (bx + 30) / 2,
      (by + 2) / 2,
      (bz + 27) / 2,
      root,
      false,
    ).lookAt(bx, by, bz);
    const ball = add(
      new THREE.SphereGeometry(0.9, 14, 10),
      plastic(BAL[i % BAL.length], { rough: 0.15 }),
      bx,
      by,
      bz,
      root,
      false,
    );
    ball.scale.y = 1.15;
  }
  // Bunting along the promenade.
  const FLAG = [C.brightRed, C.yellow, C.blue, "#2fa86b", "#ff6fa8"];
  const flagGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.5, 0, 0),
    new THREE.Vector3(0.5, 0, 0),
    new THREE.Vector3(0, -1.1, 0),
  ]);
  flagGeo.computeVertexNormals();
  for (const [x0, x1] of [
    [-60, -26],
    [-20, 14],
    [18, 30],
  ]) {
    for (const x of [x0, x1])
      add(
        new THREE.CylinderGeometry(0.2, 0.2, 9, 8),
        plastic(C.white),
        x,
        4.5,
        33,
      );
    for (let x = x0 + 1; x < x1; x += 1.4) {
      const k = (x - x0) / (x1 - x0);
      const y = 8.8 - Math.sin(k * Math.PI) * 1.6;
      const f = add(
        flagGeo,
        new THREE.MeshStandardMaterial({
          color: FLAG[Math.floor(x) % FLAG.length],
          side: THREE.DoubleSide,
        }),
        x,
        y,
        33,
        root,
        false,
      );
      void f;
    }
  }
  // A few round trees around the edges.
  const leaf = new THREE.MeshStandardMaterial({
    color: "#3f9a4a",
    roughness: 0.5,
    flatShading: true,
  });
  for (const [x, z] of [
    [-58, -10],
    [-56, 12],
    [56, -40],
    [58, 8],
    [-8, -50],
    [10, -50],
    [-58, -48],
    [52, 18],
  ]) {
    add(
      new THREE.CylinderGeometry(0.5, 0.6, 3, 8),
      plastic(C.reddishBrown),
      x,
      1.5,
      z,
    );
    add(new THREE.IcosahedronGeometry(3, 1), leaf, x, 5, z);
  }
  inst.build(root);

  // Fireworks every so often (the easter egg).
  let nextFire = 20 + Math.random() * 20,
    rockets: {
      p: THREE.Vector3;
      v: THREE.Vector3;
      color: string;
      fuse: number;
    }[] = [],
    lastTrain = 0,
    screamed = false;
  let cars: Vehicle[] = [];

  return {
    id: "themepark",
    label: "블록 친구들이 롤러코스터를 타는 놀이공원",
    root,
    setupLights(scene, lite) {
      scene.background = skyBackground("#5b6fd1", "#ffa27a", "#ffd9a8");
      scene.fog = new THREE.Fog("#ffc79a", 210, 470);
      scene.add(new THREE.HemisphereLight("#ffd7b8", "#5b4a6a", 0.5));
      const sun = shadowSun("#ffc68a", 3.2, [-95, 55, 50], lite, 95);
      scene.add(sun);
      return sun;
    },
    frame(camera, aspect) {
      const far = Math.pow(Math.max(1, 1.65 / aspect), 0.9);
      camera.fov = aspect < 1 ? 42 : 34;
      camera.position.set(0, 14 + 60 * far, 26 + 104 * far);
      return new THREE.Vector3(0, 9, -6);
    },
    focus: 0.42,
    trackY: RAIL_Y,
    loop: LOOP,
    trackAt: ride,
    speedAt,
    brake: 7,
    alwaysStop: true,
    dwell: 4,
    speed: 8,
    buildTrain() {
      cars = [
        buildCoasterCar(C.brightRed, true),
        buildCoasterCar(C.yellow, false),
        buildCoasterCar(C.blue, false),
        buildCoasterCar("#2fa86b", false),
      ];
      return { vehicles: cars, gap: GAP };
    },
    stopAt: () => STOP,
    platformY: PY,
    spot(i) {
      const perRow = 8,
        row = i < perRow ? 0 : 1,
        j = row ? i - perRow : i;
      return new THREE.Vector3(
        PLAT.x0 + 2.4 + j * 3.3 + row * 1.6,
        PY,
        row ? 21.0 : 18.6,
      );
    },
    maxWaiting: 16,
    arrival: {
      points: [
        new THREE.Vector3(40, 0.2, 34),
        new THREE.Vector3(18, 0.2, 21),
        new THREE.Vector3(PLAT.x1 + 7.2, 0.2, 20),
        new THREE.Vector3(PLAT.x1 - 1, PY, 20),
      ],
    },
    boardPoint: (seat) => new THREE.Vector3(seat.x, PY, PLAT.z0 + 0.8),
    alightPoint: (seat) => new THREE.Vector3(seat.x, PY, PLAT.z0 + 1.4),
    exitPath: (from) => ({
      points: [
        new THREE.Vector3(Math.min(from.x, PLAT.x1 - 1), PY, 20),
        new THREE.Vector3(PLAT.x1 + 7.2, 0.2, 20),
        new THREE.Vector3(18, 0.2, 21),
        new THREE.Vector3(40, 0.2, 34),
        new THREE.Vector3(40, 0.2, 40),
      ],
    }),
    hopHeight: 1.6,
    benches: [],
    wander() {
      return new THREE.Vector3(
        PLAT.x0 + 2 + Math.random() * (pw - 4),
        PY,
        PLAT.z0 + 2.2 + Math.random() * (pd - 4),
      );
    },
    watchSpot: () => ({
      pos: new THREE.Vector3(
        PLAT.x0 + 2 + Math.random() * (pw - 4),
        PY,
        PLAT.z0 + 1.3,
      ),
      yaw: Math.PI,
    }),
    hasDoors: false,
    setDoors: () => {},
    master: {
      pos: new THREE.Vector3(PLAT.x1 - 2, PY, PLAT.z0 + 1.4),
      yaw: -0.6,
    },
    steam: false,
    sounds: {
      approach: "bell",
      stop: "chime",
      depart: "bell",
      move: "clack",
      moveEvery: 2.2,
      horn: "whee",
    },
    update(t, dt, info) {
      wheel.rotation.z += dt * 0.12;
      for (const c of cabins) c.rotation.z = -wheel.rotation.z;
      spin.rotation.y += dt * 0.5;
      horses.forEach(
        (h, i) => (h.position.y = Math.sin(t * 2.2 + i * 1.3) * 0.8),
      );
      bulbs.forEach(
        (m, i) =>
          (m.emissiveIntensity =
            1.2 + Math.max(0, Math.sin(t * 4 - i * 0.6)) * 2.6),
      );
      caroBulbs.forEach(
        (m, i) => (m.emissiveIntensity = (Math.floor(t * 3) + i) % 2 ? 3 : 1),
      );
      // A happy scream over the top of the big drop.
      const lead = cars[0]?.group;
      if (lead) {
        const y = lead.position.y;
        if (y > TOP - 3 && lastTrain <= y) screamed = false;
        if (
          !screamed &&
          y < lastTrain - 0.05 &&
          y > TOP - 6 &&
          info.speed > 3
        ) {
          screamed = true;
          play("whee");
        }
        lastTrain = y;
      }
      // Fireworks.
      if (t > nextFire) {
        nextFire = t + 35 + Math.random() * 30;
        for (let i = 0; i < 3; i++)
          rockets.push({
            p: new THREE.Vector3(
              -30 + i * 30 + (Math.random() - 0.5) * 10,
              2,
              -48,
            ),
            v: new THREE.Vector3(
              (Math.random() - 0.5) * 4,
              30 + Math.random() * 8,
              0,
            ),
            color: BULB[(i + Math.floor(t)) % 4],
            fuse: 1.3 + i * 0.35,
          });
      }
      rockets = rockets.filter((r) => {
        r.fuse -= dt;
        r.p.addScaledVector(r.v, dt);
        r.v.y -= 9 * dt;
        if (Math.random() < 0.6)
          info.puff(
            r.p.clone(),
            new THREE.Vector3(0, -1, 0),
            0.5,
            0.5,
            "#ffe9b0",
            0.3,
          );
        if (r.fuse > 0) return true;
        play("boom");
        for (let k = 0; k < 28; k++) {
          const dir = new THREE.Vector3(
            Math.random() - 0.5,
            Math.random() - 0.5,
            Math.random() - 0.5,
          ).normalize();
          info.puff(
            r.p.clone(),
            dir.multiplyScalar(14 + Math.random() * 6),
            1.1,
            1.4,
            k % 3 ? r.color : "#ffffff",
            0.2,
          );
        }
        return false;
      });
    },
  };
}
