import * as THREE from "three";
import { C, Instancer, mesh, plastic, roundBox, tabletop } from "./kit";
import { LOOP, trackAt } from "./diorama";
import { shadowSun, skyBackground } from "./stationStage";
import type { Stage } from "./stage";
import type { Vehicle } from "./train";

function sled(color: string): Vehicle {
  const group = new THREE.Group();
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
  piece(10, 1.6, 0.5, 0, 2.2, -2.1, color);
  piece(10, 0.24, 0.55, 0, 3, -2.1, C.yellow);
  return {
    group,
    length: 12.6,
    wheels: [],
    seats: [-2.2, 2.2].map((x) => new THREE.Vector3(x, 1.65, 0)),
  };
}

export function winterStage(): Stage {
  const root = new THREE.Group(),
    blocks = new Instancer();
  root.add(tabletop("#687894", 64, -50, 40));
  const snow = "#edf7ff";
  function box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    c: string,
    angle = 0,
  ) {
    const g = roundBox(w, h, d, 0.13, 1);
    blocks.add(g.uuid + c, g, plastic(c), [x, y, z], [0, 0, angle]);
  }
  box(128, 3.3, 90, 0, -2.05, -5, "#72acd6");
  box(128, 0.4, 90, 0, -0.2, -5, snow);
  for (let s = 0; s < LOOP; s += 1) {
    const p = trackAt(s);
    blocks.add(
      "ice",
      roundBox(1.6, 0.1, 7, 0.04, 1),
      plastic("#9aceef"),
      [p.x, 0.03, p.z],
      [0, p.yaw, 0],
    );
  }
  const glow = new THREE.MeshStandardMaterial({
    color: "#ffe6a0",
    emissive: "#ffc65c",
    emissiveIntensity: 2,
  });
  function pine(x: number, z: number, h: number) {
    box(1.2, 3, 1.2, x, 1.5, z, C.brown);
    for (let i = 0; i < 3; i++) {
      const width = h * (0.56 - i * 0.115);
      box(
        width,
        h * 0.23,
        width,
        x,
        h * (0.3 + i * 0.22),
        z,
        i % 2 ? "#108877" : "#126359",
      );
      box(width + 0.15, 0.65, width + 0.15, x, h * (0.42 + i * 0.22), z, snow);
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 16,
      h = 8 + (i % 3) * 2,
      z = -33 + (i % 2) * 4;
    box(12, h, 10, x, h / 2, z, [C.red, "#288a93", "#ac5b39"][i % 3]);
    box(2.8, 5, 0.6, x, 2.5, z + 5, C.brown);
    for (const side of [-1, 1]) {
      box(8.6, 1.5, 12, x + side * 3.55, h + 1.6, z, snow, -side * 0.48);
      blocks.add("windows", roundBox(2.4, 2.8, 0.4), glow, [
        x + side * 3.8,
        4.6,
        z + 5,
      ]);
    }
    box(2, 4, 2, x + 4, h + 3, z, C.reddishBrown);
    pine(x + 7, -41, 16 + (i % 2) * 5);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      pine(side * (51 + (i % 2) * 6), i * 11 - 31, 9 + (i % 3) * 3);
    for (let i = 0; i < 3; i++)
      pine(side * (13 + 8 * i), -2 + (i % 2) * 5, 10 + i * 2);
    for (let i = 0; i < 4; i++)
      pine(side * (37 + 6 * i), 31 + (i % 2) * 3, 7 + (i % 2) * 2);
  }
  pine(0, 0, 19);
  const star = mesh(new THREE.OctahedronGeometry(2.2), glow);
  star.position.y = 18.6;
  root.add(star);
  for (let i = 0; i < 22; i++) {
    const x = -30 + i * 2.85;
    box(2.75, 1.2, 8, x, 0.6, 23.5, i % 2 ? "#cb9268" : "#b77e52");
  }
  for (const x of [-30, -15, 15, 30]) {
    box(0.42, 7, 0.42, x, 4.6, 27, C.darkBlue);
    blocks.add("lamp", roundBox(1.4, 1.6, 1.4), glow, [x, 8, 27]);
    box(1.9, 0.5, 1.9, x, 9, 27, C.red);
  }
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 5.2,
      z = 33 + (i % 3) * 1.4,
      h = 2 + (i % 3);
    box(3.4, h, 3.4, x, h / 2, z, [C.green, C.red, "#0055bd"][i % 3]);
    box(0.6, h + 0.18, 3.6, x, h / 2, z, C.yellow);
    box(3.5, 0.2, 0.6, x, h, z, C.yellow);
  }
  blocks.build(root);
  const spot = (x: number, z: number) => new THREE.Vector3(x, 1.2, z);
  return {
    id: "winter",
    label: "블록 친구들이 썰매를 타는 눈꽃마을",
    root,
    setupLights(scene, lite) {
      scene.background = skyBackground("#728de8", "#f7b9bd", "#fff5db");
      scene.fog = new THREE.Fog("#cfdefd", 185, 400);
      const sun = shadowSun("#fff0db", 2.35, [-75, 72, 45], lite);
      scene.add(sun, new THREE.HemisphereLight("#d6edff", "#6274ae", 0.6));
      return sun;
    },
    frame(camera, aspect) {
      const far = Math.pow(Math.max(1, 1.65 / aspect), 0.9);
      camera.fov = aspect < 1 ? 40 : 32;
      camera.position.set(0, 85 * far, 128 * far);
      return new THREE.Vector3(0, 2, 1);
    },
    focus: 0.44,
    trackY: 0.09,
    loop: LOOP,
    trackAt,
    speed: 12,
    alwaysStop: true,
    buildTrain: () => ({
      vehicles: [sled(C.red), sled(C.green), sled(C.red)],
      gap: 0.6,
    }),
    stopAt: (offsets) => 30 + offsets[1],
    platformY: 1.2,
    maxWaiting: 24,
    spot: (i) => spot(-25 + (i % 12) * 4.4, i < 12 ? 21.5 : 25),
    arrival: "fall",
    boardPoint: (v) => spot(v.x, 20),
    alightPoint: (v) => spot(v.x, 21),
    exitPath: () => ({ points: [spot(-31, 24)] }),
    hopHeight: 4,
    benches: [],
    wander: () => spot(Math.random() * 54 - 27, 22 + Math.random() * 3),
    watchSpot: () => ({
      pos: spot(Math.random() * 54 - 27, 20.6),
      yaw: Math.PI,
    }),
    hasDoors: false,
    setDoors() {},
    master: { pos: spot(29, 21), yaw: -0.45 },
    steam: false,
    sounds: {
      approach: "bell",
      stop: "pop",
      depart: "bell",
      move: "star",
      moveEvery: 10,
      horn: "bell",
    },
    update(t) {
      star.rotation.y = t;
      star.position.y = 18.9 + Math.sin(t * 2) * 0.3;
    },
  };
}
