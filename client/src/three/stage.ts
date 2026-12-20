// A "stage" is one place the friends can travel from: scenery, track, platform,
// lights, camera and how friends arrive and leave. The engine (game/World) runs the
// train and the friends the same way on every stage.
import * as THREE from "three";
import type { Vehicle } from "./train";
import type { Design } from "../objects/figure";

import { StageId, stageIds as ids } from "../../../shared/protocol";
export type { StageId };
export const stageIds: StageId[] = [...ids];
export const stageNames: Record<StageId, string> = {
  station: "🚂 기차역",
  subway: "🚇 지하철역",
  spaceport: "🚀 우주기지",
  cablecar: "🚡 케이블카",
  busstop: "🚌 버스정류장",
  themepark: "🎢 놀이공원",
  airport: "✈️ 공항",
  winter: "🛷 눈꽃마을",
};

export interface Path {
  points: THREE.Vector3[];
  /** Segment indices (from point i to i+1) where the friend rides instead of walking. */
  ride?: number[];
}
export type TrainMode =
  | "cruise"
  | "braking"
  | "stopped"
  | "closing"
  | "leaving";

/** Drawn vehicles a stage looks after itself (the airport's planes). */
export interface Fleet {
  add: (id: string, d: Design, picture: HTMLImageElement, restored: boolean) => void;
  has: (id: string) => boolean;
  clear: () => void;
}

export interface Stage {
  id: StageId;
  label: string;
  root: THREE.Group;
  /** Lights, background and fog; returns the shadow-casting light. */
  setupLights: (scene: THREE.Scene, lite: boolean) => THREE.DirectionalLight;
  /** Places the camera for a screen shape; returns where it looks. */
  frame: (camera: THREE.PerspectiveCamera, aspect: number) => THREE.Vector3;
  /** Tilt-shift focus line (0 bottom … 1 top). */
  focus: number;
  clip?: THREE.Plane[];
  trackY: number;
  loop: number;
  /** Route position at distance s; y/pitch/roll let vehicles fly. */
  trackAt: (s: number) => {
    x: number;
    z: number;
    yaw: number;
    y?: number;
    pitch?: number;
    roll?: number;
  };
  /** Where the train starts (default: about halfway round). */
  startAt?: number;
  /** Stop at the platform every time round, even with nobody waiting. */
  alwaysStop?: boolean;
  /** Shortest stay at the platform in seconds (default 2.5). */
  dwell?: number;
  /** Speed multiplier along the route (e.g. a coaster's lift hill and drops). */
  speedAt?: (s: number) => number;
  /** Braking into the platform (default 2.4). */
  brake?: number;
  /** Cruising speed (default 8). */
  speed?: number;
  /** A tap the stage wants for itself (an easter egg); true if handled. */
  tap?: (ray: THREE.Raycaster) => boolean;
  /** Shown to screen readers. */
  ariaLabel?: string;
  buildTrain: () => { vehicles: Vehicle[]; gap: number };
  /** Train position s at which it stops, given each vehicle's offset behind the lead. */
  stopAt: (offsets: number[]) => number;
  platformY: number;
  spot: (i: number) => THREE.Vector3;
  maxWaiting: number;
  arrival: "fall" | Path;
  /** Where a friend walks to before hopping into this seat (world). */
  boardPoint: (seat: THREE.Vector3) => THREE.Vector3;
  alightPoint: (seat: THREE.Vector3) => THREE.Vector3;
  /** Walk through these points (e.g. along a jet bridge) before the boardPoint. */
  boardVia?: THREE.Vector3[];
  /** And back through these after getting off. */
  alightVia?: THREE.Vector3[];
  /** Who drives and who stands on the platform, if not the train crew. */
  crew?: { driver?: Design; master?: Design; driverYaw?: number; wave?: boolean };
  /** Drawn vehicles (not friends) handled by the stage itself. */
  fleet?: Fleet;
  exitPath: (from: THREE.Vector3) => Path;
  hopHeight: number;
  /** Bench seats: where a sitting friend's feet-origin goes, which way they face, where they step from. */
  benches: { pos: THREE.Vector3; yaw: number; approach: THREE.Vector3 }[];
  /** A random free spot on the platform to stroll to. */
  wander: () => THREE.Vector3;
  /** A spot near the track to stand and watch trains, and which way to face. */
  watchSpot: () => { pos: THREE.Vector3; yaw: number };
  hasDoors: boolean;
  setDoors: (open: number) => void;
  master: { pos: THREE.Vector3; yaw: number };
  steam: boolean;
  sounds: {
    approach: string;
    stop: string;
    depart: string;
    move: string;
    moveEvery: number;
    horn: string;
  };
  update: (
    t: number,
    dt: number,
    info: {
      mode: TrainMode;
      doors: number;
      speed: number;
      puff: (
        pos: THREE.Vector3,
        vel: THREE.Vector3,
        size: number,
        life: number,
        color?: string,
        grow?: number,
      ) => void;
    },
  ) => void;
}

export const vehicles: Record<StageId, string> = {
  station: "기차",
  subway: "지하철",
  spaceport: "로켓",
  cablecar: "케이블카",
  busstop: "버스",
  themepark: "롤러코스터",
  winter: "썰매",
  airport: "비행기",
};
