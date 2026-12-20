import * as THREE from "three";
import type { Stage } from "../three/stage";

export function shots(
  stage: Pick<Stage, "id" | "trackY" | "trackAt">,
  reduce: boolean,
) {
  let focus: THREE.Object3D | undefined;
  let since = 0;
  let ride = false;
  const point = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const route = (s: number, out: THREE.Vector3) => {
    const p = stage.trackAt(s);
    return out.set(p.x, stage.trackY + (p.y ?? 0), p.z);
  };
  return {
    follow(root: THREE.Object3D, explicit = false) {
      if (!explicit && (ride || focus || reduce)) return;
      ride = false;
      focus = root;
      since = performance.now() / 1000;
    },
    get riding() {
      return ride;
    },
    switchRide(on: boolean) {
      focus = undefined;
      ride = on;
    },
    update(
      camera: THREE.PerspectiveCamera,
      target: THREE.Vector3,
      now: number,
      s: number,
      nose: number,
    ) {
      if (ride) {
        // Look ahead from the front of the lead car, keeping the horizon level.
        // The rocket window and hanging gondola face outward, not along a vertical tangent.
        if (stage.id === "spaceport" || stage.id === "cablecar") {
          route(s, point);
          const rocket = stage.id === "spaceport";
          const yaw = rocket ? stage.trackAt(s).yaw : 0;
          ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
          camera.position
            .copy(point)
            .addScaledVector(ahead, rocket ? 3.6 : 2.8);
          camera.position.y += rocket ? 10.5 : -4.8;
          target.copy(camera.position).addScaledVector(ahead, 12);
          target.y -= rocket ? 6 : 4;
          return;
        }
        if (stage.id === "airport") {
          // The nose still faces the gate during pushback. Follow the fuselage
          // instead of sampling the path beyond a turn or the off-map jump.
          const p = stage.trackAt(s);
          const k = THREE.MathUtils.smoothstep(Math.abs(p.x), 77, 145);
          const pitch = p.roll ?? 0;
          ahead.set(Math.cos(p.yaw), Math.tan(pitch), -Math.sin(p.yaw));
          point.set(p.x, stage.trackY + (p.y ?? 0) + 7, p.z);
          point.addScaledVector(ahead, nose);
          camera.position.copy(point).lerp(new THREE.Vector3(0, 70, 60), k);
          point.addScaledVector(ahead, 20);
          point.y -= 4;
          target.copy(point).lerp(new THREE.Vector3(0, 0, -22), k);
          return;
        }
        s += nose;
        route(s, point);
        // The underground route wraps outside the cutaway. Show the platform
        // until the engine emerges instead of looking out into empty space.
        if (stage.id === "subway" && Math.abs(point.x) > 48) return;
        route(s + 3, ahead)
          .sub(point)
          .normalize();
        camera.position.copy(point).addScaledVector(ahead, 0.8);
        camera.position.y += stage.id === "themepark" ? 2.5 : 4.4;
        target.copy(camera.position).addScaledVector(ahead, 10);
        target.y -= 1.25;
        return;
      }
      if (!focus) return;
      const t = now - since;
      if (t >= 4 || !focus.parent) {
        focus = undefined;
        return;
      }
      const blend = reduce
        ? 1
        : THREE.MathUtils.smoothstep(Math.min(t, 4 - t), 0, 0.9);
      focus.getWorldPosition(point);
      point.y += 2;
      ahead
        .copy(camera.position)
        .sub(target)
        .setLength(camera.aspect < 1 ? 48 : 34);
      target.lerp(point, blend);
      camera.position.lerp(point.add(ahead), blend);
    },
  };
}
