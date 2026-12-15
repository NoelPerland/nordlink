import test from "node:test";
import assert from "node:assert/strict";
import { historyPositions, nearestReading } from "../lib/history";

test("routing selection follows elapsed days across a missing week", () => {
  const points = historyPositions(
    [1, 2, 10, 11].map((day) => ({
      date: "2026-12-" + String(day).padStart(2, "0"),
    })),
  );
  assert.equal(nearestReading(points, 0.11), 1);
  assert.equal(nearestReading(points, 0.89), 2);
  assert.equal(nearestReading(points, 0), 0);
  assert.equal(nearestReading(points, 1), 3);
});

test("one measurement is centered and selectable", () => {
  const points = historyPositions([{ date: "2026-12-01" }]);
  assert.deepEqual(points, [250]);
  assert.equal(nearestReading(points, 1), 0);
});
