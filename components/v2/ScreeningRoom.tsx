"use client";

// ScreeningRoom — the demo reel (AWARD_SCREENING).
//
// One dark stage, one <video>. Each reel opens with the project's name set
// huge, its trailer playing *inside the letters* (a black layer with white
// type in multiply blend), then the camera zooms through the type into the
// full frame: letterbox bars, a timecode, a lower third with the proof line.
// When a trailer ends the reel changes channel with a short glitch.
// "Play the full demo" runs a film-leader countdown and loads the real
// recording (YouTube or Drive) only then.
//
// Cost: trailers are < 0.7 MB, only the active one loads, and only once the
// stage is near the viewport; it pauses off screen. Reduced motion or
// Save-Data: no autoplay, no zoom, posters only until someone presses play.
// Other parts of the site open a film with `stage:screen` (detail = id).

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X, ArrowUpRight } from "lucide-react";
import { projectDemos, projects, projectProof, type DemoWatch } from "@/config/portfolio";
import { useReducedMotion } from "@/hooks/useReducedMotion";

const TITLE_MS = 2300;

const src = (w: DemoWatch) =>
  w.kind === "youtube"
    ? `https://www.youtube-nocookie.com/embed/${w.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
    : `https://drive.google.com/file/d/${w.id}/preview`;

const tc = (t: number) => {
  const f = Math.floor((t % 1) * 24);
  const s = Math.floor(t);
  return `00:00:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
};

function Theatre({ id, onClose }: { id: string; onClose: () => void }) {
  const demo = projectDemos.find((d) => d.id === id);
  const project = projects.find((p) => p.id === id);
  const reduced = useReducedMotion();
  const [count, setCount] = useState(reduced ? 0 : 3);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  useEffect(() => {
    if (count <= 0) return;
    const t = setTimeout(() => setCount((c) => c - 1), 420);
    return () => clearTimeout(t);
  }, [count]);

  if (!demo) return null;
  return (
    <div className="theatre" role="dialog" aria-modal="true" aria-label={`${demo.title} demo`} data-lenis-prevent>
      <div className="theatre__bars" aria-hidden />
      <div className="theatre__screen">
        {count > 0 ? (
          <div className="theatre__leader" aria-hidden>
            <span className="theatre__sweep" key={count} />
            <span className="theatre__num">{count}</span>
          </div>
        ) : (
          <iframe
            className="theatre__frame"
            src={src(demo.watch)}
            title={`${demo.title}: full demo recording`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}
      </div>
      <div className="theatre__meta">
        <div>
          <p className="theatre__kicker">Now showing · {demo.length}</p>
          <p className="theatre__title">{demo.title}</p>
          {project && <p className="theatre__line">{project.description}</p>}
        </div>
        <div className="theatre__links">
          {project?.liveUrl && <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">Open the live app <ArrowUpRight size={14} aria-hidden /></a>}
          {project?.github && <a href={project.github} target="_blank" rel="noopener noreferrer">Read the code <ArrowUpRight size={14} aria-hidden /></a>}
          <button type="button" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent("stage:case", { detail: id })); }}>Full breakdown</button>
        </div>
      </div>
      <button ref={closeRef} type="button" className="theatre__close" onClick={onClose} aria-label="Close the demo"><X size={20} aria-hidden /></button>
    </div>
  );
}

export default function ScreeningRoom() {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"title" | "open">("title");
  const [switching, setSwitching] = useState(false);
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [held, setHeld] = useState(false); // pointer over the stage: stay on this reel
  const [lite, setLite] = useState(false); // reduced motion or Save-Data
  const [theatre, setTheatre] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const demo = projectDemos[i];
  const project = projects.find((p) => p.id === demo?.id);

  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const id = requestAnimationFrame(() => setLite(reduced || !!conn?.saveData));
    return () => cancelAnimationFrame(id);
  }, [reduced]);

  // Load only near the viewport; play only on screen.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: "600px 0px" });
    const on = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.35 });
    near.observe(el); on.observe(el);
    return () => { near.disconnect(); on.disconnect(); };
  }, []);

  const go = useCallback((next: number) => {
    if (lite) { setI(next); setPhase("open"); return; }
    setSwitching(true);
    window.setTimeout(() => { setI(next); setPhase("title"); setTime(0); }, 190);
    window.setTimeout(() => setSwitching(false), 420);
  }, [lite]);

  // Title card → zoom through the type.
  useEffect(() => {
    if (lite || phase !== "title" || !onScreen) return;
    const t = window.setTimeout(() => setPhase("open"), held ? 500 : TITLE_MS);
    return () => window.clearTimeout(t);
  }, [i, phase, held, lite, onScreen]);

  // Play/pause with visibility.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || lite || !near) return;
    if (onScreen && !theatre) v.play().catch(() => {});
    else v.pause();
  }, [onScreen, near, i, lite, theatre]);

  // Timecode, only while visible.
  useEffect(() => {
    if (lite || !onScreen) return;
    let raf = 0;
    const tick = () => { setTime(videoRef.current?.currentTime ?? 0); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [lite, onScreen]);

  useEffect(() => {
    const onScreenEvt = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (projectDemos.some((d) => d.id === id)) setTheatre(id);
    };
    window.addEventListener("stage:screen", onScreenEvt);
    return () => window.removeEventListener("stage:screen", onScreenEvt);
  }, []);

  if (!demo) return null;
  const isOpen = lite || phase === "open";
  const fit = Math.min(22, 150 / demo.title.length);

  return (
    <section id="section-reel" className="reel" aria-labelledby="reel-title">
      <div className="reel__head">
        <p className="reel__kicker">Screening room · {projectDemos.length} recordings</p>
        <h2 id="reel-title" className="reel__h">Don&apos;t take my word for it. <em>Watch it run.</em></h2>
        <p className="reel__sub">Every film is a screen recording of the running software, not a mock-up. Pick a reel, or press play for the full demo.</p>
      </div>

      <div className="reel__body">
      <div
        ref={stageRef}
        className={`reel__stage${isOpen ? " is-open" : ""}${switching ? " is-switching" : ""}${lite ? " is-lite" : ""}`}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
      >
        <video
          ref={videoRef}
          key={demo.trailer}
          className="reel__video"
          src={near && !lite ? demo.trailer : undefined}
          poster={demo.poster}
          muted
          playsInline
          preload="none"
          aria-hidden
          onEnded={() => { if (!held) go((i + 1) % projectDemos.length); else videoRef.current?.play().catch(() => {}); }}
        />
        <div className="reel__mask" aria-hidden style={{ ["--fit" as string]: `${fit}cqw` }}>
          <span>{demo.title}</span>
        </div>
        <div className="reel__bars" aria-hidden />
        <div className="reel__grain" aria-hidden />

        <div className="reel__hud" aria-hidden>
          <span>REEL {String(i + 1).padStart(2, "0")} / {String(projectDemos.length).padStart(2, "0")} · {demo.title.toUpperCase()}</span>
          <span className="reel__rec"><i /> {tc(time)}</span>
        </div>
        <div className="reel__third">
          <p className="reel__cat">{project?.category}</p>
          <p className="reel__proof">{projectProof[demo.id] ?? project?.highlights[0]}</p>
        </div>
        <button type="button" className="reel__play" onClick={() => setTheatre(demo.id)} aria-label={`Play the full ${demo.title} demo, ${demo.length}`}>
          <span className="reel__playicon"><Play size={18} aria-hidden /></span>
          <span>Play the full demo <b>{demo.length}</b></span>
        </button>
      </div>

      <ol className="reel__strip" aria-label="Choose a reel" style={{ ["--n" as string]: projectDemos.length }}>
        {projectDemos.map((d, k) => (
          <li key={d.id}>
            <button type="button" className={`reel__frame${k === i ? " is-on" : ""}`} onClick={() => go(k)} aria-current={k === i ? "true" : undefined} aria-label={`Reel ${k + 1}: ${d.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.poster} alt="" loading="lazy" decoding="async" />
              <span className="reel__frametitle">{d.title}</span>
              {k === i && !lite && <span className="reel__progress" key={`${i}-p`} />}
            </button>
          </li>
        ))}
      </ol>
      </div>

      {theatre && typeof document !== "undefined" && createPortal(<Theatre id={theatre} onClose={() => setTheatre(null)} />, document.body)}
    </section>
  );
}
