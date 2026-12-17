// Veriscope's decision film: its own four scenes (the motion story that the
// code-drawn version had) in the SAME design system as films.mjs: cream grid,
// white cards, Inter 900 headline, mono label, one amber accent.
// Four scenes of 4 s (the site maps beats to [0,4] [4,8] [8,12] [12,16]).
// Every number is from the resume / config/portfolio.ts.
//
//   cd motion && node veriscope-film.mjs
//   npx hyperframes@0.9.39 render veriscope -o ../public/motion/veriscope.mp4 --crf 30 --keyframe-interval 0.5

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1280, H = 720, SCENE = 4;
const AMBER = "#9C5304", INK = "#121110", MUTED = "#6A655D", LINE = "#DEDAD3", RED = "#B42318";

const BASE_CSS = (id) => `
  #${id} *, #${id} *::before { box-sizing: border-box; }
  #${id} { position: absolute; inset: 0; background: #F4F2EE; color: ${INK}; font-family: Inter, sans-serif; overflow: hidden; }
  #${id} .lbl { position: absolute; left: 72px; top: 60px; font: 500 18px 'JetBrains Mono', monospace; letter-spacing: .14em; text-transform: uppercase; color: ${MUTED}; }
  #${id} .lbl b { color: ${AMBER}; font-weight: 500; }
  #${id} .head { position: absolute; left: 72px; bottom: 64px; width: 1136px; margin: 0; font: 900 52px/1.04 Inter, sans-serif; letter-spacing: -0.035em; text-wrap: balance; }
  #${id} .grid { position: absolute; inset: 0; background-image: linear-gradient(#12111008 1px, transparent 1px), linear-gradient(90deg, #12111008 1px, transparent 1px); background-size: 40px 40px; }
  #${id} .card { position: absolute; border-radius: 18px; background: #fff; border: 1.5px solid ${LINE}; box-shadow: 0 10px 28px #1e181014; }
  #${id} .mono { font: 500 14px 'JetBrains Mono', monospace; letter-spacing: .12em; text-transform: uppercase; color: ${MUTED}; }
  #${id} .pill { position: absolute; padding: 8px 14px; border-radius: 999px; font: 700 16px Inter, sans-serif; white-space: nowrap; }
  #${id} .pill.ok { background: ${INK}; color: #F4F2EE; }
  #${id} .pill.bad { background: ${AMBER}; color: #fff; }
  #${id} svg.layer { position: absolute; inset: 0; overflow: visible; }
`;

const scene = (id, label, idx, css, body, script) => `<template>
  <style>${BASE_CSS(id)}${css}</style>
  <div id="${id}" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div class="grid"></div>
    <p class="lbl" id="${id}-lbl"><b>0${idx}</b> · ${label}</p>
    ${body}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#${id}-lbl", { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out" }, 0.05);
    tl.fromTo("#${id}-head", { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, 0.15);
    ${script}
    window.__timelines["${id}"] = tl;
  </script>
</template>
`;

// ── 01 Problem: a fluent answer whose citations fall apart one by one ──
function problem() {
  const rows = [{ y: 196, w: [380, 270], ok: true }, { y: 300, w: [400, 220], ok: false }, { y: 404, w: [350, 300], ok: false }];
  const sent = rows.map((r, i) => `
    <div class="sent" id="p-s${i}" style="top:${r.y}px">
      <i style="width:${r.w[0]}px"></i><i style="width:${r.w[1]}px"></i>
      <span class="chip ${r.ok ? "ok" : "bad"}" id="p-c${i}" style="left:${r.w[1] + 14}px">[${i + 1}]</span>
    </div>`).join("");
  const src = [
    `<div class="card src" id="p-d0" style="top:150px"><i></i><i class="hl" id="p-hl"></i><i></i><span class="pill ok" id="p-v0" style="left:20px;bottom:-18px">✓ Quote found</span></div>`,
    `<div class="card src" id="p-d1" style="top:286px"><i></i><i></i><i></i><b class="scan" id="p-scan"></b><span class="pill bad" id="p-v1" style="left:20px;bottom:-18px">Source never says it</span></div>`,
    `<div class="src ghost" id="p-d2" style="top:422px"><span class="pill bad" id="p-v2" style="left:20px;bottom:-18px">No such source</span></div>`,
  ].join("");
  const threads = [
    `<path id="p-t0" class="ok" d="M 462 244 C 600 244, 640 200, 780 200" />`,
    `<path id="p-t1" class="bad" d="M 434 348 C 600 348, 640 336, 780 336" />`,
    `<path id="p-t2" class="bad" d="M 514 452 C 620 452, 660 472, 780 472" />`,
  ].join("");
  return scene("problem", "Problem", 1, `
    #problem .answer { left: 72px; top: 130px; width: 560px; height: 380px; }
    #problem .answer .mono { position: absolute; left: 28px; top: 24px; }
    #problem .sent { position: absolute; left: 100px; display: flex; flex-direction: column; gap: 14px; }
    #problem .sent i { display: block; height: 16px; border-radius: 8px; background: #D9D4CB; }
    #problem .chip { position: absolute; top: 18px; padding: 4px 10px; border-radius: 10px; font: 700 18px 'JetBrains Mono', monospace; background: #fff; border: 2px solid ${INK}; }
    #problem .chip.bad { border-color: ${AMBER}; color: ${AMBER}; }
    #problem .src { position: absolute; left: 780px; width: 428px; height: 100px; padding: 20px 24px; display: flex; flex-direction: column; gap: 10px; }
    #problem .src i { display: block; height: 12px; border-radius: 6px; background: #E6E2DA; width: 80%; }
    #problem .src i.hl { background: ${AMBER}; width: 64%; transform-origin: left center; }
    #problem .ghost { border: 2.5px dashed #C9C3B8; border-radius: 18px; }
    #problem .scan { position: absolute; left: 0; top: 0; width: 5px; height: 100%; background: ${AMBER}; opacity: 0; }
    #problem path { fill: none; stroke-width: 3; stroke-dasharray: 420; stroke-dashoffset: 420; }
    #problem path.ok { stroke: ${INK}; } #problem path.bad { stroke: ${AMBER}; stroke-dasharray: 8 8; }
  `, `<svg class="layer" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${threads}</svg>
    <div class="card answer" id="p-ans"><span class="mono">Answer · written by the model</span></div>${sent}${src}
    <h2 class="head" id="problem-head">Fluent, cited, and wrong.</h2>`, `
    tl.fromTo("#p-ans", { x: -30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "power3.out" }, 0.1);
    ${[0, 1, 2].map((i) => `tl.fromTo("#p-s${i}", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, ${(0.3 + i * 0.12).toFixed(2)});`).join("\n    ")}
    tl.fromTo(["#p-d0", "#p-d1"], { x: 30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, stagger: 0.1, ease: "power3.out" }, 0.45);
    tl.fromTo("#p-d2", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.65);
    // citation 1 resolves
    tl.fromTo("#p-t0", { strokeDashoffset: 420 }, { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut" }, 0.8);
    tl.fromTo("#p-hl", { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: "power2.out" }, 1.2);
    tl.fromTo("#p-v0", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)" }, 1.35);
    // citation 2: the source is scanned and doesn't contain the claim
    tl.fromTo("#p-t1", { strokeDashoffset: 420 }, { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut" }, 1.55);
    tl.fromTo("#p-scan", { x: 0, opacity: 0.9 }, { x: 420, opacity: 0, duration: 0.6, ease: "power1.inOut" }, 1.95);
    tl.fromTo("#p-v1", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)" }, 2.45);
    tl.fromTo("#p-s1", { x: 0 }, { x: 6, duration: 0.06, yoyo: true, repeat: 5, ease: "none" }, 2.45);
    tl.to("#p-s1", { opacity: 0.35, duration: 0.3 }, 2.8);
    // citation 3 points at nothing
    tl.fromTo("#p-t2", { strokeDashoffset: 420 }, { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut" }, 2.6);
    tl.fromTo("#p-v2", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)" }, 3.1);
    tl.fromTo("#p-s2", { x: 0 }, { x: 6, duration: 0.06, yoyo: true, repeat: 5, ease: "none" }, 3.1);
    tl.to("#p-s2", { opacity: 0.35, duration: 0.3 }, 3.45);
  `);
}

// ── 02 Decision: hybrid retrieval into a three-check gate, replan loop ──
function decision() {
  const nodes = [["Plan", 72, 284], ["Research", 222, 284], ["BM25", 382, 234], ["Qdrant", 382, 334], ["RRF fuse", 532, 284], ["Rerank", 682, 284], ["Draft", 832, 284]];
  const n = nodes.map(([t, x, y], i) => `<div class="card node" id="d-n${i}" style="left:${x}px;top:${y}px">${t}</div>`).join("");
  const checks = ["Exact quote", "NLI entails", "Citation resolves"].map((c, i) => `<li id="d-k${i}"><span class="dot" id="d-kd${i}">✓</span>${c}</li>`).join("");
  return scene("decision", "Decision", 2, `
    #decision .node { width: 128px; height: 64px; display: grid; place-items: center; font: 700 19px Inter, sans-serif; border-radius: 16px; }
    #decision .gate { left: 990px; top: 196px; width: 218px; height: 240px; border: 3px solid ${AMBER}; padding: 20px 18px; }
    #decision .gate .mono { color: ${AMBER}; }
    #decision .gate ul { list-style: none; margin: 16px 0 0; padding: 0; display: flex; flex-direction: column; gap: 14px; font: 700 18px Inter, sans-serif; }
    #decision .gate li { display: flex; align-items: center; gap: 10px; }
    #decision .dot { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: #E6E2DA; color: transparent; font: 900 15px Inter, sans-serif; }
    #decision .ship { left: 1032px; top: 462px; }
    #decision .meta { position: absolute; left: 72px; top: 104px; }
    #decision path { fill: none; stroke: ${INK}; stroke-width: 2.5; }
    #decision path.loop { stroke: ${AMBER}; stroke-dasharray: 9 9; stroke-width: 3; }
    #decision .looplbl { position: absolute; left: 470px; top: 150px; font: 700 16px 'JetBrains Mono', monospace; letter-spacing: .1em; text-transform: uppercase; color: ${AMBER}; }
    #decision .pkt { position: absolute; left: 200px; top: 309px; width: 14px; height: 14px; border-radius: 50%; background: ${AMBER}; box-shadow: 0 0 0 6px #9C530433; }
  `, `<svg class="layer" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <path id="d-wire" d="M 200 316 L 222 316 M 350 316 C 366 316, 366 266, 382 266 M 350 316 C 366 316, 366 366, 382 366 M 510 266 C 522 266, 522 316, 532 316 M 510 366 C 522 366, 522 316, 532 316 M 660 316 L 682 316 M 810 316 L 832 316 M 960 316 L 990 316 M 1099 436 L 1099 462" />
      <path id="d-loop" class="loop" d="M 1099 196 C 1099 120, 136 120, 136 284" />
    </svg>
    <p class="mono meta" id="d-meta">9-node LangGraph · checkpointed · crash-resumable</p>
    <p class="looplbl" id="d-ll">Replan when a check fails</p>
    ${n}
    <div class="card gate" id="d-gate"><span class="mono">Gate</span><ul>${checks}</ul></div>
    <span class="pill ok ship" id="d-ship">Ship the answer</span>
    <span class="pkt" id="d-p0"></span><span class="pkt" id="d-p1"></span>
    <h2 class="head" id="decision-head">No claim ships without evidence.</h2>`, `
    tl.fromTo("#d-meta", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.15);
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `tl.fromTo("#d-n${i}", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out" }, ${(0.2 + i * 0.09).toFixed(2)});`).join("\n    ")}
    tl.fromTo("#d-wire", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5);
    tl.fromTo("#d-gate", { y: 20, opacity: 0, scale: 0.95 }, { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.6)" }, 0.85);
    tl.fromTo("#d-loop", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 1.1);
    tl.fromTo("#d-ll", { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, 1.2);
    tl.fromTo("#d-loop", { strokeDashoffset: 0 }, { strokeDashoffset: -90, duration: 2.8, ease: "none" }, 1.1);
    // evidence packets travel the pipeline into the gate
    tl.fromTo("#d-p0", { x: 0, opacity: 0 }, { x: 790, opacity: 1, duration: 1.3, ease: "power1.inOut" }, 1.0);
    tl.to("#d-p0", { opacity: 0, duration: 0.15 }, 2.3);
    tl.fromTo("#d-p1", { x: 0, opacity: 0 }, { x: 790, opacity: 1, duration: 1.3, ease: "power1.inOut" }, 1.45);
    tl.to("#d-p1", { opacity: 0, duration: 0.15 }, 2.75);
    ${[0, 1, 2].map((i) => `tl.to("#d-kd${i}", { backgroundColor: "${INK}", color: "#F4F2EE", duration: 0.2 }, ${(2.3 + i * 0.3).toFixed(2)});
    tl.fromTo("#d-kd${i}", { scale: 0.6 }, { scale: 1, duration: 0.3, ease: "back.out(3)" }, ${(2.3 + i * 0.3).toFixed(2)});`).join("\n    ")}
    tl.fromTo("#d-ship", { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: "back.out(2)" }, 3.3);
  `);
}

// ── 03 Trade-off: one claim fails, loops back, passes on attempt 2 ──
function tradeoff() {
  return scene("tradeoff", "Trade-off", 3, `
    #tradeoff .node { width: 190px; height: 86px; display: grid; place-items: center; font: 700 24px Inter, sans-serif; }
    #tradeoff .gate { border: 3px solid ${LINE}; }
    #tradeoff .att { position: absolute; left: 72px; top: 112px; font: 900 40px Inter, sans-serif; letter-spacing: -.02em; }
    #tradeoff path { fill: none; stroke: ${INK}; stroke-width: 3; }
    #tradeoff path.loop { stroke: ${AMBER}; stroke-dasharray: 9 9; }
    #tradeoff .back { position: absolute; left: 470px; top: 176px; font: 700 16px 'JetBrains Mono', monospace; letter-spacing: .1em; text-transform: uppercase; color: ${AMBER}; }
    #tradeoff .pkt { position: absolute; left: 352px; top: 326px; width: 22px; height: 22px; border-radius: 50%; background: ${AMBER}; box-shadow: 0 0 0 8px #9C530433; }
    #tradeoff .bar { position: absolute; left: 72px; top: 476px; width: 1136px; height: 10px; border-radius: 5px; background: #E6E2DA; }
    #tradeoff .bar i { display: block; height: 100%; border-radius: 5px; background: ${AMBER}; transform-origin: left center; }
    #tradeoff .barl { position: absolute; left: 72px; top: 496px; }
    #tradeoff .dlq { position: absolute; left: 902px; top: 384px; padding: 12px 18px; border: 2.5px dashed #C9C3B8; border-radius: 14px; font: 700 16px 'JetBrains Mono', monospace; letter-spacing: .06em; text-transform: uppercase; color: ${MUTED}; }
  `, `<svg class="layer" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <path d="M 352 337 L 1000 337" />
      <path class="loop" id="t-loop" d="M 735 294 C 735 160, 257 160, 257 294" />
    </svg>
    <p class="att" id="t-a1">Attempt 1 of 3</p><p class="att" id="t-a2" style="opacity:0">Attempt 2 of 3</p>
    <p class="back" id="t-back">Back to research</p>
    <div class="card node" style="left:162px;top:294px" id="t-r">Research</div>
    <div class="card node gate" style="left:640px;top:294px" id="t-g">Gate</div>
    <div class="card node" style="left:1018px;top:294px" id="t-s">Ship</div>
    <span class="pill bad" id="t-fail" style="left:630px;top:400px;opacity:0">NLI: not entailed</span>
    <span class="pill ok" id="t-pass" style="left:648px;top:400px;opacity:0">✓ All checks pass</span>
    <span class="dlq" id="t-dlq">Dead-letter queue after 3 tries</span>
    <span class="pkt" id="t-p"></span>
    <div class="bar"><i id="t-cost"></i></div><p class="mono barl" id="t-bl">Time and tokens grow with every loop</p>
    <h2 class="head" id="tradeoff-head">Slower on hard questions, never unsupported.</h2>`, `
    tl.fromTo(["#t-r", "#t-g", "#t-s"], { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, stagger: 0.08, ease: "power3.out" }, 0.1);
    tl.fromTo("#t-a1", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3 }, 0.2);
    tl.fromTo("#t-dlq", { opacity: 0 }, { opacity: 0.8, duration: 0.4 }, 0.4);
    tl.fromTo("#t-cost", { scaleX: 0.04 }, { scaleX: 0.3, duration: 0.9, ease: "none" }, 0.4);
    // attempt 1: research → gate, fails
    tl.fromTo("#t-p", { x: 0, y: 0 }, { x: 382, duration: 0.6, ease: "power1.in" }, 0.45);
    tl.to("#t-g", { borderColor: "${RED}", backgroundColor: "#FBEDEA", duration: 0.15 }, 1.05);
    tl.to("#t-fail", { opacity: 1, duration: 0.2 }, 1.05);
    tl.to("#t-p", { backgroundColor: "${RED}", duration: 0.1 }, 1.05);
    tl.to("#t-fail", { opacity: 0, duration: 0.2 }, 1.75);
    tl.to("#t-g", { borderColor: "${LINE}", backgroundColor: "#ffffff", duration: 0.2 }, 1.75);
    // the loop back to research
    tl.fromTo("#t-loop", { strokeDashoffset: 0 }, { strokeDashoffset: -54, duration: 0.8, ease: "none" }, 1.5);
    tl.fromTo("#t-back", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 1.55);
    tl.to("#t-p", { backgroundColor: "${AMBER}", duration: 0.1 }, 1.55);
    tl.to("#t-p", { x: -96, duration: 0.8, ease: "none" }, 1.55);
    tl.to("#t-p", { y: -150, duration: 0.4, ease: "sine.out" }, 1.55);
    tl.to("#t-p", { y: 0, duration: 0.4, ease: "sine.in" }, 1.95);
    tl.to("#t-back", { opacity: 0, duration: 0.2 }, 2.35);
    tl.to("#t-a1", { opacity: 0, duration: 0.15 }, 2.3);
    tl.to("#t-a2", { opacity: 1, duration: 0.2 }, 2.35);
    tl.to("#t-cost", { scaleX: 0.62, duration: 0.9, ease: "none" }, 1.4);
    // attempt 2: passes, ships
    tl.to("#t-p", { x: 382, duration: 0.5, ease: "power1.inOut" }, 2.4);
    tl.to("#t-g", { borderColor: "${INK}", duration: 0.15 }, 2.9);
    tl.to("#t-pass", { opacity: 1, duration: 0.2 }, 2.9);
    tl.to("#t-p", { x: 760, duration: 0.5, ease: "power1.inOut" }, 3.15);
    tl.to("#t-s", { borderColor: "${INK}", duration: 0.15 }, 3.6);
    tl.to("#t-cost", { scaleX: 0.78, duration: 0.6, ease: "none" }, 2.6);
  `);
}

// ── 04 Outcome: 30 missed evidence cells, 11 found before, 26 after ──
function outcome() {
  const cells = Array.from({ length: 30 }, (_, i) => {
    const x = 72 + (i % 6) * 70, y = 130 + Math.floor(i / 6) * 70;
    return `<i class="cell ${i < 11 ? "before" : i < 26 ? "after" : "miss"}" id="o-c${i}" style="left:${x}px;top:${y}px"></i>`;
  }).join("");
  const checks = ["5 MCP tools", "400+ backend tests", "Eval gate in CI"].map((c, i) => `<li id="o-k${i}"><svg viewBox="0 0 24 24" width="24" height="24"><path id="o-t${i}" d="M4 12.5 L10 18 L20 6" /></svg>${c}</li>`).join("");
  return scene("outcome", "Outcome", 4, `
    #outcome .cell { position: absolute; width: 58px; height: 58px; border-radius: 12px; background: #fff; border: 1.5px solid ${LINE}; }
    #outcome .cell.before { background: ${INK}; border-color: ${INK}; }
    #outcome .cap { position: absolute; left: 72px; top: 492px; width: 480px; white-space: nowrap; }
    #outcome .was { position: absolute; left: 580px; top: 136px; font: 900 54px/1 Inter, sans-serif; letter-spacing: -.03em; color: #B8B1A6; }
    #outcome .was s { text-decoration-thickness: 4px; }
    #outcome .big { position: absolute; left: 572px; top: 196px; font: 900 168px/1 Inter, sans-serif; letter-spacing: -0.06em; color: ${AMBER}; }
    #outcome .sub { position: absolute; left: 580px; top: 380px; width: 620px; margin: 0; font: 700 26px/1.25 Inter, sans-serif; }
    #outcome ul { position: absolute; left: 580px; top: 470px; margin: 0; padding: 0; list-style: none; display: flex; gap: 14px; }
    #outcome li { display: flex; align-items: center; gap: 10px; padding: 14px 18px; border-radius: 14px; background: #fff; border: 1.5px solid ${LINE}; font: 700 19px Inter, sans-serif; white-space: nowrap; }
    #outcome li svg path { fill: none; stroke: ${AMBER}; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 30; stroke-dashoffset: 30; }
    #outcome .head { font-size: 30px; bottom: 56px; color: ${MUTED}; font-weight: 700; letter-spacing: -.01em; }
  `, `${cells}<p class="mono cap" id="o-cap">30 evidence cells it used to miss</p>
    <div class="was" id="o-was"><s>36.7%</s></div><div class="big" id="o-big">36.7%</div>
    <p class="sub" id="o-sub">recall on 30 previously missed evidence cells, after hybrid retrieval: 26 of 30 found</p>
    <ul>${checks}</ul>
    <h2 class="head" id="outcome-head">Four are still missed, and they are counted, not hidden.</h2>`, `
    ${Array.from({ length: 30 }, (_, i) => `tl.fromTo("#o-c${i}", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: "back.out(2)" }, ${(0.1 + i * 0.012).toFixed(3)});`).join("\n    ")}
    tl.fromTo("#o-cap", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.3);
    tl.fromTo("#o-big", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "power4.out" }, 0.35);
    tl.fromTo("#o-was", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.0);
    ${Array.from({ length: 15 }, (_, k) => `tl.to("#o-c${11 + k}", { backgroundColor: "${AMBER}", borderColor: "${AMBER}", duration: 0.18 }, ${(1.0 + k * 0.08).toFixed(2)});`).join("\n    ")}
    const counter = { n: 36.7 };
    tl.fromTo(counter, { n: 36.7 }, { n: 86.7, duration: 1.2, ease: "power2.out", onUpdate: () => { document.getElementById("o-big").textContent = counter.n.toFixed(1) + "%"; } }, 1.0);
    tl.fromTo("#o-sub", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "power3.out" }, 1.6);
    ${[0, 1, 2].map((i) => `tl.fromTo("#o-k${i}", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: "power3.out" }, ${(2.2 + i * 0.15).toFixed(2)});
    tl.fromTo("#o-t${i}", { strokeDashoffset: 30 }, { strokeDashoffset: 0, duration: 0.3 }, ${(2.35 + i * 0.15).toFixed(2)});`).join("\n    ")}
    tl.fromTo("#outcome-head", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, 2.8);
  `);
}

const ids = ["problem", "decision", "tradeoff", "outcome"];
const index = `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Veriscope decision film</title><script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script></head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${SCENE * 4}" data-fps="30" data-width="${W}" data-height="${H}">
${ids.map((id, i) => `      <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${i * SCENE}" data-duration="${SCENE}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>`).join("\n")}
    </div>
    <script>window.__timelines["main"] = gsap.timeline({ paused: true });</script>
  </body>
</html>
`;
mkdirSync(join("veriscope", "compositions"), { recursive: true });
writeFileSync(join("veriscope", "index.html"), index);
writeFileSync(join("veriscope", "compositions", "problem.html"), problem());
writeFileSync(join("veriscope", "compositions", "decision.html"), decision());
writeFileSync(join("veriscope", "compositions", "tradeoff.html"), tradeoff());
writeFileSync(join("veriscope", "compositions", "outcome.html"), outcome());
console.log("wrote veriscope");
