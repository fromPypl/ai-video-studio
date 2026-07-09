import { describe, expect, it } from "vitest";
import { normalizeSceneTimings, sumDurationMs } from "./scene-timing";

function scenesOf(estimatedDurations: number[]) {
  return estimatedDurations.map((estimatedDurationMs, sceneIndex) => ({
    sceneIndex,
    estimatedDurationMs,
  }));
}

// AT-05: "Given targetDuration=30000 / When storyboard生成 / Then scene時間
// の合計が30000ms" — the user additionally asked this be verified for
// 15s/30s/60s specifically, so those three targets get dedicated exact
// coverage, plus a wider sweep for general confidence.
describe("normalizeSceneTimings — exact sum for 15s / 30s / 60s targets", () => {
  const targets = [15_000, 30_000, 60_000];
  const sceneCounts = [2, 3, 5, 8, 12];

  for (const target of targets) {
    for (const count of sceneCounts) {
      it(`sums to exactly ${target}ms with ${count} evenly-weighted scenes`, () => {
        const scenes = scenesOf(Array.from({ length: count }, () => 5000));
        const timed = normalizeSceneTimings(scenes, target);
        expect(sumDurationMs(timed)).toBe(target);
      });

      it(`sums to exactly ${target}ms with ${count} unevenly-weighted scenes`, () => {
        const scenes = scenesOf(
          Array.from({ length: count }, (_, i) => 1000 + i * 733), // deliberately awkward weights
        );
        const timed = normalizeSceneTimings(scenes, target);
        expect(sumDurationMs(timed)).toBe(target);
      });
    }
  }
});

describe("normalizeSceneTimings — general behavior", () => {
  it("produces contiguous, non-overlapping, ordered scenes", () => {
    const scenes = scenesOf([3000, 7000, 4000, 6000]);
    const timed = normalizeSceneTimings(scenes, 30_000);

    expect(timed[0]!.startMs).toBe(0);
    for (let i = 1; i < timed.length; i++) {
      expect(timed[i]!.startMs).toBe(timed[i - 1]!.endMs);
    }
    expect(timed[timed.length - 1]!.endMs).toBe(30_000);
  });

  it("never produces a 0ms scene, even for a hook/CTA-sized target with many scenes", () => {
    // 15 scenes into a 15s video — average 1000ms/scene, still comfortably
    // above the 1ms floor, but exercises the many-scenes-short-target path.
    const scenes = scenesOf(Array.from({ length: 15 }, () => 1));
    const timed = normalizeSceneTimings(scenes, 15_000);
    for (const scene of timed) {
      expect(scene.endMs - scene.startMs).toBeGreaterThanOrEqual(1);
    }
    expect(sumDurationMs(timed)).toBe(15_000);
  });

  it("falls back to an even split when every estimate is 0 (degenerate model output)", () => {
    const scenes = scenesOf([0, 0, 0, 0]);
    const timed = normalizeSceneTimings(scenes, 30_000);
    expect(sumDurationMs(timed)).toBe(30_000);
    // Roughly even: no scene should be starved because of the 0-estimate
    // degenerate case.
    for (const scene of timed) {
      expect(scene.endMs - scene.startMs).toBeGreaterThan(0);
    }
  });

  it("preserves scene order (does not reorder by weight)", () => {
    const scenes = scenesOf([9000, 1000, 5000]);
    const timed = normalizeSceneTimings(scenes, 30_000);
    expect(timed.map((s) => s.sceneIndex)).toEqual([0, 1, 2]);
  });

  it("gives a heavier-weighted scene a proportionally larger share", () => {
    const scenes = scenesOf([1000, 9000]); // 1:9 ratio
    const timed = normalizeSceneTimings(scenes, 30_000);
    const [first, second] = timed;
    expect(second!.endMs - second!.startMs).toBeGreaterThan(first!.endMs - first!.startMs);
  });

  it("throws for an empty scene list", () => {
    expect(() => normalizeSceneTimings([], 30_000)).toThrow();
  });

  it("throws for a non-positive target duration", () => {
    expect(() => normalizeSceneTimings(scenesOf([1000, 1000]), 0)).toThrow();
    expect(() => normalizeSceneTimings(scenesOf([1000, 1000]), -5000)).toThrow();
  });

  it("handles a custom (non-preset) duration exactly, e.g. 47500ms", () => {
    const scenes = scenesOf([1000, 2000, 3000, 4000, 5000, 6000, 7000]);
    const timed = normalizeSceneTimings(scenes, 47_500);
    expect(sumDurationMs(timed)).toBe(47_500);
  });
});
