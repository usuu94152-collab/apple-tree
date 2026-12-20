// Block-figure template: every colourable part is a closed path in a 512×512 box.
import type {
  Design,
  FaceId,
  HatId,
  ItemId,
  KindId,
  Region,
} from "../../../shared/protocol";
import {
  planeColors,
  planeFace,
  planeItems,
  planeParts,
  planeShine,
} from "./aircraft";
export type { Design, FaceId, HatId, ItemId, KindId, Region };

export const INK = "#23262b";
export const SKIN = "#ffd23f";
export const colors: [string, string][] = [
  ["빨강", "#e3342f"],
  ["주황", "#f7882f"],
  ["노랑", "#ffd23f"],
  ["연두", "#8cc63f"],
  ["초록", "#1f9d55"],
  ["하늘", "#5bc0eb"],
  ["파랑", "#1f5fbf"],
  ["보라", "#8e5cd9"],
  ["분홍", "#ff6fa8"],
  ["갈색", "#8b5a2b"],
  ["흰색", "#ffffff"],
  ["검정", "#2b2f33"],
];

export const regionNames: Record<Region, string> = {
  item: "소품",
  itemTrim: "소품",
  legL: "왼쪽 다리",
  legR: "오른쪽 다리",
  hips: "허리",
  torso: "옷",
  armL: "왼팔",
  armR: "오른팔",
  handL: "왼손",
  handR: "오른손",
  head: "얼굴",
  hat: "모자",
  hatTrim: "모자 장식",
  ears: "귀",
  tail: "꼬리",
  belly: "배",
  muzzle: "주둥이",
  body: "비행기 몸통",
  wing: "날개",
  fin: "꼬리 날개",
  engine: "엔진",
};
const petNames: Partial<Record<Region, string>> = {
  legL: "왼쪽 앞발",
  legR: "오른쪽 앞발",
  torso: "몸",
  item: "목 장식",
  itemTrim: "목 장식",
};
export const regionName = (d: Design, r: Region) =>
  (isPet(d) && petNames[r]) ||
  (isPlane(d) && (r === "item" || r === "itemTrim") && "꾸미기") ||
  regionNames[r];

export const kinds: Record<KindId, { name: string; emoji: string }> = {
  person: { name: "사람", emoji: "🧒" },
  dog: { name: "강아지", emoji: "🐶" },
  cat: { name: "고양이", emoji: "🐱" },
  rabbit: { name: "토끼", emoji: "🐰" },
  bear: { name: "곰", emoji: "🐻" },
  plane: { name: "비행기", emoji: "✈️" },
};
/** Who can be a block friend (the plane has its own mode on the tablet). */
export const friendKinds: KindId[] = ["person", "dog", "cat", "rabbit", "bear"];
export const kindOf = (d: Design): KindId => d.kind || "person";
export const isPlane = (d: Design) => kindOf(d) === "plane";
export const isPet = (d: Design) => !isPlane(d) && kindOf(d) !== "person";

const ellipse = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
const circle = (x: number, y: number, r: number) => ellipse(x, y, r, r);

const body: Partial<Record<Region, string>> = {
  legL: "M152 358 H253 V470 Q253 478 245 478 H152 Q146 478 146 472 V460 Q146 452 152 450 Z",
  legR: "M360 358 H259 V470 Q259 478 267 478 H360 Q366 478 366 472 V460 Q366 452 360 450 Z",
  hips: "M150 330 H362 V358 H150 Z",
  torso:
    "M184 208 H328 Q336 208 338 216 L360 330 H152 L174 216 Q176 208 184 208 Z",
  armL: "M182 212 Q150 214 142 246 L126 306 Q124 318 136 320 L160 324 Q170 324 172 314 L184 262 Z",
  armR: "M330 212 Q362 214 370 246 L386 306 Q388 318 376 320 L352 324 Q342 324 340 314 L328 262 Z",
  handL: circle(146, 340, 22),
  handR: circle(366, 340, 22),
  head: "M220 98 H292 Q316 98 316 122 V174 Q316 198 292 198 H220 Q196 198 196 174 V122 Q196 98 220 98 Z M228 102 V88 Q228 82 234 82 H278 Q284 82 284 88 V102 Z M232 196 H280 V212 H232 Z",
};

interface Part {
  name: string;
  main?: string;
  trim?: string;
  mainColor: string;
  trimColor?: string;
  details?: string;
  box: string;
}

export const hats: Record<HatId, Part> = {
  conductor: {
    name: "기관사 모자",
    main: "M194 100 Q192 54 256 52 Q320 54 318 100 Z",
    trim: "M192 92 H320 V108 H192 Z M196 106 Q256 126 316 106 L320 114 Q256 136 192 114 Z",
    mainColor: "#1f5fbf",
    trimColor: "#2b2f33",
    details: `<path d="${circle(256, 76, 10)}" fill="#ffd23f"/>`,
    box: "150 30 212 170",
  },
  helmet: {
    name: "안전모",
    main: "M184 116 Q184 40 256 38 Q328 40 328 116 Z",
    trim: "M168 110 H344 Q352 110 350 118 L348 124 H164 L162 118 Q160 110 168 110 Z",
    mainColor: "#ffd23f",
    trimColor: "#f7882f",
    details: '<path d="M256 42 V108" fill="none"/>',
    box: "150 20 212 180",
  },
  crown: {
    name: "왕관",
    main: "M194 110 L198 46 L228 78 L256 36 L284 78 L314 46 L318 110 Z",
    trim: circle(256, 92, 9) + circle(222, 96, 7) + circle(290, 96, 7),
    mainColor: "#ffd23f",
    trimColor: "#e3342f",
    box: "150 20 212 180",
  },
  hair: {
    name: "짧은 머리",
    main: "M188 140 Q180 64 256 60 Q332 64 324 140 Q322 112 300 102 Q262 118 222 102 Q192 110 188 140 Z",
    mainColor: "#8b5a2b",
    box: "150 30 212 170",
  },
  cabin: {
    name: "승무원 모자",
    main: "M188 140 Q180 64 256 60 Q332 64 324 140 Q322 112 300 102 Q262 118 222 102 Q192 110 188 140 Z M196 112 Q170 112 168 136 Q168 156 188 158 Q196 138 204 118 Z",
    trim: "M240 82 L246 56 Q276 48 304 58 L300 86 Q270 78 240 82 Z",
    mainColor: "#5a3a22",
    trimColor: "#1f3a6b",
    details:
      '<circle cx="273" cy="68" r="6" fill="#ffd23f" stroke-width="3"/><path d="M246 60 Q276 52 302 62" stroke="#e3342f" stroke-width="5" fill="none"/>',
    box: "150 30 212 170",
  },
  pigtails: {
    name: "양갈래 머리",
    main: "M188 136 Q180 64 256 60 Q332 64 324 136 Q322 110 300 102 Q256 116 212 102 Q190 110 188 136 Z M188 124 Q148 126 148 164 Q148 200 178 204 Q198 182 196 138 Z M324 124 Q364 126 364 164 Q364 200 334 204 Q314 182 316 138 Z",
    trim: "M166 104 L188 118 L166 132 Z M210 104 L188 118 L210 132 Z M346 104 L324 118 L346 132 Z M302 104 L324 118 L302 132 Z",
    mainColor: "#2b2f33",
    trimColor: "#ff6fa8",
    box: "136 40 240 175",
  },
  party: {
    name: "파티 모자",
    main: "M210 104 L256 18 L302 104 Z",
    trim: circle(256, 18, 14),
    mainColor: "#8e5cd9",
    trimColor: "#ffd23f",
    details:
      '<path d="M226 76 L284 60 M218 94 L294 74" fill="none" stroke="#ffffff" stroke-width="6"/>',
    box: "150 0 212 200",
  },
  none: { name: "없음", mainColor: "", box: "150 60 212 150" },
};

export const faces: Record<FaceId, { name: string; svg: string }> = {
  smile: {
    name: "웃음",
    svg: `<path d="M230 162 Q256 184 282 162" fill="none"/><ellipse cx="236" cy="140" rx="6" ry="8" fill="${INK}" stroke="none"/><ellipse cx="276" cy="140" rx="6" ry="8" fill="${INK}" stroke="none"/>`,
  },
  grin: {
    name: "신나요",
    svg: `<path d="M226 158 Q256 194 286 158 Z" fill="${INK}"/><path d="M228 140 Q236 130 244 140 M268 140 Q276 130 284 140" fill="none"/>`,
  },
  wink: {
    name: "윙크",
    svg: `<path d="M230 162 Q256 184 282 162" fill="none"/><path d="M228 142 Q236 134 244 142" fill="none"/><ellipse cx="276" cy="140" rx="6" ry="8" fill="${INK}" stroke="none"/>`,
  },
  wow: {
    name: "깜짝",
    svg: `<ellipse cx="256" cy="170" rx="10" ry="12" fill="${INK}" stroke="none"/><circle cx="234" cy="138" r="9" fill="${INK}" stroke="none"/><circle cx="278" cy="138" r="9" fill="${INK}" stroke="none"/>`,
  },
};

export const items = {
  none: { name: "없음", mainColor: "", box: "300 280 200 200" },
  flag: {
    name: "신호 깃발",
    main: "M362 120 H370 V352 H362 Z",
    trim: "M370 124 Q410 112 450 126 Q440 150 452 176 Q412 162 370 176 Z",
    mainColor: "#c9cdd1",
    trimColor: "#e3342f",
    box: "330 100 140 270",
  },
  balloon: {
    name: "풍선",
    main: circle(420, 120, 54) + " M412 172 L428 172 L420 184 Z",
    mainColor: "#ff6fa8",
    details:
      '<path d="M420 184 Q398 262 370 330" fill="none" stroke-width="4"/><path d="M394 96 Q398 82 410 78" fill="none" stroke="#ffffff" stroke-width="8"/>',
    box: "340 50 160 300",
  },
  suitcase: {
    name: "여행 가방",
    main: "M362 380 H446 Q456 380 456 390 V452 Q456 462 446 462 H362 Q352 462 352 452 V390 Q352 380 362 380 Z",
    trim: "M380 380 V362 Q380 354 388 354 H420 Q428 354 428 362 V380 H418 V364 H390 V380 Z",
    mainColor: "#8b5a2b",
    trimColor: "#2b2f33",
    details:
      '<path d="M380 390 V454 M428 390 V454" fill="none" stroke-width="5"/>',
    box: "330 330 150 150",
  },
  lollipop: {
    name: "막대 사탕",
    main: "M362 344 L404 186 L412 188 L370 346 Z",
    trim: circle(412, 168, 38),
    mainColor: "#ffffff",
    trimColor: "#ff6fa8",
    details:
      '<path d="M412 168 m-6 0 a6 6 0 1 1 12 0 a12 12 0 1 1 -24 0 a18 18 0 1 1 36 0 a24 24 0 1 1 -48 0" fill="none" stroke="#ffffff" stroke-width="5"/>',
    box: "330 120 150 240",
  },
  collar: {
    name: "목걸이",
    main: "M192 262 Q256 292 320 262 L324 282 Q256 314 188 282 Z",
    trim: circle(256, 306, 13),
    mainColor: "#e3342f",
    trimColor: "#ffd23f",
    box: "170 230 172 110",
  },
  bowtie: {
    name: "나비넥타이",
    main: "M256 286 L208 260 Q198 286 208 312 Z M256 286 L304 260 Q314 286 304 312 Z",
    trim: circle(256, 286, 13),
    mainColor: "#1f5fbf",
    trimColor: "#5bc0eb",
    box: "180 230 152 110",
  },
  scarf: {
    name: "목도리",
    main: "M186 254 Q256 290 326 254 L330 282 Q256 322 182 282 Z",
    trim: "M280 292 L304 286 L318 360 Q306 368 292 364 Z",
    mainColor: "#e3342f",
    trimColor: "#e3342f",
    details:
      '<path d="M296 318 L310 314 M300 340 L314 336" fill="none" stroke="#ffffff" stroke-width="6"/>',
    box: "170 230 172 150",
  },
} as Record<ItemId, Part>;
for (const id of ["smoke", "banner"] as const)
  items[id] = { ...planeItems[id]!, box: "0 150 170 120" };
/** Pets wear neck pieces; people hold things in their hand. */
export const petItems: ItemId[] = ["none", "collar", "bowtie", "scarf"];
export const personItems: ItemId[] = [
  "none",
  "flag",
  "balloon",
  "suitcase",
  "lollipop",
];
export const petHats: HatId[] = [
  "none",
  "crown",
  "party",
  "conductor",
  "helmet",
];
export const planeItemIds: ItemId[] = ["none", "smoke", "banner"];
export const hatsFor = (k: KindId): HatId[] =>
  k === "person"
    ? (Object.keys(hats) as HatId[])
    : k === "plane"
      ? []
      : petHats;
export const itemsFor = (k: KindId) =>
  k === "person" ? personItems : k === "plane" ? planeItemIds : petItems;

interface PetLook {
  base: string;
  ears: string;
  soft: string;
  muzzle: string;
  /** Floppy ears hang in front of the head; the rest stand behind it. */
  earsFront: boolean;
  earPath: string;
  earInner?: string;
  tail: string;
}
const petLook: Record<Exclude<KindId, "person" | "plane">, PetLook> = {
  dog: {
    base: "#d9a066",
    ears: "#8b5a2b",
    soft: "#fff1dc",
    muzzle: "#fff1dc",
    earsFront: true,
    earPath:
      "M184 110 Q148 104 136 152 Q126 212 150 238 Q178 242 188 200 Q198 152 204 118 Z M328 110 Q364 104 376 152 Q386 212 362 238 Q334 242 324 200 Q314 152 308 118 Z",
    tail: "M326 398 Q382 390 386 342 Q388 314 368 314 Q358 328 364 346 Q362 370 324 374 Z",
  },
  cat: {
    base: "#f2a25a",
    ears: "#f2a25a",
    soft: "#fff7ea",
    muzzle: "#fff7ea",
    earsFront: false,
    earPath: "M172 156 L184 60 L242 106 Z M340 156 L328 60 L270 106 Z",
    earInner: "M188 132 L194 84 L224 108 Z M324 132 L318 84 L288 108 Z",
    tail: "M330 432 Q392 432 392 372 Q392 322 420 302 Q434 296 436 310 Q412 330 414 372 Q414 456 332 456 Z",
  },
  rabbit: {
    base: "#ffffff",
    ears: "#ffffff",
    soft: "#ffe3ee",
    muzzle: "#ffffff",
    earsFront: false,
    earPath:
      "M206 116 Q180 40 196 10 Q224 -2 236 40 Q246 80 244 116 Z M306 116 Q332 40 316 10 Q288 -2 276 40 Q266 80 268 116 Z",
    earInner:
      "M212 100 Q198 46 206 24 Q220 18 226 48 Q232 78 232 100 Z M300 100 Q314 46 306 24 Q292 18 286 48 Q280 78 280 100 Z",
    tail: circle(346, 424, 26),
  },
  bear: {
    base: "#8b5a2b",
    ears: "#8b5a2b",
    soft: "#e8c9a0",
    muzzle: "#e8c9a0",
    earsFront: false,
    earPath: circle(180, 112, 32) + circle(332, 112, 32),
    earInner: circle(184, 116, 15) + circle(328, 116, 15),
    tail: circle(342, 438, 20),
  },
};
const pet = {
  head: "M256 92 C 336 92 354 150 354 190 C 354 248 312 274 256 274 C 200 274 158 248 158 190 C 158 150 176 92 256 92 Z",
  torso:
    "M196 258 Q168 330 170 398 Q170 452 206 460 L306 460 Q342 452 342 398 Q344 330 316 258 Z" +
    ellipse(184, 452, 28, 18) +
    ellipse(328, 452, 28, 18),
  belly: ellipse(256, 344, 44, 56),
  legL: "M212 378 Q204 378 204 390 V458 Q204 472 218 472 H240 Q252 472 252 460 V390 Q252 378 240 378 Z",
  legR: "M300 378 Q308 378 308 390 V458 Q308 472 294 472 H272 Q260 472 260 460 V390 Q260 378 272 378 Z",
  muzzle: ellipse(256, 222, 48, 34),
};
/** Hats sized for a block head, grown and lowered onto the rounder pet head. */
const PET_HAT = "translate(256 104) scale(1.3) translate(-256 -104)";
const PET_INNER = "#ffb3c8";

export const defaultDesign = (kind: KindId = "person"): Design =>
  kind === "person"
    ? { fills: {}, hat: "conductor", face: "smile", item: "none" }
    : kind === "plane"
      ? { kind, fills: {}, hat: "none", face: "smile", item: "none" }
      : { kind, fills: {}, hat: "none", face: "smile", item: "collar" };

export interface Shape {
  r: Region;
  p: string;
  /** SVG transform for the path. */
  t?: string;
  /** Extra drawing kept inside this part's outline (hidden where front parts cover it). */
  det?: string;
}

/** Paths from back to front, so later regions win both visually and for taps. */
export function shapes(d: Design): Shape[] {
  const out: Shape[] = [];
  const item = items[d.item],
    hat = hats[d.hat];
  const kind = kindOf(d);
  if (kind === "plane") {
    const it = planeItems[d.item];
    if (it) out.push({ r: "item", p: it.main });
    if (it?.trim) out.push({ r: "itemTrim", p: it.trim });
    for (const part of planeParts) out.push({ ...part });
    return out;
  }
  if (kind !== "person") {
    const look = petLook[kind];
    const ears: Shape = {
      r: "ears",
      p: look.earPath,
      det: look.earInner
        ? `<path d="${look.earInner}" fill="${PET_INNER}" stroke="none"/>`
        : "",
    };
    out.push({ r: "tail", p: look.tail });
    if (!look.earsFront) out.push(ears);
    out.push({ r: "torso", p: pet.torso }, { r: "belly", p: pet.belly });
    out.push({ r: "legL", p: pet.legL }, { r: "legR", p: pet.legR });
    if (item.main) out.push({ r: "item", p: item.main });
    if (item.trim)
      out.push({ r: "itemTrim", p: item.trim, det: item.details || "" });
    out.push({ r: "head", p: pet.head }, { r: "muzzle", p: pet.muzzle });
    if (look.earsFront) out.push(ears);
    if (hat.main) out.push({ r: "hat", p: hat.main, t: PET_HAT });
    if (hat.trim)
      out.push({ r: "hatTrim", p: hat.trim, t: PET_HAT, det: hat.details });
    else if (hat.main && hat.details) out[out.length - 1].det = hat.details;
    return out;
  }
  if (item.main) out.push({ r: "item", p: item.main });
  if (item.trim) out.push({ r: "itemTrim", p: item.trim });
  out[out.length - 1] && (out[out.length - 1].det = item.details || "");
  for (const r of [
    "legL",
    "legR",
    "hips",
    "torso",
    "armL",
    "armR",
    "handL",
    "handR",
    "head",
  ] as Region[])
    out.push({ r, p: body[r]! });
  if (hat.main) out.push({ r: "hat", p: hat.main });
  if (hat.trim) out.push({ r: "hatTrim", p: hat.trim });
  return out;
}

export function colorOf(d: Design, r: Region) {
  const set = d.fills[r];
  if (set) return set;
  if (r === "hat") return hats[d.hat].mainColor;
  if (r === "hatTrim") return hats[d.hat].trimColor!;
  if (r === "item") return items[d.item].mainColor;
  if (r === "itemTrim") return items[d.item].trimColor!;
  const kind = kindOf(d);
  if (kind === "plane") return planeColors[r] ?? "#ffffff";
  if (kind !== "person") {
    const look = petLook[kind];
    if (r === "ears") return look.ears;
    if (r === "belly") return look.soft;
    if (r === "muzzle") return look.muzzle;
    return look.base;
  }
  if (r === "head" || r === "handL" || r === "handR") return SKIN;
  return "#ffffff";
}

const hitColor = (i: number) => `rgb(${(i + 1) * 17},0,0)`;
export function hitRegion(d: Design, r: number, g: number, b: number) {
  if (g || b || r % 17) return undefined;
  return shapes(d)[r / 17 - 1]?.r;
}

const wrap = (inner: string, box = "0 0 512 512", extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="512" height="512"${extra}>${inner}</svg>`;
const path = (s: Shape, attrs: string) =>
  `<path d="${s.p}"${s.t ? ` transform="${s.t}"` : ""} ${attrs}/>`;

function fillLayer(d: Design) {
  return shapes(d)
    .map((s) => path(s, `fill="${colorOf(d, s.r)}"`))
    .join("");
}

function petFace(d: Design) {
  const kind = kindOf(d);
  const pink = kind === "cat" || kind === "rabbit";
  const eye = (x: number) =>
    `<ellipse cx="${x}" cy="172" rx="10" ry="13" fill="${INK}" stroke="none"/><circle cx="${x + 3}" cy="166" r="4" fill="#ffffff" stroke="none"/>`;
  const shut = (x: number) =>
    `<path d="M${x - 13} 176 Q${x} 160 ${x + 13} 176" fill="none"/>`;
  const smile = `<path d="M256 214 V228 M234 226 Q245 240 256 228 Q267 240 278 226" fill="none" stroke-width="6"/>`;
  const eyes: Record<FaceId, string> = {
    smile: eye(222) + eye(290) + smile,
    grin:
      shut(222) +
      shut(290) +
      `<path d="M232 224 Q256 266 280 224 Z" fill="${INK}"/><path d="M244 240 Q256 254 268 240 Q256 236 244 240 Z" fill="#ff6f8f" stroke="none"/>`,
    wink: shut(222) + eye(290) + smile,
    wow: `<circle cx="222" cy="172" r="13" fill="${INK}" stroke="none"/><circle cx="290" cy="172" r="13" fill="${INK}" stroke="none"/><circle cx="226" cy="166" r="4" fill="#fff" stroke="none"/><circle cx="294" cy="166" r="4" fill="#fff" stroke="none"/><ellipse cx="256" cy="238" rx="9" ry="11" fill="${INK}" stroke="none"/>`,
  };
  const nose = pink
    ? `<path d="M244 202 H268 L256 216 Z" fill="#ff8fb0" stroke-width="4"/>`
    : `<ellipse cx="256" cy="206" rx="17" ry="11" fill="${INK}" stroke="none"/><ellipse cx="250" cy="202" rx="5" ry="3" fill="#ffffff" stroke="none" opacity="0.7"/>`;
  const whiskers = pink
    ? `<path d="M206 220 L164 210 M206 232 L162 238 M306 220 L348 210 M306 232 L350 238" fill="none" stroke-width="4"/>`
    : "";
  return `<circle cx="196" cy="212" r="12" fill="#ff8f8f" stroke="none" opacity="0.5"/><circle cx="316" cy="212" r="12" fill="#ff8f8f" stroke="none" opacity="0.5"/>${eyes[d.face]}${nose}${whiskers}
<path d="M196 140 Q200 118 218 108" stroke="#ffffff" stroke-width="8" opacity="0.7"/>
<path d="M190 312 Q186 338 188 364" stroke="#ffffff" stroke-width="9" opacity="0.4"/>`;
}

/** The plane's face on its nose: the same four expressions, drawn small. */
function planeFaceSvg(face: FaceId) {
  const { eyes, mouth, size: k } = planeFace;
  const [mx, my] = mouth;
  const eye = ([x, y]: [number, number]) =>
    `<ellipse cx="${x}" cy="${y}" rx="${7 * k + 2}" ry="${10 * k + 3}" fill="${INK}" stroke="none"/><circle cx="${x + 2}" cy="${y - 4}" r="2.5" fill="#fff" stroke="none"/>`;
  const shut = ([x, y]: [number, number]) =>
    `<path d="M${x - 9} ${y + 2} Q${x} ${y - 9} ${x + 9} ${y + 2}" fill="none" stroke-width="5"/>`;
  const smile = `<path d="M${mx - 14} ${my - 4} Q${mx} ${my + 10} ${mx + 12} ${my - 6}" fill="none" stroke-width="5"/>`;
  const parts: Record<FaceId, string> = {
    smile: eyes.map(eye).join("") + smile,
    grin:
      eyes.map(shut).join("") +
      `<path d="M${mx - 15} ${my - 6} Q${mx} ${my + 18} ${mx + 13} ${my - 8} Z" fill="${INK}" stroke-width="4"/>`,
    wink: shut(eyes[0]) + eye(eyes[1]) + smile,
    wow:
      eyes
        .map(
          ([x, y]) =>
            `<circle cx="${x}" cy="${y}" r="${11 * k + 2}" fill="${INK}" stroke="none"/><circle cx="${x + 2}" cy="${y - 3}" r="2.5" fill="#fff" stroke="none"/>`,
        )
        .join("") +
      `<ellipse cx="${mx}" cy="${my}" rx="6" ry="8" fill="${INK}" stroke="none"/>`,
  };
  return `<circle cx="${eyes[0][0] - 14}" cy="${my - 6}" r="7" fill="#ff8f8f" stroke="none" opacity="0.5"/>${parts[face]}${planeShine}`;
}

function outlineLayer(d: Design) {
  // Each outline is hidden where a part in front of it covers it (cap over the head stud, arm over a flag pole).
  const list = shapes(d);
  const masks = list
    .map(
      (_, i) =>
        `<mask id="m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><rect width="512" height="512" fill="#fff"/>${list
          .slice(i + 1)
          .map((s) => path(s, 'fill="#000" stroke="none"'))
          .join("")}</mask>`,
    )
    .join("");
  const lines = list
    .map(
      (s, i) =>
        `<g mask="url(#m${i})">${s.t ? `<g transform="${s.t}">` : ""}${s.det || ""}<path d="${s.p}"/>${s.t ? "</g>" : ""}</g>`,
    )
    .join("");
  const open = `<defs>${masks}</defs><g fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${lines}`;
  if (isPet(d)) return `${open}${petFace(d)}</g>`;
  if (isPlane(d)) return `${open}${planeFaceSvg(d.face)}</g>`;
  const hat = hats[d.hat];
  return `${open}
<path d="M246 358 V376 H266 V358"/>${["146", "366"].map((x) => `<circle cx="${x}" cy="340" r="9"/>`).join("")}
<circle cx="218" cy="166" r="8" fill="#ff8f8f" stroke="none" opacity="0.55"/><circle cx="294" cy="166" r="8" fill="#ff8f8f" stroke="none" opacity="0.55"/>
${faces[d.face].svg}${hat.details || ""}
<path d="M206 126 Q206 112 216 108" stroke="#ffffff" stroke-width="7" opacity="0.7"/>
<path d="M200 226 L194 258" stroke="#ffffff" stroke-width="9" opacity="0.4"/>
<path d="M160 372 V430" stroke="#ffffff" stroke-width="7" opacity="0.35"/></g>`;
}

/** Layers: fill (colours), outline (ink + face), mask (silhouette), hit (tap map), full (both). */
export function figureSvg(
  d: Design,
  mode: "fill" | "outline" | "mask" | "hit" | "full",
  box?: string,
) {
  if (mode === "fill") return wrap(fillLayer(d), box);
  if (mode === "outline") return wrap(outlineLayer(d), box);
  if (mode === "full") return wrap(fillLayer(d) + outlineLayer(d), box);
  if (mode === "mask")
    return wrap(
      `<g fill="#ffffff" stroke="#ffffff" stroke-width="7" stroke-linejoin="round">${shapes(
        d,
      )
        .map((s) => path(s, ""))
        .join("")}</g>`,
    );
  return wrap(
    shapes(d)
      .map((s, i) => path(s, `fill="${hitColor(i)}"`))
      .join(""),
    "0 0 512 512",
    ' shape-rendering="crispEdges"',
  );
}

/** Small picture for the friend / hat / face / item pickers, drawn on the current kind of friend. */
export function thumbSvg(
  kind: "kind" | "hat" | "face" | "item",
  id: string,
  who: KindId = "person",
) {
  const petBox = who !== "person";
  if (kind === "kind") {
    const k = id as KindId;
    return figureSvg(
      k === "person"
        ? { ...defaultDesign(), hat: "none" }
        : { ...defaultDesign(k), item: "none" },
      "full",
      k === "person"
        ? "136 70 240 420"
        : k === "plane"
          ? "130 40 380 380"
          : "120 0 272 480",
    );
  }
  if (kind === "face" && who === "plane")
    return figureSvg(
      { ...defaultDesign("plane"), face: id as FaceId },
      "full",
      "400 190 96 96",
    );
  if (kind === "hat")
    return figureSvg(
      { ...defaultDesign(who), item: "none", hat: id as HatId },
      "full",
      petBox ? "130 -10 252 290" : hats[id as HatId].box,
    );
  if (kind === "face")
    return figureSvg(
      { ...defaultDesign(who), item: "none", hat: "none", face: id as FaceId },
      "full",
      petBox ? "150 100 212 180" : "180 76 152 136",
    );
  const it = items[id as ItemId];
  const parts = [
    [it.main, it.mainColor],
    [it.trim, it.trimColor],
  ].filter(([p]) => p) as [string, string][];
  return wrap(
    parts.map(([p, c]) => `<path d="${p}" fill="${c}"/>`).join("") +
      `<g fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${parts
        .map(([p]) => `<path d="${p}"/>`)
        .join("")}${it.details || ""}</g>`,
    it.box,
  );
}

export const svgUrl = (s: string) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
}

/** Ready-made friends for the home page preview and the train driver. */
export const sampleDesigns: Design[] = [
  {
    fills: {
      torso: "#e3342f",
      armL: "#e3342f",
      armR: "#e3342f",
      legL: "#1f5fbf",
      legR: "#1f5fbf",
      hips: "#1f5fbf",
    },
    hat: "conductor",
    face: "smile",
    item: "flag",
  },
  {
    fills: {
      torso: "#ffd23f",
      armL: "#ffd23f",
      armR: "#ffd23f",
      legL: "#1f9d55",
      legR: "#1f9d55",
      hips: "#1f9d55",
    },
    hat: "pigtails",
    face: "grin",
    item: "balloon",
  },
  {
    fills: {
      torso: "#5bc0eb",
      armL: "#ffffff",
      armR: "#ffffff",
      legL: "#2b2f33",
      legR: "#2b2f33",
      hips: "#2b2f33",
    },
    hat: "helmet",
    face: "wink",
    item: "suitcase",
  },
  {
    fills: {
      torso: "#8e5cd9",
      armL: "#8e5cd9",
      armR: "#8e5cd9",
      legL: "#ff6fa8",
      legR: "#ff6fa8",
      hips: "#ff6fa8",
    },
    hat: "crown",
    face: "wow",
    item: "lollipop",
  },
  {
    fills: {
      torso: "#1f9d55",
      armL: "#f7882f",
      armR: "#f7882f",
      legL: "#8b5a2b",
      legR: "#8b5a2b",
      hips: "#8b5a2b",
    },
    hat: "hair",
    face: "smile",
    item: "none",
  },
  {
    fills: {
      torso: "#f7882f",
      armL: "#f7882f",
      armR: "#f7882f",
      legL: "#5bc0eb",
      legR: "#5bc0eb",
      hips: "#5bc0eb",
    },
    hat: "party",
    face: "grin",
    item: "balloon",
  },
];
/** Ready-made pets that wander the platforms alongside the people. */
export const samplePets: Design[] = [
  { kind: "dog", fills: {}, hat: "none", face: "smile", item: "collar" },
  {
    kind: "cat",
    fills: { item: "#1f5fbf", itemTrim: "#5bc0eb" },
    hat: "crown",
    face: "wink",
    item: "bowtie",
  },
  { kind: "rabbit", fills: {}, hat: "party", face: "grin", item: "scarf" },
  {
    kind: "bear",
    fills: { item: "#1f9d55", itemTrim: "#1f9d55" },
    hat: "conductor",
    face: "smile",
    item: "scarf",
  },
];
