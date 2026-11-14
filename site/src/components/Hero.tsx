import { useState } from "react";
import { REPO } from "../content";
import { IMAGES } from "../images";

/** The hero: the real board in light and dark, with a divider the visitor moves (mouse, touch or arrow keys). */
export function Hero() {
  const [split, setSplit] = useState(50);
  const { boardLight, boardDark } = IMAGES;
  return (
    <section className="hero" aria-labelledby="top-h">
      <div className="container hero-grid">
        <div className="hero-copy">
          <h1 id="top-h">The Kanban board Claude works on while you watch</h1>
          <p className="lead">
            Projects, boards, ideas and Claude session logs in one place. Claude reads and writes them through MCP, and
            every change shows up on screen the moment it happens.
          </p>
          <p className="cta">
            <a className="btn btn-primary" href={REPO}>
              View on GitHub
            </a>
            <a className="btn btn-ghost" href="#quick-start">
              Quick start
            </a>
          </p>
          <p className="fine">Free and MIT licensed. Runs on your own machine with Docker.</p>
        </div>

        <div className="hero-art" role="region" aria-label="The board in light and dark">
          <div className="frame compare" style={{ ["--split" as string]: `${split}%` }}>
            <img
              src={boardLight.src}
              width={boardLight.width}
              height={boardLight.height}
              alt="Tasks Tracker board in the light theme, with Backlog, In Progress, Review and Done columns"
              decoding="async"
              fetchPriority="high"
            />
            <img
              className="compare-dark"
              src={boardDark.src}
              width={boardDark.width}
              height={boardDark.height}
              alt="The same board in the dark theme"
              decoding="async"
            />
            <span className="compare-line" aria-hidden="true" />
          </div>
          <label className="compare-control">
            <span>Light and dark</span>
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              aria-label="Compare light and dark"
              aria-valuetext={`${100 - split}% light, ${split}% dark`}
              onChange={(e) => setSplit(Number(e.target.value))}
            />
          </label>
        </div>
      </div>
    </section>
  );
}
