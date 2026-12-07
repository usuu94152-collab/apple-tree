// Spring bus stop: a town loop road lined with cherry trees in bloom, a park with a
// fountain and tulips, shops behind, and a little green town bus that stops for friends.
import * as THREE from "three";
import {
  C,
  Instancer,
  brick,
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

const PY = 1.2, // sidewalk (curb) top
  ROAD_Y = 0.4,
  HALF = 34,
  R = 18,
  CZ = -6,
  LANE = 2.2,
  CURB = CZ + R + 5, // front curb line (z)
  BUS_LEN = 16;

/** Stadium-shaped loop; positive offset is the outer lane. */
function stadium(s: number, r: number) {
  const arc = Math.PI * r,
    loop = 4 * HALF + 2 * arc;
  s = ((s % loop) + loop) % loop;
  if (s < 2 * HALF) return { x: -HALF + s, z: CZ + r, yaw: 0 };
  s -= 2 * HALF;
  if (s < arc) {
    const a = s / r;
    return { x: HALF + Math.sin(a) * r, z: CZ + Math.cos(a) * r, yaw: a };
  }
  s -= arc;
  if (s < 2 * HALF) return { x: HALF - s, z: CZ - r, yaw: Math.PI };
  s -= 2 * HALF;
  const a = s / r;
  return {
    x: -HALF - Math.sin(a) * r,
    z: CZ - Math.cos(a) * r,
    yaw: Math.PI + a,
  };
}
const BUS_R = R + LANE,
  CAR_R = R - LANE;
const BUS_LOOP = 4 * HALF + 2 * Math.PI * BUS_R;
const CAR_LOOP = 4 * HALF + 2 * Math.PI * CAR_R;
/** Where the bus stops: its front door at the shelter. */
const STOP_X = -4;
const DOOR_X = 5.6;

const glow = (color: string, k = 2) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: k,
    roughness: 0.4,
  });

/** The little green town bus. Local: forward +x, curb side +z, y=0 the road. */
export function buildBus(): Vehicle {
  const g = new THREE.Group(),
    body = new THREE.Group();
  g.add(body);
  const green = plastic("#2fa86b", { rough: 0.25 }),
    white = plastic(C.white),
    L = BUS_LEN,
    W = 5.4;
  const wheels: THREE.Mesh[] = [];
  for (const x of [-4.8, 4.6])
    for (const z of [-W / 2 + 0.4, W / 2 - 0.4]) {
      const w = mesh(
        new THREE.CylinderGeometry(1.0, 1.0, 0.6, 20).rotateX(Math.PI / 2),
        plastic(C.black),
      );
      w.position.set(x, 1.0, z);
      const hub = mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.65, 14).rotateX(Math.PI / 2),
        plastic(C.lightGray, { metal: 0.5 }),
        false,
      );
      w.add(hub);
      g.add(w);
      wheels.push(w);
    }
  const skirt = mesh(roundBox(L, 1.4, W, 0.3), plastic(C.darkGray));
  skirt.position.y = 1.5;
  body.add(skirt);
  const floor = mesh(roundBox(L - 0.6, 0.2, W - 0.6, 0.05), plastic("#b9bec3"));
  floor.position.y = 1.5;
  body.add(floor);
  // Lower panels (with a door gap at the front on the curb side), window band, roof.
  const panel = (
    x0: number,
    x1: number,
    z: number,
    y0: number,
    y1: number,
    mat: THREE.Material,
  ) => {
    const m = mesh(roundBox(x1 - x0, y1 - y0, 0.4, 0.12), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    body.add(m);
    return m;
  };
  const doorX0 = DOOR_X - 1.3,
    doorX1 = DOOR_X + 1.3;
  for (const side of [-1, 1]) {
    const z = side * (W / 2 - 0.2);
    const spans: [number, number][] =
      side > 0
        ? [
            [-L / 2, doorX0],
            [doorX1, L / 2],
          ]
        : [[-L / 2, L / 2]];
    for (const [a, b] of spans) {
      panel(a, b, z, 2.2, 3.6, green);
      panel(a, b, z, 6.2, 6.8, green);
      const pane = mesh(
        new THREE.PlaneGeometry(b - a - 0.4, 2.5),
        glass,
        false,
        false,
      );
      pane.position.set((a + b) / 2, 4.9, z + side * 0.05);
      if (side < 0) pane.rotation.y = Math.PI;
      body.add(pane);
      for (let x = a + 0.2; x < b; x += 3.2)
        panel(x - 0.15, x + 0.15, z, 3.6, 6.2, green);
    }
    const stripe = mesh(
      roundBox(L - 0.2, 0.3, 0.1, 0.04),
      plastic(C.yellow),
      false,
    );
    stripe.position.set(0, 3.5, z + side * 0.24);
    body.add(stripe);
  }
  // Ends: windscreen at the front, back panel with red lights.
  const nose = mesh(roundBox(0.5, 4.6, W, 0.2), green);
  nose.position.set(L / 2 - 0.25, 4.5, 0);
  body.add(nose);
  const screen = mesh(
    roundBox(0.2, 2.8, W - 0.8, 0.15),
    plastic("#1c2a33", { rough: 0.08, metal: 0.4 }),
  );
  screen.position.set(L / 2, 4.9, 0);
  body.add(screen);
  const back = mesh(roundBox(0.5, 4.6, W, 0.2), green);
  back.position.set(-L / 2 + 0.25, 4.5, 0);
  body.add(back);
  for (const z of [-2, 2]) {
    const h = mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.2, 16).rotateZ(Math.PI / 2),
      glow("#fff6d8", 2.5),
      false,
    );
    h.position.set(L / 2 + 0.05, 2.6, z);
    body.add(h);
    const t = mesh(roundBox(0.15, 0.8, 0.6, 0.05), glow("#ff4d4d", 1.5), false);
    t.position.set(-L / 2 - 0.02, 2.8, z);
    body.add(t);
  }
  const roof = mesh(roundBox(L + 0.2, 0.8, W + 0.2, 0.4), white);
  roof.position.y = 7.1;
  body.add(roof);
  const ac = brick(5, 3, 0.7, "#dfe3e6");
  ac.position.set(-2, 7.5, 0);
  body.add(ac);
  const dest = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.8),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(512, 96, (c) => {
        c.fillStyle = "#111315";
        c.fillRect(0, 0, 512, 96);
        c.fillStyle = "#ffb347";
        c.font = "bold 58px Jua, 'Apple SD Gothic Neo', sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("🌸 벚꽃길 1번", 256, 52);
      }),
      toneMapped: false,
    }),
  );
  dest.rotation.y = Math.PI / 2;
  dest.position.set(L / 2 + 0.12, 6.6, 0);
  body.add(dest);
  // Folding front door: two glass leaves that swing open.
  const leaves: THREE.Group[] = [];
  for (const dir of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(DOOR_X + dir * 1.25, 1.6, W / 2 - 0.15);
    body.add(hinge);
    const leaf = mesh(roundBox(1.2, 4.5, 0.15, 0.05), glass, false, false);
    leaf.position.set(-dir * 0.6, 2.3, 0);
    hinge.add(leaf);
    const frame = mesh(roundBox(1.25, 0.2, 0.2, 0.05), green, false);
    frame.position.set(-dir * 0.6, 4.5, 0);
    hinge.add(frame);
    hinge.userData.dir = dir;
    leaves.push(hinge);
  }
  // Seats inside along the curb side; passengers stand by the windows.
  for (let x = -L / 2 + 1.5; x < doorX0 - 1; x += 2.6) {
    const seat = mesh(roundBox(1.8, 1.0, 1.4, 0.2), plastic("#3d7fb8"));
    seat.position.set(x, 2.1, -1.6);
    body.add(seat);
  }
  let last = 0,
    pitch = 0,
    pitchV = 0;
  return {
    group: g,
    length: L,
    wheels,
    seats: [-5.6, -3.0, -0.4, 2.2].map((x) => new THREE.Vector3(x, 1.6, 1.4)),
    driverSeat: new THREE.Vector3(6.6, 1.6, -1.2),
    stand: true,
    setDoors(open) {
      for (const h of leaves) h.rotation.y = h.userData.dir * open * 1.4;
    },
    animate(_t, dt, speed) {
      // A little nose-dip when braking and squat when pulling away.
      const accel = (speed - last) / Math.max(dt, 1e-3);
      last = speed;
      pitchV += (accel * 0.004 - pitch * 30) * dt;
      pitchV *= 1 - dt * 6;
      pitch += pitchV * dt;
      body.rotation.z = THREE.MathUtils.clamp(pitch, -0.05, 0.05);
    },
  };
}

function car(color: string) {
  const g = new THREE.Group();
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const m = mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
  };
  add(roundBox(5, 1.3, 2.8, 0.3), plastic(color), 0, 1.15, 0);
  add(roundBox(2.8, 1.2, 2.5, 0.3), glass, -0.3, 2.35, 0);
  add(roundBox(2.8, 0.25, 2.6, 0.1), plastic(color), -0.3, 3.05, 0);
  for (const x of [-1.6, 1.6])
    for (const z of [-1.35, 1.35])
      add(
        new THREE.CylinderGeometry(0.55, 0.55, 0.4, 14).rotateX(Math.PI / 2),
        plastic(C.black),
        x,
        0.55,
        z,
      );
  return g;
}

export function busStage(): Stage {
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
    Z0 = -54,
    Z1 = 34;
  const table = mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({ color: "#c9a77c", roughness: 0.75 }),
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
    plastic("#7cc36b"),
    0,
    -0.2,
    (Z0 + Z1) / 2,
  );

  // The loop road: asphalt ribbon, centre dashes, white edge lines.
  const ribbon = (r0: number, r1: number, y: number) => {
    const pos: number[] = [],
      idx: number[] = [];
    const loop = 4 * HALF + 2 * Math.PI * R;
    const n = 360;
    for (let i = 0; i <= n; i++) {
      const p = stadium((i / n) * loop, R),
        nx = Math.sin(p.yaw),
        nz = Math.cos(p.yaw);
      pos.push(
        p.x + nx * (r0 - R),
        y,
        p.z + nz * (r0 - R),
        p.x + nx * (r1 - R),
        y,
        p.z + nz * (r1 - R),
      );
      if (i < n)
        idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  root.add(
    mesh(
      ribbon(R - 5, R + 5, ROAD_Y),
      plastic("#55585c", { rough: 0.7 }),
      false,
      true,
    ),
  );
  root.add(
    mesh(
      ribbon(R + 4.5, R + 4.8, ROAD_Y + 0.02),
      plastic(C.white),
      false,
      true,
    ),
  );
  root.add(
    mesh(
      ribbon(R - 4.8, R - 4.5, ROAD_Y + 0.02),
      plastic(C.white),
      false,
      true,
    ),
  );
  const dash = roundBox(2.2, 0.04, 0.35, 0.02, 1);
  for (let s = 0; s < 4 * HALF + 2 * Math.PI * R; s += 4.4) {
    const p = stadium(s, R);
    inst.add(
      "dash",
      dash,
      plastic(C.yellow),
      [p.x, ROAD_Y + 0.03, p.z],
      [0, p.yaw, 0],
      [1, 1, 1],
      false,
    );
  }
  // Crosswalk on the front road.
  for (let i = 0; i < 6; i++)
    add(
      roundBox(1.1, 0.05, 8.6, 0.02),
      plastic(C.white),
      26 + i * 1.8,
      ROAD_Y + 0.04,
      CZ + R,
      root,
      false,
    );
  // Front sidewalk (curb) with paving.
  add(
    roundBox(X1 - X0, PY, Z1 - CURB, 0.1),
    plastic("#c9c3b8"),
    0,
    PY / 2,
    (CURB + Z1) / 2,
  );
  for (let x = X0 + 1; x < X1; x += 2)
    for (let z = CURB + 1; z < Z1; z += 2)
      inst.add(
        "pave" + ((x + z) % 4 === 0 ? "a" : "b"),
        roundBox(1.94, 0.2, 1.94, 0.04, 1),
        plastic((x + z) % 4 === 0 ? "#e0d9cc" : "#d4ccbe", { rough: 0.6 }),
        [x, PY - 0.08, z],
        [0, 0, 0],
        [1, 1, 1],
        false,
      );
  for (let x = X0 + 0.5; x < X1; x += 1)
    inst.add(
      "curb",
      roundBox(0.98, 0.3, 0.6, 0.04, 1),
      plastic("#9aa0a6"),
      [x, PY - 0.05, CURB + 0.3],
      [0, 0, 0],
      [1, 1, 1],
      false,
    );
  // Back sidewalk and shops.
  const backCurb = CZ - R - 5;
  add(
    roundBox(X1 - X0, PY, backCurb - Z0, 0.1),
    plastic("#c9c3b8"),
    0,
    PY / 2,
    (Z0 + backCurb) / 2,
  );
  const shops: [number, number, string, string, string][] = [
    [-48, 14, "#f6d6de", "#e8738f", "🥐 빵집"],
    [-32, 14, "#fff1c9", "#f2a93b", "☕ 카페"],
    [-16, 14, "#d8ecf7", "#4a90c8", "📚 책방"],
    [0, 14, "#e6f4dc", "#5aa84b", "🍦 아이스크림"],
    [16, 14, "#fbe3cf", "#e0663a", "🧸 장난감"],
    [32, 14, "#efe2f7", "#9b6bc8", "🍰 케이크"],
    [48, 14, "#f6d6de", "#e8738f", "🍙 김밥"],
  ];
  for (const [x, w, wall, awn, label] of shops) {
    const h = 9.6;
    const z = Z0 + 6;
    add(roundBox(w - 0.6, h, 9, 0.15), plastic(wall), x, PY + h / 2, z);
    add(roundBox(w - 0.2, 0.8, 9.4, 0.1), plastic(C.white), x, PY + h + 0.4, z);
    add(
      roundBox(w - 3, 3.6, 0.3, 0.1),
      glass,
      x - 1,
      PY + 2.6,
      z + 4.55,
      root,
      false,
    );
    add(
      roundBox(2.2, 4.2, 0.3, 0.1),
      plastic(awn),
      x + w / 2 - 2.6,
      PY + 2.1,
      z + 4.55,
    );
    // Striped awning.
    const stripes = canvasTexture(128, 32, (c) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? "#ffffff" : awn;
        c.fillRect(i * 16, 0, 16, 32);
      }
    });
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1, 0.25, 2.6),
      new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 }),
    );
    aw.position.set(x, PY + 5.2, z + 5.6);
    aw.rotation.x = 0.35;
    aw.castShadow = true;
    root.add(aw);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 3, 1.8),
      new THREE.MeshBasicMaterial({
        map: canvasTexture(384, 96, (c) => {
          c.fillStyle = "#ffffff";
          c.fillRect(0, 0, 384, 96);
          c.fillStyle = "#3a3f45";
          c.font = "bold 54px Jua, 'Apple SD Gothic Neo', sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(label, 192, 52);
        }),
        toneMapped: false,
      }),
    );
    sign.position.set(x, PY + 7.6, z + 4.6);
    root.add(sign);
  }

  // Park inside the loop: grass is the baseplate; a fountain, tulip beds, a path.
  const studsOK = (x: number, z: number) => {
    const cx = Math.max(-HALF, Math.min(HALF, x));
    const d = Math.hypot(x - cx, z - CZ);
    return d < R - 5.2 && Math.hypot(x, z - CZ) > 6;
  };
  for (let x = -HALF - R + 0.5; x < HALF + R; x += 1)
    for (let z = CZ - R + 0.5; z < CZ + R; z += 1)
      if (studsOK(x, z))
        inst.add(
          "grass",
          lowStud,
          plastic("#7cc36b"),
          [x, 0, z],
          [0, 0, 0],
          [1, 1, 1],
          false,
        );
  add(
    new THREE.CylinderGeometry(5, 5.4, 1.2, 32),
    plastic("#d9d4cb"),
    0,
    0.6,
    CZ,
  );
  const water = add(
    new THREE.CylinderGeometry(4.3, 4.3, 0.2, 32),
    new THREE.MeshStandardMaterial({
      color: "#6cc4f0",
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.85,
    }),
    0,
    1.15,
    CZ,
    root,
    false,
  );
  void water;
  add(
    new THREE.CylinderGeometry(0.6, 0.8, 3, 16),
    plastic("#d9d4cb"),
    0,
    2.4,
    CZ,
  );
  add(
    new THREE.CylinderGeometry(1.8, 1.4, 0.5, 24),
    plastic("#d9d4cb"),
    0,
    3.9,
    CZ,
  );
  const spray = new THREE.Mesh(
    new THREE.ConeGeometry(1.2, 2.6, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: "#bfe8ff",
      transparent: true,
      opacity: 0.55,
      roughness: 0.1,
      side: THREE.DoubleSide,
    }),
  );
  spray.position.set(0, 5.4, CZ);
  spray.rotation.x = Math.PI;
  root.add(spray);
  const TULIPS = [
    "#ff5a6e",
    "#ffd23f",
    "#ff9ec4",
    "#ffffff",
    "#ff8a3d",
    "#b07cf0",
  ];
  const tulipHead = new THREE.SphereGeometry(0.32, 10, 8),
    stem = new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6);
  for (const [bx, bz] of [
    [-22, CZ - 6],
    [-22, CZ + 6],
    [22, CZ - 6],
    [22, CZ + 6],
  ]) {
    add(roundBox(10, 0.6, 4, 0.1), plastic("#6b4a2f"), bx, 0.3, bz);
    for (let i = 0; i < 18; i++) {
      const x = bx - 4.3 + (i % 9) * 1.07,
        z = bz - 1 + Math.floor(i / 9) * 2;
      inst.add(
        "stem",
        stem,
        plastic("#3d8b3d"),
        [x, 1.0, z],
        [0, 0, 0],
        [1, 1, 1],
        false,
      );
      const col = TULIPS[(i + Math.round(bx)) % TULIPS.length];
      inst.add(
        "tulip" + col,
        tulipHead,
        plastic(col),
        [x, 1.5, z],
        [0, 0, 0],
        [1, 1.3, 1],
        false,
      );
    }
  }
  // Cherry trees: along both sidewalks and around the park.
  const PINKS = ["#f9c5d5", "#f4a7bf", "#fde2ea", "#fff5f8", "#f7b6c8"];
  const blossomMats = new Map(
    PINKS.map((c) => [
      c,
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.6,
        flatShading: true,
      }),
    ]),
  );
  const blob = new THREE.IcosahedronGeometry(1, 1),
    trunk = new THREE.CylinderGeometry(0.4, 0.6, 1, 8),
    branch = new THREE.CylinderGeometry(0.18, 0.28, 1, 6);
  const rnd = (() => {
    let s = 31;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const cherry = (x: number, z: number, y: number, s: number) => {
    inst.add(
      "ctrunk",
      trunk,
      plastic("#5b3a2a"),
      [x, y + 2 * s, z],
      [0, 0, 0],
      [s, 4 * s, s],
    );
    for (const a of [0.5, 2.6, 4.6])
      inst.add(
        "cbranch",
        branch,
        plastic("#5b3a2a"),
        [x + Math.cos(a) * 0.9 * s, y + 4.3 * s, z + Math.sin(a) * 0.9 * s],
        [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7],
        [s, 2.2 * s, s],
      );
    const clusters: [number, number, number, number][] = [
      [0, 5.6, 0, 2.4],
      [-1.9, 5.0, 0.5, 1.7],
      [1.9, 5.2, -0.4, 1.8],
      [0.4, 5.1, 1.8, 1.6],
      [-0.5, 5.3, -1.8, 1.6],
      [0, 6.9, 0.2, 1.5],
    ];
    for (const [dx, dy, dz, r] of clusters) {
      const c = PINKS[Math.floor(rnd() * PINKS.length)];
      inst.add(
        "bloom" + c,
        blob,
        blossomMats.get(c)!,
        [x + dx * s, y + dy * s, z + dz * s],
        [rnd(), rnd(), rnd()],
        [r * s, r * 0.85 * s, r * s],
      );
    }
  };
  for (let x = -54; x <= 54; x += 12) {
    if (Math.abs(x - 30) < 4 || (x > 34 && x < 52)) continue;
    if (!(x > -13 && x < 2)) cherry(x, CURB + 9.6, PY, 1.05);
    cherry(x + 6, backCurb - 1.8, PY, 0.95);
  }
  for (const [x, z] of [
    [-30, CZ],
    [-12, CZ - 8],
    [-10, CZ + 7],
    [12, CZ - 7],
    [11, CZ + 8],
    [30, CZ],
  ])
    cherry(x, z, 0, 1.1);
  // Petals on the ground.
  const petal = new THREE.CircleGeometry(0.28, 5).rotateX(-Math.PI / 2);
  for (let i = 0; i < 420; i++) {
    const x = X0 + 2 + rnd() * (X1 - X0 - 4),
      z = Z0 + 2 + rnd() * (Z1 - Z0 - 4);
    const onWalk = z > CURB || z < backCurb;
    const y = onWalk
      ? PY + 0.03
      : Math.abs(
            Math.hypot(x - Math.max(-HALF, Math.min(HALF, x)), z - CZ) - R,
          ) < 5
        ? ROAD_Y + 0.03
        : 0.22;
    const c = PINKS[i % PINKS.length];
    inst.add(
      "petal" + c,
      petal,
      blossomMats.get(c)!,
      [x, y, z],
      [0, rnd() * 6, 0],
      [1, 1, 1],
      false,
    );
  }

  // The bus stop shelter (glass back so we can see who's sitting inside).
  const shelter = new THREE.Group();
  shelter.position.set(-6, PY, CURB + 6.4);
  root.add(shelter);
  for (const x of [-6, 6])
    add(
      roundBox(0.4, 6.4, 0.4, 0.08),
      plastic(C.darkGray, { metal: 0.4 }),
      x,
      3.2,
      1.6,
      shelter,
    );
  for (const x of [-6, 6])
    add(
      roundBox(0.4, 6.4, 0.4, 0.08),
      plastic(C.darkGray, { metal: 0.4 }),
      x,
      3.2,
      -1.6,
      shelter,
    );
  add(roundBox(13, 0.5, 4.6, 0.2), plastic("#2fa86b"), 0, 6.6, 0, shelter);
  add(roundBox(12, 4.6, 0.15, 0.05), glass, 0, 3.4, 1.7, shelter, false);
  add(roundBox(5, 0.5, 1.4, 0.1), plastic("#8d5a2b"), -2, 1.6, 1.0, shelter);
  const map = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.6),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 288, (c) => {
        c.fillStyle = "#ffffff";
        c.fillRect(0, 0, 256, 288);
        c.fillStyle = "#2fa86b";
        c.fillRect(0, 0, 256, 56);
        c.fillStyle = "#ffffff";
        c.font = "bold 36px Jua, sans-serif";
        c.textAlign = "center";
        c.fillText("🚌 벚꽃길 1번", 128, 40);
        c.strokeStyle = "#2fa86b";
        c.lineWidth = 8;
        c.beginPath();
        c.roundRect(40, 90, 176, 150, 60);
        c.stroke();
        c.fillStyle = "#e8738f";
        for (const [x, y] of [
          [40, 165],
          [128, 90],
          [216, 165],
          [128, 240],
        ]) {
          c.beginPath();
          c.arc(x, y, 12, 0, Math.PI * 2);
          c.fill();
        }
      }),
      toneMapped: false,
    }),
  );
  map.position.set(4, 3.6, 1.6);
  map.rotation.y = Math.PI;
  shelter.add(map);
  const pole = new THREE.Group();
  pole.position.set(STOP_X + DOOR_X + 2.6, PY, CURB + 1.4);
  root.add(pole);
  add(
    new THREE.CylinderGeometry(0.15, 0.15, 7, 8),
    plastic(C.darkGray),
    0,
    3.5,
    0,
    pole,
  );
  add(
    new THREE.CylinderGeometry(1.1, 1.1, 0.25, 24).rotateX(Math.PI / 2),
    plastic("#2fa86b"),
    0,
    7,
    0,
    pole,
  );
  add(
    new THREE.CylinderGeometry(0.75, 0.75, 0.27, 24).rotateX(Math.PI / 2),
    plastic(C.white),
    0,
    7,
    0,
    pole,
    false,
  );
  // Flower shop kiosk at the front right (friends who are done go in here).
  const kiosk = new THREE.Group();
  kiosk.position.set(44, PY, CURB + 7);
  root.add(kiosk);
  add(roundBox(10, 7, 8, 0.15), plastic("#fde2ea"), 0, 3.5, 0, kiosk);
  for (let i = 0; i < 3; i++)
    add(
      roundBox(11 - i * 3, 1, 9 - i * 2, 0.1),
      plastic("#e8738f"),
      0,
      7.5 + i,
      0,
      kiosk,
    );
  add(roundBox(0.3, 4.4, 3, 0.1), plastic("#6b4a2f"), -5.05, 2.2, 0, kiosk);
  for (let i = 0; i < 10; i++) {
    const col = TULIPS[i % TULIPS.length];
    inst.add(
      "pot",
      new THREE.CylinderGeometry(0.4, 0.3, 0.6, 10),
      plastic("#b5652b"),
      [44 - 6 + (i % 2) * 0.9, PY + 0.3, CURB + 3.2 + Math.floor(i / 2) * 1.2],
      [0, 0, 0],
      [1, 1, 1],
      false,
    );
    inst.add(
      "tulip" + col,
      tulipHead,
      plastic(col),
      [44 - 6 + (i % 2) * 0.9, PY + 0.9, CURB + 3.2 + Math.floor(i / 2) * 1.2],
      [0, 0, 0],
      [1, 1.3, 1],
      false,
    );
  }
  // Traffic light by the crosswalk.
  const lightRed = glow("#ff3b30", 0),
    lightGreen = glow("#36d36b", 2.5);
  add(
    new THREE.CylinderGeometry(0.2, 0.2, 7, 8),
    plastic(C.darkGray),
    24.6,
    PY + 3.5,
    CURB + 0.9,
  );
  add(
    roundBox(1.2, 2.6, 0.9, 0.15),
    plastic(C.black),
    24.6,
    PY + 7.4,
    CURB + 0.9,
  );
  add(
    new THREE.SphereGeometry(0.4, 12, 8),
    lightRed,
    24.6,
    PY + 8.1,
    CURB + 1.4,
    root,
    false,
  );
  add(
    new THREE.SphereGeometry(0.4, 12, 8),
    lightGreen,
    24.6,
    PY + 6.8,
    CURB + 1.4,
    root,
    false,
  );
  // Benches facing the room under the cherry trees.
  for (const x of [-34, 14]) {
    add(roundBox(5, 0.5, 1.6, 0.1), plastic("#8d5a2b"), x, PY + 1.6, Z1 - 3);
    add(roundBox(5, 1.6, 0.4, 0.1), plastic("#8d5a2b"), x, PY + 2.4, Z1 - 3.9);
    for (const dx of [-2, 2])
      add(
        roundBox(0.4, 1.4, 1.2, 0.05),
        plastic(C.darkGray),
        x + dx,
        PY + 0.7,
        Z1 - 3,
      );
  }
  inst.build(root);

  // Cars in the opposite lane.
  const cars = [car(C.blue), car(C.yellow), car("#e8738f")].map((g, i) => {
    root.add(g);
    return { g, s: (i * CAR_LOOP) / 3 };
  });
  // Petals drifting in the breeze, and butterflies over the tulips.
  const FALL = 90;
  const falling = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.45, 0.35),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }),
    FALL,
  );
  const petals = Array.from({ length: FALL }, () => ({
    p: new THREE.Vector3(
      X0 + rnd() * (X1 - X0),
      2 + rnd() * 22,
      Z0 + rnd() * (Z1 - Z0),
    ),
    v: 0.8 + rnd() * 1.2,
    seed: rnd() * 10,
  }));
  petals.forEach((_, i) =>
    falling.setColorAt(i, new THREE.Color(PINKS[i % PINKS.length])),
  );
  root.add(falling);
  const butterflies = [0, 1, 2, 3].map((i) => {
    const b = new THREE.Group();
    const wingMat = new THREE.MeshStandardMaterial({
      color: ["#ffd23f", "#ffffff", "#8fd8ff", "#ff9ec4"][i],
      side: THREE.DoubleSide,
      roughness: 0.5,
    });
    const wings = [-1, 1].map((sd) => {
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.5, 8), wingMat);
      w.position.x = sd * 0.45;
      const pivot = new THREE.Group();
      pivot.add(w);
      b.add(pivot);
      return pivot;
    });
    root.add(b);
    return {
      b,
      wings,
      seed: i * 1.7,
      home: new THREE.Vector3(i < 2 ? -22 : 22, 2.6, CZ + (i % 2 ? 6 : -6)),
    };
  });
  const tmp = new THREE.Object3D();
  let lightT = 0;

  return {
    id: "busstop",
    label: "블록 친구들이 버스를 타는 벚꽃길 정류장",
    root,
    setupLights(scene, lite) {
      scene.background = skyBackground("#a9d8f5", "#fde9f0", "#fff1e0");
      scene.fog = new THREE.Fog("#fbe7ee", 200, 460);
      scene.add(new THREE.HemisphereLight("#fff4f8", "#7a9a5a", 0.55));
      const sun = shadowSun("#fff3e0", 3.2, [-70, 90, 55], lite, 95);
      scene.add(sun);
      return sun;
    },
    frame(camera, aspect) {
      const far = Math.pow(Math.max(1, 1.65 / aspect), 0.9);
      camera.fov = aspect < 1 ? 40 : 32;
      camera.position.set(0, 2 + 70 * far, 14 + 96 * far);
      return new THREE.Vector3(0, 0, 0);
    },
    focus: 0.42,
    trackY: ROAD_Y,
    loop: BUS_LOOP,
    trackAt: (s) => stadium(s, BUS_R),
    speed: 8,
    dwell: 3,
    buildTrain: () => ({ vehicles: [buildBus()], gap: 0 }),
    // Bus centre such that its front door is at the stop.
    stopAt: () => STOP_X + HALF,
    platformY: PY,
    spot(i) {
      const perRow = 9,
        row = i < perRow ? 0 : 1,
        j = row ? i - perRow : i;
      return new THREE.Vector3(
        -28 + j * 3.6 + row * 1.8,
        PY,
        row ? CURB + 4.4 : CURB + 2.4,
      );
    },
    maxWaiting: 18,
    arrival: {
      points: [
        new THREE.Vector3(-62, PY, CURB + 5),
        new THREE.Vector3(-44, PY, CURB + 4),
      ],
    },
    boardPoint: () => new THREE.Vector3(STOP_X + DOOR_X, PY, CURB + 0.8),
    alightPoint: () => new THREE.Vector3(STOP_X + DOOR_X, PY, CURB + 1.4),
    exitPath: (from) => ({
      points: [
        new THREE.Vector3(Math.min(from.x, 36), PY, CURB + 6),
        new THREE.Vector3(38.6, PY, CURB + 7),
        new THREE.Vector3(43, PY, CURB + 7),
      ],
    }),
    hopHeight: 1.0,
    benches: [
      ...[-3.6, -2, -0.4].map((dx) => ({
        pos: new THREE.Vector3(-6 + dx, PY + 0.3, CURB + 7.4),
        yaw: Math.PI,
        approach: new THREE.Vector3(-6 + dx, PY, CURB + 5.2),
      })),
      ...[-34, 14].flatMap((x) =>
        [-1.6, 0, 1.6].map((dx) => ({
          pos: new THREE.Vector3(x + dx, PY + 0.3, Z1 - 3),
          yaw: 0,
          approach: new THREE.Vector3(x + dx, PY, Z1 - 1.6),
        })),
      ),
    ],
    wander() {
      for (;;) {
        const p = new THREE.Vector3(
          -40 + Math.random() * 72,
          PY,
          CURB + 2 + Math.random() * (Z1 - CURB - 5),
        );
        const inShelter =
          Math.abs(p.x + 6) < 7 && p.z > CURB + 3.8 && p.z < CURB + 9;
        const inKiosk = p.x > 37;
        const nearPole =
          Math.abs(p.x - (STOP_X + DOOR_X + 2.6)) < 1.2 && p.z < CURB + 2.4;
        if (!inShelter && !inKiosk && !nearPole) return p;
      }
    },
    watchSpot: () => ({
      pos: new THREE.Vector3(-36 + Math.random() * 58, PY, CURB + 1.2),
      yaw: Math.PI,
    }),
    hasDoors: true,
    setDoors: () => {},
    master: { pos: new THREE.Vector3(29, PY, CURB + 1.6), yaw: -0.3 },
    steam: false,
    sounds: {
      approach: "busHorn",
      stop: "busDoor",
      depart: "busGo",
      move: "engine",
      moveEvery: 7,
      horn: "busHorn",
    },
    update(t, dt, info) {
      // Opposite-lane traffic.
      for (const c of cars) {
        c.s -= 9 * dt;
        const p = stadium(c.s, CAR_R);
        c.g.position.set(p.x, ROAD_Y, p.z);
        c.g.rotation.y = p.yaw + Math.PI;
      }
      // Pedestrian light: green most of the time, red for a bit.
      lightT += dt;
      const red = lightT % 14 > 10;
      lightRed.emissiveIntensity = red ? 3 : 0;
      lightGreen.emissiveIntensity = red ? 0 : 3;
      spray.scale.y = 1 + Math.sin(t * 6) * 0.08;
      petals.forEach((l, i) => {
        l.p.y -= l.v * dt;
        l.p.x += (1.2 + Math.sin(t * 1.1 + l.seed)) * dt;
        l.p.z += Math.cos(t * 0.8 + l.seed) * dt * 0.8;
        if (l.p.y < 0.4 || l.p.x > X1)
          l.p.set(
            X0 + Math.random() * (X1 - X0) * 0.8,
            10 + Math.random() * 16,
            Z0 + Math.random() * (Z1 - Z0),
          );
        tmp.position.copy(l.p);
        tmp.rotation.set(t * 2.2 + l.seed, t * 1.6, Math.sin(t * 3 + l.seed));
        tmp.updateMatrix();
        falling.setMatrixAt(i, tmp.matrix);
      });
      falling.instanceMatrix.needsUpdate = true;
      for (const b of butterflies) {
        const a = t * 0.6 + b.seed;
        b.b.position.set(
          b.home.x + Math.sin(a) * 4,
          b.home.y + Math.sin(a * 2.3) * 0.8 + 0.6,
          b.home.z + Math.cos(a * 1.3) * 2.5,
        );
        b.b.rotation.y = a + Math.PI / 2;
        const flap = Math.sin(t * 18 + b.seed) * 0.9;
        b.wings[0].rotation.z = flap;
        b.wings[1].rotation.z = -flap;
      }
      void info;
    },
  };
}
