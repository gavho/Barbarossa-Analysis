import type { FC } from "@/data";
import { timeWindow, type RegionId } from "@/config/regions";
import { depth, groupFlow, phasing, simultaneity, tempo, timing } from "@/lib/opdesign";
import { regionOf } from "./clusters";
import type { State } from "./store";

type In = Pick<State, "data" | "clusters" | "lineEdits">;
// Keyed by the region's points, which change with the cluster settings, so the panel and the map share one result.
const memo = new WeakMap<FC, Map<string, unknown>>();
function once<T>(points: FC, key: string, make: () => T): T {
  const m = memo.get(points) ?? memo.set(points, new Map()).get(points)!;
  if (!m.has(key)) m.set(key, make());
  return m.get(key) as T;
}

type Iso = In & Pick<State, "isoDays">;
/** Days between lines: chosen for Typhoon's 16 days; two weeks for Smolensk's two months (meeting of 11 December). */
export const everyOf = (s: Pick<State, "isoDays">, region: RegionId) => (region === "smolensk" ? 14 : s.isoDays);
/** Depth asks where the groups would have stood on this day. */
const UNTIL = "1941-12-05";

const at = (s: In, region: RegionId) => ({ ...regionOf(s, region), ...timeWindow(region) });
export function simultaneityOf(s: Iso, region: RegionId) {
  const { points, start, end } = at(s, region), n = everyOf(s, region);
  return once(points, `iso${n}`, () => simultaneity(points, start, end, n));
}
export function flowOf(s: Iso, region: RegionId) {
  const { points, start, end } = at(s, region), n = everyOf(s, region);
  return once(points, `flow${n}`, () => groupFlow(points, start, end, n));
}
export function tempoOf(s: In, region: RegionId) {
  const { points, dv, start, end } = at(s, region);
  return once(points, "tempo", () => tempo(points, dv, start, end));
}
export function timingOf(s: In, region: RegionId) {
  const { points, start, end } = at(s, region);
  return once(points, "timing", () => timing(points, start, end));
}
export function phasingOf(s: In, region: RegionId) {
  const { points, dv, start, end } = at(s, region);
  return once(points, "phasing", () => phasing(points, dv, start, end));
}
export function depthOf(s: Iso, region: RegionId) {
  const { points, dv, start, end } = at(s, region), n = everyOf(s, region);
  return once(points, `depth${n}`, () => depth(points, dv, start, end, n, UNTIL));
}
