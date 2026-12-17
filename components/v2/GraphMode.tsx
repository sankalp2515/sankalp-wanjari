"use client";

// GraphMode v2 — the portfolio as a semantic knowledge graph.
//
// v1 drew a category tree: hubs with leaves hanging off them. Pretty, but it
// only said "these things exist". v2 draws the thing a résumé can never show —
// WHY the parts hold each other up. Every line is a typed relationship
// (GraphEdge) carrying a relation, a strength, and a note explaining itself,
// so clicking a node opens a relationship inspector rather than a popup.
//
// Kept from v1 (deliberately): starfield, orbit controls, static precomputed
// layout (no physics — the graph must be cheap), the three.js architecture it
// shares with NeuralField, node cards, "Open in portfolio", and the guided
// tour. Everything else is new.
//
// Lazy-mounted only when opened; shares the three.js chunk with NeuralField,
// so entering graph mode costs no extra vendor weight.

import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import * as THREE from "three";
import { suspendPageRendering } from "@/lib/renderActivity";
import { X, ArrowRight, Play, Square, Volume2, VolumeX, Info, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { projects, research, experience, education, graphLinks } from "@/config/portfolio";
import { helios } from "@/lib/voice";
import { GRAPH_TOUR } from "@/lib/cinema/graphTourScript";
import CanvasLifecycle from "./CanvasLifecycle";

// Minimal structural type for the OrbitControls instance we drive
interface ControlsLike { target: THREE.Vector3; update: () => void }

// ── Space: twinkling stars, a slow nebula and a shared glow sprite ──
// No postprocessing pass: every glow is an additive sprite or a fresnel
// shader, so the whole scene stays a handful of cheap draw calls.
const STAR_COUNT = 1400;
function makeStars() {
  let seed = 1337;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pos = new Float32Array(STAR_COUNT * 3);
  const size = new Float32Array(STAR_COUNT);
  const phase = new Float32Array(STAR_COUNT);
  const tint = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 18 + rand() * 30;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
    pos[i * 3 + 2] = r * Math.cos(phi);
    size[i] = rand() < 0.06 ? 2.4 + rand() * 2 : 0.6 + rand() * 1.2;
    phase[i] = rand() * Math.PI * 2;
    tint[i] = rand();
  }
  return { pos, size, phase, tint };
}
const STARS = makeStars();

const STAR_VERT = /* glsl */ `
  attribute float aSize; attribute float aPhase; attribute float aTint;
  uniform float uTime; varying float vTwinkle; varying float vTint;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vTwinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aTint) + aPhase);
    vTint = aTint;
    gl_PointSize = aSize * vTwinkle * (220.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const STAR_FRAG = /* glsl */ `
  varying float vTwinkle; varying float vTint;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    vec3 warm = vec3(1.0, 0.86, 0.66), cool = vec3(0.7, 0.88, 1.0);
    gl_FragColor = vec4(mix(warm, cool, vTint), a * a * 0.75 * vTwinkle);
  }`;

function Starfield() {
  const ref = useRef<THREE.Points>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame((state, delta) => {
    if (mat.current) mat.current.uniforms.uTime.value = state.clock.elapsedTime;
    if (ref.current) ref.current.rotation.y += delta * 0.006;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[STARS.pos, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[STARS.size, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[STARS.phase, 1]} />
        <bufferAttribute attach="attributes-aTint" args={[STARS.tint, 1]} />
      </bufferGeometry>
      <shaderMaterial ref={mat} vertexShader={STAR_VERT} fragmentShader={STAR_FRAG} uniforms={uniforms}
        transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

const NEBULA_VERT = /* glsl */ `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NEBULA_FRAG = /* glsl */ `
  varying vec3 vDir; uniform float uTime;
  float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { v += a * n(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec3 p = vDir * 2.2 + vec3(uTime * 0.01, 0.0, uTime * 0.006);
    float c1 = smoothstep(0.52, 0.95, fbm(p));
    float c2 = smoothstep(0.55, 0.98, fbm(p * 1.4 + 7.3));
    vec3 col = vec3(0.020, 0.022, 0.030);
    col += vec3(0.55, 0.30, 0.05) * c1 * 0.22;
    col += vec3(0.05, 0.38, 0.34) * c2 * 0.20;
    col += vec3(0.30, 0.22, 0.55) * c1 * c2 * 0.25;
    gl_FragColor = vec4(col, 1.0);
  }`;

function Nebula() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame((state) => { if (mat.current) mat.current.uniforms.uTime.value = state.clock.elapsedTime; });
  return (
    <mesh renderOrder={-1}>
      <sphereGeometry args={[60, 32, 16]} />
      <shaderMaterial ref={mat} vertexShader={NEBULA_VERT} fragmentShader={NEBULA_FRAG} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
}

let glowTex: THREE.Texture | null = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.18, "rgba(255,255,255,.55)");
  grd.addColorStop(0.45, "rgba(255,255,255,.14)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

// ── Semantic model ──────────────────────────────────────────────

type Relation =
  | "demonstrates"
  | "built_with"
  | "career"
  | "education"
  | "research"
  | "frontend"
  | "backend"
  | "product"
  | "validated_by"
  | "inspired_by";

interface GraphEdge {
  from: string;
  to: string;
  relation: Relation;
  strength: 1 | 2 | 3;
  note: string;
}

type NodeKind = "root" | "hub" | "project" | "research" | "career" | "education" | "capability";

interface GNode {
  id: string;
  kind: NodeKind;
  label: string;
  sub?: string;
  desc: string;
  color: string;
  size: number;
  pos: [number, number, number];
  action?: { event: "stage:nav" | "stage:case"; detail: string };
}

// Palette. Colour follows IDENTITY (which family a node belongs to), never the
// relation: five hues in a fixed order, validated with the dataviz skill's
// validate_palette.js on the dark surface #0E0D0B (lightness band 0.48-0.67,
// chroma floor, adjacent CVD separation and normal-vision floor all PASS).
// Links are neutral at rest and take the focused node's hue only on focus, so
// the resting view is calm instead of a rainbow of ten relation colours.
const AMBER = "#C28014";  // Work
const TEAL = "#1FA896";   // Capabilities
const GREEN = "#3AA564";  // Career
const ORANGE = "#4C98E6"; // Credentials (blue; the old orange sat beside amber)
const VIOLET = "#8C7CF0"; // Research
const INK = "#F8F3EA";
const LINK_REST = "#8F877A";

// Node-family legend: identity hues in their fixed order.
const FAMILY_LEGEND: { label: string; color: string }[] = [
  { label: "Work", color: AMBER },
  { label: "Capabilities", color: TEAL },
  { label: "Research", color: VIOLET },
  { label: "Career", color: GREEN },
  { label: "Credentials", color: ORANGE },
];

// Edge colour + human meaning per relation. This object is the single source
// for both the renderer and the on-screen legend, so they can never drift.
const RELATION_META: Record<Relation, { color: string; label: string; group: string; meaning: string }> = {
  demonstrates: { color: "#F5A623", label: "demonstrates", group: "Product", meaning: "This node is proof of that capability in production." },
  built_with: { color: "#2DC7B0", label: "built with", group: "Engineering", meaning: "The system was built on this capability." },
  career: { color: "#5FD08A", label: "career", group: "Career", meaning: "Professional experience that shaped the work." },
  education: { color: "#FF8A5C", label: "education", group: "Education", meaning: "Formal grounding behind the capability." },
  research: { color: "#9B8CFF", label: "research", group: "Research", meaning: "Published work supporting the claim." },
  frontend: { color: "#6FB7FF", label: "frontend", group: "Engineering", meaning: "Interface and interaction engineering." },
  backend: { color: "#7FE3C7", label: "backend", group: "Engineering", meaning: "Services, data, and runtime engineering." },
  product: { color: "#FFD166", label: "product", group: "Product", meaning: "Strategy, positioning, and outcome thinking." },
  validated_by: { color: "#4ADE80", label: "validated by", group: "Research", meaning: "Evidence — tests, evals, or benchmarks — backs this." },
  inspired_by: { color: "#FF9BD2", label: "inspired by", group: "Research", meaning: "An earlier idea that seeded this one." },
};


// ── Layout helpers (precomputed — no physics engine needed) ─────

function polar(angleDeg: number, r: number, y: number): [number, number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}

/** Evenly spaced ring around a hub, with a gentle vertical wave so a large
 *  ring (the nine capabilities) reads as a sculpted constellation, not a disc. */
function orbit(
  hub: [number, number, number],
  i: number,
  n: number,
  r: number,
  phase = 0,
  wave = 0.42,
): [number, number, number] {
  const a = phase + (i / n) * Math.PI * 2;
  return [
    hub[0] + Math.cos(a) * r,
    hub[1] + Math.sin(a * 2) * wave,
    hub[2] + Math.sin(a) * r,
  ];
}

// The nine capabilities that actually describe the work. Ordered so related
// disciplines sit next to each other around the Skills hub: AI craft first,
// then platform, then engineering, then product.
const CAPABILITIES: { id: string; label: string; desc: string }[] = [
  { id: "cap-agentic", label: "Agentic AI", desc: "Multi-agent orchestration with LangGraph — planning, tool use, self-repair, and hard failure boundaries." },
  { id: "cap-rag", label: "RAG Systems", desc: "Retrieval pipelines with vector search, chunking strategy, and verification gates before anything is claimed as fact." },
  { id: "cap-finetune", label: "LLM Fine-Tuning", desc: "LoRA and DPO training for structured, schema-faithful model outputs." },
  { id: "cap-infra", label: "AI Infrastructure", desc: "Provider fallback, circuit breakers, caching, sandboxed execution, containers, and cost/latency tracing." },
  { id: "cap-eval", label: "Evaluation", desc: "Test harnesses, LLM evaluation gates, and benchmarking — the discipline that turns a demo into a system." },
  { id: "cap-devplat", label: "Developer Platforms", desc: "Tooling other engineers run: local model platforms, SQL optimisation, benchmarking surfaces." },
  { id: "cap-backend", label: "Backend Engineering", desc: "Python, FastAPI, SQL, data pipelines, and enterprise-grade migration tooling." },
  { id: "cap-frontend", label: "Frontend Systems", desc: "Next.js and TypeScript interfaces built for performance and motion, not just layout." },
  { id: "cap-product", label: "Product Strategy", desc: "AI product lifecycle, positioning, and deciding what is worth building at all." },
];

// Legacy skill-cluster ids still referenced by config/portfolio.ts graphLinks.
// Mapping them keeps the config file authoritative without needing an edit.
const LEGACY_SKILL_ALIAS: Record<string, string> = {
  "sk-0": "cap-agentic",
  "sk-1": "cap-infra",
  "sk-2": "cap-product",
};

// ── buildGraph — typed nodes + semantic, de-duplicated edges ────

function buildGraph(): { nodes: GNode[]; edges: GraphEdge[]; adjacency: Map<string, GraphEdge[]> } {
  // Hubs sit on a wide ring with staggered heights so no two clusters ever
  // project onto the same patch of screen. Skills sits further out because it
  // carries nine capabilities and needs the room.
  const HUB_WORK = polar(90, 3.4, 0.65);
  const HUB_RESEARCH = polar(162, 3.4, -0.6);
  const HUB_CAREER = polar(234, 3.4, 0.5);
  const HUB_EDU = polar(306, 3.4, -0.65);
  const HUB_SKILLS = polar(18, 4.3, 0.2);

  const hubs: GNode[] = [
    { id: "hub-work", kind: "hub", label: "Work", desc: "Production AI systems — each one opens a full technical breakdown.", color: AMBER, size: 0.21, pos: HUB_WORK, action: { event: "stage:nav", detail: "work" } },
    { id: "hub-research", kind: "hub", label: "Research", desc: "Two peer-reviewed papers (2023) standing behind the engineering claims.", color: VIOLET, size: 0.2, pos: HUB_RESEARCH, action: { event: "stage:nav", detail: "research" } },
    { id: "hub-career", kind: "hub", label: "Career", desc: "Three years at FIS Global plus an earlier data internship.", color: GREEN, size: 0.2, pos: HUB_CAREER, action: { event: "stage:nav", detail: "arc" } },
    { id: "hub-education", kind: "hub", label: "Credentials", desc: "IIIT Pune AI/ML honours engineering + the BITSoM AI product programme.", color: ORANGE, size: 0.19, pos: HUB_EDU, action: { event: "stage:nav", detail: "education" } },
    { id: "hub-skills", kind: "hub", label: "Capabilities", desc: "Nine capabilities that describe the work — each one wired to the systems that prove it.", color: TEAL, size: 0.2, pos: HUB_SKILLS, action: { event: "stage:nav", detail: "skills" } },
  ];

  const nodes: GNode[] = [
    { id: "me", kind: "root", label: "Sankalp", sub: "AI Engineer · AI PM", desc: "I build AI products — from model to market. Everything on this map connects back here.", color: INK, size: 0.3, pos: [0, 0, 0] },
    ...hubs,
    ...projects.map((p, i): GNode => ({
      id: `p-${p.id}`,
      kind: "project",
      label: p.name,
      sub: `${p.category} · ${p.year}`,
      desc: p.description,
      color: AMBER,
      size: 0.14,
      pos: orbit(HUB_WORK, i, projects.length, 1.65, 0.5, 0.4),
      action: { event: "stage:case", detail: p.id },
    })),
    ...research.map((r, i): GNode => ({
      id: r.id,
      kind: "research",
      label: r.title.length > 34 ? r.title.slice(0, 32) + "…" : r.title,
      sub: `${r.journal} · ${r.year}`,
      desc: r.abstract,
      color: VIOLET,
      size: 0.12,
      pos: orbit(HUB_RESEARCH, i, Math.max(research.length, 2), 1.35, 1.2, 0.32),
      action: { event: "stage:nav", detail: "research" },
    })),
    ...experience.map((e, i): GNode => ({
      id: `e-${i}`,
      kind: "career",
      label: e.company,
      sub: e.title,
      desc: e.description,
      color: GREEN,
      size: 0.12,
      pos: orbit(HUB_CAREER, i, Math.max(experience.length, 2), 1.35, 2, 0.32),
      action: { event: "stage:nav", detail: "arc" },
    })),
    {
      id: "edu-degree",
      kind: "education",
      label: education.degree.school,
      sub: "B.E. + AI/ML Honors",
      desc: education.degree.description,
      color: ORANGE,
      size: 0.12,
      pos: orbit(HUB_EDU, 0, 2, 1.35, 2.6, 0.32),
      action: { event: "stage:nav", detail: "education" },
    },
    {
      id: "edu-cert",
      kind: "education",
      label: "BITSoM",
      sub: "AI Product Management",
      desc: education.featuredCert.description,
      color: ORANGE,
      size: 0.12,
      pos: orbit(HUB_EDU, 1, 2, 1.35, 2.6, 0.32),
      action: { event: "stage:nav", detail: "education" },
    },
    ...CAPABILITIES.map((c, i): GNode => ({
      id: c.id,
      kind: "capability",
      label: c.label,
      desc: c.desc,
      color: TEAL,
      size: 0.115,
      pos: orbit(HUB_SKILLS, i, CAPABILITIES.length, 2.05, 0.25, 0.58),
      action: { event: "stage:nav", detail: "skills" },
    })),
  ];

  const byId = new Map(nodes.map((n) => [n.id, n]));

  // Edges go through a Map keyed by an undirected pair, so a relationship
  // declared twice (once here, once in config) is drawn exactly once. The
  // stronger declaration wins — a link's importance is the max of its claims.
  const edgeMap = new Map<string, GraphEdge>();
  const link = (from: string, to: string, relation: Relation, strength: 1 | 2 | 3, note: string) => {
    if (!byId.has(from) || !byId.has(to) || from === to) return; // config can never break the render
    const key = [from, to].sort().join("::");
    const existing = edgeMap.get(key);
    if (existing && existing.strength >= strength) return;
    edgeMap.set(key, { from, to, relation, strength, note });
  };

  // 1. Spine — the root to each hub.
  link("me", "hub-work", "demonstrates", 3, `The work is the argument: ${projects.length} engineering systems with inspectable technical breakdowns.`);
  link("me", "hub-research", "research", 3, "Two published papers put peer review behind the engineering.");
  link("me", "hub-career", "career", 3, "Three years of enterprise delivery is where the reliability instinct came from.");
  link("me", "hub-education", "education", 3, "AI/ML honours engineering plus an executive AI product programme.");
  link("me", "hub-skills", "built_with", 3, "Nine capabilities — every one of them attached to something shipped.");

  // 2. Hubs to their members.
  for (const p of projects) link("hub-work", `p-${p.id}`, "demonstrates", 2, `${p.name} — ${p.category}, ${p.year}.`);
  for (const r of research) link("hub-research", r.id, "research", 2, `Published in ${r.journal}, ${r.year}.`);
  experience.forEach((e, i) => link("hub-career", `e-${i}`, "career", 2, `${e.title} at ${e.company}.`));
  link("hub-education", "edu-degree", "education", 2, "Four years of computer engineering with an AI/ML honours track.");
  link("hub-education", "edu-cert", "education", 2, "Executive certification in Generative & Agentic AI product management.");

  // 3. Capabilities hang off the Skills hub, typed by discipline.
  for (const c of CAPABILITIES) {
    const rel: Relation =
      c.id === "cap-frontend" ? "frontend"
        : c.id === "cap-backend" ? "backend"
          : c.id === "cap-product" ? "product"
            : "built_with";
    link("hub-skills", c.id, rel, 2, c.desc);
  }

  // 4. The point of the whole view — capabilities wired to the systems that
  //    prove them. Every note is a claim you can go and check in the work.
  link("p-007", "cap-agentic", "demonstrates", 3, "IntentSeal checks agent inputs and tool calls against the user's intent.");
  link("p-007", "cap-eval", "validated_by", 3, "Published detection and detectors-off assurance results expose both coverage and limitations.");
  link("p-008", "cap-infra", "built_with", 3, "Abide runs on Cloud Run with Cloud SQL state and BigQuery audit receipts.");
  link("p-008", "cap-agentic", "demonstrates", 3, "Grounded work orders constrain live Google ADK agents at the tool boundary.");
  link("p-009", "cap-product", "demonstrates", 3, "CaseProof follows a payment-scam complaint through analyst work, independent review and owned follow-up.");
  link("p-009", "cap-backend", "backend", 3, "Deterministic financial controls, revision-bound approvals and durable delivery in a synthetic staging prototype.");
  link("p-001", "cap-agentic", "built_with", 3, "Ten LangGraph agents, one per pipeline stage, with the LLM driving every decision.");
  link("p-001", "cap-infra", "built_with", 2, "Six-provider LLM fallback, circuit breaker with cooldown, and a network-isolated sandbox.");
  link("p-001", "cap-eval", "validated_by", 3, "132 automated tests including a full end-to-end LangGraph harness.");
  link("p-001", "cap-backend", "backend", 2, "FastAPI service with MLflow registry and Prometheus tracing behind it.");

  link("p-002", "cap-rag", "built_with", 3, "Retrieval over Qdrant with a verification gate before anything is stated as fact.");
  link("p-002", "cap-agentic", "built_with", 2, "A research loop that plans, retrieves, and re-checks itself instead of answering once.");
  link("p-002", "cap-eval", "validated_by", 2, "Claims are gated on verification, not on model confidence.");
  link("p-002", "cap-backend", "backend", 2, "Async FastAPI, Redis queues with a dead-letter queue, and Docker Compose carry the pipeline.");
  link("p-002", "cap-infra", "built_with", 2, "OpenTelemetry, Langfuse and Prometheus trace every call; idempotency keys and token buckets protect the API.");

  link("p-003", "cap-finetune", "built_with", 3, "LoRA plus DPO training to make structured outputs schema-faithful.");
  link("p-003", "cap-eval", "validated_by", 2, "Structured-output accuracy is measured, not asserted.");
  link("p-003", "cap-infra", "built_with", 2, "Training and serving wrapped in reproducible, containerised runs.");

  link("p-004", "cap-devplat", "built_with", 3, "A platform other engineers run locally to compare models on their own hardware.");
  link("p-004", "cap-eval", "validated_by", 3, "Benchmarking is the product — latency, quality, and cost side by side.");
  link("p-004", "cap-infra", "built_with", 2, "Local model orchestration, containerised and reproducible.");

  link("p-005", "cap-devplat", "built_with", 3, "An AI developer tool that rewrites and explains slow SQL.");
  link("p-005", "cap-backend", "backend", 2, "Query planning and database internals, not prompt wrapping.");
  link("p-005", "cap-rag", "built_with", 1, "Schema context is retrieved so suggestions are grounded in the real database.");

  link("p-006", "cap-frontend", "frontend", 3, "This interface: Next.js, TypeScript, and motion engineered for performance.");
  link("p-006", "cap-product", "demonstrates", 3, "The portfolio is itself the product argument — you are inside the proof.");
  link("p-006", "cap-agentic", "built_with", 1, "The concierge and guided tour are agentic surfaces, not scripted popups.");

  link("p-010", "cap-agentic", "demonstrates", 3, "Assever checks every agent purchase proposal against the one order the owner approved.");
  link("p-010", "cap-eval", "validated_by", 3, "0/144 unsafe purchases on the deployed system vs 36/144 for a budget-only guard, on its own suite.");
  link("p-010", "cap-backend", "backend", 2, "Money and stock reserved together in PostgreSQL, with hash-chained receipts.");
  link("p-011", "cap-product", "demonstrates", 3, "Tasleem keeps a screening follow-up open until the evidence exists, with a named clinician as owner.");
  link("p-011", "cap-backend", "backend", 2, "A deterministic case core with HL7 v2 and FHIR connectors, an audit log and an outbox.");
  link("p-011", "cap-eval", "validated_by", 2, "Measured on 2,000 synthetic journeys against a status-only monitor, alert volume published.");
  link("p-012", "cap-agentic", "built_with", 2, "AI with read-only tools investigates missing clips; rules decide what money moves.");
  link("p-012", "cap-eval", "validated_by", 2, "Gemini read buyer messages 25/30 vs a keyword baseline's 15/30, and chose actions 17/20 vs rules 20/20.");
  link("p-013", "cap-agentic", "built_with", 2, "An agent writes the patch; a separate verifier grades it.");
  link("p-013", "cap-eval", "validated_by", 3, "Verified, rejected and inconclusive runs are all published.");
  link("p-015", "cap-agentic", "built_with", 3, "A bounded repair loop: reproduce, research official evidence, patch, then pass protected tests and an audit.");
  link("p-015", "cap-devplat", "built_with", 2, "A developer tool that repairs broken API adapters with cited evidence.");
  link("p-016", "cap-rag", "built_with", 2, "Graph retrieval: Cypher path queries over Kepler's detector find sources a sky search cannot.");
  link("p-016", "cap-eval", "validated_by", 3, "257 of 272 published sources named, 0 of 2,741 confirmed planets flagged, and a preregistered agent comparison.");
  link("p-016", "cap-agentic", "built_with", 2, "Read-only MCP tools: Claude recovered 18 of 20 published sources with them vs 8 with web search.");
  link("p-016", "cap-devplat", "built_with", 1, "The same graph runs in the CLI, the MCP tools and in the browser through WebAssembly.");
  link("p-017", "cap-product", "demonstrates", 3, "Speak Up gives people with ALS replies at conversation speed while the speaker keeps the choice.");
  link("p-017", "cap-infra", "built_with", 3, "Hybrid inference routed by frequency and privacy: Gemini Nano on the device, cloud Gemini only if allowed.");
  link("p-017", "cap-frontend", "frontend", 2, "React app with switch scanning, dwell selection and a webcam head pointer; axe audit 0 violations.");
  link("p-017", "cap-backend", "backend", 2, "Firestore security rules as the API, Cloud Functions and Cloud Messaging for Help alerts.");

  // 5. Research → capability, and research → the work it stands behind.
  link("paper-001", "cap-finetune", "research", 2, "Sequence modelling with LSTMs — the groundwork for later model-training work.");
  link("paper-002", "cap-devplat", "research", 2, "YOLOv5 plus OCR turning sketches into code — tooling research, published.");
  link("paper-002", "cap-frontend", "inspired_by", 1, "Generating interfaces from sketches is where UI first became a model output.");
  link("edu-degree", "hub-research", "education", 2, "The AI/ML honours track is where the research habit started.");

  // 6. Career → capability. Enterprise engineering is the reliability lineage.
  link("e-0", "cap-backend", "career", 3, "Config-driven PDF extraction across 50+ layouts cut manual entry by 90%.");
  link("e-0", "cap-infra", "career", 2, "Bank data migrations across US and UK — failure was not an abstract concern.");
  link("e-0", "cap-product", "career", 1, "An LLM query optimizer built with a team of 6 in an org-wide hackathon, then adopted into the team workflow.");
  link("e-1", "e-0", "career", 2, "Six months of graduate training became the engineering role.");

  // 7. Education → capability.
  link("edu-degree", "cap-backend", "education", 2, "Computer engineering fundamentals under everything else on this map.");
  link("edu-cert", "cap-product", "education", 3, education.featuredCert.description);
  link("edu-cert", "hub-work", "inspired_by", 1, "The product programme changed how these systems get framed — outcomes before architecture.");

  // 8. Author-declared cross-links from config/portfolio.ts. These are the
  //    ones Sankalp maintains by hand; legacy skill ids are mapped forward.
  for (const l of graphLinks) {
    const from = LEGACY_SKILL_ALIAS[l.from] ?? l.from;
    const to = LEGACY_SKILL_ALIAS[l.to] ?? l.to;
    const a = byId.get(from);
    const b = byId.get(to);
    if (!a || !b) continue;
    const kinds = [a.kind, b.kind];
    const relation: Relation =
      kinds.includes("career") ? "career"
        : kinds.includes("education") ? "education"
          : kinds.includes("research") ? "research"
            : b.id === "hub-research" || a.id === "hub-research" ? "research"
              : "built_with";
    link(from, to, relation, 2, l.note);
  }

  const edges = [...edgeMap.values()];

  const adjacency = new Map<string, GraphEdge[]>();
  for (const e of edges) {
    if (!adjacency.has(e.from)) adjacency.set(e.from, []);
    if (!adjacency.has(e.to)) adjacency.set(e.to, []);
    adjacency.get(e.from)!.push(e);
    adjacency.get(e.to)!.push(e);
  }

  return { nodes, edges, adjacency };
}

// ── 3D pieces ───────────────────────────────────────────────────

// Fresnel orb: dark, saturated centre and a bright rim, like a lit glass bead.
const ORB_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const ORB_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity; uniform float uHot;
  varying vec3 vN; varying vec3 vV;
  void main() {
    float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.2);
    float core = pow(max(dot(vN, vV), 0.0), 6.0);
    vec3 col = uColor * (0.32 + uHot * 0.25) + uColor * f * 1.7 + vec3(1.0) * core * (0.25 + uHot * 0.35);
    gl_FragColor = vec4(col, uOpacity);
  }`;

function NodeMesh({ node, selected, focused, dimmed, showLabel, onSelect, onHover }: {
  node: GNode;
  selected: boolean;
  focused: boolean;
  dimmed: boolean;
  showLabel: boolean;
  onSelect: (n: GNode) => void;
  onHover: (id: string | null) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const orb = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.SpriteMaterial>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const orbMat = useRef<THREE.ShaderMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(node.color) }, uOpacity: { value: 0 }, uHot: { value: 0 } }), [node.color]);
  const tex = useMemo(() => glowTexture(), []);
  // The graph assembles on open: nearer nodes first, the rim last.
  const delay = useMemo(() => 0.15 + Math.hypot(node.pos[0], node.pos[1], node.pos[2]) * 0.12, [node.pos]);
  const isRoot = node.id === "me";
  const isHub = node.kind === "hub";

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = "pointer";
    return () => { document.body.style.cursor = ""; };
  }, [hovered]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-7 * delta);
    const born = t > delay;
    const target = born ? (selected ? 1.5 : hovered || focused ? 1.22 : 1) : 0.001;
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, target, born ? k : 1));
    const hot = selected || hovered || focused ? 1 : 0;
    const u = orbMat.current?.uniforms;
    if (u) {
      u.uHot.value = THREE.MathUtils.lerp(u.uHot.value, hot, k);
      u.uOpacity.value = THREE.MathUtils.lerp(u.uOpacity.value, dimmed ? 0.14 : 0.95, k);
    }
    if (halo.current) {
      const pulse = selected ? 0.75 + Math.sin(t * 2.4) * 0.15 : hot ? 0.6 : 0.32 + Math.sin(t * 1.3 + delay * 9) * 0.05;
      halo.current.opacity = THREE.MathUtils.lerp(halo.current.opacity, dimmed ? 0.04 : pulse, k);
    }
    if (orb.current && isRoot) { orb.current.rotation.y = t * 0.35; orb.current.rotation.x = t * 0.17; }
    if (ring.current) ring.current.rotation.z = t * (isRoot ? 0.5 : 0.25);
    if (ring2.current) ring2.current.rotation.z = -t * 0.32;
  });

  const r = node.size * 0.78;
  return (
    <group position={node.pos}>
      <group ref={group} scale={0.001}>
        <mesh
          ref={orb}
          onClick={(e) => { e.stopPropagation(); onSelect(node); }}
          onPointerOver={(e) => { e.stopPropagation(); setHovered(true); onHover(node.id); }}
          onPointerOut={() => { setHovered(false); onHover(null); }}
        >
          {isRoot ? <icosahedronGeometry args={[r * 1.05, 1]} /> : <sphereGeometry args={[r, 32, 24]} />}
          {isRoot
            ? <meshBasicMaterial color={node.color} wireframe transparent opacity={0.9} />
            : <shaderMaterial ref={orbMat} vertexShader={ORB_VERT} fragmentShader={ORB_FRAG} uniforms={uniforms} transparent depthWrite={false} />}
        </mesh>
        {isRoot && (
          <mesh scale={0.55}>
            <sphereGeometry args={[r, 24, 16]} />
            <shaderMaterial ref={orbMat} vertexShader={ORB_VERT} fragmentShader={ORB_FRAG} uniforms={uniforms} transparent depthWrite={false} />
          </mesh>
        )}
        <sprite scale={[r * (isRoot ? 9 : isHub ? 7.5 : 6), r * (isRoot ? 9 : isHub ? 7.5 : 6), 1]}>
          <spriteMaterial ref={halo} map={tex} color={node.color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        {(isHub || isRoot) && (
          <mesh ref={ring} rotation={[Math.PI / 2.4, 0, 0]}>
            <torusGeometry args={[r * 2.1, 0.006, 6, 96]} />
            <meshBasicMaterial color={node.color} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        )}
        {isRoot && (
          <mesh ref={ring2} rotation={[Math.PI / 1.7, Math.PI / 5, 0]}>
            <torusGeometry args={[r * 2.8, 0.005, 6, 120]} />
            <meshBasicMaterial color="#F5A623" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        )}
      </group>
      {/* Labels are SCREEN-space, never world-space (see the old note): fixed
          size plus a visibility policy keeps the map legible at any zoom. */}
      <Html center style={{ pointerEvents: "none", whiteSpace: "nowrap" }}
        position={[0, node.size + 0.22, 0]} zIndexRange={[40, 0]}>
        <div style={{
          fontFamily: "var(--font-mono)",
          fontSize: isRoot || isHub ? 11 : 10,
          letterSpacing: isRoot || isHub ? "0.12em" : "0.04em",
          textTransform: isRoot || isHub ? "uppercase" : "none",
          fontWeight: isRoot || isHub ? 600 : 400,
          padding: isRoot || isHub ? "4px 9px" : 0,
          borderRadius: 999,
          background: isRoot || isHub ? "rgba(8,9,13,.62)" : "transparent",
          border: isRoot || isHub ? `1px solid ${node.color}66` : "none",
          backdropFilter: isRoot || isHub ? "blur(6px)" : undefined,
          opacity: showLabel ? (dimmed ? 0.22 : 1) : 0,
          transition: "opacity 260ms ease, color 200ms ease",
          color: selected || hovered || focused ? node.color : "rgba(248,243,234,0.86)",
          textShadow: "0 1px 8px rgba(0,0,0,0.95), 0 0 3px rgba(0,0,0,0.9)",
          transform: "translateZ(0)",
        }}>
          {node.label}
        </div>
      </Html>
    </group>
  );
}

// ── Links: curved threads with light travelling along them ───────
// Each edge is a quadratic arc bowed away from the centre, drawn as SEG
// segments in ONE lineSegments call, coloured from one end's hue to the
// other's. Pulses are one Points call: a bead per link (two on the strongest)
// that flows from source to target. Intensity per edge eases every frame, so
// focus still "fades everything else" for free under additive blending.
const SEG = 18;
const PULSE_VERT = /* glsl */ `
  attribute vec3 aColor; attribute float aSize; varying vec3 vC;
  void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = aColor; gl_PointSize = aSize * (160.0 / -mv.z); gl_Position = projectionMatrix * mv; }`;
const PULSE_FRAG = /* glsl */ `
  varying vec3 vC;
  void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC * (0.6 + a * 1.4), a * a); }`;

function EdgeWeb({ nodes, edges, focus, boost }: {
  nodes: GNode[];
  edges: GraphEdge[];
  focus: string | null;
  boost: boolean;
}) {
  const data = useMemo(() => {
    const posOf = new Map(nodes.map((n) => [n.id, new THREE.Vector3(...n.pos)]));
    const colOf = new Map(nodes.map((n) => [n.id, new THREE.Color(n.color)]));
    const curves = edges.map((e) => {
      const a = posOf.get(e.from)!, b = posOf.get(e.to)!;
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const out = mid.clone().setY(0);
      if (out.lengthSq() < 1e-4) out.set(0.3, 0, 0.3);
      const bow = a.distanceTo(b) * 0.16;
      const ctrl = mid.add(out.normalize().multiplyScalar(bow)).add(new THREE.Vector3(0, bow * 0.5, 0));
      return new THREE.QuadraticBezierCurve3(a, ctrl, b);
    });
    const positions = new Float32Array(edges.length * SEG * 6);
    curves.forEach((c, i) => {
      const pts = c.getPoints(SEG);
      for (let s = 0; s < SEG; s++) {
        positions.set([pts[s].x, pts[s].y, pts[s].z, pts[s + 1].x, pts[s + 1].y, pts[s + 1].z], (i * SEG + s) * 6);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(positions.length), 3));
    const pulses: { edge: number; offset: number }[] = [];
    edges.forEach((e, i) => { pulses.push({ edge: i, offset: (i * 0.37) % 1 }); if (e.strength === 3) pulses.push({ edge: i, offset: ((i * 0.37) + 0.5) % 1 }); });
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pulses.length * 3), 3));
    pg.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(pulses.length * 3), 3));
    pg.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(pulses.length), 1));
    const ends = edges.map((e) => [colOf.get(e.from) ?? new THREE.Color(LINK_REST), colOf.get(e.to) ?? new THREE.Color(LINK_REST)] as const);
    return { g, pg, curves, pulses, ends };
  }, [nodes, edges]);

  useEffect(() => () => { data.g.dispose(); data.pg.dispose(); }, [data]);

  const intensity = useRef<Float32Array>(new Float32Array(edges.length));
  const tmp = useMemo(() => new THREE.Color(), []);
  const tmpV = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-4.5 * delta);
    const col = data.g.getAttribute("color") as THREE.BufferAttribute;
    const arr = col.array as Float32Array;
    const reveal = Math.min(1, Math.max(0, (t - 0.6) / 1.6)); // links draw in after the nodes

    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const connected = !focus || e.from === focus || e.to === focus;
      const weight = 0.1 + e.strength * 0.06;
      const target = (!focus ? weight * (boost ? 2 : 1) : connected ? 0.7 + e.strength * 0.16 : 0.015) * reveal;
      intensity.current[i] = THREE.MathUtils.lerp(intensity.current[i], target, k);
      const v = intensity.current[i];
      const [ca, cb] = data.ends[i];
      for (let s = 0; s < SEG; s++) {
        for (let side = 0; side < 2; side++) {
          const u = (s + side) / SEG;
          tmp.copy(ca).lerp(cb, u);
          const o = (i * SEG + s) * 6 + side * 3;
          arr[o] = tmp.r * v; arr[o + 1] = tmp.g * v; arr[o + 2] = tmp.b * v;
        }
      }
    }
    col.needsUpdate = true;

    const pp = data.pg.getAttribute("position") as THREE.BufferAttribute;
    const pc = data.pg.getAttribute("aColor") as THREE.BufferAttribute;
    const ps = data.pg.getAttribute("aSize") as THREE.BufferAttribute;
    data.pulses.forEach((p, j) => {
      const e = edges[p.edge];
      const lit = focus ? (e.from === focus || e.to === focus) : true;
      const speed = lit && focus ? 0.34 : 0.12;
      const u = (t * speed + p.offset) % 1;
      data.curves[p.edge].getPoint(u, tmpV);
      (pp.array as Float32Array).set([tmpV.x, tmpV.y, tmpV.z], j * 3);
      const [ca, cb] = data.ends[p.edge];
      tmp.copy(ca).lerp(cb, u);
      const v = Math.min(1.4, intensity.current[p.edge] * (focus ? 1.6 : 3.2));
      (pc.array as Float32Array).set([tmp.r * v, tmp.g * v, tmp.b * v], j * 3);
      (ps.array as Float32Array)[j] = (lit ? 1.6 + e.strength * 0.6 : 0.6) * Math.sin(Math.PI * u) * reveal;
    });
    pp.needsUpdate = true; pc.needsUpdate = true; ps.needsUpdate = true;
  });

  return (
    <>
      <lineSegments geometry={data.g}>
        <lineBasicMaterial vertexColors transparent opacity={1} depthWrite={false} blending={THREE.AdditiveBlending} />
      </lineSegments>
      <points geometry={data.pg} frustumCulled={false}>
        <shaderMaterial vertexShader={PULSE_VERT} fragmentShader={PULSE_FRAG} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </>
  );
}

// ── Camera rig: cinematic damped flight ─────────────────────────
function CameraRig({ flyTarget, controlsRef }: {
  flyTarget: { pos: THREE.Vector3; look: THREE.Vector3 } | null;
  controlsRef: React.MutableRefObject<ControlsLike | null>;
}) {
  const { camera } = useThree();
  useFrame((_s, delta) => {
    if (!flyTarget) return;
    // Exponential damping — smooth and identical at 60 or 120fps, where a
    // fixed lerp alpha would fly twice as fast on a high-refresh display.
    camera.position.lerp(flyTarget.pos, 1 - Math.exp(-2.1 * delta));
    const c = controlsRef.current;
    if (c) {
      c.target.lerp(flyTarget.look, 1 - Math.exp(-2.6 * delta));
      c.update();
    }
  });
  return null;
}

/** Frame a node: settle slightly above and outside it, looking straight at it.
 *  Distance scales with the node's importance so hubs get room to breathe. */
function frameNode(node: GNode): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const look = new THREE.Vector3(...node.pos);
  if (node.id === "me") return { pos: new THREE.Vector3(0, 2, 6), look };
  // Stand back far enough that a hub's whole cluster fits the frame — flying
  // in tight looked dramatic but buried the labels in each other.
  const dist = node.kind === "hub" ? 4.1 : node.kind === "capability" ? 3.0 : 3.2;
  const dir = look.clone().normalize();
  const pos = look.clone().add(dir.multiplyScalar(dist)).add(new THREE.Vector3(0, node.kind === "hub" ? 1.5 : 1.1, 0));
  return { pos, look };
}

const OVERVIEW = { pos: new THREE.Vector3(0.5, 4.2, 10.4), look: new THREE.Vector3(0.4, 0, 0.2) };

// The graph tour's data (GraphStep + GRAPH_TOUR) now lives in
// lib/cinema/graphTourScript.ts so the build-time voice generator can import
// the narration without pulling in React/three.js. Every line here is Helios.

// ── Overlay ─────────────────────────────────────────────────────

export default function GraphMode({ onClose }: { onClose: () => void }) {
  useEffect(() => suspendPageRendering(), []);
  const { nodes, edges, adjacency } = useMemo(() => buildGraph(), []);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const [selected, setSelected] = useState<GNode | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [tourNarration, setTourNarration] = useState<string | null>(null);
  const [tourProg, setTourProg] = useState<{ i: number; n: number } | null>(null);
  const [touring, setTouring] = useState(false);
  const [tourFocus, setTourFocus] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null);
  const [boost, setBoost] = useState(false);
  // Shown once per session; dismissing it is remembered.
  const [showWhy, setShowWhy] = useState(() => {
    try { return typeof window === "undefined" || sessionStorage.getItem("graph-why") !== "1"; } catch { return true; }
  });
  const [showLegend, setShowLegend] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false);
  // On a phone the inspector covers the graph, so it can be collapsed to a
  // pill WITHOUT clearing the selection — the node stays lit and framed, and
  // one tap brings the card back. Desktop ignores this (the card sits in a
  // corner and never blocks the map).
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [showMobileNote, setShowMobileNote] = useState(false);
  const controlsRef = useRef<ControlsLike | null>(null);
  const tourAbort = useRef(false);

  // Hover wins over selection for highlighting — it's the faster gesture.
  const focus = touring ? tourFocus : hovered ?? selected?.id ?? null;

  // Everything one hop from the focus stays lit; the rest fades out.
  const litNodes = useMemo(() => {
    if (!focus) return null;
    const s = new Set<string>([focus]);
    for (const e of adjacency.get(focus) ?? []) { s.add(e.from); s.add(e.to); }
    return s;
  }, [focus, adjacency]);

  // Label policy — the single biggest readability lever. At rest only the
  // root and the five hubs are named, so the graph reads as a constellation
  // instead of a wall of text. Focusing a node names its subgraph and nothing
  // else, which is also what makes hovering feel like an answer.
  const labelled = useCallback(
    (n: GNode) => (litNodes ? litNodes.has(n.id) : n.kind === "root" || n.kind === "hub"),
    [litNodes],
  );

  useEffect(() => {
    const first = requestAnimationFrame(() => setVoiceOn(helios.isEnabled()));
    const onVoiceChange = (e: Event) => setVoiceOn(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener("helios-voice-change", onVoiceChange);
    return () => { cancelAnimationFrame(first); window.removeEventListener("helios-voice-change", onVoiceChange); };
  }, []);

  const stopGraphTour = useCallback(() => {
    tourAbort.current = true;
    helios.stop();
    setTouring(false);
    setTourNarration(null);
    setTourProg(null);
    setTourFocus(null);
    setBoost(false);
    setFlyTarget(null);
  }, []);

  const startGraphTour = useCallback(() => {
    if (touring) return;
    // Bless the shared audio element inside this tap — mobile autoplay policy
    // only lets audio started from a user gesture play, and the tour speaks
    // many lines long after the gesture ends.
    helios.unlock();
    tourAbort.current = false;
    setTouring(true);
    setSelected(null);
    setHovered(null);
    (async () => {
      for (let idx = 0; idx < GRAPH_TOUR.length; idx++) {
        if (tourAbort.current) break;
        const step = GRAPH_TOUR[idx];
        const node = nodeById.get(step.nodeId);

        // The tour never opens the inspector — a 380px panel over a moving
        // camera is exactly the clutter this view is trying to avoid. The lit
        // subgraph plus the caption carries it.
        if (step.overview) {
          setTourFocus(null);
          setBoost(true);
          setFlyTarget({ pos: OVERVIEW.pos.clone(), look: OVERVIEW.look.clone() });
        } else if (node) {
          setBoost(false);
          setTourFocus(node.id);
          setFlyTarget(frameNode(node));
        }

        setTourProg({ i: idx + 1, n: GRAPH_TOUR.length });
        setTourNarration(step.say);

        // Sync to the voice when it's on — the caption never outruns the line.
        // Silent mode falls back to a read-speed hold.
        if (helios.isEnabled()) {
          await helios.narrate(step.say, "helios");
          if (tourAbort.current) break;
          await new Promise((r) => setTimeout(r, 700)); // beat between steps
        } else {
          const words = step.say.split(/\s+/).length;
          await new Promise((r) => setTimeout(r, Math.max(step.holdMs, words * 210 + 900)));
        }
      }
      if (!tourAbort.current) {
        setTouring(false);
        setTourNarration(null);
        setTourProg(null);
        setTourFocus(null);
        setBoost(false);
        setFlyTarget(null);
      }
    })();
  }, [touring, nodeById]);

  // Auto-zoom to a clicked node, then hand the camera back to the visitor so
  // orbit controls never feel locked. During the tour the rig owns the camera.
  // A fresh selection always opens the card (un-collapses it).
  useEffect(() => {
    if (touring || !selected) return;
    const f = requestAnimationFrame(() => { setInspectorCollapsed(false); setFlyTarget(frameNode(selected)); });
    const t = setTimeout(() => setFlyTarget(null), 1600);
    return () => { cancelAnimationFrame(f); clearTimeout(t); };
  }, [selected, touring]);

  // One-time creative nudge for touch/small screens: the graph is gorgeous on
  // a phone but the tour is built for a big dark room. Shown once per session.
  useEffect(() => {
    const isSmall = typeof window !== "undefined"
      && (window.matchMedia("(max-width: 640px)").matches || window.matchMedia("(pointer: coarse)").matches);
    if (!isSmall) return;
    try { if (sessionStorage.getItem("graph-mobile-note") === "1") return; } catch { /* ignore */ }
    const f = requestAnimationFrame(() => setShowMobileNote(true));
    return () => cancelAnimationFrame(f);
  }, []);

  const dismissMobileNote = useCallback(() => {
    setShowMobileNote(false);
    try { sessionStorage.setItem("graph-mobile-note", "1"); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      helios.stop(); // never keep talking after the overlay is gone
    };
  }, [onClose]);

  const openInPortfolio = (n: GNode) => {
    if (!n.action) return;
    helios.stop();
    onClose();
    // Let the overlay unmount + scroll unlock before navigating
    setTimeout(() => window.dispatchEvent(new CustomEvent(n.action!.event, { detail: n.action!.detail })), 120);
  };

  // ── Relationship inspector data for the selected node ──────────
  const inspector = useMemo(() => {
    if (!selected) return null;
    const rows = (adjacency.get(selected.id) ?? []).map((e) => {
      const otherId = e.from === selected.id ? e.to : e.from;
      return { edge: e, other: nodeById.get(otherId)! };
    }).filter((r) => r.other);
    rows.sort((a, b) => b.edge.strength - a.edge.strength);
    const pick = (...kinds: NodeKind[]) => rows.filter((r) => kinds.includes(r.other.kind));
    return {
      total: rows.length,
      groups: [
        { title: "Capabilities", rows: pick("capability") },
        { title: "Projects", rows: pick("project") },
        { title: "Research", rows: pick("research") },
        { title: "Education", rows: pick("education") },
        { title: "Career", rows: pick("career") },
        { title: "Sections", rows: pick("hub", "root") },
      ].filter((g) => g.rows.length > 0),
    };
  }, [selected, adjacency, nodeById]);

  return (
    // Force dark: the graph is designed for a black void — light theme washes
    // it out. data-theme="dark" re-declares the dark tokens for this subtree.
    <div data-theme="dark" className="fixed inset-0 z-[1150]" style={{ background: "var(--os-bg)" }} role="dialog" aria-label="Knowledge graph view">
      <Canvas camera={{ position: [0, 4, 11], fov: 46 }} dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        onPointerMissed={() => { if (!touring) setSelected(null); }}>
        <CanvasLifecycle />
        <OrbitControls
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ref={controlsRef as any}
          enablePan={false}
          minDistance={3.4}
          maxDistance={15}
          autoRotate={!selected && !touring && !hovered}
          autoRotateSpeed={0.5}
          enableDamping
          dampingFactor={0.08}
          enabled={!touring}
        />
        <CameraRig flyTarget={flyTarget} controlsRef={controlsRef} />
        <fog attach="fog" args={["#05060a", 13, 34]} />
        <Nebula />
        <Starfield />
        <EdgeWeb nodes={nodes} edges={edges} focus={focus} boost={boost} />
        {nodes.map((n) => (
          <NodeMesh
            key={n.id}
            node={n}
            selected={selected?.id === n.id}
            focused={focus === n.id}
            dimmed={!!litNodes && !litNodes.has(n.id)}
            showLabel={labelled(n)}
            onSelect={(node) => { if (!touring) setSelected(node); }}
            onHover={(id) => { if (!touring) setHovered(id); }}
          />
        ))}
      </Canvas>

      {/* Tour narration — a lower-third caption with progress. The key on the
          text remounts it, so each line fades in cleanly as the camera moves. */}
      {touring && tourNarration && (
        <div
          className="absolute bottom-24 sm:bottom-20 inset-x-0 flex flex-col items-center gap-2.5 px-4 pointer-events-none"
          aria-live="polite"
        >
          {tourProg && (
            <div className="flex items-center gap-1.5" aria-hidden>
              {Array.from({ length: tourProg.n }).map((_, k) => (
                <span
                  key={k}
                  className="h-1 rounded-full transition-all duration-500"
                  style={{
                    width: k === tourProg.i - 1 ? 18 : 6,
                    background: k < tourProg.i ? "var(--os-accent-cyan)" : "color-mix(in srgb, var(--os-text) 25%, transparent)",
                  }}
                />
              ))}
            </div>
          )}
          <div
            key={tourNarration}
            className="graph-caption max-w-xl text-center text-[13.5px] leading-relaxed px-5 py-3 rounded-2xl border"
            style={{
              background: "color-mix(in srgb, var(--os-bg-window) 92%, transparent)",
              borderColor: "color-mix(in srgb, var(--os-accent-cyan) 35%, var(--os-border))",
              color: "var(--os-text)",
              backdropFilter: "blur(12px)",
              boxShadow: "var(--os-shadow)",
            }}
          >
            {tourNarration}
          </div>
        </div>
      )}

      {/* Header — on a phone every control collapses to a square icon so the
          row never wraps over the canvas; the labels return at ≥sm. The hint
          line is desktop-only (touch has no hover to hint at anyway). */}
      <div className="absolute top-0 inset-x-0 flex items-center justify-between gap-3 px-3 sm:px-5 h-14 sm:h-16 pointer-events-none">
        <div className="pointer-events-auto min-w-0">
          <div className="text-[10.5px] sm:text-[11px] font-mono mono-small tracking-widest" style={{ color: "var(--os-accent)" }}>
            KNOWLEDGE GRAPH
          </div>
          <div className="hidden sm:block text-[12px]" style={{ color: "var(--os-text-muted)" }}>
            Hover a node to name its neighbours · click to read why they connect
          </div>
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => helios.setEnabled(!voiceOn)}
            aria-label={voiceOn ? "Mute narration" : "Unmute narration"}
            aria-pressed={voiceOn}
            className="grid place-items-center w-9 h-9 rounded-xl border transition-colors hover:bg-[var(--os-bg-hover)]"
            style={{
              borderColor: voiceOn ? "color-mix(in srgb, var(--os-accent) 45%, transparent)" : "var(--os-border)",
              color: voiceOn ? "var(--os-accent)" : "var(--os-text-secondary)",
              background: voiceOn ? "color-mix(in srgb, var(--os-accent) 10%, transparent)" : "var(--os-bg-surface)",
            }}
          >
            {voiceOn ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}
          </button>
          <button
            onClick={() => setShowLegend((v) => !v)}
            aria-label="Toggle graph legend"
            aria-pressed={showLegend}
            className="hidden sm:grid place-items-center w-9 h-9 rounded-xl border transition-colors hover:bg-[var(--os-bg-hover)]"
            style={{ borderColor: "var(--os-border)", color: "var(--os-text-secondary)", background: "var(--os-bg-surface)" }}
          >
            <Info size={15} aria-hidden />
          </button>
          <button
            onClick={touring ? stopGraphTour : startGraphTour}
            aria-label={touring ? "Stop tour" : "Play guided tour"}
            className="grid sm:flex place-items-center sm:items-center gap-1.5 w-9 h-9 sm:w-auto sm:h-auto text-[12px] font-mono sm:px-3.5 sm:py-2 rounded-xl border transition-colors hover:opacity-85"
            style={{
              borderColor: "color-mix(in srgb, var(--os-accent-cyan) 40%, transparent)",
              color: "var(--os-accent-cyan)",
              background: "color-mix(in srgb, var(--os-accent-cyan) 8%, transparent)",
            }}
          >
            {touring
              ? <><Square size={11} aria-hidden /> <span className="hidden sm:inline">Stop tour</span></>
              : <><Play size={11} aria-hidden /> <span className="hidden sm:inline">Fly me through</span></>}
          </button>
          <button
            onClick={onClose}
            aria-label="Exit graph view"
            className="grid sm:flex place-items-center sm:items-center gap-1.5 w-9 h-9 sm:w-auto sm:h-auto text-[12px] font-mono sm:px-3.5 sm:py-2 rounded-xl border transition-colors hover:bg-[var(--os-bg-hover)]"
            style={{ borderColor: "var(--os-border)", color: "var(--os-text-secondary)", background: "var(--os-bg-surface)" }}
          >
            <X size={13} aria-hidden /> <span className="hidden sm:inline">Document view</span>
          </button>
        </div>
      </div>

      {/* Legend — the five node families (identity colours, fixed order).
          A compact strip in the bottom-left corner, clear of the graph. */}
      {showLegend && !touring && !selected && (
        <div
          className="hidden sm:flex absolute z-[60] bottom-5 left-5 items-center gap-4 rounded-full border px-4 py-2.5"
          style={{
            background: "color-mix(in srgb, var(--os-bg-window) 88%, transparent)",
            borderColor: "var(--os-border)",
            backdropFilter: "blur(12px)",
          }}
          aria-label="Node colours"
        >
          {FAMILY_LEGEND.map((f) => (
            <span key={f.label} className="flex items-center gap-1.5 text-[11.5px]" style={{ color: "var(--os-text-secondary)" }}>
              <span className="w-2 h-2 rounded-full" style={{ background: f.color }} aria-hidden />
              {f.label}
            </span>
          ))}
          <span className="text-[11px] pl-3 border-l" style={{ color: "var(--os-text-muted)", borderColor: "var(--os-border)" }}>
            Hover a node to light its links
          </span>
        </div>
      )}

      {/* Why-this-exists explainer — the product thinking behind the graph.
          Shows until the visitor selects a node or starts the tour. */}
      {!selected && !touring && showWhy && (
        <div
          className="absolute z-[60] bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-5 w-[calc(100%-2.5rem)] sm:w-[340px] rounded-2xl border p-4"
          style={{
            background: "color-mix(in srgb, var(--os-bg-window) 96%, transparent)",
            borderColor: "color-mix(in srgb, var(--os-accent) 32%, var(--os-border))",
            boxShadow: "var(--os-shadow)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div className="flex items-start justify-between gap-3 mb-1.5">
            <span className="text-[11px] font-mono mono-small tracking-widest" style={{ color: "var(--os-accent)" }}>
              WHY A KNOWLEDGE GRAPH?
            </span>
            <button onClick={() => { setShowWhy(false); try { sessionStorage.setItem("graph-why", "1"); } catch { /* ignore */ } }} aria-label="Dismiss"
              className="grid place-items-center w-6 h-6 -mt-0.5 -mr-0.5 rounded-lg transition-colors hover:bg-[var(--os-bg-hover)]"
              style={{ color: "var(--os-text-muted)" }}>
              <X size={12} aria-hidden />
            </button>
          </div>
          <p className="text-[12.5px] leading-relaxed mb-2.5" style={{ color: "var(--os-text-secondary)" }}>
            A résumé is a list. Real work is a <strong style={{ color: "var(--os-text)" }}>system</strong> — every
            project draws on specific capabilities, past roles, and research. Here those links are literal and
            <em> typed</em>: each line knows what kind of relationship it is, how load-bearing it is, and why it exists.
          </p>
          <p className="text-[12px]" style={{ color: "var(--os-text-muted)" }}>
            Click any node to open the inspector, or <span style={{ color: "var(--os-accent-cyan)" }}>Fly me through</span> for the narrated story.
          </p>
        </div>
      )}

      {/* Collapsed inspector (mobile) — a slim pill that keeps the node
          selected, lit, and framed while handing the whole screen back to the
          graph. Tap it to bring the full card back. */}
      {selected && inspector && inspectorCollapsed && !touring && (
        <div className="sm:hidden absolute bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)]">
          <button
            onClick={() => setInspectorCollapsed(false)}
            className="w-full flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-left"
            style={{
              background: "color-mix(in srgb, var(--os-bg-window) 92%, transparent)",
              borderColor: `color-mix(in srgb, ${selected.color} 45%, var(--os-border))`,
              boxShadow: "var(--os-shadow)",
              backdropFilter: "blur(14px)",
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: selected.color }} aria-hidden />
            <span className="min-w-0 grow">
              <span className="block text-[13px] font-semibold truncate" style={{ color: "var(--os-text)" }}>{selected.label}</span>
              <span className="block text-[10px] font-mono" style={{ color: "var(--os-text-muted)" }}>
                {inspector.total} connection{inspector.total === 1 ? "" : "s"} · tap to expand
              </span>
            </span>
            <ChevronUp size={16} aria-hidden style={{ color: selected.color }} />
            <span
              role="button"
              tabIndex={0}
              aria-label="Close inspector"
              onClick={(e) => { e.stopPropagation(); setSelected(null); }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); setSelected(null); } }}
              className="grid place-items-center w-7 h-7 rounded-lg shrink-0"
              style={{ color: "var(--os-text-muted)" }}
            >
              <X size={13} aria-hidden />
            </span>
          </button>
        </div>
      )}

      {/* ── Relationship inspector ──────────────────────────────────
          Not a popup: a panel that answers "what is this connected to, and
          WHY" — grouped by kind, with the note from every GraphEdge. */}
      {selected && inspector && !(inspectorCollapsed && !touring) && (
        <div
          className={`${inspectorCollapsed ? "hidden sm:flex" : "flex"} absolute z-[60] bottom-5 left-1/2 -translate-x-1/2 sm:left-5 sm:translate-x-0 w-[calc(100%-2.5rem)] sm:w-[382px] max-h-[58vh] sm:max-h-[calc(100vh-8rem)] sm:bottom-5 rounded-2xl border flex-col overflow-hidden`}
          style={{
            background: "color-mix(in srgb, var(--os-bg-window) 97%, transparent)",
            borderColor: `color-mix(in srgb, ${selected.color} 40%, var(--os-border))`,
            boxShadow: "var(--os-shadow)",
            backdropFilter: "blur(14px)",
          }}
        >
          {/* Header */}
          <div className="p-4 pb-3 border-b shrink-0" style={{ borderColor: "var(--os-border)" }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: selected.color }} aria-hidden />
                  <span className="text-[14px] font-semibold truncate" style={{ color: "var(--os-text)" }}>{selected.label}</span>
                </div>
                <div className="text-[10.5px] font-mono mt-0.5" style={{ color: "var(--os-text-muted)" }}>
                  {selected.sub ? `${selected.sub} · ` : ""}{inspector.total} connection{inspector.total === 1 ? "" : "s"}
                </div>
              </div>
              {!touring && (
                <div className="flex items-center gap-1 shrink-0">
                  {/* Collapse to a pill — phone only; keeps the node selected. */}
                  <button onClick={() => setInspectorCollapsed(true)} aria-label="Collapse inspector"
                    className="sm:hidden grid place-items-center w-7 h-7 rounded-lg transition-colors hover:bg-[var(--os-bg-hover)]"
                    style={{ color: "var(--os-text-muted)" }}>
                    <ChevronDown size={15} aria-hidden />
                  </button>
                  <button onClick={() => setSelected(null)} aria-label="Close inspector"
                    className="grid place-items-center w-7 h-7 sm:w-6 sm:h-6 rounded-lg transition-colors hover:bg-[var(--os-bg-hover)]"
                    style={{ color: "var(--os-text-muted)" }}>
                    <X size={13} aria-hidden />
                  </button>
                </div>
              )}
            </div>
            <p className="text-[12px] leading-relaxed mt-2" style={{ color: "var(--os-text-secondary)" }}>
              {selected.desc}
            </p>
          </div>

          {/* Connections, grouped — each row carries its own "why". */}
          <div className="overflow-y-auto px-4 py-3 flex flex-col gap-3.5 grow">
            {inspector.groups.map((g) => (
              <div key={g.title}>
                <div className="text-[9.5px] font-mono tracking-widest mb-1.5" style={{ color: "var(--os-text-muted)" }}>
                  {g.title.toUpperCase()} · {g.rows.length}
                </div>
                <div className="flex flex-col gap-1.5">
                  {g.rows.map(({ edge, other }) => {
                    const meta = RELATION_META[edge.relation];
                    return (
                      <button
                        key={`${edge.from}::${edge.to}`}
                        onClick={() => { if (!touring) setSelected(other); }}
                        onMouseEnter={() => { if (!touring) setHovered(other.id); }}
                        onMouseLeave={() => { if (!touring) setHovered(null); }}
                        className="text-left rounded-xl border p-2.5 transition-colors hover:bg-[var(--os-bg-hover)]"
                        style={{ borderColor: "var(--os-border)" }}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: other.color }} aria-hidden />
                          <span className="text-[12px] font-medium truncate" style={{ color: "var(--os-text)" }}>{other.label}</span>
                          <span className="text-[9px] font-mono px-1.5 py-[1px] rounded-md shrink-0 ml-auto"
                            style={{ color: "var(--os-text-muted)", background: "var(--os-bg-surface)" }}>
                            {meta.label}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <span className="text-[9px] font-mono mt-[3px] shrink-0" style={{ color: "var(--os-text-muted)" }} aria-hidden>
                            {"●".repeat(edge.strength)}
                          </span>
                          <span className="text-[11.5px] leading-relaxed" style={{ color: "var(--os-text-secondary)" }}>
                            {edge.note}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {selected.action && (
            <div className="p-4 pt-3 border-t shrink-0" style={{ borderColor: "var(--os-border)" }}>
              <button
                onClick={() => openInPortfolio(selected)}
                className="flex items-center gap-1.5 text-[12px] font-mono px-3 py-1.5 rounded-lg border transition-all hover:-translate-y-0.5"
                style={{
                  borderColor: `color-mix(in srgb, ${selected.color} 45%, transparent)`,
                  color: selected.color,
                  background: `color-mix(in srgb, ${selected.color} 9%, transparent)`,
                }}
              >
                Open in portfolio <ArrowRight size={11} aria-hidden />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Creative desktop nudge — shown once on touch/small screens. Not a
          "your device is unsupported" scold; an invitation. The graph works
          here; the *cinema* wants a bigger room. */}
      {showMobileNote && (
        <div className="absolute inset-0 z-[20] grid place-items-end sm:place-items-center px-4 pb-6 pointer-events-none">
          {/* Scrim so the message reads over the busy starfield. */}
          <button
            aria-label="Dismiss"
            onClick={dismissMobileNote}
            className="absolute inset-0 pointer-events-auto"
            style={{ background: "color-mix(in srgb, var(--os-bg) 55%, transparent)", backdropFilter: "blur(2px)" }}
          />
          <div
            className="relative pointer-events-auto w-full max-w-sm rounded-3xl border p-5 overflow-hidden"
            style={{
              background: "color-mix(in srgb, var(--os-bg-window) 96%, transparent)",
              borderColor: "color-mix(in srgb, var(--os-accent) 38%, var(--os-border))",
              boxShadow: "var(--os-shadow)",
              backdropFilter: "blur(16px)",
            }}
          >
            {/* Amber glow bleeding from the corner — the site's signature. */}
            <div aria-hidden className="absolute -top-16 -right-16 w-40 h-40 rounded-full"
              style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--os-accent) 34%, transparent), transparent 70%)" }} />
            <div className="relative">
              <div className="flex items-center gap-2 mb-2.5">
                <span className="grid place-items-center w-8 h-8 rounded-xl shrink-0"
                  style={{ color: "var(--os-accent)", background: "color-mix(in srgb, var(--os-accent) 12%, transparent)" }}>
                  <Sparkles size={16} aria-hidden />
                </span>
                <span className="text-[10.5px] font-mono mono-small tracking-widest" style={{ color: "var(--os-accent)" }}>
                  YOU&apos;RE ON THE SMALL SCREEN
                </span>
              </div>
              <p className="text-[14px] leading-relaxed mb-2" style={{ color: "var(--os-text)" }}>
                This graph is <strong>alive on a phone</strong> — pan it, tap a node, trace a line.
              </p>
              <p className="text-[13px] leading-relaxed mb-4" style={{ color: "var(--os-text-secondary)" }}>
                But the guided tour was built for a dark room and a wide screen — the camera flies, the
                edges catch light, and the whole system opens up around you. When you can,
                come back on desktop and let it play. <span style={{ color: "var(--os-accent)" }}>It&apos;s a different film.</span>
              </p>
              <button
                onClick={dismissMobileNote}
                className="w-full flex items-center justify-center gap-1.5 text-[13px] font-mono px-4 py-2.5 rounded-xl border transition-colors hover:opacity-90"
                style={{
                  borderColor: "color-mix(in srgb, var(--os-accent) 45%, transparent)",
                  color: "var(--os-accent)",
                  background: "color-mix(in srgb, var(--os-accent) 10%, transparent)",
                }}
              >
                Explore anyway <ArrowRight size={13} aria-hidden />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
