// Prints an HTML report to PDF with headless Edge (Letter, page numbers in the footer).
// Usage, from figures/explainers: node print.mjs report/Typhoon_review.html ../metrics_email/Typhoon_review_18Dec.pdf
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
const [page, out] = process.argv.slice(2), PORT = 9335;
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(tmpdir(), "barbarossa-print-edge")}`, "--no-first-run", "about:blank"]);
process.on("exit", () => edge.kill());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 40 && !t; i++) { await sleep(250); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const w = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); w.get(d.id)?.(d); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; w.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Page.navigate", { url: pathToFileURL(resolve(page)).href }); await sleep(2500);
const foot = '<div style="font:8px Segoe UI,sans-serif;color:#666;width:100%;padding:0 0.6in;display:flex;justify-content:space-between"><span>Typhoon operational-design tests · 18 December 2026</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>';
const r = await send("Page.printToPDF", { paperWidth: 8.5, paperHeight: 11, marginTop: 0.6, marginBottom: 0.7, marginLeft: 0.6, marginRight: 0.6,
  printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: foot, preferCSSPageSize: false });
if (!r.result) { console.error(JSON.stringify(r.error)); process.exit(1); }
writeFileSync(out, Buffer.from(r.result.data, "base64")); console.log(out);
process.exit(0);
