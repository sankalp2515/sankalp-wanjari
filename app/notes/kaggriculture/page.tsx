import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { EvidenceThemeToggle } from "@/components/v2/EvidenceVisuals";
import { SHOW_KAGGLE } from "@/config/portfolio";
import styles from "../../reliability/evidence.module.css";

// Kaggriculture write-up (SHOW_KAGGLE in config/portfolio.ts). The code and
// experiment logs are private, so this page is the evidence: what was built,
// how candidates were evaluated, and what went wrong. Facts come from
// Sankalp's own account and the official Kaggle certificate.

export const metadata: Metadata = {
  title: "Kaggriculture: evaluating game agents offline | Sankalp Wanjari",
  description: "How I built an exact simulator wrapper, a replay reconstructor and a seat-swapped evaluation harness to choose which agent to submit to a Kaggle simulation competition.",
};

export default function KaggricultureNote() {
  if (!SHOW_KAGGLE) notFound();
  return <article className={styles.page}>
    <nav className={styles.nav} aria-label="Note navigation"><Link href="/" className={styles.brand} aria-label="Sankalp portfolio">SKW</Link><Link href="/#section-achievements">← Awards</Link><Link href="/">Portfolio</Link><EvidenceThemeToggle /></nav>

    <header className={styles.hero}><div>
      <p className={styles.eyebrow}>Competition note / Kaggle, September to October 2026</p>
      <h1>Kaggriculture: choosing an agent you can trust before it plays.</h1>
      <p className={styles.lead}>A two-player, 720-turn farming and market simulation. I built the evaluation system that decided which agent version to submit. Final placement: 293rd of 10,148 teams, silver medal (top 3%).</p>
      <p>Personal project. The code and about 100 GB of game logs and experiment outputs are private and not on GitHub. I&apos;m happy to walk through them on a call.</p>
    </div></header>

    <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 1, margin: "0 0 28px", border: "1px solid color-mix(in srgb, currentColor 14%, transparent)", borderRadius: 14, overflow: "hidden" }}>
      {[
        ["Top 3%", "293rd of 10,148 teams, silver medal"],
        ["~75,000", "simulated games on the final day"],
        ["~1,600", "candidate agents screened"],
        ["0", "mismatches across 89,875 replayed states"],
        ["600 → 2,260", "live ladder rating"],
      ].map(([v, l]) => (
        <div key={l} style={{ padding: "16px 18px", background: "color-mix(in srgb, currentColor 4%, transparent)" }}>
          <dt style={{ font: "700 clamp(1.4rem, 2.4vw, 1.9rem)/1.1 var(--font-display, inherit)", letterSpacing: "-0.03em" }}>{v}</dt>
          <dd style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.75 }}>{l}</dd>
        </div>
      ))}
    </dl>

    <nav className={styles.links} aria-label="Note contents"><a href="#game">The game</a><a href="#built">What I built</a><a href="#measured">How success was measured</a><a href="#lesson">What went wrong</a><a href="#proof">Certificate</a></nav>

    <section className={styles.note} id="game"><h2>The game</h2>
      <p>Each agent runs a farm for 720 turns: land, crops, livestock and labour, plus a market shared by both players, so every sale moves the price the other player gets. The in-game reward is the final coin balance, but the live ladder only counts wins and losses. Agents climb a rating ladder through head-to-head games against other teams.</p>
    </section>

    <section className={styles.note} id="built"><h2>What I built</h2>
      <ul>
        <li><strong>An exact wrapper around the official game engine,</strong> so offline games could not drift from the real rules, running several times faster than the stock framework.</li>
        <li><strong>A replay reconstructor</strong> that rebuilds any public game from its seed and recorded actions. It matched the recorded result in every game checked: about 2,000 top-agent games and 89,875 turn-by-turn states, with zero mismatches.</li>
        <li><strong>An evaluation harness</strong> using paired, seat-swapped games on common random seeds and disjoint holdout seeds, plus a panel that replays real ladder opponents&apos; recorded moves against a candidate.</li>
        <li><strong>An agent that follows a top player&apos;s recorded game and corrects itself every turn:</strong> it buys what it needs to match the recorded farm state and moves workers back on track when prices or failed hires knock it off course.</li>
      </ul>
      <p>On the final day this screened about 1,600 candidate strategies across roughly 75,000 simulated games. The selected agents went straight onto the live ladder. The best one climbed from the starting rating of 600 to about 2,200 within roughly four hours and finished with a rating of 2,260.6.</p>
    </section>

    <section className={styles.note} id="measured"><h2>How success was measured</h2>
      <p>Because the ladder rewards only wins, the main metric was win rate against varied opponents. Every experiment also recorded margin, median, 10th percentile, runtime and illegal-action counts.</p>
      <p>Before submission, each candidate had to pass a check: correct entry point, standard library only, and under one second per turn. The packaged file then had to reproduce the harness results exactly.</p>
    </section>

    <section className={styles.note} id="lesson"><h2>What went wrong, and what it taught me</h2>
      <p>Benchmarking against a single fixed control misled me. One agent beat my previous best in 67% of local games but stalled at a rating of about 1,300 on the real ladder.</p>
      <p>When I switched the benchmark to recorded games from real ladder opponents, the offline ranking started to match the ladder. The panel predicted 116 of 131 wins for one agent and 99 of 131 for another; live, they reached about 2,200 and 1,800.</p>
      <aside className={styles.notice}><strong>The takeaway</strong><p>An evaluator is only as good as the match between its opponent mix and deployment. Offline wins need checking against held-out, real-world data before you trust them.</p></aside>
    </section>

    <section className={styles.note} id="proof"><h2>Certificate</h2>
      <Image src="/achievements/kaggle-kaggriculture-silver.webp" alt="Kaggle certificate of achievement: Sankalp Wanjari, placed 293rd of 10,148 teams, Competition Silver Medalist, Kaggriculture, awarded October 15, 2026" width={2000} height={1233} sizes="(max-width: 760px) 100vw, 720px" style={{ width: "100%", height: "auto", borderRadius: 12 }} />
      <div className={styles.links}><a href="https://www.kaggle.com/competitions/kaggriculture" target="_blank" rel="noopener noreferrer">Competition page</a></div>
    </section>

    <footer><Link href="/#section-achievements">Back to Awards</Link></footer>
  </article>;
}
