import * as THREE from "three";
import { mesh, plastic } from "./kit";

// Distances are measured along the slope, so runners and ice share a centreline.
const curve = new THREE.CatmullRomCurve3(
  [
    [-8, 0.45, 23],
    [-25, 0.45, 23],
    [-44, 4, 19],
    [-53, 10, 6],
    [-51, 16, -10],
    [-38, 21, -23],
    [-22, 19, -24],
    [-14, 17.5, -21],
    [-12, 16, -16],
    [-14, 14, -12],
    [-20, 12, -10],
    [-31, 8.5, -3],
    [-31, 6, 1],
    [-27, 4, 4],
    [-11, 0.75, 8],
    [11, 0.45, 7],
    [32, 0.45, 6],
    [41, 0.45, 7.8],
    [44, 0.45, 13],
    [42, 0.45, 18],
    [37, 0.45, 21],
    [17, 0.45, 23],
    [5, 0.45, 23],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
);
curve.arcLengthDivisions = 900;
export const runLength = curve.getLength();

export function snowTrack(distance: number) {
  const u = THREE.MathUtils.euclideanModulo(distance, runLength) / runLength;
  const p = curve.getPointAt(u),
    t = curve.getTangentAt(u);
  return {
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: Math.atan2(-t.z, t.x),
    roll: Math.asin(t.y),
  };
}

export function buildSlope(root: THREE.Group) {
  const slices = 320;
  // Each ribbon follows the same horizontal normal. The snow banks taper into
  // the ground on steep sections. Limit the inner width on tight bends.
  const rows = Array.from({ length: slices + 1 }, (_, i) => {
    const s = (i * runLength) / slices;
    const p = snowTrack(s);
    // Average the turn over the length of a runner to avoid seams at spline knots.
    const turn = snowTrack(s + 3).yaw - snowTrack(s - 3).yaw;
    const curvature = Math.atan2(Math.sin(turn), Math.cos(turn)) / 6;
    return (width: number, height: number) => {
      const bank = height === -1;
      const extent = bank
        ? width + Math.sign(width) * Math.max(0, p.y - 1) * 0.32
        : width;
      const w =
        bank && extent * curvature < -0.95
          ? Math.sign(width) * Math.max(4.4, 0.95 / Math.abs(curvature))
          : extent;
      return [
        p.x + w * Math.sin(p.yaw),
        height === -1 ? -0.3 : p.y + height,
        p.z + w * Math.cos(p.yaw),
      ];
    };
  });
  function strip(
    left: number,
    right: number,
    y0: number,
    y1: number,
    color: string,
    rough: number,
  ) {
    const vertices: number[] = [],
      indices: number[] = [];
    rows.forEach((row, i) => {
      vertices.push(...row(left, y0), ...row(right, y1));
      const a = i * 2;
      if (i) {
        if (left < right) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
        else indices.push(a - 2, a, a - 1, a, a + 1, a - 1);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    root.add(mesh(geo, plastic(color, { rough }), false, true));
  }
  strip(-3.5, 3.5, 0, 0, "#85d8f9", 0.29);
  for (const side of [-1, 1]) {
    strip(3.5 * side, 4.3 * side, 0, 0.3, "#f4feff", 0.65);
    strip(4.3 * side, 7 * side, 0.3, -1, "#b8dafa", 0.65);
  }
}
