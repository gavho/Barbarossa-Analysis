// Operational-design metrics (simultaneity, timing, tempo, phasing, depth) from the daily division locations.
// Not from the published Speed_km_day / Cumulative_Distance_km: that speed is one member division's leg, not the group's,
// and those lengths are in Web Mercator, about 1.7x too long at 54N.
import type { Feature, LineString } from "geojson";
import type { FC } from "@/data";
import { divKey, type Pt } from "./cluster";
import { addDays, daysBetween } from "./dates";
import { jenks } from "./naturalBreaks";

const R = 6371.0088, RAD = Math.PI / 180;
const fc = (features: Feature[]): FC => ({ type: "FeatureCollection", features: features.map((f, i) => ({ ...f, id: i })) });
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const centre = (v: number[][]): Pt => [mean(v.map((p) => p[0])), mean(v.map((p) => p[1]))];
/** Ground displacement in km, [east, north], between two lon/lat positions. */
export const step = (a: number[], b: number[]): Pt => [(b[0] - a[0]) * RAD * R * Math.cos(((a[1] + b[1]) / 2) * RAD), (b[1] - a[1]) * RAD * R];
const bearing = ([x, y]: Pt) => (Math.atan2(x, y) / RAD + 360) % 360;

export interface Member { cid: number; days: [date: string, at: Pt][] }
/** Each clustered division's position per observed day (strength-weighted when drawn in parts), in date order. */
export function members(points: FC): Member[] {
  const acc = new Map<string, { cid: number; days: Map<string, Pt[]>; w: Map<string, number[]> }>();
  for (const f of points.features) {
    const p = f.properties ?? {};
    if (p.DV_ClusterID == null || f.geometry?.type !== "Point") continue;
    const k = divKey(p), d = String(p.Date).slice(0, 10);
    const m = acc.get(k) ?? acc.set(k, { cid: Number(p.DV_ClusterID), days: new Map(), w: new Map() }).get(k)!;
    if (!m.days.has(d)) { m.days.set(d, []); m.w.set(d, []); }
    m.days.get(d)!.push(f.geometry.coordinates as Pt);
    m.w.get(d)!.push(Number(p.Frac_Unit) || 1);
  }
  return [...acc.values()].map(({ cid, days, w }) => ({ cid, days: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([d, at]) => {
    const ws = w.get(d)!, W = ws.reduce((a, b) => a + b, 0);
    return [d, [0, 1].map((i) => at.reduce((s, q, j) => s + q[i] * ws[j], 0) / W) as Pt];
  }) }));
}

/** Group ids north to south, by where their divisions started. */
function northToSouth(ms: Member[]): number[] {
  const lat = (c: number) => mean(ms.filter((m) => m.cid === c).map((m) => m.days[0][1][1]));
  return [...new Set(ms.map((m) => m.cid))].sort((a, b) => lat(b) - lat(a));
}
const last = (m: Member) => m.days[m.days.length - 1][1];
const line = (coordinates: Pt[], properties: Record<string, unknown>): Feature => ({ type: "Feature", properties, geometry: { type: "LineString", coordinates } });
const net = (ms: Member[]): Pt => centre(ms.map((m) => step(m.days[0][1], last(m))));
const on = (m: Member, date: string) => m.days.find(([d]) => d === date)?.[1];
/** A group has a position on a day only when at least half its divisions were drawn. Every metric uses this one rule. */
const placed = (drawn: number, of: number) => of > 0 && drawn * 2 >= of;
/** Every `every` days from the start, plus the last day, so the period always closes. */
export function isoDates(start: string, end: string, every: number): string[] {
  const out: string[] = [];
  for (let d = start; d < end; d = addDays(d, every)) out.push(d);
  return [...out, end];
}

// ---------------------------------------------------------------- simultaneity
export interface IsoCell { seen: number; km: number; at: Pt }
export interface IsoRow { date: string; cells: Record<number, IsoCell | null>; lead: number | null; trail: number | null; gap: number | null }
export interface Simultaneity { axis: number; groups: { cid: number; divisions: number; heading: number }[]; rows: IsoRow[]; lines: FC; dots: FC; paths: FC }

/** Lines of equal time: where the groups stood every `every` days. Nothing is interpolated, so the line breaks where a
 * group is missing. */
export function simultaneity(points: FC, start: string, end: string, every: number): Simultaneity {
  const ms = members(points), ids = northToSouth(ms);
  const by = new Map(ids.map((c) => [c, ms.filter((m) => m.cid === c)]));
  const all: Pt = ms.length ? net(ms) : [1, 0], L = Math.hypot(...all) || 1, u = [all[0] / L, all[1] / L];
  const rows: IsoRow[] = [];
  for (const date of isoDates(start, end, every)) {
    const cells: IsoRow["cells"] = {};
    for (const c of ids) {
      const seen = by.get(c)!.flatMap((m) => { const at = on(m, date); return at ? [{ from: m.days[0][1], at }] : []; });
      cells[c] = !placed(seen.length, by.get(c)!.length) ? null
        : { seen: seen.length, at: centre(seen.map((s) => s.at)), km: mean(seen.map((s) => { const v = step(s.from, s.at); return v[0] * u[0] + v[1] * u[1]; })) };
    }
    const order = ids.filter((c) => cells[c]).sort((a, b) => cells[b]!.km - cells[a]!.km), far = order.length > 1 && date > start;
    const lead = far ? order[0] : null, trail = far ? order[order.length - 1] : null;
    rows.push({ date, cells, lead, trail, gap: far ? cells[lead!]!.km - cells[trail!]!.km : null });
  }
  const lines = rows.flatMap((r) => {
    const runs: Pt[][] = [[]];
    for (const c of ids) r.cells[c] ? runs[runs.length - 1].push(r.cells[c]!.at) : runs.push([]);
    return runs.filter((x) => x.length > 1).map((x) => line(x, { date: r.date, label: label(r.date), gap_km: r.gap === null ? null : Math.round(r.gap),
      progress: daysBetween(start, r.date) / daysBetween(start, end), partial: ids.some((c) => !r.cells[c]) }));
  });
  const dots = rows.flatMap((r) => ids.filter((c) => r.cells[c]).map((c): Feature => ({ type: "Feature", geometry: { type: "Point", coordinates: r.cells[c]!.at },
    properties: { Cluster_ID: c, line: ids.indexOf(c) + 1, date: r.date, km: Math.round(r.cells[c]!.km), divisions_seen: r.cells[c]!.seen, divisions: by.get(c)!.length } })));
  const paths = ids.map((c) => line(rows.flatMap((r) => (r.cells[c] ? [r.cells[c]!.at] : [])), { Cluster_ID: c }));
  return { axis: bearing(all), rows, groups: ids.map((c) => ({ cid: c, divisions: by.get(c)!.length, heading: bearing(net(by.get(c)!)) })),
    lines: fc(lines), dots: fc(dots), paths: fc(paths.filter((f) => (f.geometry as LineString).coordinates.length > 1)) };
}
const label = (d: string) => `${Number(d.slice(8))} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(d.slice(5, 7)) - 1]}`;

// ---------------------------------------------------------------- flow between groups
/** Divisions per group on one date; `null` = not on the map, or its group could not be placed. */
export interface FlowColumn { date: string; counts: [cid: number | null, n: number][]; switched: number; compared: number }
export interface GroupFlow { groups: number[]; columns: FlowColumn[]; links: { col: number; from: number | null; to: number | null; n: number }[]; moved: number; divisions: number }

/** How divisions changed groups between the lines of equal time. On every date, the first included, each drawn division
 * counts with the group whose position (the dots of `simultaneity`) it stands nearest to. The positions always come from
 * the published members, not from re-clustering each date: re-clustered centres drift when whole groups are missing and
 * report switches that never happened. `moved` = divisions already nearer another group than their own on day one. */
export function groupFlow(points: FC, start: string, end: string, every: number): GroupFlow {
  const ms = members(points), { groups: gs, rows } = simultaneity(points, start, end, every), groups = gs.map((g) => g.cid);
  let known = ms.map((m) => m.cid), prev: (number | null)[] = [], moved = 0;
  const columns: FlowColumn[] = [], links: GroupFlow["links"] = [];
  rows.forEach(({ date, cells }, col) => {
    const here = groups.filter((c) => cells[c]);
    const now = ms.map((m): number | null => {
      const at = on(m, date), far = (c: number) => Math.hypot(...step(cells[c]!.at, at!));
      return at && cells[m.cid] ? here.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
    });
    const switched = now.filter((c, i) => c !== null && c !== known[i]).length;
    if (!col) moved = switched;
    columns.push({ date, switched: col ? switched : 0, compared: now.filter((c) => c !== null).length,
      counts: [...groups, null].map((c): [number | null, number] => [c, now.filter((x) => x === c).length]).filter(([, n]) => n > 0) });
    if (col) for (const from of [...groups, null]) for (const to of [...groups, null]) {
      const n = now.filter((c, i) => c === to && prev[i] === from).length;
      if (n) links.push({ col: col - 1, from, to, n });
    }
    known = known.map((k, i) => now[i] ?? k);
    prev = now;
  });
  return { groups, columns, links, moved, divisions: ms.length };
}

// ---------------------------------------------------------------- timing
const POSTURES = ["Attack", "Move", "Defend", "Reserve"] as const;
export type PostureShare = Record<(typeof POSTURES)[number], number>;
/** `front` / `within`: standard distance in km of the fixed set, about its own centre / about each group's centre.
 * Null on a day when some group could not be placed. `shares` are of the divisions drawn that day. */
export interface TimingDay { date: string; drawn: number; raw: number; front: number | null; within: number | null; shares: PostureShare }
/** `rings`: on each full day, a circle round the fixed set's centre with the day's spread as radius; `centres` their centres. */
export interface Timing { days: TimingDay[]; fixed: number; divisions: number; tightest: string | null; tightestWithin: string | null; attackPeak: string | null; rings: FC; centres: FC }

/** Root mean square distance from the mean centre, km (the "standard distance" of spatial statistics). */
export function dispersion(at: Pt[]): number {
  const c = centre(at);
  return Math.sqrt(mean(at.map((p) => { const [x, y] = step(c, p); return x * x + y * y; })));
}

/** Days on which every group could be placed: the only ones that compare like with like. */
const fullDays = (ms: Member[], dates: string[]) => dates.filter((d) => [...new Set(ms.map((m) => m.cid))]
  .every((c) => { const own = ms.filter((m) => m.cid === c); return placed(own.filter((m) => on(m, d)).length, own.length); }));

/** When the divisions stood closest together. The number of divisions on the maps varies from day to day, which alone
 * changes the spread, so the answer comes from one fixed set: the divisions drawn on every full day. */
export function timing(points: FC, start: string, end: string): Timing {
  const ms = members(points), dates = isoDates(start, end, 1), full = fullDays(ms, dates);
  const fixed = full.length ? ms.filter((m) => full.every((d) => on(m, d))) : [];
  const groups = [...new Set(fixed.map((m) => m.cid))].map((c) => fixed.filter((m) => m.cid === c)).filter((g) => g.length > 1);
  const tally = new Map<string, Map<string, number>>();
  for (const f of points.features) {
    const p = f.properties ?? {}, d = String(p.Date).slice(0, 10);
    if (p.Posture) { const t = tally.get(d) ?? tally.set(d, new Map()).get(d)!; t.set(p.Posture, (t.get(p.Posture) ?? 0) + 1); }
  }
  const days = dates.map((date): TimingDay => {
    const pts = ms.map((m) => on(m, date)).filter((p): p is Pt => !!p);
    const t = tally.get(date), n = t ? [...t.values()].reduce((a, b) => a + b, 0) : 0, ok = full.includes(date) && fixed.length > 1;
    return { date, drawn: pts.length, raw: pts.length ? dispersion(pts) : 0, front: ok ? dispersion(fixed.map((m) => on(m, date)!)) : null,
      within: ok && groups.length ? mean(groups.map((g) => dispersion(g.map((m) => on(m, date)!)))) : null,
      shares: Object.fromEntries(POSTURES.map((k) => [k, n ? (t!.get(k) ?? 0) / n : 0])) as PostureShare };
  });
  const least = (k: "front" | "within") => days.reduce<TimingDay | null>((a, d) => (d[k] !== null && (!a || d[k]! < a[k]!) ? d : a), null)?.date ?? null;
  const peak = days.filter((d) => full.includes(d.date)).reduce<TimingDay | null>((a, d) => (!a || d.shares.Attack > a.shares.Attack ? d : a), null);
  const tightest = least("front"), drawn = days.filter((d) => d.front !== null);
  const props = (d: TimingDay) => ({ date: d.date, km: Math.round(d.front!), tightest: d.date === tightest ? 1 : 0, progress: daysBetween(start, d.date) / daysBetween(start, end),
    label: `${label(d.date)} · ${Math.round(d.front!)} km` });
  const middle = (d: TimingDay) => centre(fixed.map((m) => on(m, d.date)!));
  const rings = fc(drawn.map((d) => line(Array.from({ length: 73 }, (_, i) => travel(middle(d), i * 5, d.front!)), props(d))));
  const centres = fc(drawn.map((d): Feature => ({ type: "Feature", geometry: { type: "Point", coordinates: middle(d) }, properties: props(d) })));
  return { days, fixed: fixed.length, divisions: ms.length, tightest, tightestWithin: least("within"), attackPeak: peak?.date ?? null, rings, centres };
}

// ---------------------------------------------------------------- tempo
export const SPEED_CLASSES = ["slowest", "slower", "fast", "fastest"] as const;
export type SpeedClass = (typeof SPEED_CLASSES)[number];
/** `averaged`: that day's speed is mostly a mean over a gap of 3+ days without positions. */
export interface TempoDay { date: string; speed: number; cls: SpeedClass; averaged: boolean }
/** `fastPlus`: days in the fast or fastest class, the app's two greens ("green over everything else", 11 Dec). */
export interface TempoGroup { cid: number; divisions: number; days: TempoDay[]; fastest: number; fastPlus: number; share: number; avg: number; length: number; averaged: number }
/** `means`: mean speed of the group-days in each class, in SPEED_CLASSES order (NaN for an empty class). */
export interface Tempo { breaks: number[]; means: number[]; gvf: number; period: number; groups: TempoGroup[]; paths: FC }

/** Speed of a group on a day = the median over its divisions of straight-line km between the positions either side of that
 * day, per day, given only when at least half of them have one. The four classes are Jenks natural breaks over every group's days together. */
export function tempo(points: FC, dv: FC, start: string, end: string): Tempo {
  const ms = members(points), period = daysBetween(start, end);
  const raw = northToSouth(ms).map((cid) => {
    const own = ms.filter((m) => m.cid === cid), legs = new Map<string, { v: number; gap: number }[]>();
    for (const m of own) for (let i = 1; i < m.days.length; i++) {
      const [a, p] = m.days[i - 1], [b, q] = m.days[i], gap = daysBetween(a, b), v = Math.hypot(...step(p, q)) / gap;
      for (let n = 0; n < gap; n++) { const d = addDays(a, n); (legs.get(d) ?? legs.set(d, []).get(d)!).push({ v, gap }); }
    }
    const days = [...legs].filter(([d, l]) => d >= start && d < end && placed(l.length, own.length)).sort(([a], [b]) => a.localeCompare(b))
      .map(([date, l]) => ({ date, speed: median(l.map((x) => x.v)), averaged: median(l.map((x) => x.gap)) >= 3 }));
    return { cid, divisions: own.length, days };
  });
  const speeds = raw.flatMap((g) => g.days.map((d) => d.speed));
  const { breaks, gvf } = new Set(speeds).size >= 4 ? jenks(speeds, 4) : { breaks: [], gvf: 1 };
  const cls = (v: number) => SPEED_CLASSES[breaks.filter((b) => v > b).length];
  const segs = (cid: number) => dv.features.filter((f) => Number(f.properties?.Cluster_ID) === cid && f.geometry?.type === "LineString");
  const km = (f: Feature) => (f.geometry as LineString).coordinates.reduce((s, q, i, c) => (i ? s + Math.hypot(...step(c[i - 1], q)) : 0), 0);
  const groups = raw.map((g): TempoGroup => {
    const days = g.days.map((d) => ({ ...d, cls: cls(d.speed) })), fastest = days.filter((d) => d.cls === "fastest").length, fastPlus = days.filter((d) => d.cls === "fast" || d.cls === "fastest").length;
    return { ...g, days, fastest, fastPlus, share: fastest / period, avg: days.length ? mean(days.map((d) => d.speed)) : 0,
      length: segs(g.cid).reduce((s, f) => s + km(f), 0), averaged: days.filter((d) => d.averaged).length };
  });
  const paths = groups.flatMap((g) => segs(g.cid).flatMap((f) => {
    const d = g.days.find((x) => x.date === String(f.properties?.Date).slice(0, 10));
    return d ? [{ type: "Feature" as const, geometry: f.geometry, properties: { Cluster_ID: g.cid, date: d.date, km_day: Math.round(d.speed * 10) / 10, speed: d.cls, rank: SPEED_CLASSES.indexOf(d.cls), averaged: d.averaged } }] : [];
  }));
  const means = SPEED_CLASSES.map((c) => { const v = groups.flatMap((g) => g.days.filter((d) => d.cls === c).map((d) => d.speed)); return v.length ? mean(v) : NaN; });
  return { breaks, means, gvf, period, groups, paths: fc(paths) };
}

// ---------------------------------------------------------------- phasing (provisional)
/** `drawn`: mean divisions on the map a day; `averaged`: days whose speed is averaged over a gap of 3+ days. */
export interface Phase { start: string; end: string; days: number; shares: PostureShare; speed: number; drawn: number; averaged: number }
/** The least total squared distance to each run's own mean, splitting x into k runs of at least `shortest` rows:
 * optimal partitioning by dynamic programming over prefix sums. `cuts` are where runs 2..k begin. */
function bestSplit(x: number[][], k: number, shortest: number): { cost: number; cuts: number[] } {
  const n = x.length, d = x[0]?.length ?? 0;
  if (k * shortest > n) return { cost: Infinity, cuts: [] };
  const S = Array.from({ length: d }, (_, j) => x.reduce((a, r, i) => (a.push(a[i] + r[j]), a), [0]));
  const Q = Array.from({ length: d }, (_, j) => x.reduce((a, r, i) => (a.push(a[i] + r[j] ** 2), a), [0]));
  const cost = (a: number, b: number) => S.reduce((c, s, j) => c + Q[j][b] - Q[j][a] - (s[b] - s[a]) ** 2 / (b - a), 0);
  const D = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity)), from = D.map(() => new Array<number>(n + 1).fill(0));
  D[0][0] = 0;
  for (let p = 1; p <= k; p++) for (let i = p * shortest; i <= n; i++) for (let j = (p - 1) * shortest; j <= i - shortest; j++) {
    const c = D[p - 1][j] + cost(j, i);
    if (c < D[p][i]) { D[p][i] = c; from[p][i] = j; }
  }
  const cuts: number[] = [];
  for (let p = k, i = n; p > 1; p--) { i = from[p][i]; cuts.unshift(i); }
  return { cost: Math.max(0, D[k][n]), cuts };
}
/** Splits a series into k consecutive runs with the least squared distance to each run's own mean; returns where runs 2..k begin. */
export const splitSeries = (x: number[][], k: number, shortest = 2): number[] => bestSplit(x, k, shortest).cuts;
/** Lets the data choose how many runs (1..maxK): each column is scaled by a robust estimate of its day-to-day noise, then the
 * k with the least cost + k (columns + 1) ln n wins, a BIC penalty, as in ruptures' penalized search. k = 1: no clear change. */
export function chooseSplit(x: number[][], maxK = 5, shortest = 2): number[] {
  const n = x.length, d = x[0]?.length ?? 0;
  if (n < 2 * shortest) return [];
  const z = Array.from({ length: d }, (_, j) => {
    const col = x.map((r) => r[j]), noise = median(col.slice(1).map((v, i) => Math.abs(v - col[i]))) / (0.6745 * Math.SQRT2);
    const sd = noise > 0 ? noise : (Math.max(...col) - Math.min(...col)) * 1e-3 || 1; // shortcut: a noiseless column counts any step as real
    return col.map((v) => v / sd);
  });
  const rows = x.map((_, i) => z.map((c) => c[i])), pen = (d + 1) * Math.log(n);
  let best = { score: Infinity, cuts: [] as number[] };
  for (let k = 1; k <= maxK; k++) { const r = bestSplit(rows, k, shortest), score = r.cost + k * pen; if (score < best.score) best = { score, cuts: r.cuts }; }
  return best.cuts;
}
/** One row per day for the front as a whole, so no group has to be on the map: posture shares of the divisions drawn, and the
 * median km/day of the divisions moving that day (at least 10 of them, or the day is left out). */
function frontSeries(points: FC, start: string, end: string) {
  const ms = members(points), legs = new Map<string, { v: number; gap: number }[]>();
  for (const m of ms) for (let i = 1; i < m.days.length; i++) {
    const [a, p] = m.days[i - 1], [b, q] = m.days[i], gap = daysBetween(a, b), v = Math.hypot(...step(p, q)) / gap;
    for (let n = 0; n < gap; n++) { const d = addDays(a, n); (legs.get(d) ?? legs.set(d, []).get(d)!).push({ v, gap }); }
  }
  return timing(points, start, end).days.flatMap((d) => {
    const l = legs.get(d.date) ?? [];
    return l.length >= 10 && d.date < end ? [{ date: d.date, shares: d.shares, drawn: d.drawn, speed: median(l.map((x) => x.v)), averaged: median(l.map((x) => x.gap)) >= 3 }] : [];
  });
}
/** Candidate phases: every usable day split where posture shares and speed change most, the number of phases chosen by the data.
 * Empty when fewer than 6 days are usable. */
export function phasing(points: FC, _dv: FC, start: string, end: string): Phase[] {
  const rows = frontSeries(points, start, end);
  if (rows.length < 6) return [];
  const cuts = chooseSplit(rows.map((r) => [...POSTURES.map((p) => r.shares[p]), r.speed]), 5, rows.length > 20 ? 3 : 2);
  return [0, ...cuts].map((a, i): Phase => {
    const part = rows.slice(a, cuts[i] ?? rows.length);
    return { start: part[0].date, end: part[part.length - 1].date, days: part.length, speed: mean(part.map((r) => r.speed)),
      drawn: mean(part.map((r) => r.drawn)), averaged: part.filter((r) => r.averaged).length,
      shares: Object.fromEntries(POSTURES.map((p) => [p, mean(part.map((r) => r.shares[p]))])) as PostureShare };
  });
}

/** The candidate phases on the map: each dated segment of the group paths tagged with its phase (0 = outside every phase,
 * a day not used), and at each later phase's first day a line joining the positions of the groups placed that day, north to south. */
export function phasingMap(points: FC, dv: FC, start: string, end: string): { paths: FC; lines: FC } {
  const phases = phasing(points, dv, start, end), ms = members(points), ids = northToSouth(ms);
  const phaseOf = (d: string) => phases.findIndex((p) => d >= p.start && d <= p.end) + 1;
  const paths = tempo(points, dv, start, end).paths.features.map((f) => ({ ...f, properties: { ...f.properties, phase: phaseOf(String(f.properties?.date)) } }));
  const at = (d: string) => ids.flatMap((c) => { const own = ms.filter((m) => m.cid === c), p = own.flatMap((m) => { const x = on(m, d); return x ? [x] : []; });
    return placed(p.length, own.length) ? [centre(p)] : []; });
  const lines = phases.slice(1).map((p, i) => line(at(p.start), { date: p.start, phase: i + 2, label: `Phase ${i + 2} from ${label(p.start)}` }));
  return { paths: fc(paths), lines: fc(lines.filter((l) => (l.geometry as LineString).coordinates.length > 1)) };
}

// ---------------------------------------------------------------- depth
export interface DepthGroup { cid: number; heading: number; avg: number; net: number; kmAvg: number; kmNet: number; drawnLast: number; divisions: number }
export interface Depth { until: string; days: number; groups: DepthGroup[]; paths: FC; lines: FC; dots: FC }
/** The point `km` from `a` on a compass bearing; the inverse of `step`. */
export function travel(a: Pt, deg: number, km: number): Pt {
  const lat = a[1] + (km * Math.cos(deg * RAD)) / (R * RAD);
  return [a[0] + (km * Math.sin(deg * RAD)) / (R * RAD * Math.cos(((a[1] + lat) / 2) * RAD)), lat];
}
/** Where each group would stand on `until` had it kept its bearing: at its average speed (every turn counted, so an upper
 * figure) and at its net advance per day (the ground it really gained, a lower one). Lines join equal dates at average speed. */
export function depth(points: FC, dv: FC, start: string, end: string, every: number, until: string): Depth {
  const ms = members(points), t = tempo(points, dv, start, end), days = daysBetween(end, until), dates = isoDates(end, until, every).slice(1);
  const rows = northToSouth(ms).map((cid) => {
    const own = ms.filter((m) => m.cid === cid), n = net(own), heading = bearing(n), perDay = Math.hypot(...n) / daysBetween(start, end);
    const avg = t.groups.find((g) => g.cid === cid)!.avg;
    return { from: centre(own.map(last)), g: { cid, heading, avg, net: perDay, kmAvg: avg * days, kmNet: perDay * days,
      drawnLast: own.filter((m) => on(m, end)).length, divisions: own.length } };
  });
  const spot = (r: (typeof rows)[number], date: string) => travel(r.from, r.g.heading, r.g.avg * daysBetween(end, date));
  return { until, days, groups: rows.map((r) => r.g),
    paths: fc(rows.flatMap(({ from, g }) => { const low = travel(from, g.heading, g.kmNet);
      return [line([from, low], { Cluster_ID: g.cid, basis: "net advance", km: Math.round(g.kmNet) }), line([low, travel(from, g.heading, g.kmAvg)], { Cluster_ID: g.cid, basis: "average speed", km: Math.round(g.kmAvg) })]; })),
    lines: fc(dates.map((d) => line(rows.map((r) => spot(r, d)), { date: d, label: d === until ? label(d) : "" }))),
    dots: fc(rows.flatMap(({ from, g }, i) => ([["net advance", g.kmNet], ["average speed", g.kmAvg]] as const).map(([basis, km]): Feature => ({ type: "Feature",
      geometry: { type: "Point", coordinates: travel(from, g.heading, km) }, properties: { Cluster_ID: g.cid, line: i + 1, date: until, basis, km: Math.round(km) } })))) };
}
