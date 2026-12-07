// Autumn mountain cable car: red gondolas run on a cable loop from the valley station
// up to a station on the summit. Falling leaves, and a squirrel who sometimes shows up.
import * as THREE from "three";
import {
  C,
  Instancer,
  canvasTexture,
  glass,
  lowStud,
  mesh,
  plastic,
  roundBox,
} from "./kit";
import { Stage } from "./stage";
import { Vehicle } from "./train";
import { shadowSun, skyBackground } from "./stationStage";
import { play } from "../game/sound";

const PY = 2.4,
  HANG = 7.4,
  PLAT = { x0: -36, x1: -6, z0: 17.2, z1: 26 },
  SUMMIT = { x: 24, z: -40 },
  WHEEL_R = 3;

/** Stepped brick mountains: height at (x, z), in whole bricks. */
function ground(x: number, z: number) {
  const bump = (cx: number, cz: number, h: number, s: number) =>
    h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
  const v =
    bump(SUMMIT.x, SUMMIT.z, 38, 13) +
    bump(-34, -34, 22, 15) +
    bump(48, 2, 10, 12) +
    bump(-5, -44, 8, 14) +
    bump(-56, 4, 7, 9);
  return Math.floor(v / 1.2) * 1.2;
}
const A = new THREE.Vector3(-22, PY + HANG, 12);
const B = new THREE.Vector3(
  SUMMIT.x,
  ground(SUMMIT.x, SUMMIT.z) + 14,
  SUMMIT.z,
);
const flat = new THREE.Vector3(B.x - A.x, 0, B.z - A.z);
const LINE = flat.length();
const D = flat.clone().normalize();
const N = new THREE.Vector3(-D.z, 0, D.x);
const SPAN = Math.hypot(LINE, B.y - A.y);
const ARC = Math.PI * WHEEL_R;
const LOOP = ARC / 2 + SPAN + ARC + SPAN + ARC / 2;

/** Cable loop: s=0 at the valley platform, up one side, round the top wheel, down the other. */
function cable(s: number) {
  s = ((s % LOOP) + LOOP) % LOOP;
  let p: THREE.Vector3;
  if (s < ARC / 2) {
    const f = s / WHEEL_R;
    p = A.clone()
      .addScaledVector(N, WHEEL_R * Math.sin(f))
      .addScaledVector(D, -WHEEL_R * Math.cos(f));
  } else if ((s -= ARC / 2) < SPAN) {
    const k = s / SPAN;
    p = A.clone().lerp(B, k).addScaledVector(N, WHEEL_R);
  } else if ((s -= SPAN) < ARC) {
    const f = s / WHEEL_R;
    p = B.clone()
      .addScaledVector(N, WHEEL_R * Math.cos(f))
      .addScaledVector(D, WHEEL_R * Math.sin(f));
  } else if ((s -= ARC) < SPAN) {
    const k = s / SPAN;
    p = B.clone().lerp(A, k).addScaledVector(N, -WHEEL_R);
  } else {
    s -= SPAN;
    const f = -Math.PI / 2 + s / WHEEL_R;
    p = A.clone()
      .addScaledVector(N, WHEEL_R * Math.sin(f))
      .addScaledVector(D, -WHEEL_R * Math.cos(f));
  }
  // Gondolas hang level and keep facing the valley, as real ones do.
  return { x: p.x, z: p.z, y: p.y, yaw: 0 };
}

/** A red gondola hanging from its grip; local y=0 is the cable. */
export function buildGondola(passengers: boolean): Vehicle {
  const g = new THREE.Group(),
    body = new THREE.Group();
  g.add(body);
  const red = plastic("#d63c2f", { rough: 0.25 }),
    white = plastic(C.white);
  // Grip on the cable and the hanger arm.
  const grip = mesh(
    roundBox(1.4, 0.8, 0.9, 0.2),
    plastic(C.darkGray, { metal: 0.5 }),
  );
  grip.position.y = 0.1;
  g.add(grip);
  const arm = mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 2.4, 10),
    plastic(C.darkGray, { metal: 0.5 }),
  );
  arm.position.y = -1.1;
  g.add(arm);
  // Cabin: roof, floor, corner posts, big windows, red waist panels.
  const W = 4.6,
    top = -2.2,
    bottom = -HANG;
  const roof = mesh(roundBox(W + 0.4, 0.7, W + 0.4, 0.3), white);
  roof.position.y = top - 0.35;
  body.add(roof);
  const cap = mesh(roundBox(2.2, 0.4, 2.2, 0.15), red);
  cap.position.y = top + 0.15;
  body.add(cap);
  const floor = mesh(roundBox(W, 0.6, W, 0.15), red);
  floor.position.y = bottom + 0.3;
  body.add(floor);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const post = mesh(roundBox(0.4, top - bottom - 0.6, 0.4, 0.1), red);
      post.position.set(
        (x * (W - 0.4)) / 2,
        (top + bottom) / 2,
        (z * (W - 0.4)) / 2,
      );
      body.add(post);
    }
  for (const [x, z, ry] of [
    [0, W / 2 - 0.15, 0],
    [0, -(W / 2 - 0.15), 0],
    [W / 2 - 0.15, 0, Math.PI / 2],
    [-(W / 2 - 0.15), 0, Math.PI / 2],
  ] as const) {
    const waist = mesh(roundBox(W - 0.6, 1.6, 0.25, 0.08), red);
    waist.position.set(x, bottom + 1.4, z);
    waist.rotation.y = ry;
    body.add(waist);
    const pane = mesh(
      new THREE.PlaneGeometry(W - 0.6, top - bottom - 2.8),
      glass,
      false,
      false,
    );
    pane.position.set(x * 1.02, (top + bottom) / 2 + 0.6, z * 1.02);
    pane.rotation.y = Math.atan2(x, z);
    void ry;
    if (!(z > 0 && passengers)) body.add(pane);
  }
  // Sliding front door (glass) on the valley side.
  const door = mesh(
    roundBox(W - 0.8, top - bottom - 2.8, 0.12, 0.05),
    glass,
    false,
    false,
  );
  door.position.set(0, (top + bottom) / 2 + 0.6, W / 2 - 0.1);
  if (passengers) body.add(door);
  const stripe = mesh(
    roundBox(W + 0.05, 0.25, W + 0.05, 0.05),
    plastic(C.yellow),
  );
  stripe.position.y = bottom + 2.3;
  body.add(stripe);
  const seats = passengers
    ? [
        [-1.0, -0.6],
        [1.0, -0.6],
        [-1.0, 0.9],
        [1.0, 0.9],
      ].map(([x, z]) => new THREE.Vector3(x, bottom + 0.6, z))
    : [];
  let last = 0,
    sway = 0,
    swayV = 0;
  return {
    group: g,
    length: W,
    wheels: [],
    seats,
    stand: true,
    setDoors(open) {
      door.position.x = open * (W - 0.6);
      door.visible = open < 0.98;
    },
    animate(_t, dt, speed) {
      // The cabin swings a little when it starts and stops.
      const accel = (speed - last) / Math.max(dt, 1e-3);
      last = speed;
      swayV += (-accel * 0.02 - sway * 6) * dt;
      swayV *= 1 - dt * 1.6;
      sway += swayV * dt;
      body.rotation.x = THREE.MathUtils.clamp(sway, -0.25, 0.25);
    },
  };
}

/** The squirrel: a little brick-built red squirrel with a big curly tail. */
function buildSquirrel() {
  const g = new THREE.Group(),
    fur = plastic("#b5652b", { rough: 0.5 }),
    cream = plastic("#f3dcb5", { rough: 0.5 }),
    dark = plastic(C.black);
  const body = mesh(new THREE.SphereGeometry(0.75, 16, 12), fur);
  body.scale.set(0.9, 1.1, 1.2);
  body.position.y = 0.95;
  g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.5, 12, 10), cream);
  belly.scale.set(0.9, 1.1, 0.6);
  belly.position.set(0, 0.9, 0.55);
  g.add(belly);
  const head = new THREE.Group();
  head.position.set(0, 1.85, 0.45);
  g.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.55, 16, 12), fur);
  head.add(skull);
  const snout = mesh(new THREE.SphereGeometry(0.28, 12, 8), cream);
  snout.position.set(0, -0.12, 0.45);
  head.add(snout);
  for (const x of [-0.22, 0.22]) {
    const eye = mesh(new THREE.SphereGeometry(0.09, 8, 6), dark, false);
    eye.position.set(x, 0.1, 0.46);
    head.add(eye);
    const ear = mesh(new THREE.ConeGeometry(0.16, 0.45, 8), fur);
    ear.position.set(x * 1.3, 0.55, -0.05);
    head.add(ear);
  }
  const nose = mesh(new THREE.SphereGeometry(0.07, 8, 6), dark, false);
  nose.position.set(0, -0.05, 0.72);
  head.add(nose);
  // Fluffy tail made of balls curling up over the back.
  const tail = new THREE.Group();
  tail.position.set(0, 0.7, -0.75);
  g.add(tail);
  [
    [0, 0, 0, 0.45],
    [0, 0.6, -0.35, 0.55],
    [0, 1.3, -0.45, 0.6],
    [0, 1.95, -0.25, 0.55],
    [0, 2.35, 0.15, 0.45],
  ].forEach(([x, y, z, r]) => {
    const puff = mesh(new THREE.SphereGeometry(r, 14, 10), fur);
    puff.position.set(x, y, z);
    tail.add(puff);
  });
  for (const x of [-0.35, 0.35]) {
    const foot = mesh(new THREE.SphereGeometry(0.22, 10, 8), fur);
    foot.scale.set(1, 0.6, 1.5);
    foot.position.set(x, 0.15, 0.25);
    g.add(foot);
  }
  // Acorn held up to the mouth.
  const acorn = new THREE.Group();
  acorn.position.set(0, 1.45, 0.85);
  g.add(acorn);
  const nut = mesh(new THREE.SphereGeometry(0.2, 10, 8), plastic("#a0612d"));
  nut.scale.y = 1.3;
  acorn.add(nut);
  const capA = mesh(
    new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    plastic("#5b3a1e"),
  );
  capA.position.y = 0.12;
  acorn.add(capA);
  g.scale.setScalar(1.35);
  return { g, head, tail, acorn };
}

export function cablecarStage(): Stage {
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
    Z0 = -60,
    Z1 = 30;
  const table = mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({ color: "#a97f5a", roughness: 0.75 }),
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
    plastic("#7aa34a"),
    0,
    -0.2,
    (Z0 + Z1) / 2,
  );

  // Stream winding down from the hills.
  const stream = (x: number, z: number) =>
    Math.abs(x - (34 + Math.sin(z * 0.12) * 6)) < 2.2 && z > -18;
  // Stepped mountains: one column of bricks per 2×2 cell, coloured by height.
  const colors = (h: number) =>
    h > 30
      ? "#8f8a82"
      : h > 20
        ? "#9a6b3f"
        : h > 9
          ? "#b37b36"
          : h > 2
            ? "#8a9a3c"
            : "#7aa34a";
  const reserved = (x: number, z: number) =>
    (x > PLAT.x0 - 13 && x < PLAT.x1 + 5 && z > 4 && z < PLAT.z1 + 1) ||
    Math.hypot(x - B.x, z - B.z) < 6;
  for (let x = X0 + 1; x < X1; x += 2)
    for (let z = Z0 + 1; z < Z1; z += 2) {
      if (stream(x, z)) {
        inst.add(
          "water",
          roundBox(1.96, 0.3, 1.96, 0.05, 1),
          new THREE.MeshStandardMaterial({
            color: "#4fa3d9",
            roughness: 0.15,
            metalness: 0.1,
          }),
          [x, 0.15, z],
          [0, 0, 0],
          [1, 1, 1],
          false,
        );
        continue;
      }
      const h = reserved(x, z) ? 0 : ground(x, z);
      const col = colors(h);
      if (h > 0)
        inst.add(
          "col" + col,
          roundBox(1.98, 1, 1.98, 0.05, 1),
          plastic(col, { rough: 0.55 }),
          [x, h / 2, z],
          [0, 0, 0],
          [1, h, 1],
          h > 6,
        );
      for (const dx of [-0.5, 0.5])
        for (const dz of [-0.5, 0.5])
          inst.add(
            "stud" + col,
            lowStud,
            plastic(col, { rough: 0.55 }),
            [x + dx, h, z + dz],
            [0, 0, 0],
            [1, 1, 1],
            false,
          );
    }

  // Autumn trees on the slopes, fallen leaves on the ground.
  const rnd = (() => {
    let s = 23;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const LEAF_COLORS = ["#d1422e", "#f08a24", "#f2c12e", "#c0392b", "#e67e22"];
  const leafMat = (c: string) =>
    new THREE.MeshStandardMaterial({
      color: c,
      roughness: 0.5,
      flatShading: true,
    });
  const leafMats = new Map(LEAF_COLORS.map((c) => [c, leafMat(c)]));
  const pineMat = leafMat("#2f6b3a");
  const trunk = new THREE.CylinderGeometry(0.4, 0.5, 1, 8),
    blob = new THREE.IcosahedronGeometry(1, 1),
    cone = new THREE.ConeGeometry(1, 1, 8);
  const nearCable = (x: number, z: number) => {
    const rel = new THREE.Vector3(x - A.x, 0, z - A.z);
    const along = rel.dot(D),
      across = Math.abs(rel.dot(N));
    return along > -6 && along < LINE + 6 && across < 7;
  };
  const trees: [number, number, number][] = [];
  for (let i = 0; i < 900 && trees.length < 120; i++) {
    const x = X0 + 3 + rnd() * (X1 - X0 - 6),
      z = Z0 + 3 + rnd() * (Z1 - Z0 - 6);
    if (
      reserved(x, z) ||
      stream(x, z) ||
      nearCable(x, z) ||
      Math.hypot(x - B.x, z - B.z) < 9
    )
      continue;
    if (trees.some(([a, b]) => Math.hypot(a - x, b - z) < 3.4)) continue;
    const h = ground(
      Math.round((x - 1) / 2) * 2 + 1,
      Math.round((z - 1) / 2) * 2 + 1,
    );
    if (h > 32) continue;
    const s = 0.8 + rnd() * 0.6;
    trees.push([x, z, h]);
    inst.add(
      "trunk",
      trunk,
      plastic(C.reddishBrown),
      [x, h + 1.2 * s, z],
      [0, 0, 0],
      [s, 2.4 * s, s],
    );
    if (rnd() < 0.22) {
      for (const [r, y] of [
        [2.2, 3.2],
        [1.6, 4.8],
        [1.0, 6.2],
      ])
        inst.add(
          "pine",
          cone,
          pineMat,
          [x, h + y * s, z],
          [0, x, 0],
          [r * s, 2.2 * s, r * s],
        );
    } else {
      const c = LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)];
      inst.add(
        "leaf" + c,
        blob,
        leafMats.get(c)!,
        [x, h + 3.8 * s, z],
        [0, x, 0],
        [2.3 * s, 2.0 * s, 2.3 * s],
      );
      inst.add(
        "leaf" + c,
        blob,
        leafMats.get(c)!,
        [x - 1.2 * s, h + 3.1 * s, z + 0.6 * s],
        [0, z, 0],
        [1.5 * s, 1.3 * s, 1.5 * s],
      );
      inst.add(
        "leaf" + c,
        blob,
        leafMats.get(c)!,
        [x + 1.2 * s, h + 3.3 * s, z - 0.4 * s],
        [0, x + z, 0],
        [1.5 * s, 1.3 * s, 1.5 * s],
      );
    }
  }
  const litter = new THREE.CircleGeometry(0.35, 5).rotateX(-Math.PI / 2);
  for (let i = 0; i < 260; i++) {
    const x = X0 + 2 + rnd() * (X1 - X0 - 4),
      z = 4 + rnd() * 25;
    if (reserved(x, z) || stream(x, z)) continue;
    const c = LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)];
    inst.add(
      "litter" + c,
      litter,
      leafMats.get(c)!,
      [x, 0.22, z],
      [0, rnd() * 6, 0],
      [1, 1, 1],
      false,
    );
  }

  // Valley station: platform, ticket hall, wheel house with a turning bullwheel.
  const pw = PLAT.x1 - PLAT.x0,
    pd = PLAT.z1 - PLAT.z0;
  add(
    roundBox(pw, PY - 0.2, pd, 0.1),
    plastic("#8d6e4a"),
    (PLAT.x0 + PLAT.x1) / 2,
    (PY - 0.2) / 2,
    (PLAT.z0 + PLAT.z1) / 2,
  );
  for (let x = PLAT.x0 + 1; x < PLAT.x1; x += 2)
    inst.add(
      "plank",
      roundBox(1.94, 0.2, pd - 0.4, 0.04, 1),
      plastic(x % 4 === 1 ? "#b8865a" : "#c79566", { rough: 0.6 }),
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
  // Steps down to the forest path on the right.
  for (let i = 0; i < 4; i++)
    add(
      roundBox(1.4, PY - i * 0.6, 5, 0.05),
      plastic("#8d6e4a"),
      PLAT.x1 + 0.7 + i * 1.4,
      (PY - i * 0.6) / 2,
      21.5,
    );
  const hall = new THREE.Group();
  hall.position.set(-44, 0, 20);
  root.add(hall);
  add(roundBox(14, 10, 14, 0.15), plastic("#f1e3c6"), 0, 5, 0, hall);
  add(roundBox(14.3, 2.4, 14.3, 0.1), plastic("#6b4a2f"), 0, 1.2, 0, hall);
  for (let i = 0; i < 4; i++) {
    const w = 16 - i * 3.6;
    add(
      roundBox(w, 1.2, 15, 0.1),
      plastic(C.brightRed),
      0,
      10.6 + i * 1.2,
      0,
      hall,
    );
  }
  add(
    roundBox(0.4, 4.6, 3.4, 0.15),
    plastic("#6b4a2f"),
    7.05,
    PY + 2.3,
    1,
    hall,
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(512, 100, (c) => {
        c.fillStyle = "#6b4a2f";
        c.fillRect(0, 0, 512, 100);
        c.fillStyle = "#fff3d6";
        c.font = "bold 62px Jua, 'Apple SD Gothic Neo', sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("🚡 단풍산 케이블카", 256, 54);
      }),
      toneMapped: false,
    }),
  );
  sign.position.set(0, 8.2, 7.08);
  hall.add(sign);
  const wheel = (c: THREE.Vector3) => {
    const w = new THREE.Group();
    w.position.copy(c);
    w.rotation.y = Math.atan2(D.x, D.z);
    root.add(w);
    const rim = mesh(
      new THREE.TorusGeometry(WHEEL_R, 0.3, 10, 40),
      plastic(C.darkGray, { metal: 0.5 }),
    );
    rim.rotation.x = Math.PI / 2;
    w.add(rim);
    for (let i = 0; i < 4; i++) {
      const spoke = mesh(
        roundBox(0.25, 0.25, WHEEL_R * 2, 0.05),
        plastic(C.lightGray, { metal: 0.5 }),
      );
      spoke.rotation.y = (i * Math.PI) / 4;
      w.add(spoke);
    }
    return w;
  };
  const bottomWheel = wheel(A.clone().setY(A.y + 0.3));
  // Wheel house: posts and a roof over the back half only, so the gondola stays in view.
  for (const [dx, dz] of [
    [-6.5, -6],
    [6.5, -6],
    [-6.5, 1],
    [6.5, 1],
  ])
    add(
      roundBox(0.8, A.y + 2.6, 0.8, 0.1),
      plastic("#6b4a2f"),
      A.x + dx,
      (A.y + 2.6) / 2,
      A.z + dz,
    );
  add(roundBox(14.5, 0.8, 9, 0.2), plastic(C.brightRed), A.x, A.y + 3, A.z - 2);
  add(roundBox(8, 0.8, 6, 0.2), plastic(C.brightRed), A.x, A.y + 3.8, A.z - 2);
  // Summit station on a stone base.
  const topFloor = B.y - HANG;
  const summitGround = ground(SUMMIT.x, SUMMIT.z);
  add(
    roundBox(14, topFloor - summitGround + 0.2, 12, 0.2),
    plastic("#8f8a82"),
    B.x,
    (topFloor + summitGround) / 2,
    B.z - 2,
  );
  add(roundBox(14, 0.4, 12, 0.1), plastic("#c79566"), B.x, topFloor, B.z - 2);
  for (const [dx, dz] of [
    [-6, -7],
    [6, -7],
    [-6, 3],
    [6, 3],
  ])
    add(
      roundBox(0.8, B.y - topFloor + 2.6, 0.8, 0.1),
      plastic("#6b4a2f"),
      B.x + dx,
      (B.y + topFloor + 2.6) / 2,
      B.z + dz,
    );
  add(
    roundBox(15, 0.8, 13, 0.2),
    plastic(C.brightRed),
    B.x,
    B.y + 2.9,
    B.z - 2,
  );
  const topWheel = wheel(B.clone().setY(B.y + 0.3));
  // Towers along the line.
  for (const k of [0.33, 0.66]) {
    const p = A.clone().lerp(B, k);
    const gh = Math.max(
      0,
      ground(
        Math.round((p.x - 1) / 2) * 2 + 1,
        Math.round((p.z - 1) / 2) * 2 + 1,
      ),
    );
    const towerH = p.y + 0.6 - gh;
    const t = new THREE.Group();
    t.position.set(p.x, gh, p.z);
    t.rotation.y = Math.atan2(D.x, D.z);
    root.add(t);
    add(
      roundBox(1.4, towerH, 1.4, 0.1),
      plastic("#9aa1a7", { metal: 0.4 }),
      0,
      towerH / 2,
      0,
      t,
    );
    add(roundBox(2.6, 1, 2.6, 0.1), plastic("#6c6e68"), 0, 0.5, 0, t);
    add(
      roundBox(WHEEL_R * 2 + 1.6, 0.6, 0.8, 0.1),
      plastic("#9aa1a7", { metal: 0.4 }),
      0,
      towerH,
      0,
      t,
    ).rotation.y = Math.PI / 2;
    for (const s of [-WHEEL_R, WHEEL_R])
      add(
        new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14).rotateX(Math.PI / 2),
        plastic(C.black),
        s * 0,
        towerH - 0.3,
        s,
        t,
      );
  }
  // The cable itself.
  const pts: THREE.Vector3[] = [];
  for (let s = 0; s < LOOP; s += 1) {
    const p = cable(s);
    pts.push(new THREE.Vector3(p.x, p.y + 0.35, p.z));
  }
  root.add(
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts, true),
        800,
        0.14,
        6,
        true,
      ),
      plastic("#3a3f45", { metal: 0.6 }),
      true,
      false,
    ),
  );
  // Benches at the back of the platform.
  for (const x of [-30, -14]) {
    add(roundBox(5, 0.5, 1.6, 0.1), plastic("#8d5a2b"), x, PY + 1.6, 24.4);
    add(roundBox(5, 1.6, 0.4, 0.1), plastic("#8d5a2b"), x, PY + 2.4, 23.5);
    for (const dx of [-2, 2])
      add(
        roundBox(0.4, 1.4, 1.2, 0.05),
        plastic(C.darkGray),
        x + dx,
        PY + 0.7,
        24.4,
      );
  }
  inst.build(root);

  // Falling leaves.
  const FALL = 60;
  const fallGeo = new THREE.PlaneGeometry(0.7, 0.5);
  const falling = new THREE.InstancedMesh(
    fallGeo,
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }),
    FALL,
  );
  const leaves = Array.from({ length: FALL }, () => ({
    p: new THREE.Vector3(
      X0 + rnd() * (X1 - X0),
      4 + rnd() * 40,
      Z0 + rnd() * (Z1 - Z0),
    ),
    spin: rnd() * 6,
    v: 1 + rnd() * 1.5,
    seed: rnd() * 10,
  }));
  leaves.forEach((_, i) =>
    falling.setColorAt(i, new THREE.Color(LEAF_COLORS[i % LEAF_COLORS.length])),
  );
  root.add(falling);
  const tmp = new THREE.Object3D();

  // Squirrel easter egg.
  const sq = buildSquirrel();
  sq.g.visible = false;
  root.add(sq.g);
  const squirrel = {
    mode: "hidden" as "hidden" | "run" | "nibble" | "leave" | "ride",
    next: 25 + Math.random() * 20,
    t0: 0,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    hop: 0,
    rides: 0,
  };
  let gondola: Vehicle | null = null;
  const sqFloor = (x: number, z: number) =>
    x > PLAT.x0 && x < PLAT.x1 && z > PLAT.z0 && z < PLAT.z1 ? PY : 0.2;
  const hideSquirrel = (t: number) => {
    squirrel.mode = "hidden";
    sq.g.visible = false;
    root.attach(sq.g);
    squirrel.next = t + 35 + Math.random() * 40;
  };

  return {
    id: "cablecar",
    label: "블록 친구들이 케이블카를 타는 단풍산",
    root,
    setupLights(scene, lite) {
      scene.background = skyBackground("#8fc6ef", "#f6dcc0", "#f1c79a");
      scene.fog = new THREE.Fog("#f0d6b8", 200, 460);
      scene.add(new THREE.HemisphereLight("#ffe9cc", "#6b5a3a", 0.5));
      const sun = shadowSun("#ffd9a0", 3.4, [-80, 85, 45], lite, 95);
      scene.add(sun);
      return sun;
    },
    frame(camera, aspect) {
      const far = Math.pow(Math.max(1, 1.65 / aspect), 0.9);
      camera.fov = aspect < 1 ? 42 : 34;
      // Far enough to take in the whole ride, valley station to summit.
      camera.position.set(-6, 30 + 58 * far, 26 + 116 * far);
      return new THREE.Vector3(-2, 21, -14);
    },
    focus: 0.38,
    trackY: 0,
    loop: LOOP,
    trackAt: cable,
    alwaysStop: true,
    dwell: 5,
    speed: 7,
    buildTrain() {
      gondola = buildGondola(true);
      const deco = [buildGondola(false), buildGondola(false)];
      return { vehicles: [gondola, ...deco], gap: LOOP / 3 - 4.6 };
    },
    stopAt: () => 0,
    platformY: PY,
    spot(i) {
      const perRow = 7,
        row = i < perRow ? 0 : 1,
        j = row ? i - perRow : i;
      return new THREE.Vector3(
        PLAT.x0 + 3 + j * 3.8 + row * 1.9,
        PY,
        row ? 22.0 : 19.6,
      );
    },
    maxWaiting: 14,
    arrival: {
      points: [
        new THREE.Vector3(8, 0.2, 21.5),
        new THREE.Vector3(PLAT.x1 + 5.6, 0.2, 21.5),
        new THREE.Vector3(PLAT.x1 - 1, PY, 21.5),
      ],
    },
    boardPoint: () => new THREE.Vector3(A.x - D.x * WHEEL_R, PY, PLAT.z0 + 0.7),
    alightPoint: () =>
      new THREE.Vector3(A.x - D.x * WHEEL_R, PY, PLAT.z0 + 1.3),
    exitPath: (from) => ({
      points: [
        new THREE.Vector3(
          Math.max(PLAT.x0 + 1, Math.min(from.x, PLAT.x1 - 1)),
          PY,
          21,
        ),
        new THREE.Vector3(PLAT.x0 - 0.5, PY, 21),
        new THREE.Vector3(PLAT.x0 - 5, PY, 21),
      ],
    }),
    hopHeight: 0.8,
    benches: [-30, -14].flatMap((x) =>
      [-1.6, 0, 1.6].map((dx) => ({
        pos: new THREE.Vector3(x + dx, PY + 0.3, 24.4),
        yaw: 0,
        approach: new THREE.Vector3(x + dx, PY, 25.6),
      })),
    ),
    wander() {
      for (;;) {
        const p = new THREE.Vector3(
          PLAT.x0 + 2 + Math.random() * (pw - 4),
          PY,
          PLAT.z0 + 2 + Math.random() * 4.6,
        );
        if (Math.abs(p.x - (A.x - D.x * WHEEL_R)) > 2.4) return p;
      }
    },
    watchSpot: () => ({
      pos: new THREE.Vector3(
        PLAT.x0 + 2 + Math.random() * (pw - 4),
        PY,
        PLAT.z0 + 1.4,
      ),
      yaw: Math.PI,
    }),
    hasDoors: true,
    setDoors: () => {},
    master: {
      pos: new THREE.Vector3(PLAT.x1 - 3, PY, PLAT.z0 + 1.6),
      yaw: -0.4,
    },
    steam: false,
    sounds: {
      approach: "bell",
      stop: "chime",
      depart: "clunk",
      move: "whir",
      moveEvery: 9,
      horn: "bell",
    },
    tap(ray) {
      if (!sq.g.visible) return false;
      if (!ray.intersectObject(sq.g, true).length) return false;
      squirrel.hop = performance.now() / 1000;
      play("squeak");
      return true;
    },
    update(t, dt, info) {
      const turn = info.speed * dt;
      bottomWheel.rotation.y += turn / WHEEL_R;
      topWheel.rotation.y += turn / WHEEL_R;
      // Leaves drifting down and swaying.
      leaves.forEach((l, i) => {
        l.p.y -= l.v * dt;
        l.p.x += Math.sin(t * 1.3 + l.seed) * dt * 1.2;
        l.p.z += Math.cos(t * 0.9 + l.seed) * dt * 0.8;
        if (l.p.y < 0.3)
          l.p.set(
            X0 + Math.random() * (X1 - X0),
            30 + Math.random() * 20,
            Z0 + Math.random() * (Z1 - Z0),
          );
        tmp.position.copy(l.p);
        tmp.rotation.set(
          t * 2 + l.spin,
          t * 1.4 + l.seed,
          Math.sin(t * 3 + l.seed),
        );
        tmp.updateMatrix();
        falling.setMatrixAt(i, tmp.matrix);
      });
      falling.instanceMatrix.needsUpdate = true;

      // The squirrel: now and then it scampers out, nibbles an acorn, or rides on a gondola roof.
      const s = squirrel,
        g = sq.g;
      const hopY = s.hop ? Math.max(0, 1 - (t - s.hop) / 0.6) : 0;
      sq.tail.rotation.x = Math.sin(t * 6) * 0.15 - 0.1;
      if (s.mode === "hidden") {
        if (t > s.next) {
          const ride =
            !!gondola && info.mode === "stopped" && Math.random() < 0.4;
          s.t0 = t;
          g.visible = true;
          if (ride && gondola) {
            s.mode = "ride";
            gondola.group.add(g);
            g.position.set(0.8, -1.6, 0.6);
            g.rotation.set(0, 0.4, 0);
            s.rides = 0;
          } else {
            s.mode = "run";
            const side = Math.random() < 0.5 ? -1 : 1;
            s.from.set(side < 0 ? -58 : 20, 0.2, 27);
            s.to.set(-20 + Math.random() * 16, 0.2, 27.6);
            g.position.copy(s.from);
          }
        }
        return;
      }
      if (s.mode === "ride") {
        sq.head.rotation.y = Math.sin(t * 1.5) * 0.6;
        g.position.y =
          -1.6 +
          Math.abs(Math.sin(t * 8)) * 0.1 * (info.speed > 0.5 ? 1 : 0) +
          Math.sin(hopY * Math.PI) * 1.2;
        if (info.mode === "stopped" && t - s.t0 > 8) hideSquirrel(t);
        return;
      }
      const go = (speed: number) => {
        const d = s.to.clone().sub(g.position);
        d.y = 0;
        const dist = d.length();
        if (dist < 0.2) return true;
        g.position.addScaledVector(d.normalize(), Math.min(dist, speed * dt));
        g.rotation.y = Math.atan2(d.x, d.z);
        g.position.y =
          sqFloor(g.position.x, g.position.z) +
          Math.abs(Math.sin(t * 14)) * 0.5;
        return false;
      };
      sq.acorn.visible = s.mode === "nibble";
      if (s.mode === "run" && go(9)) {
        s.mode = "nibble";
        s.t0 = t;
        g.rotation.y = 0;
      } else if (s.mode === "nibble") {
        g.position.y =
          sqFloor(g.position.x, g.position.z) + Math.sin(hopY * Math.PI) * 1.6;
        sq.head.rotation.x = Math.sin(t * 16) * 0.12;
        if (t - s.t0 > 4.5) {
          s.mode = "leave";
          s.to.set(g.position.x < -20 ? -62 : 22, 0.2, 27);
        }
      } else if (s.mode === "leave" && go(10)) hideSquirrel(t);
    },
  };
}
