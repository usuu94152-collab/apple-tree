import test from "node:test";
import assert from "node:assert/strict";
import { runLength, snowTrack } from "../client/src/three/snowRun";
test("snow run closes smoothly and both sleds board on the flat beside the clearing", () => {
  const start = snowTrack(0);
  assert.deepEqual(snowTrack(runLength), start);
  for (const s of [0, -14.6]) {
    const p = snowTrack(s);
    assert.ok(Math.abs(p.z - 23) < 0.1 && Math.abs(p.roll) < 0.01);
  }
  let top = 0,
    low = Infinity,
    p = start;
  for (let i = 1; i <= 1000; i++) {
    const next = snowTrack((runLength * i) / 1000);
    assert.ok(Math.hypot(p.x - next.x, p.y - next.y, p.z - next.z) < 0.32);
    assert.ok(Number.isFinite(next.roll) && Number.isFinite(next.yaw));
    top = Math.max(top, next.y);
    low = Math.min(low, next.y);
    p = next;
  }
  assert.ok(top - low > 18 && low > 0);
});
