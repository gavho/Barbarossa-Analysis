import { describe, expect, it } from "vitest";
import type { Feature, LineString, Point as GeoPoint } from "geojson";
import { EMBEDDED, type FC } from "@/data";
import { depth, dispersion, groupFlow, isoDates, phasing, phasingMap, simultaneity, splitSeries, step, tempo, timing, travel } from "./opdesign";

const E1 = 1 / (111.195 * Math.cos(54 * Math.PI / 180)); // degrees of longitude per km at 54N
const at = (n: number, cid: number | null, day: number, km: number, lat = 54): Feature => ({ type: "Feature", geometry: { type: "Point", coordinates: [30 + km * E1, lat] },
  properties: { Nation: "Wehrmacht", Branch_Type: "Infantry", Num_Name: n, DV_ClusterID: cid, Frac_Unit: 1, Date: `1941-10-0${day}` } });
const fc = (features: Feature[]): FC => ({ type: "FeatureCollection", features });
const NONE = fc([]);

describe("operational design", () => {
  it("measures ground km, not Web Mercator km", () => {
    expect(Math.hypot(...step([30, 54], [30 + 100 * E1, 54]))).toBeCloseTo(100, 1);
  });

  it("finds the leading and trailing group on each line, north to south", () => {
    const s = simultaneity(fc([at(1, 7, 1, 0, 54.02), at(1, 7, 4, 60, 54.02), at(2, 3, 1, 0), at(2, 3, 4, 20)]), "1941-10-01", "1941-10-05", 3);
    expect(s.groups.map((g) => g.cid)).toEqual([7, 3]);
    expect(s.axis).toBeCloseTo(90, 0);
    expect(s.rows.map((r) => r.date)).toEqual(["1941-10-01", "1941-10-04", "1941-10-05"]); // the last day always closes the period
    expect([s.rows[1].lead, s.rows[1].trail]).toEqual([7, 3]);
    expect(s.rows[1].gap!).toBeCloseTo(40, 0);
    expect(s.lines.features[0].properties).toMatchObject({ progress: 0, partial: false });
    const typhoon = simultaneity(EMBEDDED.regions.typhoon.points, "1941-09-28", "1941-10-13", 4).lines.features;
    expect(typhoon.filter((f) => f.properties!.partial).map((f) => f.properties!.date)).toEqual(["1941-10-10"]); // the only dashed line
    expect(typhoon[typhoon.length - 1].properties!.progress).toBe(1);
  });

  it("breaks the line at a group with under half its divisions seen, and invents no position", () => {
    const pts = [1, 2, 3].flatMap((c) => [at(c, c, 1, 0, 55 - c / 10), ...(c === 2 ? [at(c, c, 3, 9, 54.8)] : [at(c, c, 2, 5, 55 - c / 10)])]);
    const s = simultaneity(fc(pts), "1941-10-01", "1941-10-02", 1);
    expect(s.rows[1].cells[2]).toBeNull();
    expect(s.lines.features.filter((f) => f.properties!.date === "1941-10-02")).toHaveLength(0);
    expect(s.dots.features.filter((f) => f.properties!.date === "1941-10-02")).toHaveLength(2);
  });

  it("uses the median division and flags speeds averaged over a gap", () => {
    const t = tempo(fc([at(1, 0, 1, 0), at(1, 0, 2, 10), at(2, 0, 1, 0), at(2, 0, 2, 12), at(3, 0, 1, 0), at(3, 0, 2, 500), // one stray position
      at(4, 1, 1, 0), at(4, 1, 5, 40), at(9, null, 1, 0), at(9, null, 2, 90)]), NONE, "1941-10-01", "1941-10-05");
    const g = (c: number) => t.groups.find((x) => x.cid === c)!;
    expect(g(0).days[0].speed).toBeCloseTo(12, 1);
    expect(g(1).days.map((d) => Math.round(d.speed))).toEqual([10, 10, 10, 10]);
    expect(g(1).averaged).toBe(4);
    expect(t.groups).toHaveLength(2);
    const thin = tempo(fc([at(1, 0, 1, 0), at(1, 0, 2, 10), at(2, 0, 1, 0), at(3, 0, 1, 0)]), NONE, "1941-10-01", "1941-10-05"); // 1 of 3 has a speed
    expect(thin.groups[0].days).toHaveLength(0);
  });

  it("gives Typhoon four ordered speed classes and every clustered division once", () => {
    const r = EMBEDDED.regions.typhoon, t = tempo(r.points, r.dv, "1941-09-28", "1941-10-13");
    expect(t.breaks).toHaveLength(3);
    const top = (c: string) => Math.max(...t.groups.flatMap((g) => g.days.filter((d) => d.cls === c).map((d) => d.speed)));
    expect(top("slowest")).toBeLessThan(top("slower"));
    expect(top("slower")).toBeLessThan(top("fast"));
    expect(top("fast")).toBeLessThan(top("fastest"));
    expect(t.means[0]).toBeLessThan(t.breaks[0]);
    t.means.slice(1, 3).forEach((m, i) => { expect(m).toBeGreaterThan(t.breaks[i]); expect(m).toBeLessThan(t.breaks[i + 1]); });
    expect(t.means[3]).toBeGreaterThan(t.breaks[2]);
    for (const g of t.groups) { expect(g.fastPlus).toBeGreaterThanOrEqual(g.fastest); expect(g.fastPlus).toBeLessThanOrEqual(g.days.length); }
    expect(t.groups.reduce((a, g) => a + g.divisions, 0)).toBe(83);
    const rows = simultaneity(r.points, "1941-09-28", "1941-10-13", 3).rows;
    expect(rows.map((x) => x.date)).toEqual(["1941-09-28", "1941-10-01", "1941-10-04", "1941-10-07", "1941-10-10", "1941-10-13"]);
    expect(rows[3].gap!).toBeCloseTo(80, 0); // 7 October: the southern groups furthest ahead
  });

  it("draws lines every 4 days for Typhoon and every 14 for Smolensk, plus the last day", () => {
    expect(isoDates("1941-09-28", "1941-10-13", 4).map((d) => d.slice(5))).toEqual(["09-28", "10-02", "10-06", "10-10", "10-13"]);
    expect(isoDates("1941-07-10", "1941-09-10", 14).map((d) => d.slice(5))).toEqual(["07-10", "07-24", "08-07", "08-21", "09-04", "09-10"]);
  });

  it("counts every division once on every date of the flow chart, and a map gap is not a switch", () => {
    for (const [id, start, end, every] of [["typhoon", "1941-09-28", "1941-10-13", 4], ["smolensk", "1941-07-10", "1941-09-10", 14]] as const) {
      const f = groupFlow(EMBEDDED.regions[id].points, start, end, every);
      for (const c of f.columns) expect(c.counts.reduce((a, [, n]) => a + n, 0)).toBe(f.divisions);
      f.columns.slice(1).forEach((_, i) => expect(f.links.filter((l) => l.col === i).reduce((a, l) => a + l.n, 0)).toBe(f.divisions));
    }
    const f = groupFlow(fc([at(1, 0, 1, 0), at(1, 0, 3, 9), at(2, 1, 1, 0, 53), at(2, 1, 2, 4, 53), at(2, 1, 3, 9, 53)]), "1941-10-01", "1941-10-03", 1);
    expect(f.columns.map((c) => c.switched)).toEqual([0, 0, 0]);
    expect(f.columns[1].counts).toEqual([[1, 1], [null, 1]]);
  });

  it("names the tightest day from a fixed set, never a day with part of the front missing", () => {
    expect(dispersion([[30, 54], [30 + 100 * E1, 54]])).toBeCloseTo(50, 1);
    const t = timing(EMBEDDED.regions.typhoon.points, "1941-09-28", "1941-10-13"), day = t.days.find((d) => d.date === "1941-10-09")!;
    expect(day.raw).toBeLessThan(60); // looks tightest, only because the south is missing
    expect(day.front).toBeNull();
    expect([t.tightest, t.tightestWithin, t.attackPeak, t.fixed]).toEqual(["1941-10-07", "1941-10-02", "1941-10-06", 65]);
    for (const d of t.days) expect(Object.values(d.shares).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    // one ring per comparable day, its radius the day's spread, and only the tightest day flagged
    expect(t.rings.features).toHaveLength(t.days.filter((d) => d.front !== null).length);
    expect(t.rings.features.filter((f) => f.properties?.tightest).map((f) => f.properties?.date)).toEqual(["1941-10-07"]);
    const ring = t.rings.features[0], c = t.centres.features[0].geometry as GeoPoint, edge = (ring.geometry as LineString).coordinates[10];
    const [x, y] = step(c.coordinates as [number, number], edge as [number, number]);
    expect(Math.hypot(x, y)).toBeCloseTo(ring.properties?.km, -1);
  });

  it("projects the stated distance on the stated bearing", () => {
    const [x, y] = step([35, 54], travel([35, 54], 60, 600));
    expect(Math.hypot(x, y)).toBeCloseTo(600, 0);
    expect(Math.atan2(x, y) * 180 / Math.PI).toBeCloseTo(60, 1);
    const r = EMBEDDED.regions.typhoon, d = depth(r.points, r.dv, "1941-09-28", "1941-10-13", 4, "1941-12-05");
    expect(d.days).toBe(53);
    for (const g of d.groups) { expect(g.kmAvg).toBeCloseTo(g.avg * 53, 5); expect(g.kmNet).toBeLessThan(g.kmAvg); }
  });

  it("splits a series where it changes", () => {
    expect(splitSeries([[0], [0], [0], [5], [5], [9], [9], [9]], 3)).toEqual([3, 5]);
    const r = EMBEDDED.regions.typhoon;
    expect(phasing(r.points, r.dv, "1941-09-28", "1941-10-13")).toHaveLength(3);
    const m = phasingMap(r.points, r.dv, "1941-09-28", "1941-10-13");
    expect(new Set(m.paths.features.map((f) => f.properties?.phase))).toEqual(new Set([0, 1, 2, 3]));
    expect(m.lines.features.map((f) => f.properties?.date)).toEqual(["1941-09-30", "1941-10-02"]);
    for (const l of m.lines.features) for (const p of (l.geometry as LineString).coordinates) expect(p.every(Number.isFinite)).toBe(true);
  });
});
