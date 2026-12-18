import type { GeoJSONSource, LayerSpecification, Map as MLMap } from "maplibre-gl";
import { ALT_PHASE_LINES, COUNTRIES, MILESTONES, PHASE_SET, PHASE_CHECKS, PHASES, PLAN_MATCH, LOCAL_GROUPS, type FC } from "@/data";
import { HEAT_RAMP, layersFor, type LayerDef, type LayerId, type LayerStyle } from "@/config/presets";
import { drawnStyle, styleOf, type State } from "@/state/store";
import { regionOf } from "@/state/clusters";
import { breaksOf, linesOf } from "@/state/lines";
import { classedDvOf, depthOf, phasingMapOf, simultaneityOf, tempoOf, timingOf } from "@/state/metrics";
import { TOWNS } from "@/config/towns";
import { BASEMAPS, FONT } from "./basemaps";
import { colorExpr, layerFilter, sizeExpr } from "./expressions";

/** Source data for each app layer on the current page. */
const phaseCache = new Map<string, FC>();
/** Phase layers for the chosen method and stretch; pieces take that method's cluster id as `cluster`. Cached so the map
 * only gets new data when the choice changes. */
function phaseData(s: State, id: "phaseavg" | "phasepieces"): FC {
  const { method, stretch } = s.phase;
  const key = `${id}|${method}|${stretch}`;
  if (!phaseCache.has(key)) {
    const src = id === "phaseavg" ? PHASES.average_paths : PHASES.pieces;
    const features = src.features
      .filter((f) => stretch === "all" || f.properties?.stretch === stretch)
      .filter((f) => id === "phasepieces" || f.properties?.method === method)
      .map((f) => (id === "phasepieces" ? { ...f, properties: { ...f.properties, cluster: f.properties?.[`${method}_cluster`] } } : f))
      .filter((f) => f.properties?.cluster !== null && f.properties?.cluster !== undefined);
    phaseCache.set(key, { type: "FeatureCollection", features });
  }
  return phaseCache.get(key)!;
}

type StepLayer = "checklines" | "checkdots" | "checkpaths" | "jenksdots" | "jenkslines" | "divspans" | "divdots";
const stepCache = new WeakMap<FC, Map<string, FC>>(); // keyed by source FC: divdots shares the crossings, so their filters must agree
const EMPTY: FC = { type: "FeatureCollection", features: [] };
/** Layers for the Phases steppers ("all" = everything): the chosen phase line (as redrawn), its crossings, the group
 * arrows arriving at it, and the divisions on its chosen date. */
function stepData(s: State, id: StepLayer): FC {
  const step = s.phaseStep;
  if (id === "jenksdots" || id === "jenkslines") { // each phase has its own date: overlaid, they would mislead
    const b = step === "all" ? null : breaksOf(s, step);
    return b ? (id === "jenksdots" ? b.dots : b.breaklines) : EMPTY;
  }
  const all = { checklines: linesOf(s.lineEdits, "phase"), checkdots: PHASE_CHECKS.crossings, checkpaths: PHASE_CHECKS.ribbons,
    divspans: PHASE_CHECKS.diversity_spans, divdots: PHASE_CHECKS.crossings }[id];
  if (step === "all") return all;
  const memo = stepCache.get(all) ?? stepCache.set(all, new Map()).get(all)!;
  if (!memo.has(step)) {
    const keep = (p: Record<string, unknown>) =>
      id === "checklines" ? String(p.line_id).toUpperCase() === step : id === "checkpaths" ? p.to_line === step : p.line === step;
    memo.set(step, { type: "FeatureCollection", features: all.features.filter((f) => keep(f.properties ?? {})) });
  }
  return memo.get(step)!;
}

type SpreadLayer = "spreadsurface" | "spreadgroups" | "breakdots";
const dailyCache = new Map<string, FC>();
/** The daily groups for the timeline's date (empty outside 22 June - 5 August). */
function dailyData(date: string, id: SpreadLayer): FC {
  const key = `${id}|${date}`;
  if (!dailyCache.has(key)) {
    const all = { spreadsurface: LOCAL_GROUPS.surface, spreadgroups: LOCAL_GROUPS.outlines, breakdots: LOCAL_GROUPS.dots }[id];
    dailyCache.set(key, { type: "FeatureCollection", features: all.features.filter((f) => f.properties?.date === date) });
  }
  return dailyCache.get(key)!;
}

const matchCache = new Map<string, FC>();
/** Planned lines or their matched groups for the chosen clustering, all or the one planned line in focus. */
function matchData(s: State, id: "matchplan" | "matchreal"): FC {
  const lines = regionOf(s, "frontier").plan?.lines ?? PLAN_MATCH.DV.lines;
  const key = `${id}|${s.planFocus}`;
  if (matchCache.get("lines") !== lines) { matchCache.clear(); matchCache.set("lines", lines); }
  if (!matchCache.has(key)) {
    const kind = id === "matchplan" ? "planned" : "realized";
    const features = lines.features
      .filter((f) => f.properties?.kind === kind && (s.planFocus === null || f.properties?.planned === s.planFocus));
    matchCache.set(key, { type: "FeatureCollection", features });
  }
  return matchCache.get(key)!;
}

export function sourceData(s: State, id: LayerId): FC | null {
  if (id === "matchplan" || id === "matchreal") return matchData(s, id);
  if (id === "phaseavg" || id === "phasepieces") return phaseData(s, id);
  if (id === "spreadsurface" || id === "spreadgroups" || id === "breakdots") return dailyData(s.date, id); // local groups follow the timeline
  if (id === "checklines" || id === "checkdots" || id === "checkpaths" || id === "jenksdots" || id === "jenkslines" || id === "divspans" || id === "divdots") return stepData(s, id);
  if (id === "plan_phase") return linesOf(s.lineEdits, "phase");
  if (id === "plan_advance") return linesOf(s.lineEdits, "advance");
  if (id === "plan_pocket") return MILESTONES.AGS_SmallPocketCOA;
  if (id === "plan_alt") return ALT_PHASE_LINES;
  if (s.page === "home") return id === "areas" ? s.data.areas : id === "heat" ? s.data.overview : null;
  if (id === "tempopaths") return tempoOf(s, s.page).paths;
  if (id === "timingrings") return timingOf(s, s.page).rings;
  if (id === "timingcentres") return timingOf(s, s.page).centres;
  if (id === "phasepaths") return phasingMapOf(s, s.page).paths;
  if (id === "phaselines") return phasingMapOf(s, s.page).lines;
  if (id === "isolines" || id === "isodots" || id === "isopaths") return simultaneityOf(s, s.page)[({ isolines: "lines", isodots: "dots", isopaths: "paths" } as const)[id]];
  if (id === "depthpaths" || id === "depthlines" || id === "depthdots") return depthOf(s, s.page)[({ depthpaths: "paths", depthlines: "lines", depthdots: "dots" } as const)[id]];
  if (id === "dv" && s.page === "typhoon") return classedDvOf(s, "typhoon"); // speed classes for the Progressive colours
  const r = regionOf(s, s.page);
  return id === "heat" ? r.points : (r[id as "points" | "paths" | "dv" | "geo" | "dvvec" | "geovec" | "ellipses"] ?? null);
}

const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const vis = (on: boolean) => (on ? "visible" : "none") as "visible" | "none";
const SELECTED = ["boolean", ["feature-state", "selected"], false];

function specs(def: LayerDef, st: LayerStyle, s: State, src: string): LayerSpecification[] {
  const filter = layerFilter(def.time, def.cluster, s.mode, s.date, s.filters, def.id === "points");
  const base = { id: def.id, source: src, ...(filter ? { filter } : {}) };
  const layout = { visibility: vis(st.visible) };
  const widthScale = s.theme === "period" ? 1.25 : 1; // grease-pencil look
  const out: LayerSpecification[] = [];
  switch (def.kind) {
    case "circle":
      out.push({ ...base, type: "circle", layout, paint: {
        "circle-color": colorExpr(st) as never,
        "circle-radius": sizeExpr(st, "circle") as never,
        "circle-opacity": st.opacity,
        "circle-stroke-color": ["case", SELECTED, cssVar("--primary"), st.outline ?? "#000"] as never,
        "circle-stroke-width": ["case", SELECTED, 2.5, 0.6] as never,
        "circle-stroke-opacity": st.opacity,
      } });
      break;
    case "line":
      out.push({ ...base, type: "line", layout: { ...layout, "line-cap": "round", "line-join": "round" }, paint: {
        "line-color": colorExpr(st) as never,
        "line-width": ["*", ["case", SELECTED, 2, 1], sizeExpr(st, "line"), widthScale] as never,
        "line-opacity": st.opacity,
        ...(st.dash ? { "line-dasharray": [3, 2] }
          : def.id === "isolines" ? { "line-dasharray": ["case", ["get", "partial"], ["literal", [2, 2]], ["literal", [1, 0]]] as never } : {}), // dashed = a group is missing
      } });
      break;
    case "fill":
      out.push({ ...base, type: "fill", layout, paint: { "fill-color": colorExpr(st) as never, "fill-opacity": st.opacity } });
      out.push({ ...base, id: `${def.id}-outline`, type: "line", layout, paint: { "line-color": (st.outline ?? colorExpr(st)) as never, "line-width": 1 } });
      break;
    case "heatmap":
      out.push({ ...base, type: "heatmap", layout, paint: {
        "heatmap-weight": ["to-number", ["coalesce", ["get", "Frac_Unit"], 0.5]],
        "heatmap-radius": st.heatRadius ?? 30,
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 3, 0.6, 8, 1.6],
        "heatmap-opacity": st.opacity,
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], ...HEAT_STOPS] as never,
      } });
      break;
  }
  const label = labelText(def.id);
  if (label && st.labels !== false && (st.labels || def.id === "areas")) {
    out.push({ ...base, id: `${def.id}-labels`, type: "symbol",
      layout: { ...layout, "symbol-placement": def.kind === "circle" || def.id === "spreadgroups" || def.id === "isolines" ? "point" : def.id === "divspans" || def.id === "depthlines" || def.id === "phaselines" ? "line-center" : "line", "text-field": label as never, "symbol-spacing": def.id === "timingrings" ? 2000 : 250, // a ring is long: one or two labels, not ten
         "text-font": FONT, "text-size": 11, "text-letter-spacing": 0.05,
        ...(def.id.endsWith("vec") || def.id === "phaseavg" || def.id === "checkpaths" || def.id === "matchreal" ? { "text-size": 22, "symbol-spacing": 70, "text-keep-upright": false, "text-allow-overlap": true } : {}),
        ...(def.id === "isolines" ? { "text-size": 13, "text-allow-overlap": true, "text-radial-offset": 0.6, "text-variable-anchor": ["right", "bottom", "left", "bottom-left", "top"] } : {}), // upright at the northern end (the first point), on whichever side is free
        ...(def.kind === "circle" ? { "text-offset": [0.9, 0.9], "text-allow-overlap": true } : {}) },
      paint: s.paper !== null ? { "text-color": "#000000", "text-halo-color": "#ffffff", "text-halo-width": 1.8 } : { "text-color": cssVar("--foreground"), "text-halo-color": cssVar("--background"), "text-halo-width": 1.5 } });
  }
  return out;
}

const HEAT_STOPS = HEAT_RAMP.flat();

function labelText(id: LayerId): unknown {
  if (id === "dv" || id === "geo") return ["case", ["==", ["%", ["to-number", ["get", "Day_Index"], 0], 7], 1], ["slice", ["to-string", ["get", "Date"]], 5], ""];
  if (id === "plan_phase" || id === "checklines") return ["concat", "PHASE ", ["get", "line_id"]];
  if (id === "plan_alt") return PHASE_SET === "okh" ? ["concat", "AGS ", ["upcase", ["get", "line_id"]]] : ["upcase", ["get", "name"]];
  if (id === "areas") return ["upcase", ["get", "Region"]];
  if (id === "isodots" || id === "depthdots") return ["to-string", ["get", "line"]]; // only in the paper style, which has no group colours: lines 1–5 north to south
  if (id === "spreadgroups" || id === "divspans" || id === "isolines" || id === "depthlines" || id === "timingrings" || id === "phaselines") return ["get", "label"];
  if (id === "dvvec" || id === "geovec" || id === "phaseavg" || id === "checkpaths" || id === "matchreal") return "›"; // arrowheads show the direction of travel
  return null;
}

function userSpecs(s: State): { src: string; data: FC; layers: LayerSpecification[] }[] {
  return s.userLayers.map((u) => {
    const src = `user-${u.id}`;
    const def: LayerDef = { id: src as LayerId, title: u.name, kind: u.kind, time: "none", cluster: "none", fields: [] };
    return { src, data: u.data, layers: specs(def, u.style, { ...s, filters: { geo: null, dv: null, chart: null } }, src) };
  });
}

function unitSpecs(s: State): LayerSpecification[] {
  if (!s.unit || s.page === "home") return [];
  const [nation, num] = s.unit.split("|");
  const f = ["all", ["==", ["get", "Nation"], nation], ["==", ["to-string", ["get", "Num_Name"]], num]];
  return [
    { id: "unit-track", type: "line", source: "unit-track", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": cssVar("--primary"), "line-width": 2.5, "line-dasharray": [1, 1.5] } },
    { id: "unit-paths", type: "line", source: "src-paths", filter: f as never,
      paint: { "line-color": cssVar("--primary"), "line-width": 4, "line-opacity": 0.55 } },
    { id: "unit-points", type: "circle", source: "src-points", filter: f as never,
      paint: { "circle-radius": 7, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": cssVar("--primary"), "circle-stroke-width": 2 } },
  ];
}

/** Unit track as a dated line through the unit's daily positions. */
export function unitTrack(s: State): FC {
  if (!s.unit || s.page === "home") return { type: "FeatureCollection", features: [] };
  const [nation, num] = s.unit.split("|");
  const pts = s.data.regions[s.page].points.features
    .filter((f) => f.properties?.Nation === nation && String(f.properties?.Num_Name) === num && f.geometry.type === "Point")
    .sort((a, b) => String(a.properties!.Date).localeCompare(String(b.properties!.Date)));
  const coords = pts.map((f) => (f.geometry as GeoJSON.Point).coordinates);
  return { type: "FeatureCollection", features: coords.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } }] : [] };
}

const TOWN_DOTS: FC = { type: "FeatureCollection", features: TOWNS.map((t) => ({ type: "Feature", properties: { name: t.name }, geometry: { type: "Point", coordinates: t.ll } })) };
/** While a line is being drawn: every gazetteer town as a clickable dot, and a dashed segment from the last point to the cursor. */
function drawSpecs(map: MLMap, s: State): LayerSpecification[] {
  if (!s.drawing) return [];
  const last = s.lineEdits[s.drawing.kind][s.drawing.id]?.at(-1);
  setSource(map, "edit-towns", TOWN_DOTS);
  setSource(map, "edit-ghost", { type: "FeatureCollection", features: last && s.drawCursor
    ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [last, s.drawCursor] } }] : [] });
  return [
    { id: "edit-ghost", type: "line", source: "edit-ghost", paint: { "line-color": cssVar("--primary"), "line-width": 2, "line-dasharray": [2, 2] } },
    { id: "edit-towns", type: "circle", source: "edit-towns",
      paint: { "circle-radius": 4, "circle-color": cssVar("--background"), "circle-stroke-color": cssVar("--primary"), "circle-stroke-width": 1.5 } },
    { id: "edit-town-labels", type: "symbol", source: "edit-towns",
      layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": 11, "text-offset": [0, 1], "text-anchor": "top" },
      paint: { "text-color": cssVar("--foreground"), "text-halo-color": cssVar("--background"), "text-halo-width": 1.2 } },
  ];
}

/** The OKH slide's symbols: [corners, inner radius (star points), rotation]. Drawn per layer colour (the id carries it). */
const OKH_SHAPES: Record<string, [number, number, number]> = {
  star: [10, 0.45, -Math.PI / 2], diamond: [4, 1, -Math.PI / 2], pentagon: [5, 1, -Math.PI / 2], hexagon: [6, 1, 0],
};
function okhMarkerSpecs(map: MLMap, st: LayerStyle): LayerSpecification[] {
  for (const [name, [n, inner, rot]] of Object.entries(OKH_SHAPES)) {
    const id = `okh-${name}-${st.color}`;
    if (map.hasImage(id)) continue;
    const S = 48, c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = c.height = S;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const r = (S / 2 - 4) * (i % 2 ? inner : 1), a = rot + (i * 2 * Math.PI) / n;
      g.lineTo(S / 2 + r * Math.cos(a), S / 2 + r * Math.sin(a));
    }
    g.closePath();
    g.fillStyle = st.color;
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = "rgba(0,0,0,0.75)";
    g.stroke();
    map.addImage(id, g.getImageData(0, 0, S, S), { pixelRatio: 2 });
  }
  setSource(map, "okh-markers", MILESTONES.OKH_PhaseMarkers);
  return [{ id: "okh-markers", type: "symbol", source: "okh-markers",
    layout: { visibility: vis(st.visible), "icon-image": ["concat", "okh-", ["get", "marker"], `-${st.color}`], "icon-allow-overlap": true },
    paint: { "icon-opacity": st.opacity } }];
}

const applied = new WeakMap<MLMap, Map<string, string>>();
const sourceObj = new WeakMap<MLMap, Map<string, unknown>>();
let basemapId: string | null = null;

function setSource(map: MLMap, id: string, data: unknown) {
  const known = sourceObj.get(map)!;
  if (known.get(id) === data && map.getSource(id)) return;
  const src = map.getSource(id) as GeoJSONSource | undefined;
  if (src) src.setData(data as FC);
  else map.addSource(id, { type: "geojson", data: data as FC });
  known.set(id, data);
}

function syncBasemap(map: MLMap, s: State) {
  map.setPaintProperty("bg", "background-color", cssVar("--background"));
  const key = `${s.basemap}:${s.theme}:${s.paper !== null}`;
  if (basemapId === key) return;
  for (const id of ["basemap", "basemap-tint"]) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource("basemap")) map.removeSource("basemap");
  const bm = BASEMAPS.find((b) => b.id === s.basemap);
  const before = map.getStyle().layers[1]?.id;
  if (bm && bm.tiles.length) {
    map.addSource("basemap", { type: "raster", tiles: bm.tiles, tileSize: 256, maxzoom: bm.maxzoom, attribution: bm.attribution });
    const paper = s.paper !== null, period = s.theme === "period" && !paper;
    map.addLayer({ id: "basemap", type: "raster", source: "basemap",
      paint: paper ? { "raster-saturation": -1, "raster-contrast": -0.25, "raster-brightness-min": 0.3 } : period ? { "raster-saturation": -0.75, "raster-contrast": -0.1, "raster-brightness-max": 0.95 } : {} }, before);
    if (period) map.addLayer({ id: "basemap-tint", type: "background", paint: { "background-color": "#c8b68a", "background-opacity": 0.28 } }, before);
  }
  basemapId = key;
}

/** The only function that writes sources, layers, paint, layout and filters to the map. */
export function syncLayers(map: MLMap, s: State) {
  if (!applied.has(map)) { applied.set(map, new Map()); sourceObj.set(map, new Map()); }
  const cache = applied.get(map)!;
  syncBasemap(map, s);

  setSource(map, "countries", COUNTRIES);
  const wanted: LayerSpecification[] = [
    { id: "countries", type: "line", source: "countries", paint: {
      "line-color": cssVar("--muted-foreground"), "line-opacity": s.basemap === "none" ? 0.8 : 0.25, "line-width": 0.8 } },
  ];

  for (const def of layersFor(s.page, s.showPlan)) {
    const data = sourceData(s, def.id);
    if (!data) continue;
    // Heatmap shares the points source; ids are stable per page so feature-state survives filter changes.
    const src = `src-${def.id === "heat" ? (s.page === "home" ? "overview" : "points") : def.id}`;
    setSource(map, src, data);
    wanted.push(...specs(def, drawnStyle(s, def.id), s, src));
    if (def.id === (PHASE_SET === "okh" ? "plan_phase" : "plan_alt")) wanted.push(...okhMarkerSpecs(map, styleOf(s, def.id))); // OKH lines carry the slide's symbols
  }
  setSource(map, "unit-track", unitTrack(s));
  wanted.push(...unitSpecs(s));
  for (const u of userSpecs(s)) { setSource(map, u.src, u.data); wanted.push(...u.layers); }
  wanted.push(...drawSpecs(map, s));
  // Labels last so they sit above every data layer.
  wanted.sort((a, b) => Number(a.type === "symbol") - Number(b.type === "symbol"));

  const wantedIds = new Set(wanted.map((l) => l.id));
  for (const id of [...cache.keys()]) if (!wantedIds.has(id)) { if (map.getLayer(id)) map.removeLayer(id); cache.delete(id); }

  for (const spec of wanted) {
    const sig = JSON.stringify(spec);
    if (cache.get(spec.id) === sig) continue;
    const prev = cache.get(spec.id);
    const prevSpec = prev ? (JSON.parse(prev) as LayerSpecification & { source?: string }) : null;
    if (!prevSpec || prevSpec.type !== spec.type || prevSpec.source !== (spec as { source?: string }).source || !map.getLayer(spec.id)) {
      if (map.getLayer(spec.id)) map.removeLayer(spec.id);
      map.addLayer(spec);
    } else {
      const p = spec as unknown as { paint?: Record<string, unknown>; layout?: Record<string, unknown>; filter?: unknown };
      const q = prevSpec as unknown as typeof p;
      for (const [k, v] of Object.entries(p.paint ?? {})) if (JSON.stringify(q.paint?.[k]) !== JSON.stringify(v)) map.setPaintProperty(spec.id, k, v);
      for (const k of Object.keys(q.paint ?? {})) if (!(k in (p.paint ?? {}))) map.setPaintProperty(spec.id, k, undefined);
      for (const [k, v] of Object.entries(p.layout ?? {})) if (JSON.stringify(q.layout?.[k]) !== JSON.stringify(v)) map.setLayoutProperty(spec.id, k, v);
      if (JSON.stringify(q.filter) !== JSON.stringify(p.filter)) map.setFilter(spec.id, (p.filter ?? null) as never);
    }
    cache.set(spec.id, sig);
  }
  // Keep z-order equal to `wanted` (addLayer appends, so re-adds can land out of order).
  for (const spec of wanted) map.moveLayer(spec.id);
}

/** Layer ids that respond to clicks, top-most first. */
export function clickableLayers(map: MLMap): string[] {
  const ids = ["unit-points", "points", "paths", "isodots", "depthdots", "isolines", "depthlines", "depthpaths", "isopaths", "tempopaths", "phaselines", "timingcentres", "timingrings", "phasepaths", "matchreal", "matchplan", "jenksdots", "divdots", "divspans", "breakdots", "spreadgroups", "checkdots", "checkpaths", "checklines", "phaseavg", "phasepieces", "dvvec", "geovec", "dv", "geo", "ellipses", "plan_phase", "plan_alt", "plan_advance", "plan_pocket", "areas"];
  return ids.filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
}
