// A 3D block pet (dog, cat, rabbit, bear) built from the tablet design. It walks on
// four legs, wags its tail and sits up on benches and seats. The child's picture is
// printed on its face and chest, so pen drawings show up there too.
import * as THREE from "three";
import { Design, Region, colorOf, kindOf } from "../objects/figure";
import { Figure, buildFigure, hatFor } from "./minifig";
import { C, mesh, plastic, roundBox } from "./kit";

const PX = 512;
/** Head ellipsoid radii (head-local). */
const HX = 0.95,
  HY = 0.82,
  HZ = 0.8;
/** Head centre in the picture and its half size in pixels. */
const PCX = 256,
  PCY = 183,
  PRX = 98,
  PRY = 91;

/** Planar UVs: head-local x/y map straight onto the face of the picture. */
function printFace(g: THREE.BufferGeometry) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = PCX + (pos.getX(i) / HX) * PRX,
      py = PCY - (pos.getY(i) / HY) * PRY;
    uvs[i * 2] = px / PX;
    uvs[i * 2 + 1] = 1 - py / PX;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return g;
}

const printed = (tex: THREE.Texture) =>
  new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.46,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

const LEG = roundBox(0.5, 1.15, 0.56, 0.2);
LEG.translate(0, -0.5, 0);

export function buildPet(
  d: Design,
  picture: HTMLImageElement | HTMLCanvasElement | null,
): Figure {
  const kind = kindOf(d);
  const col = (r: Region) => plastic(colorOf(d, r));
  const textures: THREE.Texture[] = [];
  let tex: THREE.Texture | null = null;
  if (picture) {
    tex = new THREE.Texture(picture);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    textures.push(tex);
  }
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  // `frame` pivots at the rump so the pet can sit up; `body` stays free for the engine's hops and twirls.
  const frame = new THREE.Group();
  body.add(frame);
  const REST = new THREE.Vector3(0, 0.98, -0.9);
  frame.position.copy(REST);

  const torso = mesh(roundBox(1.6, 1.25, 2.3, 0.42), col("torso"));
  torso.position.set(0, 0.55, 1.0);
  frame.add(torso);
  // Tummy patch on the chest, printed from the picture's belly.
  {
    const g = new THREE.SphereGeometry(1, 24, 16);
    g.scale(0.5, 0.48, 0.2);
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = (256 + (pos.getX(i) / 0.5) * 44) / PX;
      uvs[i * 2 + 1] = 1 - (334 - (pos.getY(i) / 0.48) * 44) / PX;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    const belly = mesh(g, tex ? printed(tex) : col("belly"));
    belly.position.set(0, 0.5, 2.1);
    frame.add(belly);
  }

  // Four legs: front ones take the tablet's paw colours, back ones the body colour.
  const legs: THREE.Group[] = [];
  const leg = (x: number, z: number, r: Region) => {
    const p = new THREE.Group();
    p.position.set(x, 0.1, z);
    p.add(mesh(LEG, col(r)));
    const toe = mesh(roundBox(0.52, 0.18, 0.2, 0.08), col(r));
    toe.position.set(0, -0.98, 0.3);
    p.add(toe);
    frame.add(p);
    legs.push(p);
    return p;
  };
  leg(-0.5, 1.7, "legL");
  leg(0.5, 1.7, "legR");
  leg(-0.5, 0.35, "torso");
  leg(0.5, 0.35, "torso");

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 1.75, 2.05);
  frame.add(head);
  const skullGeo = new THREE.SphereGeometry(1, 32, 24);
  skullGeo.scale(HX, HY, HZ);
  const skull = mesh(skullGeo, col("head"));
  skull.position.y = 0.1;
  head.add(skull);
  const face = new THREE.Group();
  face.position.y = 0.1;
  head.add(face);
  if (tex) {
    const g = new THREE.SphereGeometry(
      1.012,
      32,
      24,
      Math.PI / 2 - 1.1,
      2.2,
      0.45,
      1.9,
    );
    g.scale(HX, HY, HZ);
    face.add(mesh(printFace(g), printed(tex), false, true));
  }
  // Snout: a raised bump that shows the muzzle, nose and mouth from the picture.
  {
    const g = new THREE.SphereGeometry(1, 24, 16);
    g.scale(0.47, 0.31, 0.24);
    g.translate(0, -0.35, 0.62);
    face.add(mesh(tex ? printFace(g) : g, tex ? printed(tex) : col("muzzle")));
  }

  const ears = col("ears"),
    inner = plastic("#ffb3c8");
  const earFlaps: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    head.add(e);
    earFlaps.push(e);
    if (kind === "dog") {
      e.position.set(s * 0.86, 0.55, 0);
      const m = mesh(roundBox(0.3, 1.0, 0.6, 0.14), ears);
      m.position.y = -0.45;
      e.add(m);
      e.rotation.z = s * 0.22;
    } else if (kind === "cat") {
      e.position.set(s * 0.52, 0.78, -0.05);
      e.rotation.z = -s * 0.32;
      const m = mesh(new THREE.ConeGeometry(0.36, 0.62, 4), ears);
      m.rotation.y = Math.PI / 4;
      m.scale.z = 0.55;
      m.position.y = 0.2;
      e.add(m);
      const i = mesh(new THREE.ConeGeometry(0.22, 0.4, 4), inner);
      i.rotation.y = Math.PI / 4;
      i.scale.z = 0.3;
      i.position.set(0, 0.16, 0.1);
      e.add(i);
    } else if (kind === "rabbit") {
      e.position.set(s * 0.38, 0.72, -0.1);
      e.rotation.z = -s * 0.16;
      const m = mesh(new THREE.CapsuleGeometry(0.22, 1.1, 6, 14), ears);
      m.scale.z = 0.5;
      m.position.y = 0.72;
      e.add(m);
      const i = mesh(new THREE.CapsuleGeometry(0.12, 0.85, 6, 12), inner);
      i.scale.z = 0.3;
      i.position.set(0, 0.72, 0.07);
      e.add(i);
    } else {
      e.position.set(s * 0.68, 0.62, -0.05);
      const m = mesh(new THREE.SphereGeometry(0.34, 18, 12), ears);
      m.scale.z = 0.5;
      e.add(m);
      const i = mesh(new THREE.SphereGeometry(0.18, 14, 10), inner);
      i.scale.z = 0.3;
      i.position.z = 0.1;
      e.add(i);
    }
  }

  if (d.hat !== "none") {
    // Block-figure hats, grown a little for the rounder head.
    const h = hatFor(d);
    h.scale.setScalar(1.15);
    h.position.set(0, 0.1 + HY * 0.96 - 1.16 * 1.15, -0.05);
    head.add(h);
  }

  // Tail at the back, wagging from its base.
  const tail = new THREE.Group();
  tail.position.set(0, 0.85, -0.1);
  frame.add(tail);
  const tailMat = col("tail");
  if (kind === "dog") {
    const m = mesh(new THREE.CapsuleGeometry(0.14, 0.8, 6, 12), tailMat);
    m.position.set(0, 0.4, -0.25);
    m.rotation.x = -0.6;
    tail.add(m);
  } else if (kind === "cat") {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.1),
      new THREE.Vector3(0, 0.2, -0.5),
      new THREE.Vector3(0, 0.9, -0.85),
      new THREE.Vector3(0, 1.6, -0.6),
      new THREE.Vector3(0, 1.9, -0.95),
    ]);
    tail.add(mesh(new THREE.TubeGeometry(curve, 24, 0.13, 10), tailMat));
    const tip = mesh(new THREE.SphereGeometry(0.13, 12, 8), tailMat);
    tip.position.set(0, 1.9, -0.95);
    tail.add(tip);
  } else {
    const r = kind === "rabbit" ? 0.38 : 0.26;
    const m = mesh(new THREE.SphereGeometry(r, 16, 12), tailMat);
    m.position.set(0, -0.05, -0.05);
    tail.add(m);
  }

  // Neck pieces sit between the chest and the chin.
  if (d.item !== "none") {
    const main = col("item"),
      trim = col("itemTrim");
    const neck = new THREE.Group();
    neck.position.set(0, 1.15, 1.95);
    neck.rotation.x = 0.35;
    frame.add(neck);
    if (d.item === "collar") {
      const ring = mesh(new THREE.TorusGeometry(0.6, 0.1, 10, 28), main);
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(1, 0.85, 1);
      neck.add(ring);
      const tag = mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.06, 18),
        plastic(colorOf(d, "itemTrim"), { metal: 0.5, rough: 0.25 }),
      );
      tag.rotation.x = Math.PI / 2;
      tag.position.set(0, -0.22, 0.56);
      neck.add(tag);
    } else if (d.item === "bowtie") {
      for (const s of [-1, 1]) {
        const w = mesh(new THREE.ConeGeometry(0.28, 0.5, 4), main);
        w.rotation.z = (s * Math.PI) / 2;
        w.scale.z = 0.45;
        w.position.set(s * 0.25, -0.05, 0.6);
        neck.add(w);
      }
      const k = mesh(new THREE.SphereGeometry(0.13, 12, 8), trim);
      k.position.set(0, -0.05, 0.64);
      neck.add(k);
    } else if (d.item === "scarf") {
      const ring = mesh(new THREE.TorusGeometry(0.6, 0.19, 10, 28), main);
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(1, 0.85, 1);
      neck.add(ring);
      const end = mesh(roundBox(0.34, 0.8, 0.14, 0.06), trim);
      end.position.set(0.3, -0.45, 0.58);
      end.rotation.z = 0.15;
      neck.add(end);
      const stripe = mesh(roundBox(0.36, 0.08, 0.16, 0.03), plastic(C.white));
      stripe.position.set(0.32, -0.62, 0.58);
      stripe.rotation.z = 0.15;
      neck.add(stripe);
    }
  }

  // The engine moves arms and block legs; pets read them as hints instead.
  const legL = new THREE.Group(),
    legR = new THREE.Group(),
    armL = new THREE.Group(),
    armR = new THREE.Group();
  body.add(legL, legR, armL, armR);

  let walk = 0,
    sitting = false,
    lastWalk = 0;
  const pose = (w: number, sit: boolean) => {
    walk = w;
    sitting = sit;
  };
  const update = (t: number) => {
    const moving = Math.abs(walk - lastWalk) > 1e-4;
    lastWalk = walk;
    const sw = Math.sin(walk) * 0.5;
    const [fl, fr, bl, br] = legs;
    if (sitting) {
      // Sits up on its haunches like a good dog, rump on the seat.
      frame.position.set(0, 1.2, -0.35);
      frame.rotation.x = -0.62;
      fl.rotation.x = fr.rotation.x = 0.62;
      bl.rotation.x = br.rotation.x = -0.95;
      head.rotation.x = 0.5;
    } else {
      frame.position.copy(REST);
      frame.position.y += moving ? Math.abs(Math.cos(walk)) * 0.12 : 0;
      frame.rotation.x = 0;
      head.rotation.x = 0;
      fl.rotation.x = br.rotation.x = sw;
      fr.rotation.x = bl.rotation.x = -sw;
    }
    // A raised arm means waving: lift a front paw instead.
    const wave = (arm: THREE.Group, paw: THREE.Group) => {
      if (arm.rotation.x < -1.4)
        paw.rotation.x = -1.3 + (arm.rotation.x + 2.2) * 0.6;
    };
    wave(armR, fr);
    wave(armL, fl);
    tail.rotation.y =
      Math.sin(t * (moving ? 14 : 7)) * (kind === "cat" ? 0.25 : 0.45);
    if (kind === "dog")
      for (const [i, e] of earFlaps.entries())
        e.rotation.x = moving ? Math.sin(walk + i) * 0.25 : 0;
    if (kind === "rabbit")
      for (const [i, e] of earFlaps.entries())
        e.rotation.x = Math.max(0, Math.sin(t * 1.7 + i * 0.6)) * -0.25;
  };
  update(0);

  return {
    root,
    body,
    legL,
    legR,
    armL,
    armR,
    head,
    pose,
    update,
    dispose: () => textures.forEach((x) => x.dispose()),
  };
}

/** A block person or a pet, whichever the tablet sent. */
export const buildCharacter = (
  d: Design,
  picture: HTMLImageElement | HTMLCanvasElement | null,
) => (kindOf(d) === "person" ? buildFigure(d, picture) : buildPet(d, picture));
