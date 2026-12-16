"use client";

// VeriscopeScene — Veriscope's chapter in the decision film, drawn in code
// instead of a video: no download, crisp at any size, synced to the beat.
//
//   problem   a fluent answer whose citations fall apart one by one
//   decision  the pipeline: hybrid retrieval feeding a three-check gate,
//             with the replan loop back to research
//   tradeoff  one claim fails the gate, loops back, passes on attempt 2;
//             a third failure would go to the dead-letter queue
//   outcome   30 previously missed evidence cells: 11 found before (36.7%),
//             26 after hybrid retrieval (86.7%)
//
// Only the active beat is mounted, so at most one small SVG animates.
// Reduced motion: every beat renders its final state, nothing moves.

import type { FilmBeatKey } from "@/config/portfolio";

const W = 1600, H = 900;

function Problem() {
  const rows = [
    { y: 250, w: [520, 380], chip: 1, ok: true },
    { y: 430, w: [560, 300], chip: 2, ok: false },
    { y: 610, w: [480, 420], chip: 3, ok: false },
  ];
  return (
    <g className="vsc-problem">
      <rect x={90} y={130} width={760} height={640} rx={28} className="vsc-card" />
      <text x={130} y={190} className="vsc-label">ANSWER · WRITTEN BY THE MODEL</text>
      {rows.map((r, i) => (
        <g key={r.chip} className={`vsc-sentence ${r.ok ? "" : "vsc-glitch"}`} style={{ animationDelay: `${0.9 + i * 0.9}s` }}>
          <rect x={130} y={r.y} width={r.w[0]} height={22} rx={11} className="vsc-line" />
          <rect x={130} y={r.y + 44} width={r.w[1]} height={22} rx={11} className="vsc-line" />
          <g transform={`translate(${150 + r.w[1]}, ${r.y + 34})`}>
            <rect width={64} height={42} rx={10} className={`vsc-chip ${r.ok ? "is-ok" : "is-bad"}`} style={{ animationDelay: `${0.6 + i * 0.9}s` }} />
            <text x={32} y={29} textAnchor="middle" className="vsc-chiptext">[{r.chip}]</text>
          </g>
        </g>
      ))}
      {/* threads from each citation to its source */}
      <path d="M 734 293 C 900 293, 900 230, 1050 230" className="vsc-thread is-ok" style={{ animationDelay: "0.3s" }} />
      <path d="M 594 473 C 860 473, 860 450, 1050 450" className="vsc-thread is-bad" style={{ animationDelay: "1.2s" }} />
      <path d="M 714 653 C 880 653, 900 690, 1050 690" className="vsc-thread is-bad" style={{ animationDelay: "2.1s" }} />

      <g className="vsc-doc">
        <rect x={1050} y={150} width={440} height={170} rx={20} className="vsc-card" />
        <rect x={1080} y={190} width={330} height={14} rx={7} className="vsc-line vsc-line--dim" />
        <rect x={1080} y={222} width={290} height={14} rx={7} className="vsc-quote" />
        <rect x={1080} y={254} width={360} height={14} rx={7} className="vsc-line vsc-line--dim" />
        <text x={1080} y={300} className="vsc-verdict is-ok" style={{ animationDelay: "0.9s" }}>QUOTE FOUND</text>
      </g>
      <g className="vsc-doc">
        <rect x={1050} y={370} width={440} height={170} rx={20} className="vsc-card" />
        <rect x={1080} y={410} width={340} height={14} rx={7} className="vsc-line vsc-line--dim" />
        <rect x={1080} y={442} width={300} height={14} rx={7} className="vsc-line vsc-line--dim" />
        <rect x={1080} y={474} width={350} height={14} rx={7} className="vsc-line vsc-line--dim" />
        <rect x={1050} y={370} width={6} height={170} className="vsc-scanline" style={{ animationDelay: "1.4s" }} />
        <text x={1080} y={520} className="vsc-verdict is-bad" style={{ animationDelay: "2.2s" }}>SOURCE NEVER SAYS IT</text>
      </g>
      <g className="vsc-doc">
        <rect x={1050} y={590} width={440} height={170} rx={20} className="vsc-ghost" />
        <text x={1270} y={690} textAnchor="middle" className="vsc-verdict is-bad" style={{ animationDelay: "3.1s" }}>NO SUCH SOURCE</text>
      </g>
      <text x={90} y={835} className="vsc-caption">Fluent, cited and wrong, and the reader can&apos;t tell which sentence to trust.</text>
    </g>
  );
}

const PIPE = [
  { x: 70, label: "PLAN" },
  { x: 270, label: "RESEARCH" },
  { x: 700, label: "FUSE · RRF" },
  { x: 900, label: "RERANK" },
  { x: 1100, label: "DRAFT" },
];

function Decision() {
  return (
    <g className="vsc-decision">
      <text x={70} y={110} className="vsc-label">9-NODE LANGGRAPH PIPELINE · CHECKPOINTED, CRASH-RESUMABLE</text>
      {/* replan loop */}
      <path d="M 1405 330 C 1405 180, 160 180, 160 405" className="vsc-loop" />
      <text x={775} y={205} textAnchor="middle" className="vsc-label vsc-label--amber">REPLAN WHEN A CHECK FAILS</text>
      {/* main wire */}
      <path id="vsc-wire" d="M 160 450 L 1500 450" className="vsc-wire" />
      <path d="M 460 450 C 500 450, 500 370, 545 370 M 460 450 C 500 450, 500 530, 545 530 M 655 370 C 690 370, 690 450, 700 450 M 655 530 C 690 530, 690 450, 700 450" className="vsc-wire" />
      {/* packets on the wire */}
      {[0, 1.1, 2.2].map((d) => (
        <circle key={d} r={9} className="vsc-packet">
          <animateMotion dur="3.3s" begin={`${d}s`} repeatCount="indefinite" path="M 250 450 L 1290 450" />
        </circle>
      ))}
      {PIPE.map((n, i) => (
        <g key={n.label} className="vsc-node" style={{ animationDelay: `${i * 0.18}s` }}>
          <rect x={n.x} y={405} width={180} height={90} rx={18} />
          <text x={n.x + 90} y={458} textAnchor="middle">{n.label}</text>
        </g>
      ))}
      {[{ y: 330, t: "BM25" }, { y: 490, t: "QDRANT DENSE" }].map((n, i) => (
        <g key={n.t} className="vsc-node vsc-node--small" style={{ animationDelay: `${0.3 + i * 0.12}s` }}>
          <rect x={545} y={n.y} width={110} height={80} rx={16} />
          <text x={600} y={n.y + 46} textAnchor="middle">{n.t}</text>
        </g>
      ))}
      {/* the gate */}
      <g className="vsc-gate">
        <rect x={1290} y={330} width={230} height={240} rx={22} />
        <text x={1405} y={372} textAnchor="middle" className="vsc-label">GATE</text>
        {["EXACT QUOTE", "NLI ENTAILS", "CITATION OK"].map((c, i) => (
          <g key={c} className="vsc-check" style={{ animationDelay: `${1.6 + i * 0.5}s` }}>
            <circle cx={1318} cy={420 + i * 50} r={10} />
            <text x={1338} y={426 + i * 50}>{c}</text>
          </g>
        ))}
      </g>
      <g className="vsc-node vsc-node--ship" style={{ animationDelay: "1.2s" }}>
        <rect x={1290} y={640} width={230} height={70} rx={18} />
        <text x={1405} y={684} textAnchor="middle">SHIP ANSWER</text>
      </g>
      <path d="M 1405 570 L 1405 640" className="vsc-wire" />
      <text x={70} y={835} className="vsc-caption">No claim ships without all three checks. PII is masked before any text reaches a model or a log.</text>
    </g>
  );
}

function Tradeoff() {
  // One path: research → gate (fails) → arc back → gate again (passes) → ship.
  const path = "M 470 450 L 1000 450 Q 735 120 470 450 L 1000 450 L 1390 450";
  return (
    <g className="vsc-tradeoff">
      <text x={70} y={110} className="vsc-label">ONE CLAIM, TWO ATTEMPTS</text>
      <path d="M 1000 450 Q 735 120 470 450" className="vsc-loop" />
      <path d="M 470 450 L 1390 450" className="vsc-wire" />
      <g className="vsc-node"><rect x={290} y={405} width={180} height={90} rx={18} /><text x={380} y={458} textAnchor="middle">RESEARCH</text></g>
      <g className="vsc-gate vsc-gate--cycle"><rect x={1000} y={390} width={150} height={120} rx={20} /><text x={1075} y={458} textAnchor="middle" className="vsc-label">GATE</text></g>
      <g className="vsc-node vsc-node--ship"><rect x={1390} y={405} width={160} height={90} rx={18} /><text x={1470} y={458} textAnchor="middle">SHIP</text></g>
      <text x={1075} y={560} textAnchor="middle" className="vsc-flash is-bad">NLI: NOT ENTAILED</text>
      <text x={1075} y={560} textAnchor="middle" className="vsc-flash is-ok">ALL CHECKS PASS</text>
      <text x={735} y={250} textAnchor="middle" className="vsc-label vsc-label--amber">BACK TO RESEARCH</text>
      <g className="vsc-attempts">
        <text x={70} y={210} className="vsc-attempt a1">ATTEMPT 1 / 3</text>
        <text x={70} y={210} className="vsc-attempt a2">ATTEMPT 2 / 3</text>
      </g>
      <circle r={13} className="vsc-packet vsc-packet--big">
        <animateMotion dur="8s" repeatCount="indefinite" path={path} calcMode="linear"
          keyPoints="0;0.25;0.25;0.57;0.82;0.82;1;1" keyTimes="0;0.18;0.3;0.48;0.6;0.66;0.78;1" />
      </circle>
      {/* cost of the loop */}
      <rect x={290} y={660} width={1260} height={14} rx={7} className="vsc-line vsc-line--dim" />
      <rect x={290} y={660} width={1260} height={14} rx={7} className="vsc-cost" />
      <text x={290} y={720} className="vsc-label">TIME AND TOKENS GROW WITH EVERY LOOP</text>
      <g className="vsc-dlq">
        <rect x={1180} y={740} width={370} height={70} rx={16} className="vsc-ghost" />
        <text x={1365} y={783} textAnchor="middle" className="vsc-label">DEAD-LETTER QUEUE · 3 TRIES</text>
      </g>
      <text x={70} y={835} className="vsc-caption">Slower on hard questions, never unsupported.</text>
    </g>
  );
}

function Outcome() {
  const cells = Array.from({ length: 30 }, (_, i) => i);
  return (
    <g className="vsc-outcome">
      <text x={90} y={130} className="vsc-label">30 EVIDENCE CELLS THE PIPELINE USED TO MISS</text>
      {cells.map((i) => {
        const col = i % 6, row = Math.floor(i / 6);
        const cls = i < 11 ? "is-before" : i < 26 ? "is-after" : "is-missed";
        return <rect key={i} x={90 + col * 104} y={180 + row * 104} width={88} height={88} rx={16} className={`vsc-cell ${cls}`} style={{ animationDelay: `${0.8 + (i - 11) * 0.09}s` }} />;
      })}
      <g transform="translate(860, 0)">
        <text x={0} y={300} className="vsc-big vsc-big--before">36.7%</text>
        <text x={0} y={350} className="vsc-label">BEFORE · 11 OF 30 FOUND</text>
        <text x={0} y={520} className="vsc-big vsc-big--after">86.7%</text>
        <text x={0} y={570} className="vsc-label vsc-label--teal">AFTER HYBRID RETRIEVAL · 26 OF 30</text>
        {["5 MCP TOOLS", "400+ BACKEND TESTS", "EVAL GATE IN CI"].map((t, i) => (
          <g key={t} className="vsc-tag" style={{ animationDelay: `${2.6 + i * 0.2}s` }} transform={`translate(${i * 232}, 640)`}>
            <rect width={216} height={56} rx={28} />
            <text x={108} y={35} textAnchor="middle">{t}</text>
          </g>
        ))}
      </g>
      <text x={90} y={835} className="vsc-caption">Four cells are still missed, and they are counted, not hidden.</text>
    </g>
  );
}

export default function VeriscopeScene({ beat, reduced = false, label }: { beat: FilmBeatKey; reduced?: boolean; label: string }) {
  return (
    <svg className={`vsc ${reduced ? "vsc--still" : ""}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="vsc-glow" cx="70%" cy="30%" r="80%">
          <stop offset="0" stopColor="#123a36" />
          <stop offset="1" stopColor="#0b0d12" />
        </radialGradient>
        <pattern id="vsc-dots" width="40" height="40" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.6" fill="#ffffff" opacity=".06" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#vsc-glow)" />
      <rect width={W} height={H} fill="url(#vsc-dots)" />
      <g key={beat} className="vsc-beat">
        {beat === "problem" && <Problem />}
        {beat === "decision" && <Decision />}
        {beat === "tradeoff" && <Tradeoff />}
        {beat === "outcome" && <Outcome />}
      </g>
    </svg>
  );
}
