// The airliner at the gate. Its fuselage and tail fin are built from the same outline
// as the tablet drawing and wear the child's picture projected from the side, so the
// colours, face and pen drawings show up on both sides of the plane. Wings, engines
// and wheels take the painted colours. Local frame: nose towards +x, left (door) side
// towards -z, y = 0 the apron.
import * as THREE from "three";
import { Design, Region, colorOf } from "../objects/figure";
import { PLANE, planeCentre, planeHalf } from "../objects/aircraft";
import { C, mesh, plastic, roundBox } from "./kit";
import { Vehicle } from "./train";

/** 3D units per picture pixel; the fuselage bottom sits LIFT above the apron. */
export const S = 0.0988;
export const LIFT = 3.0;
const MID = 322;
export const toX = (px: number) => (px - MID) * S;
export const toY = (py: number) => (296 - py) * S + LIFT;
const toPx = (x: number) => x / S + MID;
const toPy = (y: number) => 296 - (y - LIFT) / S;
/** Fuselage half-width at a picture x (a slightly squashed circle). */
const halfWidth = (px: number) => planeHalf(px) * S * 0.82;

/** Floor of the cabin and the door sill (local y). */
export const FLOOR = toY(PLANE.door.y1);
export const DOOR = {
  x: toX((PLANE.door.x0 + PLANE.door.x1) / 2),
  z: -halfWidth((PLANE.door.x0 + PLANE.door.x1) / 2),
  width: (PLANE.door.x1 - PLANE.door.x0) * S,
  height: (PLANE.door.y1 - PLANE.door.y0) * S,
};
export const NOSE_X = toX(PLANE.x1);
export const TAIL_X = toX(PLANE.x0);
/** Where the belt loader meets the rear cargo hold (local). */
export const CARGO = new THREE.Vector3(toX(250), LIFT + 1.2, 0);

/** UVs straight from the side: every point shows the picture pixel at its x and y. */
function sideUV(g: THREE.BufferGeometry) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = toPx(pos.getX(i)) / 512;
    uv[i * 2 + 1] = 1 - toPy(pos.getY(i)) / 512;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Lofted fuselage with a doorway cut on the left side. */
function fuselage() {
  const { door } = PLANE;
  const xs: number[] = [];
  for (let i = 0; i <= 64; i++) xs.push(PLANE.x0 + ((PLANE.x1 - PLANE.x0) * i) / 64);
  xs.push(door.x0, door.x1);
  xs.sort((a, b) => a - b);
  const M = 40;
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  // The picture is read a little inside its outline, so the ink edge doesn't smear over the top and nose.
  const len = PLANE.x1 - PLANE.x0;
  const inset = (px: number) => PLANE.x0 + 6 + ((px - PLANE.x0) * (len - 14)) / len;
  for (const px of xs) {
    const c = planeCentre(px),
      h = planeHalf(px),
      w = halfWidth(px);
    const ux = inset(px),
      uc = planeCentre(ux),
      uh = Math.max(0, planeHalf(ux) - 6);
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      pos.push(toX(px), toY(c - h * Math.cos(a)), -w * Math.sin(a));
      uv.push(ux / 512, 1 - (uc - uh * Math.cos(a)) / 512);
    }
  }
  const at = (i: number, j: number) => i * (M + 1) + j;
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < M; j++) {
      const midX = (xs[i] + xs[i + 1]) / 2,
        a = ((j + 0.5) / M) * Math.PI * 2,
        midY = planeCentre(midX) - planeHalf(midX) * Math.cos(a);
      const doorway =
        Math.sin(a) > 0.3 &&
        midX > door.x0 &&
        midX < door.x1 &&
        midY > door.y0 &&
        midY < door.y1;
      if (doorway) continue;
      idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1));
      idx.push(at(i, j), at(i + 1, j + 1), at(i, j + 1));
    }
  // Close the blunt tail end.
  const c0 = pos.length / 3;
  pos.push(toX(PLANE.x0), toY(planeCentre(PLANE.x0)), 0);
  uv.push(inset(PLANE.x0) / 512, 1 - planeCentre(PLANE.x0) / 512);
  for (let j = 0; j < M; j++) idx.push(c0, at(0, j + 1), at(0, j));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const FIN: [number, number][] = [
  [158, 196],
  [146, 104],
  [150, 92],
  [164, 90],
  [190, 96],
  [204, 104],
  [210, 116],
  [236, 182],
  [236, 200],
];

function swept(
  root: [number, number],
  tip: [number, number],
  span: number,
  thick: number,
) {
  // Planform in x (forward) / z (span); extruded upwards.
  const s = new THREE.Shape();
  s.moveTo(root[0], 0);
  s.lineTo(root[1], 0);
  s.lineTo(tip[1], span);
  s.lineTo(tip[0], span);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: thick * 0.3,
    bevelSize: Math.min(0.25, thick * 0.4),
    bevelSegments: 2,
  });
  g.rotateX(Math.PI / 2);
  return g;
}

export interface Airliner extends Vehicle {
  /** Repaint the plane with a design and picture (each flight can be a different plane). */
  setSkin: (d: Design, picture: HTMLImageElement | null) => void;
  design: Design;
  gear: THREE.Group;
  banner: THREE.Object3D;
  /** Tail position for smoke, local. */
  tail: THREE.Vector3;
  beacon: THREE.Mesh;
}

export function buildAirliner(d: Design, picture: HTMLImageElement | null) {
  const group = new THREE.Group();
  const skin = new THREE.Group();
  group.add(skin);
  const wheels: THREE.Mesh[] = [];
  const gear = new THREE.Group();
  group.add(gear);

  // Cabin seats: two by two, facing the nose.
  const seats: THREE.Vector3[] = [];
  for (let x = toX(250); x <= DOOR.x - 2.6; x += 2.5)
    for (const z of [-1.5, 1.5]) seats.push(new THREE.Vector3(x, FLOOR, z));
  const seatMat = plastic("#2d5fa8");
  for (const s of seats) {
    const cushion = mesh(roundBox(1.8, 1.05, 1.8, 0.2), seatMat, false);
    cushion.position.set(s.x - 0.3, FLOOR + 0.5, s.z);
    group.add(cushion);
    const back = mesh(roundBox(0.5, 3.2, 1.8, 0.2), seatMat, false);
    back.position.set(s.x - 1.2, FLOOR + 1.6, s.z);
    group.add(back);
  }
  const floor = mesh(
    roundBox(DOOR.x - toX(236), 0.3, 5.6, 0.1),
    plastic("#c9ccd0"),
    false,
  );
  floor.position.set((DOOR.x + toX(236)) / 2, FLOOR - 0.15, 0);
  group.add(floor);

  // Front door: pops out, then slides back along the fuselage.
  const door = new THREE.Group();
  group.add(door);
  const doorPanel = new THREE.Mesh(
    sideUV(
      roundBox(DOOR.width - 0.1, DOOR.height - 0.1, 0.25, 0.1).clone().translate(
        DOOR.x,
        FLOOR + DOOR.height / 2,
        0,
      ),
    ),
  );
  doorPanel.castShadow = true;
  doorPanel.position.z = DOOR.z - 0.05;
  door.add(doorPanel);

  // Landing gear (folds away in flight).
  const strut = plastic(C.lightGray, { metal: 0.5 });
  const tyre = plastic(C.black);
  const leg = (x: number, z: number, r: number, twin: boolean) => {
    const top = LIFT + 0.6;
    const s = mesh(new THREE.CylinderGeometry(0.18, 0.18, top - r, 10), strut);
    s.position.set(x, r + (top - r) / 2, z);
    gear.add(s);
    for (const dz of twin ? [-0.45, 0.45] : [0]) {
      const w = mesh(
        new THREE.CylinderGeometry(r, r, 0.4, 18).rotateX(Math.PI / 2),
        tyre,
      );
      w.position.set(x, r, z + dz);
      gear.add(w);
      wheels.push(w);
    }
  };
  leg(toX(470), 0, 0.55, true);
  leg(toX(318), -2.4, 0.75, true);
  leg(toX(318), 2.4, 0.75, true);

  const tail = new THREE.Vector3(TAIL_X - 0.5, toY(planeCentre(PLANE.x0)), 0);
  const beacon = mesh(
    new THREE.SphereGeometry(0.25, 10, 8),
    new THREE.MeshStandardMaterial({
      color: "#ff4040",
      emissive: "#ff2020",
      emissiveIntensity: 0,
    }),
    false,
  );
  beacon.position.set(toX(330), toY(planeCentre(330) - planeHalf(330)) + 0.15, 0);
  group.add(beacon);
  const banner = new THREE.Group();
  group.add(banner);

  const textures: THREE.Texture[] = [];
  const plane: Airliner = {
    group,
    length: NOSE_X - TAIL_X,
    wheels,
    seats,
    seatYaw: seats.map(() => Math.PI / 2),
    driverSeat: new THREE.Vector3(DOOR.x + 0.2, FLOOR, DOOR.z + 1.6),
    design: d,
    gear,
    banner,
    tail,
    beacon,
    setDoors(open) {
      const out = Math.min(1, open * 2),
        slide = Math.max(0, open * 2 - 1);
      door.position.set(-slide * (DOOR.width + 0.4), 0, -out * 0.55);
    },
    animate(t) {
      (beacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
        t % 1.2 < 0.12 ? 4 : 0;
    },
    setSkin(next, pic) {
      plane.design = next;
      for (const o of [...skin.children]) o.removeFromParent();
      for (const o of [...banner.children]) o.removeFromParent();
      textures.splice(0).forEach((x) => x.dispose());
      let printed: THREE.Material;
      if (pic) {
        const tex = new THREE.Texture(pic);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        textures.push(tex);
        printed = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 });
      } else printed = plastic(colorOf(next, "body"));
      const col = (r: Region) => plastic(colorOf(next, r), { rough: 0.3 });
      doorPanel.material = printed;

      const body = mesh(fuselage(), printed);
      skin.add(body);
      // Inside of the cabin, seen through the open door.
      const inner = new THREE.Mesh(
        body.geometry,
        new THREE.MeshStandardMaterial({
          color: "#e6e8ea",
          side: THREE.BackSide,
          roughness: 0.8,
        }),
      );
      skin.add(inner);

      const finShape = new THREE.Shape(
        FIN.map(([x, y]) => new THREE.Vector2(toX(x), toY(y))),
      );
      const fin = mesh(
        sideUV(
          new THREE.ExtrudeGeometry(finShape, {
            depth: 0.5,
            bevelEnabled: true,
            bevelThickness: 0.12,
            bevelSize: 0.12,
            bevelSegments: 2,
          }).translate(0, 0, -0.25),
        ),
        printed,
      );
      skin.add(fin);

      // Wings, tailplanes and engines in the painted colours.
      const wingY = LIFT + 1.1;
      for (const side of [-1, 1]) {
        const w = mesh(swept([-3.5, 5.5], [-10, -6.6], 17, 0.45), col("wing"));
        w.scale.z = side;
        w.position.set(0, wingY, side * 3.2);
        skin.add(w);
        const tip = mesh(roundBox(3.2, 2.2, 0.3, 0.12), col("wing"));
        tip.position.set(-8.6, wingY + 1.1, side * 20.1);
        tip.rotation.z = -0.35;
        skin.add(tip);
        const nav = mesh(
          new THREE.SphereGeometry(0.22, 8, 6),
          new THREE.MeshStandardMaterial({
            color: side < 0 ? "#ff3b3b" : "#3bff6b",
            emissive: side < 0 ? "#ff2020" : "#20ff50",
            emissiveIntensity: 2,
          }),
          false,
        );
        nav.position.set(-8.3, wingY + 0.2, side * 20.3);
        skin.add(nav);
        const hs = mesh(swept([-17.2, -13.2], [-19.4, -17.8], 6.5, 0.3), col("fin"));
        hs.scale.z = side;
        hs.position.set(0, toY(206), side * 0.8);
        skin.add(hs);
        // Engine pod on a pylon under each wing.
        const ez = side * 7.4;
        const pod = mesh(
          new THREE.CylinderGeometry(1.25, 1.1, 4.2, 22).rotateZ(Math.PI / 2),
          col("engine"),
        );
        pod.position.set(2.6, LIFT - 0.6, ez);
        skin.add(pod);
        const intake = mesh(
          new THREE.CylinderGeometry(1.0, 1.0, 0.1, 22).rotateZ(Math.PI / 2),
          plastic("#30353a"),
          false,
        );
        intake.position.set(4.72, LIFT - 0.6, ez);
        skin.add(intake);
        const spinner = mesh(
          new THREE.ConeGeometry(0.35, 0.6, 14).rotateZ(-Math.PI / 2),
          plastic(C.lightGray, { metal: 0.5 }),
          false,
        );
        spinner.position.set(4.9, LIFT - 0.6, ez);
        skin.add(spinner);
        const pylon = mesh(roundBox(2.4, 1.4, 0.4, 0.1), col("engine"));
        pylon.position.set(2.2, LIFT + 0.6, ez);
        skin.add(pylon);
      }

      // A towed banner (flown only in the air) shows the picture's banner.
      if (next.item === "banner") {
        const b = mesh(
          sideUV(
            new THREE.PlaneGeometry(toX(112) - toX(8), (258 - 166) * S, 8, 4)
              .translate((toX(112) + toX(8)) / 2, toY(212), 0),
          ),
          pic
            ? new THREE.MeshStandardMaterial({
                map: textures[0],
                side: THREE.DoubleSide,
                alphaTest: 0.5,
                transparent: true,
              })
            : plastic(colorOf(next, "item")),
          false,
        );
        banner.add(b);
        const rope = mesh(
          new THREE.CylinderGeometry(0.06, 0.06, toX(152) - toX(112), 6).rotateZ(
            Math.PI / 2,
          ),
          plastic(colorOf(next, "itemTrim")),
          false,
        );
        rope.position.set((toX(152) + toX(112)) / 2, toY(213), 0);
        banner.add(rope);
      }
    },
  };
  plane.setSkin(d, picture);
  plane.setDoors!(0);
  return plane;
}
