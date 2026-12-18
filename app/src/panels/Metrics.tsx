import { useEffect } from "react";
import { Eye, EyeOff, Printer } from "lucide-react";
import type { ReactNode } from "react";
import type { Point } from "geojson";
import { hasMetrics, METRIC_MAP, POSTURE_COLORS, SHOWN_METRICS, SPEED_CLASS_COLORS, type Metric } from "@/config/presets";
import { pageBounds, timeWindow, type RegionId } from "@/config/regions";
import { daysBetween, fmtShort } from "@/lib/dates";
import { isoDates, SPEED_CLASSES, type PostureShare } from "@/lib/opdesign";
import { cn } from "@/lib/utils";
import { rampAt } from "@/map/expressions";
import { mapRef } from "@/map/MapView";
import { sourceData } from "@/map/syncLayers";
import { depthOf, everyOf, flowOf, phasingOf, simultaneityOf, tempoOf, timingOf } from "@/state/metrics";
import { drawnStyle, set, setPaper, showDefaults, showOnly, styleOf, useStore, type State } from "@/state/store";
import { Help } from "@/ui/Help";
import { Segmented } from "@/ui/Segmented";
import { Flow, type FlowNode } from "./Flow";
import { color, Swatch } from "./Phases";
import { compass } from "./Vectors";

/** Paper style: one grey ramp each, darker = faster / more aggressive, as in figures/make_posture_charts.py. */
const GREY_SPEED: Record<string, string> = { slowest: "#d4d4d4", slower: "#9a9a9a", fast: "#555555", fastest: "#000000" };
const GREY_POSTURE: Record<string, string> = { Attack: "#000000", Move: "#555555", Defend: "#9a9a9a", Reserve: "#d4d4d4" };
const speedColors = (s: State) => (s.paper !== null ? GREY_SPEED : SPEED_CLASS_COLORS);
const postureColors = (s: State) => (s.paper !== null ? GREY_POSTURE : POSTURE_COLORS);
/** Lines 1–5 north to south (Dr. Matei's numbering, 17 Dec), from the groups' north-to-south order. */
const linesOf = (s: State, region: RegionId) => { const m = new Map(tempoOf(s, region).groups.map((g, i) => [g.cid, i + 1])); return (cid: number) => m.get(cid) ?? cid; };
const VIEWS: Record<Metric, (p: { s: State; region: RegionId }) => ReactNode> = { simultaneity: Simultaneity, timing: Timing, tempo: Tempo, phasing: Phasing, depth: Depth };

/** The tests of the operation (Ch. 9), one at a time, each owning the map. */
export function Metrics() {
  const s = useStore();
  if (s.page === "home" || !hasMetrics(s.page)) return null;
  const layers = METRIC_MAP[s.metric], visible = layers.length > 0 && styleOf(s, layers[0]).visible, View = VIEWS[s.metric];
  const region = s.page, items = SHOWN_METRICS(region).map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
  /** The test's layers alone on the map, zoomed to what they draw. */
  const show = (metric: Metric) => {
    const ids = METRIC_MAP[metric];
    if (!ids.length) return showDefaults();
    showOnly(ids);
    const p = ids.flatMap((id) => sourceData(s, id)?.features ?? []).flatMap((f) => (f.geometry.type === "LineString" ? f.geometry.coordinates : []));
    if (!p.length) return;
    const xs = p.map((c) => c[0]), ys = p.map((c) => c[1]);
    mapRef?.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 70, duration: 800 });
  };
  const hide = () => { showDefaults(); mapRef?.fitBounds(pageBounds(region), { padding: 30, duration: 800 }); };
  const open = (metric: Metric) => { set({ metric }); show(metric); };
  const button = (on: boolean) => cn("flex items-center gap-1 rounded-[var(--radius)] border px-2 py-1 text-[12px]", on ? "border-primary bg-primary/15" : "border-border hover:bg-muted");
  return (
    <div className="flex flex-col gap-2.5">
      <Segmented<Metric> size="sm" value={s.metric} onChange={open} items={items} className="flex-wrap" />
      <div className="flex items-center gap-1.5">
        {layers.length > 0 && <button onClick={() => (visible ? hide() : show(s.metric))} aria-pressed={visible} className={button(visible)}>
          {visible ? <Eye size={13} /> : <EyeOff size={13} />} {visible ? "On map" : "Show on map"}
        </button>}
        <button onClick={() => setPaper(s.paper === null)} aria-pressed={s.paper !== null} className={button(s.paper !== null)}><Printer size={13} /> Paper style</button>
        <Help id="paper" />
      </div>
      {/* the paper look reaches the panel too: group colours go grey, the ramps above keep their order */}
      <div className="flex flex-col gap-2.5" style={s.paper !== null ? { filter: "grayscale(1)" } : undefined}><View s={s} region={region} /></div>
    </div>
  );
}

function Card({ title, help, children }: { title: string; help: string; children: ReactNode }) {
  return (
    <section className="frame p-2.5" aria-label={title}>
      <h3 className="display mb-1.5 flex items-center gap-1.5 text-[15px]">{title} <Help id={help} /></h3>
      {children}
    </section>
  );
}
const Note = ({ children }: { children: ReactNode }) => <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{children}</p>;

/** One horizontal bar per group, north to south. */
function Bars({ rows }: { rows: { cid: number; value: number; text: string; label?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1e-9);
  return (
    <ul className="flex flex-col gap-1 text-[12px]">
      {rows.map((r) => (
        <li key={r.cid} className="grid grid-cols-[4.75rem_1fr_6rem] items-center gap-2">
          <span title={`Group ${r.cid}`}><Swatch cid={r.cid} /> {r.label ?? `Group ${r.cid}`}</span>
          <span className="h-3 bg-muted"><span className="block h-full bg-foreground/70" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="text-right font-mono text-[11px]">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

function Simultaneity({ s, region }: { s: State; region: RegionId }) {
  const r = simultaneityOf(s, region), worst = r.rows.reduce<(typeof r.rows)[number] | null>((a, x) => (x.gap !== null && x.gap > (a?.gap ?? -1) ? x : a), null);
  const n = r.groups.length, last = r.rows[r.rows.length - 1], step = daysBetween(r.rows[r.rows.length - 2].date, last.date), every = everyOf(s, region);
  const iso = drawnStyle(s, "isolines"), period = daysBetween(r.rows[0].date, last.date);
  const off = (h: number) => Math.round(((h - r.axis + 540) % 360) - 180), L = linesOf(s, region);
  return (
    <>
      <Card title="Lines of equal time" help="isolines">
        <div className="mb-2 flex items-center gap-2 text-[12px]">
          <span className="text-muted-foreground">One line every</span>
          {region === "typhoon"
            ? <Segmented<string> size="sm" value={String(s.isoDays)} onChange={(v) => set({ isoDays: Number(v) })} items={[3, 4, 5].map((d) => ({ value: String(d), label: `${d} days` }))} />
            : <span>{every} days</span>}
        </div>
        {worst && <p className="mb-2 text-[13px]">Widest gap: <b>{Math.round(worst.gap!)} km</b> on {fmtShort(worst.date)}, line {L(worst.lead!)} ahead of line {L(worst.trail!)}.
          {last.gap !== null && last !== worst && <> {Math.round(last.gap)} km on {fmtShort(last.date)}.</>}</p>}
        <table className="w-full text-[12px]">
          <caption className="mb-1 text-left text-[11px] text-muted-foreground">Km advanced along the general axis ({Math.round(r.axis)}° {compass(r.axis)}), lines 1–5 north to south</caption>
          <thead><tr className="text-muted-foreground">
            <th scope="col" className="text-left font-normal">Date</th>
            {r.groups.map((g) => <th scope="col" key={g.cid} className="text-right font-normal" title={`Group ${g.cid}`}><Swatch cid={g.cid} /> {L(g.cid)}</th>)}
            <th scope="col" className="text-right font-normal">Gap</th>
          </tr></thead>
          <tbody>
            {r.rows.map((x) => {
              const seen = r.groups.filter((g) => x.cells[g.cid]).length;
              return (
                <tr key={x.date} className="border-t border-border">
                  <th scope="row" className="py-1 text-left font-normal"><span aria-hidden className="mr-1.5 inline-block w-4 align-middle" style={{ borderTop: `3px ${seen < n ? "dashed" : "solid"} ${rampAt(iso, daysBetween(r.rows[0].date, x.date) / period)}`, boxShadow: s.paper !== null ? "0 0 0 2px #fff" : undefined }} />{fmtShort(x.date)}</th>
                  {r.groups.map((g) => {
                    const c = x.cells[g.cid];
                    return <td key={g.cid} className={cn("py-1 text-right font-mono", x.lead === g.cid && "font-bold text-primary", x.trail === g.cid && "underline")}
                      title={c ? `${c.seen} of ${g.divisions} divisions drawn` : "Fewer than half its divisions drawn"}>{c ? Math.round(c.km) : "–"}</td>;
                  })}
                  <td className="py-1 text-right font-mono">{x.gap === null ? "" : Math.round(x.gap)}{x.gap !== null && seen < n && <span className="block text-[10px] text-muted-foreground">{seen} of {n}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Note>The mark beside each date is its line on the map. Bold = leading, underlined = trailing. "–" = fewer than half the group's divisions were drawn that day, so it has no position and the line breaks. A gap marked "{n - 2} of {n}" covers only the groups with a position, so it cannot be compared with the full rows.{step < every && <> The last line is the last day of the period, {step} days after the one before.</>}</Note>
      </Card>
      <GroupFlowCard s={s} region={region} />
      <Card title="Parallel courses" help="parallel">
        <ul className="text-[12px]">
          {r.groups.map((g) => (
            <li key={g.cid} className="flex justify-between gap-2 py-0.5">
              <span title={`Group ${g.cid}`}><Swatch cid={g.cid} /> Line {L(g.cid)}</span>
              <span className="font-mono">{Math.round(g.heading)}° {compass(g.heading)} <span className="inline-block w-20 text-right text-muted-foreground">{Math.abs(off(g.heading))}° {off(g.heading) < 0 ? "left" : "right"}</span></span>
            </li>
          ))}
        </ul>
        <Note>Each group's overall heading, and how far it turned from the general axis.</Note>
      </Card>
      <Card title="Balance of forces" help="balance">
        <Bars rows={r.groups.map((g) => ({ cid: g.cid, label: `Line ${L(g.cid)}`, value: g.divisions, text: `${g.divisions} div.` }))} />
        <Note>Divisions per axis of advance over the whole period. Divisions that belong to no group are left out.</Note>
      </Card>
    </>
  );
}

const ABSENT = "var(--muted-foreground)";
function GroupFlowCard({ s, region }: { s: State; region: RegionId }) {
  const f = flowOf(s, region), hue = (c: number | null) => (c === null ? ABSENT : color(c)), L = linesOf(s, region);
  const index = new Map<string, number>(), nodes: FlowNode[] = [];
  f.columns.forEach((c, i) => c.counts.forEach(([g, n]) => {
    index.set(`${i}|${g}`, nodes.length);
    nodes.push({ name: `${fmtShort(c.date)} · ${g === null ? "not placed" : `line ${L(g)}`}`, fill: hue(g), parts: [[hue(g), n]] });
  }));
  const links = f.links.map((l) => ({ source: index.get(`${l.col}|${l.from}`)!, target: index.get(`${l.col + 1}|${l.to}`)!, value: l.n, fill: hue(l.from) }));
  const steps = f.columns.slice(1);
  return (
    <Card title="How divisions changed groups" help="groupFlow">
      <p className="mb-2 text-[13px]"><b>{steps.map((c) => c.switched).join(", ")}</b> divisions switched by {steps.map((c) => fmtShort(c.date)).join(", ")}.</p>
      <Flow nodes={nodes} links={links} height={260} />
      <div className="flex justify-between pr-1 font-mono text-[10px] text-muted-foreground">{f.columns.map((c) => <span key={c.date}>{fmtShort(c.date)}</span>)}</div>
      <ul className="mt-1 flex flex-wrap gap-x-2.5 text-[11px] text-muted-foreground">
        {f.groups.map((c) => <li key={c} title={`Group ${c}`}><Swatch cid={c} /> Line {L(c)}</li>)}
        <li className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm" style={{ background: ABSENT }} />not placed</li>
      </ul>
      <Note>Each division counts with the group position it stands nearest to. On the first day {f.moved} of the {f.columns[0].compared} placed divisions already stood nearer another group than the one their whole path belongs to.</Note>
    </Card>
  );
}

const Legend = ({ items }: { items: [string, string][] }) => (
  <ul className="mb-2 flex flex-wrap gap-x-3 text-[11px]">
    {items.map(([k, c]) => <li key={k} className="flex items-center gap-1"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{k}</li>)}
  </ul>
);
/** One 100% bar of the posture shares. */
const ShareBar = ({ shares, label, colors }: { shares: PostureShare; label: string; colors: Record<string, string> }) => {
  const text = `${label}: ${Object.entries(shares).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(", ")}`;
  return <span role="img" aria-label={text} title={text} className="flex h-3.5">{Object.entries(shares).map(([k, v]) => <span key={k} style={{ width: `${v * 100}%`, background: colors[k] }} />)}</span>;
};

function Timing({ s, region }: { s: State; region: RegionId }) {
  const t = timingOf(s, region), full = t.days.filter((d) => d.front !== null), max = Math.max(...t.days.map((d) => d.front ?? d.raw), 1);
  const get = (date: string | null) => t.days.find((d) => d.date === date);
  return (
    <>
      <Card title="Day of greatest concentration" help="timing">
        {t.tightest && t.tightestWithin
          ? <p className="mb-2 text-[13px]">Whole front tightest on <b>{fmtShort(t.tightest)}</b> ({Math.round(get(t.tightest)!.front!)} km). Within groups on <b>{fmtShort(t.tightestWithin)}</b> ({Math.round(get(t.tightestWithin)!.within!)} km).</p>
          : <p className="mb-2 text-[13px]">No day has every group on the map, so no day can be named.</p>}
        <ul className="flex flex-col gap-0.5 text-[12px]">
          {t.days.map((d) => (
            <li key={d.date} className={cn("grid grid-cols-[3.5rem_1fr_7rem] items-center gap-2", d.front === null && "opacity-40")}>
              <span>{fmtShort(d.date)}</span>
              <span className="h-2.5 bg-muted"><span className={cn("block h-full", d.date === t.tightest ? "bg-primary" : "bg-foreground/60")} style={{ width: `${((d.front ?? d.raw) / max) * 100}%` }} /></span>
              <span className="text-right font-mono text-[11px]">{d.front === null ? `${d.drawn} div.` : `${Math.round(d.front)} / ${Math.round(d.within ?? 0)} km`}</span>
            </li>
          ))}
        </ul>
        <Note>Km from the common centre: whole front / within groups, for the same {t.fixed} of {t.divisions} divisions. Only {full.length} of {t.days.length} days have every group on the map; greyed days do not and cannot be compared.</Note>
      </Card>
      <Card title="Posture, as a share" help="postureShare">
        <Legend items={Object.keys(t.days[0].shares).map((k) => [k, postureColors(s)[k]])} />
        <ul className="flex flex-col gap-0.5 text-[12px]">
          {t.days.map((d) => (
            <li key={d.date} className={cn("grid grid-cols-[3.5rem_1fr_3rem] items-center gap-2", d.front === null && "opacity-40")}>
              <span className={cn(d.date === t.attackPeak && "font-bold text-primary")}>{fmtShort(d.date)}</span><ShareBar shares={d.shares} label={fmtShort(d.date)} colors={postureColors(s)} />
              <span className="text-right font-mono text-[11px]">{Math.round(d.shares.Attack * 100)}%</span>
            </li>
          ))}
        </ul>
        {t.attackPeak && <Note>Right: share attacking, highest on {fmtShort(t.attackPeak)} among the days that can be compared.</Note>}
      </Card>
    </>
  );
}

function Phasing({ s, region }: { s: State; region: RegionId }) {
  const phases = phasingOf(s, region);
  return (
    <Card title="Candidate phases (provisional)" help="phasing">
      {!phases.length && <p className="text-[12px]">Too few days have enough divisions moving to look for phases.</p>}
      {phases.length === 1 && <p className="text-[12px]">No clear change of character over the period.</p>}
      {phases.length > 0 && <Legend items={Object.keys(phases[0].shares).map((k) => [k, postureColors(s)[k]])} />}
      <ol className="flex flex-col gap-2 text-[12px]">
        {phases.map((p, i) => (
          <li key={p.start}>
            <div className="flex justify-between"><span>{i + 1}. {fmtShort(p.start)} – {fmtShort(p.end)}</span><span className="font-mono text-[11px]">{p.speed.toFixed(1)} km/day · ~{Math.round(p.drawn)} div.</span></div>
            <ShareBar shares={p.shares} label={`Phase ${i + 1}`} colors={postureColors(s)} />
          </li>
        ))}
      </ol>
      <Note>Places to look, not phases: where posture and speed changed most, from every division drawn each day (no group needed). The data chose {phases.length} of up to 5{phases.length === 5 ? ", the most allowed: finer splits would also pass" : ""}. Provisional until Dr. Kirchubel says what phasing should mean here.</Note>
    </Card>
  );
}

function Depth({ s, region }: { s: State; region: RegionId }) {
  const d = depthOf(s, region), max = Math.max(...d.groups.map((g) => g.kmAvg)), L = linesOf(s, region);
  // The projection runs far past the area of interest: widen the map to it, and back on leaving.
  useEffect(() => {
    const p = d.dots.features.map((f) => (f.geometry as Point).coordinates), [[w, so], [e, n]] = pageBounds(region), xs = [w, e, ...p.map((c) => c[0])], ys = [so, n, ...p.map((c) => c[1])];
    mapRef?.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 30, duration: 800 });
    return () => { mapRef?.fitBounds(pageBounds(region), { padding: 30, duration: 800 }); };
  }, [d, region]);
  return (
    <Card title="Projected depth to 5 December" help="depth">
      <ul className="flex flex-col gap-1.5 text-[12px]">
        {d.groups.map((g) => (
          <li key={g.cid} className="grid grid-cols-[4.75rem_1fr_6.5rem] items-center gap-2">
            <span title={`Group ${g.cid}`}><Swatch cid={g.cid} /> Line {L(g.cid)}</span>
            <span className="relative h-3 bg-muted"><span className="absolute inset-y-0 left-0 bg-foreground/35" style={{ width: `${(g.kmAvg / max) * 100}%` }} /><span className="absolute inset-y-0 left-0 bg-foreground/70" style={{ width: `${(g.kmNet / max) * 100}%` }} /></span>
            <span className="text-right font-mono text-[11px]">{Math.round(g.kmNet)}–{Math.round(g.kmAvg)} km</span>
            <span className="col-span-3 -mt-1 text-[11px] text-muted-foreground">{Math.round(g.heading)}° {compass(g.heading)}, {g.net.toFixed(1)} net, {g.avg.toFixed(1)} average km/day{g.drawnLast * 2 < g.divisions && `. Only ${g.drawnLast} of ${g.divisions} divisions on the last map`}</span>
          </li>
        ))}
      </ul>
      <Note>{d.days} days beyond {fmtShort(timeWindow(region).end)} on the same heading. Inner bar = net advance per day, outer bar = average speed, which counts every turn. What the pace implied, not a forecast.</Note>
    </Card>
  );
}

function Tempo({ s, region }: { s: State; region: RegionId }) {
  const t = tempoOf(s, region), b = t.breaks.map((x) => x.toFixed(0)), { start, end } = timeWindow(region), dates = isoDates(start, end, 1).slice(0, -1), partial = t.groups.filter((g) => g.days.length < t.period);
  const range = b.length === 3 ? [`under ${b[0]}`, `${b[0]}–${b[1]}`, `${b[1]}–${b[2]}`, `over ${b[2]}`] : [];
  return (
    <>
      <Card title="Speed by day" help="tempo">
        <ul className="mb-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
          {SPEED_CLASSES.map((c, i) => <li key={c} className="flex items-center gap-1"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: speedColors(s)[c] }} />{c} <span className="text-muted-foreground">{range[i]}{Number.isFinite(t.means[i]) && `, mean ${t.means[i].toFixed(1)}`}</span></li>)}
          <li className="text-muted-foreground">km/day</li>
        </ul>
        <div className="flex flex-col gap-1">
          {t.groups.map((g, i) => (
            <div key={g.cid} className="grid grid-cols-[4.75rem_1fr] items-center gap-2 text-[12px]">
              <span title={`Group ${g.cid}`}><Swatch cid={g.cid} /> Line {i + 1}</span>
              <ol className="flex gap-px" aria-label={`Line ${i + 1} (group ${g.cid}) speed by day`}>
                {dates.map((date) => {
                  const d = g.days.find((x) => x.date === date);
                  if (!d) return <li key={date} title={`${fmtShort(date)}: too few divisions`} aria-label={`${fmtShort(date)}: too few divisions`} className="h-5 flex-1 bg-muted" />;
                  const text = `${fmtShort(d.date)}: ${d.speed.toFixed(1)} km/day, ${d.cls}${d.averaged ? " (averaged over a gap in the maps)" : ""}`;
                  return <li key={d.date} title={text} aria-label={text} className="h-5 flex-1" style={{ background: speedColors(s)[d.cls], opacity: d.averaged ? 0.35 : 1 }} />;
                })}
              </ol>
            </div>
          ))}
        </div>
        <Note>Lines 1–5 run north to south ({t.groups.map((g, i) => `${i + 1} = group ${g.cid}`).join(", ")}). {t.period} days from {fmtShort(start)}. Faded days are averages over a gap of three or more days in the maps, so a fast day inside the gap would not show. Blank days had a speed for fewer than half the group's divisions.</Note>
      </Card>
      <Card title="Share of days at the fastest speed" help="fastShare">
        <Bars rows={t.groups.map((g, i) => ({ cid: g.cid, label: `Line ${i + 1}`, value: g.share, text: `${g.fastest}/${t.period} (${Math.round(g.share * 100)}%)` }))} />
        <p className="mb-1 mt-2.5 text-[11px] text-muted-foreground">Fast or fastest (both greens):</p>
        <Bars rows={t.groups.map((g, i) => ({ cid: g.cid, label: `Line ${i + 1}`, value: g.fastPlus / t.period, text: `${g.fastPlus}/${t.period} (${Math.round((g.fastPlus / t.period) * 100)}%)` }))} />
      </Card>
      <Card title="Average speed" help="avgSpeed">
        <Bars rows={t.groups.map((g, i) => ({ cid: g.cid, label: `Line ${i + 1}`, value: g.avg, text: `${g.avg.toFixed(1)} km/day` }))} />
        {partial.length > 0 && <Note>{partial.map((g) => `Line ${t.groups.indexOf(g) + 1}: ${g.days.length} of ${t.period} days`).join("; ")}. An average over part of the period cannot be ranked against the full ones.</Note>}
      </Card>
      <Card title="Path length" help="pathLength">
        <Bars rows={t.groups.map((g, i) => ({ cid: g.cid, label: `Line ${i + 1}`, value: g.length, text: `${Math.round(g.length)} km` }))} />
      </Card>
    </>
  );
}
