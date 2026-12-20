// The airliner for the airport, seen from the side with its nose to the right, in the
// 512×512 box. The fuselage is described by a profile function so the 3D model
// (three/aircraft) has exactly the same outline and wears the child's picture like a
// sticker on both sides.
import type { ItemId, Region } from "../../../shared/protocol";

const smooth = (t: number) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

/** Fuselage: tapered tail on the left, round nose on the right. */
export const PLANE = {
  x0: 150,
  tail: 232,
  nose: 444,
  x1: 494,
  c: 236,
  h: 60,
  /** The front passenger door (left side), picture coordinates. */
  door: { x0: 404, x1: 428, y0: 214, y1: 286 },
};
export function planeCentre(x: number) {
  if (x >= PLANE.tail) return PLANE.c;
  return 206 + 30 * smooth((x - PLANE.x0) / (PLANE.tail - PLANE.x0));
}
export function planeHalf(x: number) {
  if (x < PLANE.tail)
    return 16 + 44 * smooth((x - PLANE.x0) / (PLANE.tail - PLANE.x0));
  if (x <= PLANE.nose) return PLANE.h;
  const k = (x - PLANE.nose) / (PLANE.x1 - PLANE.nose);
  return PLANE.h * Math.sqrt(Math.max(0, 1 - k * k));
}

const f = (n: number) => Math.round(n * 10) / 10;
function bodyPath(steps = 56) {
  const xs = Array.from(
    { length: steps + 1 },
    (_, i) => PLANE.x0 + ((PLANE.x1 - PLANE.x0) * i) / steps,
  );
  const top = xs.map((x) => `${f(x)} ${f(planeCentre(x) - planeHalf(x))}`);
  const bottom = [...xs]
    .reverse()
    .map((x) => `${f(x)} ${f(planeCentre(x) + planeHalf(x))}`);
  return `M${top.join(" L")} L${bottom.join(" L")} Z`;
}

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`;

export interface PlanePart {
  r: Region;
  p: string;
  det?: string;
}
const WINDOW = "#9fd8f7";
export const planeWindows = [244, 272, 300, 328, 356, 384];
const { door } = PLANE;
/** Parts from back to front. */
export const planeParts: PlanePart[] = [
  {
    r: "fin",
    p: "M158 196 L146 104 Q148 88 164 90 L190 96 Q202 100 208 114 L236 182 Z",
  },
  {
    r: "body",
    p: bodyPath(),
    det:
      planeWindows
        .map(
          (x) =>
            `<circle cx="${x}" cy="220" r="9" fill="${WINDOW}" stroke-width="4"/>`,
        )
        .join("") +
      `<rect x="${door.x0}" y="${door.y0}" width="${door.x1 - door.x0}" height="${door.y1 - door.y0}" rx="8" fill="none" stroke-width="4"/>` +
      `<path d="M446 200 Q460 194 474 204 L468 216 Q458 212 446 214 Z" fill="#2b3a4a" stroke-width="4"/>`,
  },
  {
    r: "wing",
    p: "M290 280 L404 280 Q414 282 408 294 L370 348 Q362 358 350 358 L262 358 Q248 356 256 344 Z",
  },
  {
    r: "engine",
    p: "M282 356 H354 Q372 356 372 373 Q372 390 354 390 H282 Q266 390 266 373 Q266 356 282 356 Z",
    det: '<path d="M364 362 V384" fill="none" stroke-width="5"/>',
  },
];
/** Shine lines over the plane. */
export const planeShine =
  '<path d="M444 186 Q468 190 482 206" stroke="#ffffff" stroke-width="7" opacity="0.7"/><path d="M190 194 L430 194" stroke="#ffffff" stroke-width="6" opacity="0.35"/>';
/** Eye centres and mouth for the face on the nose. */
export const planeFace = {
  eyes: [
    [446, 238],
    [470, 240],
  ] as [number, number][],
  mouth: [460, 266] as [number, number],
  size: 0.62,
};

export interface PlaneItem {
  name: string;
  main: string;
  trim?: string;
  mainColor: string;
  trimColor?: string;
}
/** Coloured smoke puffs trail behind the tail; a banner is towed on a rope. */
export const planeItems: Partial<Record<ItemId, PlaneItem>> = {
  smoke: {
    name: "무지개 연기",
    main: [
      [120, 232, 20],
      [84, 218, 16],
      [54, 236, 13],
      [28, 222, 10],
    ]
      .map(([x, y, r]) => circle(x, y, r))
      .join(" "),
    mainColor: "#ff9ec9",
  },
  banner: {
    name: "현수막",
    main: "M8 166 H112 Q120 212 112 258 H8 Q16 212 8 166 Z",
    trim: "M112 210 H152 V216 H112 Z",
    mainColor: "#ffffff",
    trimColor: "#8b5a2b",
  },
};

export const planeColors: Partial<Record<Region, string>> = {
  body: "#ffffff",
  wing: "#5bc0eb",
  fin: "#1f5fbf",
  engine: "#c9cdd1",
};
