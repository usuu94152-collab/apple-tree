import * as THREE from "three";
import { canvasTexture } from "./kit";
import type { StageId } from "./stage";

export type Weather = "local" | "clear" | "rain" | "snow";
export type Sky = { night: boolean; weather: Weather };
const local: Record<StageId, [string, number, number]> = {
  station: ["#fff1a8", 0.33, 0.75],
  subway: ["#fff5ca", 0.19, 0.45],
  spaceport: ["#a9eaff", 0.42, 0.15],
  busstop: ["#ffb3d3", 0.72, 2.4],
  themepark: ["#ffce53", 0.45, 1.5],
  cablecar: ["#ff8a35", 0.81, 3.2],
  winter: ["#ffffff", 0.53, 3.6],
  airport: ["#ffffff", 0.3, 0.6],
};

export function createSky(
  scene: THREE.Scene,
  sun: THREE.DirectionalLight,
  stage: StageId,
  reduce: boolean,
  lite: boolean,
) {
  const base = sun.intensity,
    tint = sun.color.clone(),
    ambient = scene.environmentIntensity;
  const night = new THREE.Color("#88aaff");
  const background = scene.background;
  const nightSky = new THREE.Color("#15224a");
  const fog = scene.fog?.color.clone();
  const n = lite ? 95 : 340;
  const geometry = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const seed = Array.from({ length: n }, () => [
    Math.random() * 126 - 63,
    Math.random() * 50,
    Math.random() * 80 - 47,
  ]);
  geometry.setAttribute("position", attr);
  const map = canvasTexture(32, 32, (ctx) => {
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.ellipse(16, 16, 14, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  const rain = canvasTexture(32, 32, (ctx) => {
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 1);
    ctx.lineTo(12, 31);
    ctx.stroke();
  });
  const material = new THREE.PointsMaterial({
    map,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const particles = new THREE.Points(geometry, material);
  particles.frustumCulled = false;
  scene.add(particles);
  let speed = 0;
  let darkness = 0;
  let target = 0;
  const configure = (sky: Sky) => {
    target = sky.night ? 1 : 0;
    const wet = sky.weather === "rain";
    const [color, size, v] = local[stage];
    const natural = sky.weather === "local";
    particles.visible = sky.weather !== "clear" && !reduce;
    material.map = wet ? rain : map;
    material.color.set(natural ? color : wet ? "#bde6ff" : "#ffffff");
    material.size = wet ? 1.9 : natural ? size : 0.56;
    speed = wet ? 27 : natural ? v : 4;
    geometry.setDrawRange(
      0,
      natural && stage !== "winter" ? Math.round(n * 0.42) : n,
    );
  };
  configure({ night: false, weather: "local" });
  return {
    configure,
    update(t: number, dt: number) {
      darkness = reduce
        ? target
        : THREE.MathUtils.damp(darkness, target, 3, dt);
      sun.color.copy(tint).lerp(night, darkness);
      sun.intensity = base * (1 - darkness * 0.65);
      scene.environmentIntensity = ambient * (1 - darkness * 0.4);
      if (scene.fog && fog) scene.fog.color.copy(fog).lerp(nightSky, darkness);
      scene.background =
        darkness > 0.5 && stage !== "winter" ? nightSky : background;
      if (!particles.visible) return;
      for (let i = 0; i < n; i++) {
        const [x, y, z] = seed[i];
        attr.setXYZ(
          i,
          x + Math.sin(t * 0.65 + i) * 2,
          50 - ((y + t * speed) % 50),
          z,
        );
      }
      attr.needsUpdate = true;
    },
    dispose() {
      map.dispose();
      rain.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
