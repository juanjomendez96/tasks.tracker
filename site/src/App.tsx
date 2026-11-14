import { useEffect, useState } from "react";
import { Architecture } from "./components/Architecture";
import { Demo } from "./components/Demo";
import { Hero } from "./components/Hero";
import { Logo } from "./components/Logo";
import { QuickStart } from "./components/QuickStart";
import { ThemeSwitcher } from "./components/ThemeSwitcher";
import { Tour } from "./components/Tour";
import { CONCEPTS, DOCS, REPO } from "./content";
import { type ModeId, type PresetId, applyTheme, savedTheme, write } from "./themes";

export function App() {
  const [{ preset, mode }, setTheme] = useState(savedTheme);

  useEffect(() => {
    applyTheme(preset, mode);
    write("tt-site.preset", preset);
    write("tt-site.mode", mode);
    if (mode !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => applyTheme(preset, mode);
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [preset, mode]);

  return (
    <>
      <a className="skip" href="#what">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container bar">
          <a className="brand" href="#top" aria-label="Tasks Tracker, top of page">
            <Logo />
            <span>Tasks Tracker</span>
          </a>
          <nav aria-label="Page" className="nav">
            <a href="#demo">Demo</a>
            <a href="#tour">Tour</a>
            <a href="#quick-start">Quick start</a>
          </nav>
          <ThemeSwitcher
            preset={preset}
            mode={mode}
            onPreset={(p: PresetId) => setTheme((t) => ({ ...t, preset: p }))}
            onMode={(m: ModeId) => setTheme((t) => ({ ...t, mode: m }))}
          />
        </div>
      </header>

      <main id="top">
        <Hero />

        <section id="what" className="section" aria-labelledby="what-h">
          <div className="container split">
            <div>
              <h2 id="what-h">What it is</h2>
              <p className="lead">
                A personal Kanban board with a second pair of hands. You keep projects, boards and ideas. Claude works on
                them through MCP, and you watch the board change as it does.
              </p>
            </div>
            <dl className="defs">
              {CONCEPTS.map((c) => (
                <div key={c.term}>
                  <dt>{c.term}</dt>
                  <dd>{c.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <Demo />
        <Tour />
        <Architecture />
        <QuickStart />
      </main>

      <footer className="site-footer">
        <div className="container foot">
          <p className="foot-name">
            <Logo small /> Tasks Tracker <span className="version">v{__APP_VERSION__}</span>
          </p>
          <ul>
            <li>
              <a href={`${REPO}/blob/main/LICENSE`}>MIT license</a>
            </li>
            <li>
              <a href={REPO}>Repository</a>
            </li>
            <li>
              <a href={DOCS}>Documentation</a>
            </li>
          </ul>
        </div>
      </footer>
    </>
  );
}
