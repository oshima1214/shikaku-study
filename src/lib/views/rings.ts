export type Ring = { value: number; goal: number; ratio: number }; // ratio は 0〜1 に収める

const STREAK_GOAL = 7;

function ratioOf(value: number, goal: number): number {
  if (!(goal > 0) || !(value > 0)) return 0;
  return Math.min(1, value / goal);
}

export function buildRings(input: {
  weekMinutes: number;
  goalMinutes: number;
  streakDays: number;
  planDone: number;
  planTotal: number;
}): { study: Ring; streak: Ring; plan: Ring } {
  return {
    study: { value: input.weekMinutes, goal: input.goalMinutes, ratio: ratioOf(input.weekMinutes, input.goalMinutes) },
    streak: { value: input.streakDays, goal: STREAK_GOAL, ratio: ratioOf(input.streakDays, STREAK_GOAL) },
    plan: { value: input.planDone, goal: input.planTotal, ratio: ratioOf(input.planDone, input.planTotal) },
  };
}

/** stroke-dashoffset の値（ratio=1 で 0、ratio=0 で円周そのまま） */
export function ringOffset(circumference: number, ratio: number): number {
  return circumference * (1 - ratio);
}
