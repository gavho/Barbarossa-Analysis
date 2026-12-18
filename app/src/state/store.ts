import { create } from "zustand";
import type { FC } from "@/data";
import { EMBEDDED, type Dataset } from "@/data";
import { hasMetrics, SHOWN_METRICS, layersFor, paperStyle, preset, styleKey, type LayerId, type LayerStyle, type Metric, type Mode } from "@/config/presets";
import { timeWindow, type PageId, type RegionId } from "@/config/regions";
import type { Filters } from "@/map/expressions";
import type { ClusterSettings } from "@/lib/cluster";

export type Theme = "tactical" | "period";
export type RightTab = "charts" | "table" | "info" | "days" | "plan" | "oob" | "vectors" | "phases" | "groups" | "metrics";
export interface PhaseView { method: "DV" | "GEO"; stretch: string } // stretch "all" or a name like "1-2"
export type LineKind = "phase" | "advance";

export interface View { center: [number, number]; zoom: number; bearing: number; pitch: number }
export interface Step { title: string; caption: string; date: string; mode: Mode; view: View | null }
export interface UserLayer {
  id: string;
  name: string;
  kind: "circle" | "line" | "fill";
  data: FC;
  style: LayerStyle;
}
export interface Selection { layer: string; title: string; props: Record<string, unknown> }
export interface Toast { id: number; msg: string; kind: "info" | "error" | "ok"; action?: { label: string; run: () => void } }

export interface State {
  page: PageId;
  mode: Mode;
  date: string;
  playing: boolean;
  speed: number; // days per second
  theme: Theme;
  basemap: string;
  styles: Record<string, LayerStyle>; // overrides only; preset() fills the rest
  filters: Filters;
  showPlan: boolean;
  selection: Selection | null;
  unit: string | null; // "Nation|Num_Name"
  follow: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
  rightTab: RightTab;
  tableLayer: LayerId;
  tableExtentOnly: boolean;
  stories: Partial<Record<RegionId, Step[]>>;
  presenting: { region: RegionId; step: number } | null;
  userLayers: UserLayer[];
  data: Dataset;
  phase: PhaseView;
  phaseStep: string; // Phases tab stepper: "all", "Start" or a phase number
  phaseSection: "breaks" | "diversity" | "lines" | "method"; // which Phases-tab view owns the map
  phaseDates: Record<string, string>; // natural breaks: a phase's date when moved off its planned one
  lineEdits: Record<LineKind, Record<string, number[][]>>; // redrawn phase lines (by line_id) and advance lines (by unit), lon/lat
  drawing: { kind: LineKind; id: string } | null; // map clicks add points to this line
  drawCursor: number[] | null; // the pointer while drawing, for the dashed segment from the last point
  groupsSection: "crossing" | "local"; // which Groups-tab view owns the map
  metric: Metric; // which Metrics-tab view owns the map
  isoDays: number; // Typhoon: days between the lines of equal time (Smolensk is fixed, see everyOf)
  paper: string | null; // paper-figure style on; holds the basemap to go back to
  clusters: Partial<Record<RegionId, ClusterSettings>>; // live cluster settings per theatre; missing = published
  layerTab: string; // left bar: units / clusters / phases / plan / mine
  planFocus: string | null; // planned line shown alone on the map, or all
  view: View | null;
  toasts: Toast[];
}

export const initialState: State = {
  page: "home",
  mode: "instant",
  date: timeWindow("home").start,
  playing: false,
  speed: 2,
  theme: "tactical",
  basemap: "dark",
  styles: {},
  filters: { geo: null, dv: null, chart: null },
  showPlan: false,
  selection: null,
  unit: null,
  follow: false,
  // Narrow screens start with the map clear; panels overlay it when opened.
  leftOpen: typeof window === "undefined" || window.innerWidth >= 1024,
  rightOpen: typeof window === "undefined" || window.innerWidth >= 1024,
  rightTab: "charts",
  tableLayer: "points",
  tableExtentOnly: false,
  stories: {},
  presenting: null,
  userLayers: [],
  data: EMBEDDED,
  phase: { method: "DV", stretch: "all" },
  phaseStep: "all",
  phaseSection: "breaks",
  phaseDates: {},
  lineEdits: { phase: {}, advance: {} },
  drawing: null,
  drawCursor: null,
  groupsSection: "crossing",
  metric: "simultaneity",
  isoDays: 4,
  paper: null,
  clusters: {},
  layerTab: "units",
  planFocus: null,
  view: null,
  toasts: [],
};

export const useStore = create<State>()(() => initialState);
export const set = useStore.setState;
export const get = useStore.getState;

export function styleOf(s: Pick<State, "page" | "mode" | "styles">, id: LayerId): LayerStyle {
  return s.styles[styleKey(s.page, s.mode, id)] ?? preset(s.page, s.mode, id);
}

/** The style as drawn on the map and in exports: the paper look over the chosen one. */
export const drawnStyle = (s: State, id: LayerId) => (s.paper === null ? styleOf(s, id) : paperStyle(id, styleOf(s, id)));
/** Black on greyscale topo for the paper; turning it off brings the earlier basemap back. */
export function setPaper(on: boolean) {
  const s = get();
  if (on === (s.paper !== null)) return;
  set(on ? { paper: s.basemap, basemap: "topo" } : { paper: null, basemap: s.paper! });
}

export function setStyle(id: LayerId, patch: Partial<LayerStyle>) {
  const s = get();
  const key = styleKey(s.page, s.mode, id);
  set({ styles: { ...s.styles, [key]: { ...styleOf(s, id), ...patch } } });
}

/** One analysis view owns the map: these layers on, every other data layer of the page off. The basemap and the
 * header's plan overlay are left alone. Styling is kept; only visibility changes. */
export function showOnly(ids: readonly LayerId[]) {
  const s = get();
  const styles = { ...s.styles };
  for (const { id } of layersFor(s.page, false)) styles[styleKey(s.page, s.mode, id)] = { ...styleOf(s, id), visible: ids.includes(id) };
  set({ styles });
}

/** Leaving an analysis view: every data layer back to its default visibility (the plain unit view), styling kept. */
export function showDefaults() {
  const s = get();
  const styles = { ...s.styles };
  for (const { id } of layersFor(s.page, false)) styles[styleKey(s.page, s.mode, id)] = { ...styleOf(s, id), visible: preset(s.page, s.mode, id).visible };
  set({ styles });
}

export function resetStyle(id?: LayerId) {
  const s = get();
  if (!id) return set({ styles: {} });
  const { [styleKey(s.page, s.mode, id)]: _, ...rest } = s.styles;
  set({ styles: rest });
}

export function goTo(page: PageId) {
  if (!hasMetrics(page)) setPaper(false); // its switch is only on the Metrics tab
  const s = get();
  const { start, end } = timeWindow(page);
  const date = s.date < start || s.date > end ? start : s.date;
  set({
    page, date, playing: false, selection: null, metric: SHOWN_METRICS(page).includes(s.metric) ? s.metric : "simultaneity",
    filters: { geo: null, dv: null, chart: null },
    rightTab: page === "home" ? s.rightTab : s.rightTab === "plan" && page !== "frontier" ? "charts" : s.rightTab,
    unit: page === s.page ? s.unit : null,
  });
}

let toastId = 0;
export function toast(msg: string, kind: Toast["kind"] = "info", action?: Toast["action"], ms = 4500) {
  const t = { id: ++toastId, msg, kind, action };
  set({ toasts: [...get().toasts, t] });
  setTimeout(() => set({ toasts: get().toasts.filter((x) => x.id !== t.id) }), action ? ms * 2 : ms);
}

export const unitKey = (nation: unknown, num: unknown) => `${nation}|${num}`;
export const unitLabel = (key: string, branch?: string) => {
  const [nation, num] = key.split("|");
  return `${nation} ${num === "9999" ? "(unnumbered)" : num}${branch ? ` ${branch}` : ""}`;
};
