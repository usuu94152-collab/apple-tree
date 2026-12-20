import test from "node:test";
import assert from "node:assert/strict";
import { Group, PerspectiveCamera, Vector3 } from "three";
import { shots } from "../client/src/game/shots";
import type { StageId } from "../shared/protocol";

function scene(id: StageId, reduce = false) {
  const shot = shots(
    { id, trackY: 1, trackAt: (s: number) => ({ x: s, z: 4, y: 2, yaw: 0 }) },
    reduce,
  );
  const camera = new PerspectiveCamera();
  const origin = new Vector3(0, 80, 100),
    target = new Vector3();
  const friend = new Group();
  new Group().add(friend);
  friend.position.set(14, 2, 20);
  function frame(seconds: number) {
    camera.position.copy(origin);
    target.set(0, 0, 0);
    shot.update(camera, target, performance.now() / 1000 + seconds, 10, 5);
    return camera.position;
  }
  return { shot, friend, frame, origin, target };
}

test("welcome frames the new arrival then returns to the previous camera", () => {
  const { shot, friend, frame, origin, target } = scene("winter");
  shot.follow(friend);
  assert.equal(Math.round(frame(1.5).distanceTo(target)), 34);
  assert.deepEqual(target.toArray(), [14, 4, 20]);
  assert.ok(frame(4.1).equals(origin));
  shot.follow(friend);
  friend.removeFromParent();
  assert.ok(frame(1).equals(origin));
});
test("reduced motion and a rider's camera take priority over automatic greetings", () => {
  const { shot, friend, frame, origin } = scene("station", true);
  shot.follow(friend);
  assert.ok(frame(2).equals(origin));
  shot.follow(friend, true);
  assert.ok(!frame(2).equals(origin));
  shot.switchRide(true);
  shot.follow(friend);
  assert.equal(shot.riding, true);
  assert.equal(frame(2).x, 15.8);
  shot.switchRide(false);
  assert.ok(frame(2).equals(origin));
});
test("window cameras stay below the cable and above the rocket platform", () => {
  for (const id of ["cablecar", "spaceport"] as const) {
    const { shot, frame, target } = scene(id);
    shot.switchRide(true);
    const eye = frame(1);
    assert.ok(id === "cablecar" ? eye.y < 3 : eye.y > 3);
    assert.ok(target.z > eye.z && target.y < eye.y);
  }
});

test("airport camera faces the nose in reverse and hides the off-map jump", () => {
  const shot = shots({
    id: "airport", trackY: 0,
    trackAt: (s) => ({ x: s, z: -18, yaw: -Math.PI / 2 }),
  }, false);
  const camera = new PerspectiveCamera(), target = new Vector3();
  shot.switchRide(true);
  shot.update(camera, target, 0, 0, 16);
  assert.ok(target.z > camera.position.z);
  shot.update(camera, target, 1, 280, 16);
  const before = camera.position.clone(), look = target.clone();
  shot.update(camera, target, 2, -460, 16);
  assert.ok(camera.position.equals(before) && target.equals(look));
});
