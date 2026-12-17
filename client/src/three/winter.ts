import * as THREE from "three";
import { C, Instancer, canvasTexture, mesh, plastic, roundBox } from "./kit";
import { buildSlope, snowTrack, runLength } from "./snowRun";
import { shadowSun } from "./stationStage";
import type { Stage } from "./stage";
import type { Vehicle } from "./train";

function polarSky() {
  return canvasTexture(1536, 864, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 864);
    sky.addColorStop(0, "#152a63");
    sky.addColorStop(0.56, "#7065b3");
    sky.addColorStop(1, "#ffbbac");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1536, 864);
    for (let x = 0; x < 1536; x++) {
      const y = 132 + Math.sin(x / 206) * 72 + Math.sin(x / 82) * 14;
      const g = ctx.createLinearGradient(0, y - 185, 0, y + 50);
      g.addColorStop(0, "#46ebd700");
      g.addColorStop(0.72, "#55f4d357");
      g.addColorStop(1, "#41d7f500");
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 1, 300);
    }
    for (let i = 1; i < 205; i++) {
      const x = (i * 947) % 1536,
        y = (i * i * 137) % 470;
      ctx.fillStyle = i % 5 ? "#ecffff90" : "#fff8ce";
      ctx.fillRect(x, y, 2, 2);
      if (i % 9 === 0) {
        ctx.fillRect(x - 3, y, 8, 2);
        ctx.fillRect(x, y - 4, 2, 10);
      }
    }
  });
}

function sled(color: string): Vehicle {
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  function piece(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    c: string,
  ) {
    const m = mesh(roundBox(w, h, d, 0.15), plastic(c));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  for (const z of [-1.7, 1.7]) {
    piece(11, 0.4, 0.4, 0, 0.2, z, C.yellow);
    piece(2, 0.4, 0.4, 5.8, 0.84, z, C.yellow).rotation.z = 0.82;
    for (const x of [-3, 3]) piece(0.5, 1, 0.4, x, 0.72, z, C.yellow);
  }
  piece(10, 0.9, 4.6, 0, 1.2, 0, color);
  piece(0.6, 2, 4.6, -4.7, 2.5, 0, color);
  piece(0.7, 1.4, 4.6, 4.7, 2.15, 0, color);
  piece(10, 1.6, 0.5, 0, 2.2, 2.1, color);
  piece(10, 0.24, 0.55, 0, 3, 2.1, C.yellow);
  return {
    group,
    length: 12.6,
    wheels: [],
    seatYaw: [Math.PI, Math.PI],
    seats: [-2.2, 2.2].map((x) => new THREE.Vector3(x, 1.65, 0)),
  };
}

function skater() {
  const g = new THREE.Group();
  function part(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    c: string,
  ) {
    const m = mesh(roundBox(w, h, d, 0.28, 1), plastic(c));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  part(2.6, 3.6, 2.35, 0, 2, 0, C.darkBlue);
  part(1.92, 2.75, 0.48, 0, 1.75, 1, C.white);
  part(0.92, 0.46, 0.78, 0, 2.4, 1.45, C.orange);
  for (const i of [-1, 1]) {
    part(0.3, 0.4, 0.22, i * 0.49, 2.85, 1.25, C.black);
    part(1.1, 0.34, 1.7, i * 0.68, 0.17, 0.66, C.orange);
    part(0.56, 1.94, 0.94, i * 1.65, 1.93, 0, C.darkBlue).rotation.z = 0.72 * i;
  }
  return g;
}

export function winterStage(): Stage {
  const root = new THREE.Group(),
    blocks = new Instancer();
  const snow = "#f0faff",
    pineGreen = "#126568";
  const glow = new THREE.MeshStandardMaterial({
    color: "#ffdb72",
    emissive: "#ffb531",
    emissiveIntensity: 2.5,
  });
  const cube = roundBox(1, 1, 1, 0.07, 1);
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    tilt = 0,
    yaw = 0,
  ) {
    blocks.add(
      "brick" + color,
      cube,
      color === "lamp" ? glow : plastic(color),
      [x, y, z],
      [0, yaw, tilt],
      [w, h, d],
    );
  }
  function disc(
    x: number,
    y: number,
    z: number,
    rx: number,
    rz: number,
    h: number,
    c: string,
  ) {
    const m = mesh(
      new THREE.CylinderGeometry(1, 0.97, h, 48),
      plastic(c, { rough: c === "#53badf" ? 0.22 : 0.6 }),
    );
    m.scale.set(rx, 1, rz);
    m.position.set(x, y - h / 2, z);
    root.add(m);
  }
  // A floating floe, with layers of blue ice beneath the snow.
  disc(0, -3, 0, 62, 43, 4, "#456bb3");
  disc(0, -1, 0, 64, 44, 3, "#72c7ea");
  disc(0, 0, 0, 65, 45, 2, snow);
  disc(29, 0.19, 3, 21, 15, 0.65, "#53badf");
  buildSlope(root);

  const cone = new THREE.CylinderGeometry(0.18, 1, 1, 8);
  function tier(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: string,
  ) {
    blocks.add(
      "cone" + color,
      cone,
      plastic(color),
      [x, y + h / 2, z],
      [0, 0.14, 0],
      [r, h, r],
    );
  }
  const ridge = new THREE.CylinderGeometry(0.58, 1, 1, 8);
  for (const [x, z, h, r] of [
    [-36, -31, 29, 16],
    [-22, -34, 38, 14],
    [-7, -33, 26, 13],
    [-55, -19, 25, 10],
  ]) {
    blocks.add(
      "ridge",
      ridge,
      plastic("#779ccc"),
      [x, h * 0.27 - 2, z],
      [0, 0.14, 0],
      [r, h * 0.54, r],
    );
    tier(x, h * 0.52 - 2, z, r * 0.6, h * 0.5, snow);
  }
  function pine(x: number, z: number, h: number, y = 0) {
    block(x, y + h * 0.14, z, h * 0.1, h * 0.28, h * 0.1, C.brown);
    for (let i = 0; i < 3; i++) {
      const r = h * (0.31 - i * 0.058),
        b = y + h * (0.12 + i * 0.235);
      tier(x, b, z, r, h * 0.35, i % 2 ? "#148c82" : pineGreen);
      tier(x, b + h * 0.085, z, r * 0.87, h * 0.29, snow);
    }
  }
  for (const [x, z, h, base] of [
    [-59, 0, 14, 6],
    [-51, 20, 10, 1],
    [-39, 28, 12],
    [-31, 32, 9],
    [-26, 35, 6],
    [-42, 1, 15],
    [-42, -5, 12, 0],
    [-19, 0, 9],
    [-8, -4, 11],
    [0, -22, 12],
    [10, -35, 13],
    [23, -24, 10],
    [38, -22, 12],
    [47, -18, 14],
    [54, -10, 11],
    [58, 0, 16],
    [54, 10, 11],
    [49, 20, 14],
    [41, 26, 9],
    [34, 32, 11],
    [29, 34, 7],
  ])
    pine(x, z, h, base);
  // Warm cabins with small mullioned windows, pitched roofs and chimneys.
  const chimneys: THREE.Vector3[] = [];
  function cabin(x: number, z: number, c: string) {
    block(x, 4, z, 12, 8, 10, c);
    for (let i = 0; i < 5; i++)
      block(x, 8 + i * 0.84, z, 12 - i * 2, 0.96, 10, c);
    for (const side of [-1, 1]) {
      block(x + side * 3.3, 10, z, 8.7, 1.45, 12, snow, -side * 0.63);
      const wx = x + side * 3.7;
      block(wx, 4.2, z + 5, 3.25, 3.5, 0.5, C.brown);
      block(wx, 4.2, z + 5.28, 2.8, 3, 0.23, "lamp");
      block(wx, 4.2, z + 5.43, 0.2, 3, 0.18, C.brown);
      block(wx, 4.2, z + 5.43, 3, 0.2, 0.18, C.brown);
      block(wx, 2.54, z + 5.3, 3.68, 0.38, 1, snow);
    }
    block(x, 2.7, z + 5, 2.8, 5.4, 0.6, C.darkBlue);
    block(x, 8.5, z + 5, 1.9, 1.9, 0.36, "lamp", 0.78);
    block(x + 4, 10, z - 2, 1.9, 6, 2, C.reddishBrown);
    block(x + 4, 13, z - 2, 2.4, 0.65, 2.4, snow);
    chimneys.push(new THREE.Vector3(x + 4, 13.4, z - 2));
  }
  cabin(14, -29, "#cb5144");
  cabin(30, -21, "#b57645");
  cabin(45, -9, "#306999");

  // Decorated spruce and five-point beacon, facing the camera.
  const tx = 4,
    tz = -7;
  block(tx, 2, tz, 3, 5, 3, C.brown);
  const bead = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 4; i++) {
    const r = 10 - i * 1.85,
      b = 2 + 5 * i;
    tier(tx, b, tz, r, 8, i % 2 ? "#119475" : "#08715e");
    tier(tx, b + 3.5, tz, r * 0.68, 5, snow);
    for (let j = 0; j < 20; j++) {
      const a = (j * Math.PI) / 10;
      const color = ["lamp", C.brightRed, "lamp", "#ff75b2"][j % 4];
      blocks.add(
        "light" + color,
        bead,
        color === "lamp" ? glow : plastic(color),
        [
          tx + Math.cos(a) * r * 0.92,
          b + 1 + 0.6 * Math.sin(4 * a),
          tz + Math.sin(a) * r * 0.92,
        ],
        [0, 0, 0],
        [0.63, 0.63, 0.63],
      );
    }
  }
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 1.45 : 3.3;
    const x = r * Math.sin(a),
      y = r * Math.cos(a);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const star = mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.7,
      bevelSegments: 1,
      bevelSize: 0.16,
      bevelThickness: 0.16,
    }),
    glow,
  );
  star.position.set(tx, 27, tz);
  root.add(star);
  for (let i = 0; i < 5; i++) {
    const x = tx + (i - 2) * 3.4,
      z = 1 - Math.abs(i - 2),
      h = 2 + (i % 2);
    block(x, h / 2, z, 3, h, 3, [C.red, "#307bd0", C.orange][i % 3]);
    block(x, h / 2, z, 0.6, h + 0.1, 3.2, C.yellow);
    block(x, h, z, 3.1, 0.18, 0.58, C.yellow);
  }

  // Poles mark the high turn. Short pennants face downhill.
  for (const s of [66, 78, 90, 102, 114, 126, 138]) {
    const p = snowTrack(s),
      x = p.x + 4 * Math.sin(p.yaw),
      z = p.z + 4 * Math.cos(p.yaw);
    block(x, p.y + 2, z, 0.28, 4, 0.28, C.darkBlue);
    block(x + 1, p.y + 3.5, z, 2.1, 1.2, 0.25, C.brightRed);
  }
  // Snowmen on either side of the meeting place.
  for (const x of [-22, 22]) {
    for (const [y, r] of [
      [2.3, 2.7],
      [6, 2.05],
    ])
      blocks.add(
        "snowballs",
        bead,
        plastic(snow),
        [x, y, 31],
        [0, 0, 0],
        [r, r, r],
      );
    block(x, 4.4, 31, 4.6, 0.76, 4.4, C.red);
    block(x, 7.85, 31, 5, 0.55, 4.8, C.darkBlue);
    block(x, 9, 31, 3.1, 2, 3, C.darkBlue);
    block(x, 5.84, 33.3, 0.58, 0.56, 1.5, C.orange);
    for (const side of [-1, 1])
      block(x + 0.7 * side, 6.5, 32.93, 0.45, 0.5, 0.45, C.black);
  }
  // A pair of low wooden benches, with lanterns lining the edge of the floe.
  for (const x of [-11, 11]) {
    block(x, 1.25, 38, 8, 0.52, 2.6, "#c87646");
    block(x, 2.35, 37, 8, 1.45, 0.45, "#984d31");
    block(x, 3.14, 37, 8, 0.35, 0.7, snow);
    for (const side of [-1, 1])
      block(x + side * 3, 0.55, 38, 0.55, 1.1, 2, C.darkBlue);
  }
  for (const x of [-18, -5, 5, 18]) {
    const z = 40 - Math.abs(x) * 0.16;
    block(x, 2.25, z, 0.46, 4.5, 0.46, C.darkBlue);
    block(x, 4.6, z, 1.6, 0.36, 1.6, C.darkBlue);
    block(x, 5.58, z, 1.45, 1.7, 1.45, "lamp");
    block(x, 6.56, z, 2, 0.46, 2, C.red);
    block(x, 7, z, 1.5, 0.5, 1.5, snow);
  }
  const sleds = [sled("#e93942"), sled("#078c89")];
  const birds = [skater(), skater()];
  root.add(...birds);
  blocks.build(root);
  const spot = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  let jump = -10,
    clock = 0,
    nextSmoke = 0,
    nextSpray = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    id: "winter",
    label: "블록 친구들이 썰매를 타는 눈꽃마을",
    root,
    setupLights(scene, lite) {
      scene.background = polarSky();
      scene.fog = new THREE.Fog("#b6ccfd", 182, 310);
      const sun = shadowSun("#ffeddf", 2.15, [-65, 90, 55], lite);
      scene.add(sun, new THREE.HemisphereLight("#d5e4ff", "#7e79af", 0.67));
      return sun;
    },
    frame(camera, aspect) {
      const far = Math.max(1, 1.61 / aspect);
      camera.fov = 32;
      camera.position.set(0, 85 * far + 8, 136 * far);
      return new THREE.Vector3(0, 8, 0);
    },
    focus: 0.48,
    trackY: 0.08,
    loop: runLength,
    trackAt: snowTrack,
    speed: 13,
    brake: 5,
    alwaysStop: true,
    speedAt(s) {
      const { roll } = snowTrack(s);
      return THREE.MathUtils.clamp(1 - roll * 1.9, 0.55, 1.86);
    },
    buildTrain: () => ({
      vehicles: sleds,
      gap: 2,
    }),
    stopAt: () => 0,
    platformY: 0,
    maxWaiting: 20,
    spot: (i) => spot(-15.75 + (i % 10) * 3.5, i < 10 ? 29.5 : 34.5),
    arrival: "fall",
    boardPoint: (v) => spot(v.x, 28),
    alightPoint: (v) => spot(v.x, 29),
    exitPath: () => ({ points: [spot(-17, 32)] }),
    hopHeight: 4,
    benches: [-11, 11].flatMap((x) =>
      [-1.85, 1.85].map((dx) => ({
        pos: spot(x + dx, 38.5),
        approach: spot(x + dx, 35.6),
        yaw: 0,
      })),
    ),
    wander: () => spot(Math.random() * 32 - 16, 29 + Math.random() * 6),
    watchSpot: () => ({
      pos: spot(Math.random() * 32 - 16, 28.6),
      yaw: Math.PI,
    }),
    hasDoors: false,
    setDoors() {},
    master: { pos: spot(18.8, 28.6), yaw: -0.45 },
    steam: false,
    sounds: {
      approach: "bell",
      stop: "pop",
      depart: "bell",
      move: "star",
      moveEvery: 10,
      horn: "bell",
    },
    tap(ray) {
      if (!ray.intersectObjects(birds, true).length) return false;
      jump = clock;
      return true;
    },
    update(t, dt, info) {
      clock = t;
      star.rotation.y = reduce ? 0 : Math.sin(t * 1.7) * 0.38;
      birds.forEach((bird, i) => {
        const a = reduce ? i * Math.PI : t * 0.67 + i * Math.PI;
        const hop = Math.sin(
          Math.min(1, Math.max(0, t - jump) / 0.85) * Math.PI,
        );
        bird.position.set(
          26 + 8 * Math.cos(a),
          0.21 + (reduce ? 0 : hop * 4),
          -2 + 3 * Math.sin(a),
        );
        bird.rotation.y =
          Math.atan2(-8 * Math.sin(a), 3 * Math.cos(a)) + hop * 2;
      });
      if (!reduce && info.speed > 12 && t > nextSpray) {
        nextSpray = t + 0.12;
        for (const { group } of sleds) {
          const side = Math.random() < 0.5 ? -1 : 1;
          const pos = group.localToWorld(
            new THREE.Vector3(-4.5, 0.4, 1.8 * side),
          );
          const vel = new THREE.Vector3(-1, 2, side * 2).applyQuaternion(
            group.quaternion,
          );
          info.puff(pos, vel, 0.52, 0.48, "#e1fcff", 1.15);
        }
      }
      if (!reduce && t > nextSmoke) {
        nextSmoke = t + 0.9;
        for (const pos of chimneys)
          info.puff(
            pos.clone(),
            new THREE.Vector3(0.85, 2, 0.2),
            1.4,
            2.7,
            "#fdf2ff",
            1.25,
          );
      }
    },
  };
}
