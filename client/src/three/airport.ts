// International airport: a gate lounge on the terminal's upper floor with a glass
// jet bridge to the plane's front door, a tug that pushes the plane back, a belt
// loader and baggage train, a control tower and a long runway. The plane at the gate
// is the "train": friends board it over the jet bridge, a flight attendant greets
// them at the door, and it taxis out, takes off, flies away and comes back. Planes
// drawn on the tablet wait their turn circling overhead, then each in turn becomes
// the plane at the gate.
import * as THREE from "three";
import { C, Instancer, canvasTexture, glass, mesh, plastic, roundBox } from "./kit";
import { Fleet, Stage } from "./stage";
import { shadowSun, skyBackground } from "./stationStage";
import {
  Airliner,
  CARGO,
  DOOR,
  FLOOR,
  NOSE_X,
  buildAirliner,
} from "./aircraft";
import { Design, colorOf, figureSvg, loadImage, svgUrl } from "../objects/figure";
import { announce, play } from "../game/sound";

const APRON = 0.12; // apron surface
const PY = APRON + FLOOR; // gate lounge floor = plane door sill
const GZ = -18; // stand: plane centre, nose towards +z
const LOUNGE_Z = 4; // lounge front edge (glass)
const RWY_Z = -58,
  TWY_Z = -38,
  HOLD_Z = -81;

/** The house plane, flown when nobody has drawn one yet. */
export const housePlane: Design = {
  kind: "plane",
  fills: { fin: "#e3342f", wing: "#5bc0eb", engine: "#c9cdd1" },
  hat: "none",
  face: "smile",
  item: "none",
};
const attendant: Design = {
  fills: {
    torso: "#1f3a6b",
    armL: "#1f3a6b",
    armR: "#1f3a6b",
    hips: "#1f3a6b",
    legL: "#1f3a6b",
    legR: "#1f3a6b",
  },
  hat: "cabin",
  face: "smile",
  item: "none",
};
const gateAgent: Design = {
  fills: {
    torso: "#e3342f",
    armL: "#e3342f",
    armR: "#e3342f",
    hips: "#2b2f33",
    legL: "#2b2f33",
    legR: "#2b2f33",
  },
  hat: "cabin",
  face: "grin",
  item: "none",
};

// ---------------------------------------------------------------- route
interface Piece {
  len: number;
  at: (u: number) => THREE.Vector3;
  /** Speed multiplier along the piece. */
  speed: (u: number) => number;
  /** Pushed backwards: the nose points against the direction of travel. */
  reverse?: boolean;
  flying?: boolean;
}
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function arc(
  cx: number,
  cz: number,
  r: number,
  a0: number,
  a1: number,
  speed: Piece["speed"],
  reverse = false,
): Piece {
  return {
    len: Math.abs(a1 - a0) * r,
    at: (u) => {
      const a = a0 + (a1 - a0) * u;
      return v3(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r);
    },
    speed,
    reverse,
  };
}
function line(
  a: THREE.Vector3,
  b: THREE.Vector3,
  speed: Piece["speed"],
  y?: (u: number) => number,
): Piece {
  return {
    len: a.distanceTo(b),
    at: (u) => {
      const p = a.clone().lerp(b, u);
      if (y) p.y = y(u);
      return p;
    },
    speed,
    flying: !!y,
  };
}
const smooth = (t: number) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};
const D = Math.PI / 180;
const ROLL_X0 = -60,
  CLIMB_X = 6,
  OUT_X = 280;
const climbY = (x: number) => {
  const d = x - CLIMB_X;
  if (d <= 0) return 0;
  return d < 110 ? 0.0016 * d * d : 19.36 + 0.352 * (d - 110);
};
const TOUCH_X = -36;
const pieces: Piece[] = [
  // Pushed back off the stand by the tug, swinging round onto the taxiway.
  arc(20, GZ, 20, 180 * D, 270 * D, (u) => 0.05 + 0.3 * Math.sin(Math.PI * u), true),
  // Taxi out to the end of the runway.
  line(v3(20, 0, TWY_Z), v3(ROLL_X0, 0, TWY_Z), (u) =>
    0.9 * Math.min(smooth(u * 8) + 0.06, smooth((1 - u) * 5) + 0.45),
  ),
  arc(ROLL_X0, TWY_Z - 10, 10, 90 * D, 270 * D, () => 0.5),
  // Take-off roll, lift off and climb away to the right.
  line(
    v3(ROLL_X0, 0, RWY_Z),
    v3(OUT_X, 0, RWY_Z),
    (u) => 0.5 + 4.5 * smooth(u * 3.2),
    (u) => climbY(ROLL_X0 + (OUT_X - ROLL_X0) * u),
  ),
  // Away (out of sight), then back in from the left on final approach.
  line(v3(-460, 40, RWY_Z), v3(-320, 40, RWY_Z), () => 5, () => 40),
  line(
    v3(-320, 40, RWY_Z),
    v3(TOUCH_X, 0, RWY_Z),
    (u) => 4 - u,
    (u) => 40 * Math.pow(1 - u, 1.6),
  ),
  // Roll out, turn off the runway and taxi back to the gate.
  line(v3(TOUCH_X, 0, RWY_Z), v3(55, 0, RWY_Z), (u) => 2.4 - 1.6 * u),
  arc(55, RWY_Z + 10, 10, 270 * D, 450 * D, () => 0.7),
  line(v3(55, 0, TWY_Z), v3(20, 0, TWY_Z), () => 0.9),
  arc(20, GZ, 20, 270 * D, 180 * D, (u) => 0.7 - 0.3 * u),
];
const starts: number[] = [];
let LOOP = 0;
for (const p of pieces) {
  starts.push(LOOP);
  LOOP += p.len;
}
const PUSH_END = pieces[0].len;
const ROLL_START = starts[3];
const AWAY_START = starts[4];
const TOUCH_S = starts[6];
function piece(s: number) {
  s = ((s % LOOP) + LOOP) % LOOP;
  let i = pieces.length - 1;
  while (i > 0 && starts[i] > s) i--;
  return { p: pieces[i], u: Math.min(1, (s - starts[i]) / pieces[i].len), i };
}
function route(s: number) {
  const { p, u } = piece(s);
  const e = Math.min(0.02, 2 / p.len);
  const a = p.at(Math.max(0, u - e)),
    b = p.at(Math.min(1, u + e)),
    pos = p.at(u);
  const d = b.sub(a);
  const flat = Math.hypot(d.x, d.z) || 1e-6;
  let yaw = Math.atan2(-d.z, d.x);
  if (p.reverse) yaw += Math.PI;
  let climb = p.reverse ? 0 : Math.atan2(d.y, flat);
  // Nose up a touch while flaring for landing.
  if (p === pieces[5]) climb = THREE.MathUtils.lerp(climb, 0.07, smooth((u - 0.83) / 0.17));
  if (p === pieces[6]) climb = 0.07 * (1 - smooth(u * 6));
  return { pos, yaw, climb };
}

// ---------------------------------------------------------------- helpers
function sign(
  text: string,
  w: number,
  h: number,
  bg = "#1f3a6b",
  fg = "#ffffff",
) {
  return new THREE.MeshStandardMaterial({
    map: canvasTexture(Math.round(w * 64), Math.round(h * 64), (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.fillStyle = fg;
      // Shrink long text to fit the sign.
      let size = Math.round(h * 40);
      const font = () =>
        (c.font = `bold ${size}px Jua, 'Apple SD Gothic Neo', sans-serif`);
      font();
      const room = c.canvas.width * 0.94;
      const wide = c.measureText(text).width;
      if (wide > room) {
        size = Math.floor((size * room) / wide);
        font();
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, c.canvas.width / 2, c.canvas.height / 2 + 2);
    }),
    roughness: 0.5,
  });
}
const glow = (color: string, k = 2) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: k,
    roughness: 0.4,
  });

/** Low airport tug with a cab; local forward +x. */
function buildTug() {
  const g = new THREE.Group();
  const body = mesh(roundBox(4.4, 1.3, 2.6, 0.35), plastic("#ffd23f"));
  body.position.y = 1.1;
  g.add(body);
  const cab = mesh(roundBox(1.4, 1.2, 2.2, 0.25), plastic(C.black));
  cab.position.set(-1.1, 2.2, 0);
  g.add(cab);
  const light = mesh(new THREE.SphereGeometry(0.22, 10, 8), glow("#ff9d1c", 2), false);
  light.position.set(-1.1, 2.95, 0);
  g.add(light);
  for (const x of [-1.4, 1.4])
    for (const z of [-1.3, 1.3]) {
      const w = mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.5, 16).rotateX(Math.PI / 2),
        plastic(C.black),
      );
      w.position.set(x, 0.55, z);
      g.add(w);
    }
  return { g, light };
}

/** Belt loader: a little truck carrying a conveyor up to the cargo hold. */
function buildLoader() {
  const g = new THREE.Group();
  const chassis = mesh(roundBox(7, 0.8, 2.2, 0.2), plastic("#f7882f"));
  chassis.position.y = 0.9;
  g.add(chassis);
  const cab = mesh(roundBox(1.6, 1.4, 1.2, 0.2), plastic(C.white));
  cab.position.set(-2.4, 1.9, -0.6);
  g.add(cab);
  for (const x of [-2.6, 2.6])
    for (const z of [-1.1, 1.1]) {
      const w = mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 0.4, 14).rotateX(Math.PI / 2),
        plastic(C.black),
      );
      w.position.set(x, 0.5, z);
      g.add(w);
    }
  // The belt pivots at the back and rises to the hold at the front.
  const belt = new THREE.Group();
  belt.position.set(-3.2, 1.5, 0.3);
  g.add(belt);
  const deck = mesh(roundBox(8.4, 0.3, 1.3, 0.1), plastic("#2b2f33"));
  deck.position.x = 4.2;
  belt.add(deck);
  const bags: THREE.Mesh[] = [];
  const colors = ["#e3342f", "#1f5fbf", "#ffd23f", "#1f9d55", "#8e5cd9"];
  for (let i = 0; i < 4; i++) {
    const b = mesh(roundBox(0.9, 0.6, 0.8, 0.12), plastic(colors[i % colors.length]));
    b.position.set(i * 2, 0.45, 0);
    belt.add(b);
    bags.push(b);
  }
  return { g, belt, bags };
}

/** Baggage tractor pulling two carts with suitcases. */
function buildBaggageTrain() {
  const g = new THREE.Group();
  const tractor = mesh(roundBox(2.6, 1.3, 2, 0.3), plastic("#1f9d55"));
  tractor.position.set(2.6, 1.0, 0);
  g.add(tractor);
  const seat = mesh(roundBox(0.8, 1.2, 1.6, 0.2), plastic(C.black));
  seat.position.set(2.0, 2.0, 0);
  g.add(seat);
  const colors = ["#e3342f", "#5bc0eb", "#ffd23f", "#ff6fa8", "#8b5a2b"];
  for (const [k, x] of [-1.4, -5.2].entries()) {
    const cart = mesh(roundBox(3.4, 0.4, 2.2, 0.1), plastic(C.lightGray));
    cart.position.set(x, 0.9, 0);
    g.add(cart);
    for (let i = 0; i < 4; i++) {
      const b = mesh(
        roundBox(1.2, 0.9 + (i % 2) * 0.3, 0.8, 0.12),
        plastic(colors[(i + k * 2) % colors.length]),
      );
      b.position.set(x - 0.8 + (i % 2) * 1.5, 1.6 + (i % 2) * 0.1, i < 2 ? -0.5 : 0.5);
      g.add(b);
    }
  }
  for (const x of [3.4, 1.8, -0.4, -2.4, -4.2, -6.2])
    for (const z of [-1, 1]) {
      const w = mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.35, 12).rotateX(Math.PI / 2),
        plastic(C.black),
      );
      w.position.set(x, 0.42, z);
      g.add(w);
    }
  return g;
}

/** Move an object along a polyline (0..1), facing where it goes. */
function along(o: THREE.Object3D, pts: THREE.Vector3[], k: number, back = false) {
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = pts[i].distanceTo(pts[i - 1]);
    segs.push(l);
    total += l;
  }
  let d = smooth(k) * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const u = Math.min(1, d / segs[i]);
      o.position.lerpVectors(pts[i], pts[i + 1], u);
      const dir = pts[i + 1].clone().sub(pts[i]);
      o.rotation.y = Math.atan2(-dir.z, dir.x) + (back ? Math.PI : 0);
      return;
    }
    d -= segs[i];
  }
}

// ---------------------------------------------------------------- stage
export function airportStage(): Stage {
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
  const X0 = -84,
    X1 = 84,
    Z0 = -76,
    Z1 = 40;

  // Shallow water around the runway. Bake the ripples into one texture.
  const water = canvasTexture(1024, 1024, (c) => {
    const blue = c.createRadialGradient(512, 512, 170, 512, 512, 510);
    blue.addColorStop(0, "#64e0cf");
    blue.addColorStop(0.55, "#39badd");
    blue.addColorStop(1, "#287bc5");
    c.fillStyle = blue;
    c.fillRect(0, 0, 1024, 1024);
    let seed = 91;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 850; i++) {
      const x = rand() * 1024, y = rand() * 1024;
      c.fillStyle = i % 3 ? "#dfffff66" : "#166fac33";
      c.fillRect(x, y, 5 + rand() * 16, 2);
      if (i % 4 === 0) c.fillRect(x + 12, y + 4, 6, 2);
    }
  });
  const sea = add(new THREE.PlaneGeometry(360, 360),
    new THREE.MeshBasicMaterial({ map: water }), 0, -3, -18, root, false);
  add(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshBasicMaterial({ color: "#287bc5" }),
    0, -3.1, -18, root, false).rotation.x = -Math.PI / 2;
  sea.rotation.x = -Math.PI / 2;

  // A striped lighthouse on a little reef beyond the runway.
  const coral = plastic("#ec4239"), ivory = plastic("#fff7e4");
  const reef = new THREE.Group();
  root.add(reef);
  reef.position.set(66, -3, -100);
  add(new THREE.CylinderGeometry(7, 10, 3, 9), plastic("#607d98"), 0, 1, 0, reef);
  add(new THREE.CylinderGeometry(7, 7, 0.7, 9), ivory, 0, 2.7, 0, reef);
  for (let i = 0; i < 4; i++)
    add(new THREE.CylinderGeometry(2.8 - i * 0.3, 3.1 - i * 0.3, 3, 12),
      i % 2 ? coral : ivory, 0, 4.5 + 3 * i, 0, reef);
  add(new THREE.CylinderGeometry(2.7, 2.7, 0.6, 12), plastic("#29435e"), 0, 15, 0, reef);
  add(new THREE.CylinderGeometry(1.6, 1.6, 2.3, 12), glow("#ffdc76"), 0, 16.4, 0, reef);
  add(new THREE.ConeGeometry(2.6, 2, 12), coral, 0, 18.5, 0, reef);

  const boats = [-65, -42, 98].map((x, i) => {
    const hull = new THREE.Group();
    root.add(hull);
    hull.position.set(x, -3, [-98, -110, -46][i]);
    hull.rotation.y = [0.3, -0.4, 0.7][i];
    hull.scale.setScalar(i === 1 ? 0.68 : 1);
    add(roundBox(10, 2, 4, 0.9), i ? coral : plastic("#ffbc22"), 0, 0.5, 0, hull);
    add(roundBox(8, 0.6, 3.6, 0.2), ivory, 0, 1.6, 0, hull);
    add(new THREE.CylinderGeometry(0.15, 0.15, 9, 6), ivory, 0, 6, 0, hull);
    for (const side of [-1, 1]) {
      const sail = new THREE.Shape();
      sail.moveTo(0.4 * side, 2.5);
      sail.lineTo(4.4 * side, 2.5);
      sail.lineTo(0.4 * side, side < 0 ? 10 : 8);
      add(new THREE.ExtrudeGeometry(sail, { depth: 0.25, bevelEnabled: false }),
        side < 0 ? ivory : plastic("#196bc0"), 0, 0, 0, hull);
    }
    return hull;
  });
  add(roundBox(X1 - X0, 3.2, Z1 - Z0, 0.2), plastic(C.darkGray), 0, -2.0, (Z0 + Z1) / 2);
  add(roundBox(X1 - X0, 0.4, Z1 - Z0, 0.05), plastic("#86c46e"), 0, -0.2, (Z0 + Z1) / 2);

  // Runway, taxiway and apron.
  const asphalt = plastic("#4a4f55", { rough: 0.9 }),
    concrete = plastic("#99a7b5", { rough: 0.85 }),
    white = plastic(C.white),
    yellow = plastic("#ffcf2e");
  add(roundBox(160, 0.2, 13, 0.05), asphalt, 0, 0.02, RWY_Z, root, false);
  add(roundBox(115, 0.2, 7, 0.05), asphalt, -2.5, 0.02, TWY_Z, root, false);
  // Match the two semicircular turns flown by the aircraft.
  for (const [x, side] of [[ROLL_X0, -1], [55, 1]]) {
    const bend = new THREE.RingGeometry(6.5, 13.5, 32, 1, -side * Math.PI / 2, Math.PI);
    add(bend.rotateX(-Math.PI / 2), asphalt, x, 0.11, RWY_Z + 10, root, false);
    for (let i = 1; i <= 10; i++) {
      const a = (i * Math.PI) / 13;
      inst.add("tline", roundBox(1.6, 0.04, 0.3, 0.02), yellow,
        [x + side * 10 * Math.sin(a), 0.15, RWY_Z + 10 + 10 * Math.cos(a)],
        [0, side * a, 0], [1, 1, 1], false);
    }
  }
  add(roundBox(84, 0.22, 40, 0.1), concrete, -6, 0.01, -14, root, false);
  for (let x = -54; x <= 54; x += 8)
    inst.add("dash", roundBox(4.4, 0.05, 0.5, 0.02), white, [x, 0.14, RWY_Z], [0, 0, 0], [1, 1, 1], false);
  for (const end of [-1, 1])
    for (let i = 0; i < 6; i++)
      inst.add(
        "stripe",
        roundBox(5, 0.05, 0.7, 0.02),
        white,
        [end * 73, 0.14, RWY_Z - 4.4 + i * 1.75],
        [0, 0, 0],
        [1, 1, 1],
        false,
      );
  // Runway numbers.
  for (const [x, label, rot] of [
    [-64, "09", -Math.PI / 2],
    [64, "27", Math.PI / 2],
  ] as const) {
    const n = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 4),
      new THREE.MeshStandardMaterial({
        map: canvasTexture(192, 128, (c) => {
          c.clearRect(0, 0, 192, 128);
          c.fillStyle = "#ffffff";
          c.font = "bold 110px Jua, sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(label, 96, 68);
        }),
        transparent: true,
      }),
    );
    n.rotation.set(-Math.PI / 2, 0, rot);
    n.position.set(x, 0.15, RWY_Z);
    root.add(n);
  }
  // Taxi lines: yellow centre line, lead-in to the stand, stop bar.
  for (let x = -60; x <= 55.3; x += 2.4)
    inst.add("tline", roundBox(1.6, 0.04, 0.3, 0.02), yellow, [x, 0.14, TWY_Z], [0, 0, 0], [1, 1, 1], false);
  for (let a = 180; a <= 270; a += 6) {
    const r = a * D;
    inst.add(
      "tline",
      roundBox(1.6, 0.04, 0.3, 0.02),
      yellow,
      [20 + Math.cos(r) * 20, 0.24, GZ + Math.sin(r) * 20],
      [0, -r - Math.PI / 2, 0],
      [1, 1, 1],
      false,
    );
  }
  inst.add("tline", roundBox(1.6, 0.04, 0.3, 0.02), yellow, [0, 0.24, GZ + 6], [0, Math.PI / 2, 0], [1, 1, 1], false);
  add(roundBox(5, 0.05, 0.5, 0.02), plastic("#e3342f"), 0, 0.24, GZ + NOSE_X + 1.2, root, false);
  // Runway edge lights.
  for (let x = -76; x <= 76; x += 6)
    for (const z of [RWY_Z - 6.6, RWY_Z + 6.6])
      inst.add("edge", new THREE.CylinderGeometry(0.22, 0.22, 0.4, 8), glow("#fff4c8", 1.6), [x, 0.3, z], [0, 0, 0], [1, 1, 1], false);
  for (const z of [RWY_Z - 5, RWY_Z - 2.5, RWY_Z, RWY_Z + 2.5, RWY_Z + 5])
    inst.add("end", new THREE.CylinderGeometry(0.25, 0.25, 0.4, 8), glow("#59ff7a", 2), [-80, 0.3, z], [0, 0, 0], [1, 1, 1], false);

  // Approach lights lead in from the sea.
  const approach = Array.from({ length: 7 }, (_, i) => {
    const x = -110 + i * 4;
    add(new THREE.CylinderGeometry(0.24, 0.34, 3.5, 6), coral, x, -1.35, RWY_Z);
    add(roundBox(0.55, 0.4, 4, 0.12), coral, x, 0.3, RWY_Z);
    return add(roundBox(0.65, 0.5, 3.6, 0.15), glow("#ffc441"), x, 0.7, RWY_Z, root, false);
  });

  // Grass: little trees and flowers around the edges.
  const leaf = plastic("#3f9a4a"),
    trunk = plastic(C.reddishBrown);
  const rnd = (() => {
    let x = 7;
    return () => ((x = (x * 16807) % 2147483647) / 2147483647);
  })();
  for (let i = 0; i < 46; i++) {
    const x = X0 + 3 + rnd() * (X1 - X0 - 6);
    const z = Z0 + 2 + rnd() * 10;
    const big = 1 + rnd() * 0.6;
    inst.add("trunk", new THREE.CylinderGeometry(0.3, 0.35, 1.6, 8), trunk, [x, 0.8, z]);
    inst.add("tree", new THREE.SphereGeometry(1.6, 12, 10), leaf, [x, 2.4 * big, z], [0, 0, 0], [big, big, big]);
  }
  for (let i = 0; i < 18; i++) {
    const x = 60 + rnd() * 20,
      z = i < 12 ? 8 + rnd() * 13 : 35 + rnd() * 3;
    inst.add("trunk", new THREE.CylinderGeometry(0.3, 0.35, 1.6, 8), trunk, [x, 0.8, z]);
    inst.add("tree", new THREE.SphereGeometry(1.6, 12, 10), leaf, [x, 2.6, z]);
  }

  // Rescue hangar beside the apron, clear of the service vehicles.
  add(roundBox(26, 0.18, 28, 0.08), concrete, -61, 0, -7, root, false);
  add(roundBox(21, 8, 11, 0.45), ivory, -63, 4, -15);
  add(roundBox(22, 1, 12, 0.45), coral, -63, 8, -15);
  for (const x of [-68, -58]) {
    add(roundBox(8, 6, 0.45, 0.15), plastic("#365478"), x, 3, -9.5);
    add(roundBox(7, 1.3, 0.3, 0.1), plastic("#69c2ed"), x, 4.8, -9.2);
    for (const dx of [-4, 4])
      add(roundBox(0.32, 0.05, 12, 0.02), white, x + dx, 0.1, -2.5, root, false);
  }
  for (const angle of [0, Math.PI / 2])
    add(roundBox(6, 0.15, 1.9, 0.06), ivory, -63, 8.52, -15).rotation.y = angle;

  // Terminal: ground floor (baggage hall) with the gate lounge on top.
  const TX0 = -48,
    TX1 = 48,
    TZ1 = 20;
  add(roundBox(TX1 - TX0, PY - 0.6, TZ1 - 7, 0.3), plastic("#e6e8ea"), 0, (PY - 0.6) / 2, (TZ1 + 7) / 2);
  add(roundBox(TX1 - TX0 + 0.4, 0.6, TZ1 - LOUNGE_Z, 0.2), plastic("#d7d2c8"), 0, PY - 0.3, (TZ1 + LOUNGE_Z) / 2);
  // Airside windows and baggage doors on the ground floor.
  for (let x = TX0 + 6; x < TX1 - 4; x += 8)
    add(new THREE.PlaneGeometry(5, 1.6), glass, x, 2.1, 6.98, root, false);
  for (const x of [-30, -38])
    add(roundBox(4, 2.6, 0.2, 0.1), plastic("#30353a"), x, 1.4, 7.0, root, false);
  // Landside front: glass doors and the airport name.
  for (let x = TX0 + 5; x < TX1 - 3; x += 7)
    add(new THREE.PlaneGeometry(5, 2.6), glass, x, 1.6, TZ1 + 0.05, root, false);
  const name = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 2.6),
    sign("✈ 슝슝 국제공항  SHOONG INTERNATIONAL AIRPORT", 40, 2.6, "#ffffff", "#1f3a6b"),
  );
  name.position.set(0, PY - 0.3, TZ1 + 0.42);
  root.add(name);

  // Lounge: glass rail along the apron, gap for the jet bridge.
  const MOUTH = v3(14, PY, LOUNGE_Z);
  const railGlass = new THREE.MeshStandardMaterial({
    color: "#cfefff",
    transparent: true,
    opacity: 0.3,
    roughness: 0.05,
  });
  for (const [a, b] of [
    [TX0, MOUTH.x - 2],
    [MOUTH.x + 2, TX1],
  ]) {
    add(new THREE.BoxGeometry(b - a, 1.6, 0.15), railGlass, (a + b) / 2, PY + 0.8, LOUNGE_Z + 0.3, root, false);
    add(roundBox(b - a, 0.2, 0.3, 0.08), plastic(C.white), (a + b) / 2, PY + 1.65, LOUNGE_Z + 0.3);
  }
  for (const x of [TX0, TX1])
    add(new THREE.BoxGeometry(0.15, 1.6, TZ1 - LOUNGE_Z), railGlass, x, PY + 0.8, (TZ1 + LOUNGE_Z) / 2, root, false);
  // Potted plants along the back of the lounge.
  for (let x = TX0 + 3; x <= TX1 - 3; x += 9) {
    add(new THREE.CylinderGeometry(0.7, 0.55, 1.1, 12), plastic(C.white), x, PY + 0.55, TZ1 - 1);
    add(new THREE.SphereGeometry(1.1, 12, 10), leaf, x, PY + 1.9, TZ1 - 1);
  }
  const gateSign = add(new THREE.BoxGeometry(6, 1.8, 0.2), sign("탑승구 7  GATE", 6, 1.8, "#ffd23f", "#23262b"), MOUTH.x + 4, PY + 5.2, LOUNGE_Z + 1.2);
  gateSign.rotation.y = Math.PI;
  const podium = add(roundBox(2.2, 1.7, 1.2, 0.2), plastic("#1f3a6b"), MOUTH.x + 5, PY + 0.85, LOUNGE_Z + 3.4);
  void podium;

  // Lounge seats facing the windows.
  const seatBlue = plastic("#2d5fa8"),
    leg = plastic(C.lightGray);
  const benches: Stage["benches"] = [];
  for (const z of [9, 13])
    for (let x = -40; x <= 2; x += 2.2) {
      add(roundBox(1.9, 0.4, 1.8, 0.15), seatBlue, x, PY + 1.1, z);
      add(roundBox(1.9, 1.6, 0.35, 0.15), seatBlue, x, PY + 1.9, z + 0.9);
      inst.add("seatLeg", new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6), leg, [x, PY + 0.45, z]);
      if (Math.abs(x + 19) < 18 && (Math.round((x + 40) / 2.2) % 2 === 0 || z === 9))
        benches.push({ pos: v3(x, PY, z), yaw: Math.PI, approach: v3(x, PY, z - 1.8) });
    }

  // Departure board, redrawn whenever the flight changes state.
  const flights = [
    { no: "SW 101", city: "제주", en: "JEJU" },
    { no: "SW 203", city: "부산", en: "BUSAN" },
    { no: "SW 305", city: "도쿄", en: "TOKYO" },
    { no: "SW 407", city: "괌", en: "GUAM" },
    { no: "SW 509", city: "파리", en: "PARIS" },
    { no: "SW 611", city: "뉴욕", en: "NEW YORK" },
  ];
  let flightIdx = 0;
  let boardStatus = "탑승 준비 READY";
  const boardCanvas = document.createElement("canvas");
  boardCanvas.width = 1024;
  boardCanvas.height = 448;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  const drawBoard = () => {
    const c = boardCanvas.getContext("2d")!;
    c.fillStyle = "#11161c";
    c.fillRect(0, 0, 1024, 448);
    c.fillStyle = "#ffcf2e";
    c.font = "bold 54px Jua, 'Apple SD Gothic Neo', sans-serif";
    c.textBaseline = "middle";
    c.fillText("✈ 출발  DEPARTURES", 28, 46);
    c.font = "bold 40px Jua, 'Apple SD Gothic Neo', sans-serif";
    for (let i = 0; i < 4; i++) {
      const f = flights[(flightIdx + i) % flights.length];
      const y = 128 + i * 82;
      c.fillStyle = i === 0 ? "#1d2a36" : "#161c23";
      c.fillRect(16, y - 36, 992, 72);
      c.fillStyle = "#ffffff";
      c.fillText(f.no, 32, y);
      c.fillText(`${f.city} ${f.en}`, 236, y);
      c.fillText(i === 0 ? "7" : String(3 + i * 2), 620, y);
      c.fillStyle = i === 0 ? "#59ff7a" : "#9fb0bf";
      c.fillText(i === 0 ? boardStatus : "예정 ON TIME", 700, y);
    }
    boardTex.needsUpdate = true;
  };
  drawBoard();
  const boardGroup = new THREE.Group();
  boardGroup.position.set(-24, PY, 16.6);
  root.add(boardGroup);
  add(roundBox(13, 6, 0.6, 0.2), plastic("#2b2f33"), 0, 5.6, 0, boardGroup);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(12.2, 5.3),
    new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }),
  );
  screen.position.set(0, 5.6, 0.32);
  boardGroup.add(screen);
  add(new THREE.CylinderGeometry(0.25, 0.25, 2.6, 10), plastic(C.lightGray), -4, 1.3, 0, boardGroup);
  add(new THREE.CylinderGeometry(0.25, 0.25, 2.6, 10), plastic(C.lightGray), 4, 1.3, 0, boardGroup);

  // Landside road with taxis and cars at the kerb.
  add(roundBox(X1 - X0 - 4, 0.2, 9, 0.05), asphalt, 0, 0.02, 28, root, false);
  for (let x = -76; x <= 76; x += 7)
    inst.add("rdash", roundBox(3, 0.05, 0.35, 0.02), white, [x, 0.14, 28], [0, 0, 0], [1, 1, 1], false);
  for (const x of [-32, 32]) {
    add(roundBox(17, 0.28, 3.6, 0.1), plastic("#abbfcd"), x, 0, 21.7, root, false);
    for (const dx of [-6, 6])
      add(roundBox(0.45, 5, 0.45, 0.1), ivory, x + dx, 2.5, 22);
    add(roundBox(16, 0.65, 4, 0.25), plastic("#1886be"), x, 5, 22);
    for (let j = -3; j <= 3; j++)
      inst.add("crosswalk", roundBox(4, 0.05, 0.65, 0.02), white, [x, 0.17, 28 + j * 1.2],
        [0, 0, 0], [1, 1, 1], false);
  }
  const cars: { g: THREE.Group; x: number; v: number }[] = [];
  for (const [i, col] of ["#ffd23f", "#e3342f", "#5bc0eb", "#ffffff"].entries()) {
    const g = new THREE.Group();
    add(roundBox(4.6, 1.3, 2.3, 0.4), plastic(col), 0, 1.0, 0, g);
    add(roundBox(2.6, 1.0, 2.0, 0.35), plastic(col), -0.3, 2.0, 0, g);
    add(new THREE.BoxGeometry(2.5, 0.8, 2.06), glass, -0.3, 2.0, 0, g, false);
    if (i === 0) add(roundBox(1.2, 0.4, 0.6, 0.1), plastic(C.black), -0.3, 2.7, 0, g);
    for (const x of [-1.5, 1.5])
      for (const z of [-1.1, 1.1])
        add(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12).rotateX(Math.PI / 2), plastic(C.black), x, 0.5, z, g);
    root.add(g);
    cars.push({ g, x: -70 + i * 38, v: i % 2 ? 7 : 5.5 });
  }

  // Control tower and a radar.
  const tower = new THREE.Group();
  tower.position.set(64, 0, -12);
  root.add(tower);
  add(new THREE.CylinderGeometry(2.2, 3, 24, 16), plastic("#eef0f2"), 0, 12, 0, tower);
  add(new THREE.CylinderGeometry(5, 3.4, 1.4, 8), plastic("#d7dadd"), 0, 24.6, 0, tower);
  add(new THREE.CylinderGeometry(5.2, 5, 3.2, 8, 1, true), new THREE.MeshStandardMaterial({ color: "#2478af", transparent: true, opacity: 0.85, roughness: 0.05, side: THREE.DoubleSide }), 0, 26.9, 0, tower, false);
  add(new THREE.CylinderGeometry(5.6, 5.6, 0.7, 8), plastic(C.white), 0, 28.8, 0, tower);
  add(new THREE.CylinderGeometry(0.12, 0.12, 4, 6), plastic(C.lightGray), 0, 31, 0, tower);
  const towerTop = add(new THREE.SphereGeometry(0.35, 10, 8), glow("#ff3b3b", 3), 0, 33, 0, tower, false);
  const radar = new THREE.Group();
  radar.position.set(74, 9, -2);
  root.add(radar);
  add(new THREE.CylinderGeometry(0.4, 0.6, 9, 8), plastic(C.lightGray), 0, -4.5, 0, radar);
  const dish = add(roundBox(5, 1.4, 0.4, 0.15), plastic(C.white), 0, 0.6, 0, radar);
  // Windsock.
  add(new THREE.CylinderGeometry(0.15, 0.15, 6, 6), plastic(C.lightGray), -72, 3, 11);
  const sock = new THREE.Group();
  sock.position.set(-72, 5.8, 11);
  root.add(sock);
  for (let i = 0; i < 4; i++) {
    const seg = mesh(
      new THREE.CylinderGeometry(0.55 - i * 0.08, 0.6 - i * 0.08, 0.9, 12, 1, true).rotateZ(Math.PI / 2),
      plastic(i % 2 ? C.white : "#f7882f"),
    );
    seg.position.x = 0.5 + i * 0.9;
    sock.add(seg);
  }
  // A parked fuel truck.
  const fuel = new THREE.Group();
  fuel.position.set(34, 0, -6);
  fuel.rotation.y = 0.4;
  root.add(fuel);
  add(roundBox(2.6, 2.2, 2.4, 0.4), plastic(C.white), 3.2, 1.6, 0, fuel);
  add(new THREE.CylinderGeometry(1.3, 1.3, 5.6, 18).rotateZ(Math.PI / 2), plastic("#e3342f"), -0.9, 2.0, 0, fuel);
  for (const x of [3.2, 0.4, -2.4])
    for (const z of [-1.2, 1.2])
      add(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12).rotateX(Math.PI / 2), plastic(C.black), x, 0.55, z, fuel);

  // Jet bridge: a rotunda by the lounge, a glass tunnel that telescopes to the
  // plane, and a cab that meets the door square-on.
  const doorOut = v3(-DOOR.z + 0.75, PY, GZ + DOOR.x); // just outside the open door
  const CAB = v3(doorOut.x + 2.8, PY, doorOut.z);
  const bridge = new THREE.Group();
  root.add(bridge);
  add(new THREE.CylinderGeometry(2.3, 2.3, 3.6, 16), plastic("#d7dadd"), MOUTH.x, PY + 1.8, MOUTH.z - 0.4, bridge);
  add(new THREE.CylinderGeometry(0.7, 0.9, PY, 10), plastic(C.lightGray), MOUTH.x, PY / 2, MOUTH.z - 0.4, bridge);
  const tunnel = new THREE.Group();
  tunnel.position.copy(MOUTH).setY(PY);
  bridge.add(tunnel);
  const tunnelOuter = new THREE.Group(),
    tunnelInner = new THREE.Group();
  tunnel.add(tunnelInner, tunnelOuter);
  const tubeLen = 7.6;
  const tube = (g: THREE.Group, w: number) => {
    add(roundBox(tubeLen, 0.35, w, 0.1), plastic("#c9ccd0"), tubeLen / 2, 0.0, 0, g);
    add(roundBox(tubeLen, 0.3, w, 0.1), plastic(C.white), tubeLen / 2, 3.4, 0, g);
    for (const z of [-w / 2, w / 2]) {
      add(new THREE.BoxGeometry(tubeLen, 3.0, 0.12), railGlass, tubeLen / 2, 1.75, z, g, false);
      add(roundBox(tubeLen, 0.3, 0.25, 0.08), plastic(C.white), tubeLen / 2, 1.0, z, g);
    }
  };
  tube(tunnelInner, 3.4);
  tube(tunnelOuter, 3.8);
  const cab = new THREE.Group();
  tunnel.add(cab);
  add(roundBox(3.2, 0.4, 4.2, 0.1), plastic("#c9ccd0"), 0, 0, 0, cab);
  add(roundBox(3.2, 0.3, 4.2, 0.1), plastic(C.white), 0, 3.5, 0, cab);
  add(new THREE.BoxGeometry(3.2, 3.0, 0.12), railGlass, 0, 1.75, -2.1, cab, false);
  add(new THREE.BoxGeometry(3.2, 3.0, 0.12), railGlass, 0, 1.75, 2.1, cab, false);
  const bridgeLeg = new THREE.Group();
  tunnel.add(bridgeLeg);
  add(new THREE.CylinderGeometry(0.35, 0.35, PY - 0.6, 8), plastic(C.lightGray), 0, -PY / 2, 0, bridgeLeg);
  add(roundBox(1.2, 0.8, 2.6, 0.2), plastic(C.darkGray), 0, -PY + 0.5, 0, bridgeLeg);
  /** k: 0 parked back by the terminal, 1 docked at the door. */
  const setBridge = (k: number) => {
    const end = CAB.clone().lerp(v3(MOUTH.x + 1, PY, MOUTH.z - 9), 1 - smooth(k));
    const d = end.clone().sub(MOUTH);
    const len = Math.hypot(d.x, d.z);
    tunnel.rotation.y = Math.atan2(-d.z, d.x);
    tunnelInner.scale.x = Math.max(0.3, (len * 0.55) / tubeLen);
    tunnelOuter.position.x = Math.max(0, len - tubeLen - 1.2);
    tunnelOuter.scale.x = Math.min(1, (len - 1.2) / tubeLen);
    cab.position.x = len;
    cab.rotation.y = Math.atan2(-(-1), 0) - tunnel.rotation.y - Math.PI / 2;
    bridgeLeg.position.x = len * 0.72;
  };
  setBridge(0);

  // Ground crew vehicles.
  const tug = buildTug();
  root.add(tug.g);
  const TUG_PARK = v3(-14, APRON, 0.5);
  tug.g.position.copy(TUG_PARK);
  const loader = buildLoader();
  root.add(loader.g);
  const LOADER_PARK = v3(-26, APRON, -6);
  const LOADER_AT = v3(-4.9 - 3.3 - 4.2, APRON, GZ + CARGO.x);
  loader.g.position.copy(LOADER_PARK);
  const bags = buildBaggageTrain();
  root.add(bags);
  const BAGS_PATH = [v3(-34, APRON, 1.5), v3(-34, APRON, -10), v3(-22, APRON, -29), v3(-12, APRON, -29.5)];
  along(bags, BAGS_PATH, 0);
  inst.build(root);

  // ------------------------------------------------------------ planes
  let plane: Airliner | null = null;
  let houseImg: HTMLImageElement | null = null;
  void loadImage(svgUrl(figureSvg(housePlane, "full"))).then((img) => {
    houseImg = img;
    if (plane && plane.design === housePlane) plane.setSkin(housePlane, img);
  });
  interface Drawn {
    id: string;
    design: Design;
    img: HTMLImageElement;
  }
  interface Holder extends Drawn {
    model: Airliner;
    phase: number;
    alt: number;
    enterAt: number;
    from?: THREE.Vector3;
    leaveAt?: number;
    smokeAt: number;
    wobble: number;
  }
  const drawn: Drawn[] = [];
  const queue: Holder[] = [];
  const leaving: Holder[] = [];
  let current: Drawn | null = null;
  let clock = 0;
  const holdPos = (h: Holder, t: number) => {
    // A wide, flat loop beyond the runway: the waiting planes take turns.
    const a = h.phase + t * 0.22;
    return {
      p: v3(Math.cos(a) * 78, h.alt, HOLD_Z + Math.sin(a) * 10),
      yaw: Math.atan2(-Math.cos(a) * 10, -Math.sin(a) * 78),
    };
  };
  const hold = (d: Drawn, from: "left" | "right" | "none") => {
    const model = buildAirliner(d.design, d.img);
    model.gear.visible = false;
    model.group.scale.setScalar(0.62);
    model.setDoors?.(0);
    root.add(model.group);
    const h: Holder = {
      ...d,
      model,
      phase: (queue.length * 2.4) % (Math.PI * 2),
      alt: 9 + (queue.length % 3) * 3,
      enterAt: performance.now() / 1000,
      from: from === "none" ? undefined : v3(from === "left" ? -82 : 82, 17, -22),
      smokeAt: 0,
      wobble: 0,
    };
    if (h.from) model.group.position.copy(h.from);
    queue.push(h);
    if (from !== "none") play("whoosh");
    return h;
  };
  const dropHolder = (h: Holder) => {
    h.model.group.removeFromParent();
    queue.splice(queue.indexOf(h), 1);
  };
  /** The plane at the gate becomes the next one waiting overhead (off-screen). */
  const swap = () => {
    const next = queue.shift();
    if (!next || !plane) return;
    if (current) hold(current, "right");
    current = { id: next.id, design: next.design, img: next.img };
    plane.setSkin(next.design, next.img);
    next.leaveAt = clock;
    leaving.push(next);
  };

  const fleet: Fleet = {
    add(id, design, img, restored) {
      if (fleet.has(id)) return;
      const d = { id, design, img };
      drawn.push(d);
      if (!current && restored && plane) {
        current = d;
        plane.setSkin(design, img);
      } else hold(d, restored ? "none" : "left");
      // Keep the sky tidy: the oldest waiting plane flies home.
      while (queue.length > 5) {
        const old = queue[0];
        dropHolder(old);
        drawn.splice(drawn.indexOf(drawn.find((x) => x.id === old.id)!), 1);
      }
    },
    has: (id) => drawn.some((d) => d.id === id),
    clear() {
      for (const h of [...queue, ...leaving]) h.model.group.removeFromParent();
      queue.length = 0;
      leaving.length = 0;
      drawn.length = 0;
      current = null;
      plane?.setSkin(housePlane, houseImg);
    },
  };

  // ------------------------------------------------------------ state
  let lastS = 0,
    seenS = -1;
  let lastMode = "";
  let tugMode: "park" | "toNose" | "attached" | "back" = "park",
    tugT = 0;
  let crewT = 0,
    crewOut = 0;
  let bridgeK = 0;
  const tmp = new THREE.Vector3();
  /** Did the plane pass this point since the last frame? */
  let fromS = 0;
  const crossed = (mark: number) => {
    const a = fromS,
      b = lastS;
    if (a === b) return false;
    return a <= b ? a < mark && b >= mark : a < mark || b >= mark;
  };
  const noseSpot = () =>
    plane!.group.localToWorld(tmp.set(NOSE_X + 2.6, 0, 0)).clone().setY(APRON);

  return {
    id: "airport",
    label: "블록 친구들이 비행기를 타는 공항",
    root,
    setupLights(scene, lite) {
      scene.background = skyBackground("#7fc0ee", "#cfe8f7", "#f3f7fa");
      scene.fog = new THREE.Fog("#dcecf6", 260, 620);
      scene.add(new THREE.HemisphereLight("#f4f8ff", "#7a9a6a", 0.6));
      const sun = shadowSun("#fff6e8", 2.7, [-60, 110, 70], lite, 100);
      scene.add(sun);
      return sun;
    },
    frame(camera, aspect) {
      const far = Math.pow(Math.max(1, 1.65 / aspect), 0.9);
      camera.fov = aspect < 1 ? 42 : 34;
      camera.position.set(8, 20 + 120 * far, 30 + 100 * far);
      return v3(2, 0, -29);
    },
    focus: 0.45,
    trackY: APRON,
    loop: LOOP,
    // Start on final approach so the first thing seen is a landing.
    startAt: starts[5] + pieces[5].len * 0.945,
    trackAt: (s) => {
      lastS = ((s % LOOP) + LOOP) % LOOP;
      const r = route(s);
      return { x: r.pos.x, z: r.pos.z, y: r.pos.y, yaw: r.yaw, roll: r.climb };
    },
    speedAt: (s) => {
      const { p, u } = piece(s);
      return p.speed(u);
    },
    speed: 8,
    brake: 1.5,
    alwaysStop: true,
    dwell: 6,
    buildTrain: () => {
      plane = buildAirliner(housePlane, houseImg);
      plane.group.rotation.order = "YXZ";
      return { vehicles: [plane], gap: 0 };
    },
    stopAt: () => 0,
    platformY: PY,
    spot(i) {
      const col = i % 2,
        row = Math.floor(i / 2);
      return v3(MOUTH.x - 0.9 + col * 1.8, PY, LOUNGE_Z + 3 + row * 2.1);
    },
    maxWaiting: 12,
    arrival: "fall",
    boardVia: [v3(MOUTH.x, PY, LOUNGE_Z + 1.4), MOUTH.clone().setZ(LOUNGE_Z - 0.6), CAB.clone()],
    alightVia: [CAB.clone(), MOUTH.clone().setZ(LOUNGE_Z - 0.6), v3(MOUTH.x, PY, LOUNGE_Z + 2.4)],
    boardPoint: () => doorOut.clone(),
    alightPoint: () => doorOut.clone(),
    exitPath: (from) => ({
      points: [v3(from.x, PY, 15), v3(-44, PY, 15), v3(-47.5, PY, 15)],
    }),
    hopHeight: 0.5,
    benches,
    wander() {
      for (;;) {
        const p = v3(-44 + Math.random() * 88, PY, LOUNGE_Z + 2 + Math.random() * 12);
        const seats = p.x < 4 && p.z > 7.4 && p.z < 14.8;
        const queueArea = Math.abs(p.x - MOUTH.x) < 3.5;
        const board = Math.abs(p.x + 24) < 8 && p.z > 15;
        if (!seats && !queueArea && !board) return p;
      }
    },
    watchSpot: () => ({
      pos: v3(
        Math.random() < 0.5 ? -44 + Math.random() * 50 : 20 + Math.random() * 24,
        PY,
        LOUNGE_Z + 1.3,
      ),
      yaw: Math.PI,
    }),
    hasDoors: true,
    setDoors: () => {},
    master: { pos: v3(MOUTH.x + 5, PY, LOUNGE_Z + 5), yaw: Math.PI * 0.85 },
    crew: { driver: attendant, master: gateAgent, driverYaw: Math.PI, wave: true },
    steam: false,
    fleet,
    sounds: {
      approach: "whoosh",
      stop: "clunk",
      depart: "tug",
      move: "hum",
      moveEvery: 40,
      horn: "dingdong",
    },
    update(t, dt, info) {
      clock = t;
      boats.forEach((boat, i) => {
        boat.position.y = -3 + 0.25 * Math.sin(t * 1.4 + i);
        boat.rotation.z = 0.065 * Math.sin(t * 1.8 + 3 * i);
      });
      approach.forEach((light, i) => {
        light.visible = (Math.floor(t * 9) - i) % 10 === 0;
      });
      if (!plane) return;
      fromS = seenS < 0 ? lastS : seenS;
      seenS = lastS;
      const flight = flights[flightIdx % flights.length];
      // Announcements and the departure board follow the plane.
      if (info.mode !== lastMode) {
        if (info.mode === "stopped") {
          boardStatus = "탑승중 BOARDING";
          drawBoard();
          announce(`슝슝항공 ${flight.no.slice(3)}편 ${flight.city}행 탑승을 시작합니다.`);
        } else if (info.mode === "closing") {
          boardStatus = "탑승 마감 CLOSED";
          drawBoard();
          announce(`${flight.city}행 비행기가 곧 출발합니다.`);
        } else if (info.mode === "leaving") {
          boardStatus = "출발 DEPARTED";
          drawBoard();
        }
        lastMode = info.mode;
      }
      if (crossed(ROLL_START)) play("jet");
      if (crossed(AWAY_START)) {
        swap();
        flightIdx++;
        boardStatus = "탑승 준비 READY";
        drawBoard();
      }
      if (crossed(TOUCH_S)) {
        for (const z of [-2.4, 2.4])
          info.puff(v3(TOUCH_X - 3, 0.7, RWY_Z + z), v3(-2, 0.8, 0), 1.3, 0.75, "#e3edf5", 2);
        play("screech");
        announce("슝슝 국제공항에 오신 것을 환영합니다.");
      }
      const y = plane.group.position.y - APRON;
      plane.gear.visible = y < 7;
      plane.banner.visible = y > 2;

      // Jet bridge docks while the plane is at the gate.
      const docked = info.mode === "stopped" || info.mode === "closing";
      bridgeK = THREE.MathUtils.clamp(bridgeK + (docked ? 1.6 : -1.1) * dt, 0, 1);
      setBridge(bridgeK);

      // Tug: drives to the nose at the gate, pushes back, then drives home.
      tugT += dt;
      const onPush = lastS > 0.01 && lastS < PUSH_END;
      if (tugMode === "park" && info.mode === "stopped") {
        tugMode = "toNose";
        tugT = 0;
      }
      if (tugMode === "toNose") {
        const k = Math.min(1, tugT / 4);
        along(tug.g, [TUG_PARK, v3(-6, APRON, 2.5), noseSpot()], k);
        if (k >= 1) tugMode = "attached";
      }
      if (tugMode === "attached") {
        tug.g.position.copy(noseSpot());
        tug.g.rotation.y = plane.group.rotation.y + Math.PI;
        if (!onPush && info.mode === "cruise") {
          tugMode = "back";
          tugT = 0;
        }
      }
      if (tugMode === "back") {
        const k = Math.min(1, tugT / 6);
        if (tugT < dt * 1.5) tug.g.userData.from = tug.g.position.clone();
        along(tug.g, [tug.g.userData.from, v3(-8, APRON, -10), TUG_PARK], k);
        if (k >= 1) {
          tugMode = "park";
          tug.g.rotation.y = 0;
        }
      }
      (tug.light.material as THREE.MeshStandardMaterial).emissiveIntensity =
        tugMode === "park" ? 0.4 : t % 0.6 < 0.3 ? 3 : 0.4;

      // Belt loader and baggage train come out while the plane is parked.
      crewOut = THREE.MathUtils.clamp(crewOut + (info.mode === "stopped" ? 1 : -1.4) * dt / 5, 0, 1);
      loader.g.position.lerpVectors(LOADER_PARK, LOADER_AT, smooth(crewOut));
      loader.belt.rotation.z = smooth(crewOut) * 0.38;
      crewT += dt * (crewOut > 0.95 ? 1 : 0);
      loader.bags.forEach((b, i) => {
        b.position.x = ((crewT * 1.6 + i * 2) % 8) + 0.4;
        b.visible = crewOut > 0.95;
      });
      along(bags, BAGS_PATH, crewOut);

      // Planes waiting overhead.
      for (const h of queue) {
        const { p, yaw } = holdPos(h, t);
        const g = h.model.group;
        const k = h.from ? THREE.MathUtils.clamp((t - h.enterAt) / 3.8, 0, 1) : 1;
        if (h.from && k < 1) {
          const prev = g.position.clone();
          g.position.lerpVectors(h.from, p, smooth(k));
          const d = g.position.clone().sub(prev);
          if (d.lengthSq() > 1e-6) g.rotation.set(0, Math.atan2(-d.z, d.x), 0, "YXZ");
        } else {
          g.position.copy(p);
          g.rotation.set(0.18 + Math.sin(h.wobble * 12) * h.wobble, yaw, 0, "YXZ");
        }
        h.wobble = Math.max(0, h.wobble - dt * 0.6);
        h.model.animate?.(t, dt, 20);
        if (h.design.item === "smoke" && t > h.smokeAt) {
          h.smokeAt = t + 0.22;
          info.puff(g.localToWorld(h.model.tail.clone()), v3(0, 0.4, 0), 2.2, 2.4, colorOf(h.design, "item"), 1.8);
        }
      }
      for (const h of [...leaving]) {
        const k = (t - (h.leaveAt ?? t)) / 5;
        const g = h.model.group;
        const prev = g.position.clone();
        g.position.lerp(v3(-340, 44, RWY_Z), Math.min(1, dt * 0.9));
        const d = g.position.clone().sub(prev);
        if (d.lengthSq() > 1e-6) g.rotation.set(0, Math.atan2(-d.z, d.x), 0, "YXZ");
        if (k >= 1) {
          g.removeFromParent();
          leaving.splice(leaving.indexOf(h), 1);
        }
      }
      // Smoke trail from the gate plane in the air.
      if (plane.design.item === "smoke" && y > 3 && Math.random() < dt * 9)
        info.puff(plane.group.localToWorld(plane.tail.clone()), v3(0, 0.3, 0), 2.4, 2.6, colorOf(plane.design, "item"), 1.8);

      // Scenery life.
      dish.rotation.y = t * 1.4;
      radar.rotation.y = t * 0.8;
      (towerTop.material as THREE.MeshStandardMaterial).emissiveIntensity = t % 1.6 < 0.8 ? 3 : 0.3;
      sock.rotation.y = -0.3 + Math.sin(t * 0.7) * 0.25;
      sock.children.forEach((c, i) => (c.rotation.x = Math.sin(t * 3 + i) * 0.08));
      for (const c of cars) {
        c.x += c.v * dt;
        if (c.x > X1 - 4) c.x = X0 + 4;
        c.g.position.set(c.x, APRON, c.v > 6 ? 26 : 30);
        c.g.rotation.y = 0;
      }
    },
    tap(ray) {
      const hits = ray.intersectObjects(queue.map((h) => h.model.group), true);
      if (!hits.length) return false;
      const h = queue.find((q) => {
        let o: THREE.Object3D | null = hits[0].object;
        while (o) {
          if (o === q.model.group) return true;
          o = o.parent;
        }
        return false;
      });
      if (!h) return false;
      h.wobble = 0.5;
      play("jet");
      return true;
    },
  };
}
