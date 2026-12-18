import { Crosshair, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BREAK_LABELS } from "@/config/presets";
import { set, unitKey, useStore } from "@/state/store";

const TITLES: Record<string, (p: Record<string, unknown>) => string> = {
  points: (p) => `${p.Num_Name} ${p.Branch_Type ?? ""} ${p.Unit_Type ?? ""}`,
  matchplan: (p) => `Planned: ${p.name}`,
  matchreal: (p) => `Group ${p.cluster} · matched to ${p.name} · ${p.badge}`,
  breakdots: (p) => `${p.division} (${p.formation}) · ${p.date} · ${Number(p.group) >= 0 ? `local group ${Number(p.group) + 1}` : "a lone division"}`,
  spreadgroups: (p) => `Local group ${Number(p.group) + 1} · ${p.divisions} divisions · ${p.dominant} · ${p.date}`,
  jenksdots: (p) => `${p.division} · ${p.date} · natural-break bin ${p.bin} (${BREAK_LABELS[String(p.class)]}) · ${p.km} km toward phase ${p.phase} · ${p.past ? "past" : "short of"} it`,
  divspans: (p) => `Phase ${p.line} · ${p.cluster} cluster · ${p.divisions} divisions · diversity ${p.normalized ?? "–"}`,
  divdots: (p) => `${p.division} (${p.unit}) · crossed phase ${p.line} on ${p.date} · ${p.cluster} cluster`,
  jenkslines: (p) => `Natural break at ${p.km} km toward phase ${p.phase}`,
  spreadsurface: (p) => `At least ${p.level} divisions per 1,000 km²`,
  checkdots: (p) => (p.line === "Start" ? `${p.division} · position on 22 June (Start)` : `${p.division} · crossed phase ${p.line} on ${p.date}`),
  checkpaths: (p) => `Group ${p.group} · ${p.from_line === "Start" ? "Start" : `phase ${p.from_line}`} → phase ${p.to_line} · ${p.divisions} divisions`,
  phaseavg: (p) => `${p.method} group ${p.cluster} · ${p.stretch} · ${p.divisions} divisions`,
  phasepieces: (p) => `${p.division} · ${p.stretch}`,
  dvvec: (p) => `DV cluster ${p.Cluster_ID}: ${p.Vectors} vector(s)`,
  geovec: (p) => `Geometric cluster ${p.Cluster_ID}: ${p.Vectors} vector(s)`,
  isolines: (p) => `Line of equal time · ${p.date}${p.gap_km == null ? "" : ` · ${p.gap_km} km between leader and trailer`}`,
  isodots: (p) => `Group ${p.Cluster_ID} · ${p.date} · ${p.km} km advanced`,
  isopaths: (p) => `Group ${p.Cluster_ID} · track through its positions`,
  depthpaths: (p) => `Group ${p.Cluster_ID} · projected at ${p.basis} · ${p.km} km`,
  depthlines: (p) => `Projected line of equal time · ${p.date}`,
  depthdots: (p) => `Group ${p.Cluster_ID} · projected to ${p.date} at ${p.basis} · ${p.km} km`,
  timingrings: (p) => `${p.date} · divisions ${p.km} km from their centre (standard distance)${p.tightest ? " · tightest day" : ""}`,
  timingcentres: (p) => `${p.date} · centre of the comparable divisions`,
  phasepaths: (p) => `Group ${p.Cluster_ID} · ${p.date} · ${p.phase ? `candidate phase ${p.phase}` : "not compared (a group missing that day)"}`,
  phaselines: (p) => `Candidate phase ${p.phase} began ${p.date}`,
  tempopaths: (p) => `Group ${p.Cluster_ID} · ${p.date} · ${p.km_day} km/day (${p.speed})`,
  paths: (p) => `${p.Nation} ${p.Num_Name} ${p.Branch ?? ""} · ${p.Start_Date} → ${p.End_Date}`,
  dv: (p) => `DV cluster ${p.Cluster_ID} · day ${p.Day_Index}`,
  geo: (p) => `Geometric cluster ${p.Cluster_ID} · day ${p.Day_Index}`,
  plan_phase: (p) => `Phase ${p.line_id}: ${p.name}${p.marker ? ` (${p.marker})` : ""}`,
  plan_alt: (p) => (p.marker ? `OKH 22 III 41 · ${p.name} (${p.marker})` : `Historian's phase ${String(p.line_id).toUpperCase()}: ${p.name}`),
  plan_advance: (p) => `Line of advance: ${p.unit}`,
  plan_pocket: (p) => `Small-pocket COA: ${p.unit}`,
};

export function FeatureInfo() {
  const sel = useStore((s) => s.selection);
  return (
    <AnimatePresence mode="popLayout">
      {!sel ? (
        <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 text-center text-muted-foreground">
          Click a feature on the map or a row in the table to see its details.
        </motion.p>
      ) : (
        <motion.div key={JSON.stringify(sel.props)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="frame p-3">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <div className="display text-[11px] text-primary">{sel.title}</div>
              <h3 className="display text-[18px] leading-tight">{TITLES[sel.layer]?.(sel.props) ?? sel.title}</h3>
            </div>
            <button aria-label="Clear selection" onClick={() => set({ selection: null })} className="text-muted-foreground hover:text-foreground"><X size={15} /></button>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {Object.entries(sel.props).filter(([, v]) => v !== null && v !== "").map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-[11px] text-muted-foreground">{k.replace(/_/g, " ")}</dt>
                <dd className="font-mono text-[12px] break-words">{typeof v === "number" && !Number.isInteger(v) ? v.toFixed(2) : String(v)}</dd>
              </div>
            ))}
          </dl>
          {(sel.layer === "points" || sel.layer === "paths") && (
            <button onClick={() => set({ unit: unitKey(sel.props.Nation, sel.props.Num_Name), rightTab: "oob" })}
              className="mt-3 flex items-center gap-1.5 rounded-[var(--radius)] border border-primary/60 bg-primary/10 px-2 py-1 text-[12px] hover:bg-primary/20">
              <Crosshair size={13} /> Track this unit
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
