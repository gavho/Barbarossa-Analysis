// Drives headless Edge over CDP: Typhoon → Metrics → each test, saves card + map captures at 2x.
// Needs the built app served (npm --prefix app run preview, port 4173). Usage, from figures/explainers: node capture.mjs caps
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const OUT = process.argv[2], PORT = 9333, W = 1700, H = 2000;
mkdirSync(OUT, { recursive: true });
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(tmpdir(), "barbarossa-capture-edge")}`, "--no-first-run", `--window-size=${W},${H}`, "about:blank"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40 && !targets; i++) { await sleep(250); try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
process.on("exit", () => edge.kill()); process.on("uncaughtException", (e) => { console.error(e.message); edge.kill(); process.exit(1); });
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };

await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 2, mobile: false });
await send("Page.navigate", { url: "http://localhost:4173/" });
await sleep(5000);
const click = (pred) => js(`(() => { const el = [...document.querySelectorAll("button,[role=tab],[role=radio],div,span")].filter(e => { const t = e.textContent.trim(), l = e.getAttribute("aria-label") || e.getAttribute("title") || ""; return ${pred}; }).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (!el) throw new Error("no match: ${pred.replace(/"/g, "'")}"); el.click(); return true; })()`);
async function shot(selector, name, pad = 0) {
  const r = await js(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: "nearest" }); const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`);
  if (!r) throw new Error("missing " + selector);
  const c = await send("Page.captureScreenshot", { format: "png", clip: { x: r.x - pad, y: r.y - pad, width: r.w + 2 * pad, height: r.h + 2 * pad, scale: 1 } });
  writeFileSync(join(OUT, name + ".png"), Buffer.from(c.result.data, "base64"));
  console.log(name, Math.round(r.w), "x", Math.round(r.h));
}

await click(`t === "Operation Typhoon"`); await sleep(3000);
await click(`t === "Metrics" || l === "Metrics"`); await sleep(1500);
for (const [metric, cards] of [["Timing", ["Day of greatest concentration", "Posture, as a share"]], ["Depth", ["Projected depth to 5 December"]], ["Phasing", ["Candidate phases (provisional)"]]]) {
  await click(`e.getAttribute("role") === "radio" && t === "${metric}"`); await sleep(1000);
  await js(`(() => { const b = [...document.querySelectorAll("button")].find((e) => /on map/i.test(e.textContent)); if (b && b.getAttribute("aria-pressed") !== "true") b.click(); })()`);
  await sleep(6000); // map fit + tiles
  for (const c of cards) await shot(`section[aria-label="${c}"]`, `${metric.toLowerCase()}_${c.split(/[ ,]/)[0].toLowerCase()}`);
  await shot(".maplibregl-map", `${metric.toLowerCase()}_map`);
}
ws.close(); edge.kill();
