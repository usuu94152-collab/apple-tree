import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MAX_OBJECTS } from "../../../shared/protocol";
import { canvasTexture } from "./kit";
import type { StageId } from "./stage";

// A soft backlight opposite the key. Keep it off the shadow map.
const rim: Record<StageId, [string, number]> = {
  station: ["#c1e4ff", 0.68],
  subway: ["#ceeaff", 0.46],
  spaceport: ["#93caff", 0.88],
  cablecar: ["#ffe1af", 0.68],
  busstop: ["#ffdeea", 0.62],
  winter: ["#b6dfff", 0.62],
  airport: ["#cfe8ff", 0.7],
  themepark: ["#ffb178", 0.95],
};

export function lightStudio(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  stage: StageId,
  lite: boolean,
) {
  const source = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(source, 0.025);
  source.dispose();
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentRotation.y = -0.42;
  scene.environmentIntensity = stage === "spaceport" ? 0.39 : 0.46;
  if (!lite) {
    const light = new THREE.DirectionalLight(...rim[stage]);
    light.position.set(stage === "subway" ? -55 : 55, 26, -80);
    scene.add(light);
  }
  return environment;
}

// One transparent draw call for the whole platform, including in lite mode.
// The shadow stays on the tiles while a figure bounces or waves.
export function platformShadows(scene: THREE.Scene, floor: number) {
  const map = canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#ffffff94");
    g.addColorStop(0.38, "#ffffff53");
    g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const shadows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: "#241d35",
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    MAX_OBJECTS + 1,
  );
  shadows.frustumCulled = false;
  shadows.count = 0;
  scene.add(shadows);
  const matrix = new THREE.Matrix4();
  return {
    begin() {
      shadows.count = 0;
    },
    place(root: THREE.Group, lift = 0) {
      const { x, y, z } = root.position;
      if (Math.abs(y - floor) > 0.08 || shadows.count >= MAX_OBJECTS + 1)
        return;
      const s = root.scale.x / (1 + lift * 0.25);
      matrix.makeScale(4.2 * s, 1, 2.9 * s).setPosition(x, floor + 0.012, z);
      shadows.setMatrixAt(shadows.count++, matrix);
    },
    finish() {
      shadows.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      shadows.dispose();
      shadows.geometry.dispose();
      shadows.material.dispose();
      map.dispose();
    },
  };
}
