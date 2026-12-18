// Renders each figure page (Typhoon_*.html, reading caps/ and fig.css) with headless Edge at 2x, clipped to the page.
// Usage, from figures/explainers: node render.mjs ../metrics_email Typhoon_*.html  (each page becomes the PNG of the same name)
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve, join, basename } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
const [out, ...pages] = process.argv.slice(2), PORT = 9334;
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(tmpdir(), "barbarossa-render-edge")}`, "--no-first-run", "about:blank"]);
process.on("exit", () => edge.kill());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 40 && !t; i++) { await sleep(250); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const w = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); w.get(d.id)?.(d); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; w.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Emulation.setDeviceMetricsOverride", { width: 1000, height: 1400, deviceScaleFactor: 2, mobile: false });
for (const p of pages) {
  await send("Page.navigate", { url: pathToFileURL(resolve(p)).href }); await sleep(1500);
  const h = (await send("Runtime.evaluate", { expression: "document.querySelector('.page').getBoundingClientRect().height", returnByValue: true })).result.result.value;
  const c = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1000, height: Math.ceil(h), scale: 1 }, captureBeyondViewport: true });
  const f = join(out, basename(p).replace(".html", ".png")); writeFileSync(f, Buffer.from(c.result.data, "base64")); console.log(f, Math.ceil(h));
}
process.exit(0);
