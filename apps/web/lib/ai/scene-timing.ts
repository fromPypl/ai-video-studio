import type { StoryboardScene } from "@ai-video-studio/schemas";

export type TimedScene = {
  sceneIndex: number;
  startMs: number;
  endMs: number;
};

// LLMs are unreliable at making many numbers sum to an exact target — an
// 8-scene storyboard summing to exactly 30000ms is not something to trust
// to the model's arithmetic. This deterministically rescales the model's
// *proportional* duration estimates so the total always equals
// targetDurationMs exactly (AT-05: "scene時間の合計が30000msになる" for
// 15s/30s/60s and any other target), using the largest-remainder method
// (Hamilton's apportionment) to distribute the unavoidable rounding
// remainder as evenly as possible rather than dumping it all on one scene.
//
// Every scene keeps at least 1ms — CLAUDE.md 3.3: "フック、主張、CTAは
// 原則として削除しない". A scene normalized down to 0ms would be an
// effective removal; this makes that structurally impossible, not just
// discouraged by prompting.
export function normalizeSceneTimings(
  scenes: Pick<StoryboardScene, "sceneIndex" | "estimatedDurationMs">[],
  targetDurationMs: number,
): TimedScene[] {
  if (scenes.length === 0) {
    throw new Error("normalizeSceneTimings requires at least one scene");
  }
  if (!Number.isInteger(targetDurationMs) || targetDurationMs <= 0) {
    throw new Error("targetDurationMs must be a positive integer");
  }

  const weights = scenes.map((s) => Math.max(0, s.estimatedDurationMs));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  // Degenerate case: the model gave every scene a 0/negative estimate.
  // Fall back to an even split rather than dividing by zero.
  const effectiveWeights = totalWeight > 0 ? weights : scenes.map(() => 1);
  const effectiveTotal = totalWeight > 0 ? totalWeight : scenes.length;

  const exact = effectiveWeights.map((w) => (w / effectiveTotal) * targetDurationMs);
  const base = exact.map(Math.floor);
  const remainders = exact.map((v, i) => ({ index: i, remainder: v - base[i]! }));

  let deficit = targetDurationMs - base.reduce((a, b) => a + b, 0);

  // Largest-remainder-first gets the +1ms bumps needed to close the gap
  // between the floor()'d shares and the exact target.
  remainders.sort((a, b) => b.remainder - a.remainder);
  const durations = [...base];
  for (let i = 0; i < remainders.length && deficit > 0; i++) {
    durations[remainders[i]!.index]! += 1;
    deficit -= 1;
  }

  // Safety net: if the target is so short relative to the scene count that
  // a scene would round to 0ms, lift it to 1ms and claw the millisecond
  // back from whichever scene currently has the most slack. With targets
  // in the 15s-5min range and realistic scene counts this shouldn't
  // trigger, but it keeps the "never 0ms" guarantee unconditional.
  for (let i = 0; i < durations.length; i++) {
    if (durations[i]! < 1) {
      const donorIndex = durations.indexOf(Math.max(...durations));
      durations[donorIndex]! -= 1;
      durations[i] = 1;
    }
  }

  let cursor = 0;
  const timed: TimedScene[] = scenes.map((scene, i) => {
    const startMs = cursor;
    const endMs = cursor + durations[i]!;
    cursor = endMs;
    return { sceneIndex: scene.sceneIndex, startMs, endMs };
  });

  return timed;
}

export function sumDurationMs(timed: TimedScene[]): number {
  if (timed.length === 0) return 0;
  return timed[timed.length - 1]!.endMs - timed[0]!.startMs;
}
