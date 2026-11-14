import type { ReactNode } from "react";

// The containers diagram of code-docs/architecture.md, drawn in the theme's tokens so it follows the theme.
// Two layouts of the same drawing: a wide one and a tall one for phones (CSS shows one of them).
const DESCRIPTION =
  "Architecture: a person's browser opens the web container, which calls the api container on /api. Claude Code calls the api on /mcp. The api sends SSE events back to the web UI and reads and writes the PostgreSQL 17 database and an images volume.";

type Box = { x: number; y: number; w: number; h: number; title: string; sub: string; claude?: boolean; db?: boolean };

function Node({ x, y, w, h, title, sub, claude, db }: Box) {
  return (
    <g className={`node${claude ? " node-claude" : ""}${db ? " node-db" : ""}`}>
      {db ? (
        <>
          <path d={`M${x} ${y + 10}a${w / 2} 10 0 0 1 ${w} 0v${h - 20}a${w / 2} 10 0 0 1 ${-w} 0z`} />
          <path d={`M${x} ${y + 10}a${w / 2} 10 0 0 0 ${w} 0`} fill="none" />
        </>
      ) : (
        <rect x={x} y={y} width={w} height={h} rx="12" />
      )}
      <text x={x + w / 2} y={y + h / 2 + (db ? 4 : -2)} textAnchor="middle" className="t-title">
        {title}
      </text>
      <text x={x + w / 2} y={y + h / 2 + (db ? 22 : 17)} textAnchor="middle" className="t-sub">
        {sub}
      </text>
    </g>
  );
}

function Edge({ d, label, lx, ly, dashed, m }: { d: string; label: string; lx: number; ly: number; dashed?: boolean; m: string }): ReactNode {
  return (
    <g className="edge">
      <path d={d} fill="none" strokeDasharray={dashed ? "6 5" : undefined} markerEnd={`url(#${m})`} />
      {label && (
        <text x={lx} y={ly} textAnchor="middle" className="t-edge">
          {label}
        </text>
      )}
    </g>
  );
}

const Defs = ({ id }: { id: string }) => (
  <defs>
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" fill="var(--ink-soft)" />
    </marker>
  </defs>
);

export function Architecture() {
  return (
    <section id="architecture" className="section" aria-labelledby="arch-h">
      <div className="container">
        <h2 id="arch-h">Architecture at a glance</h2>
        <p className="lead">
          Three containers and one database. The REST routes and the MCP server are two doors into the same code, so
          Claude and the UI follow the same rules.
        </p>
        <figure className="arch">
          <svg className="arch-wide" viewBox="0 0 900 330" role="img" aria-label={DESCRIPTION}>
            <Defs id="arrow-wide" />
            <Edge m="arrow-wide" d="M160 68H250" label="browser" lx={205} ly={56} />
            <Edge m="arrow-wide" d="M410 72H455V150H500" label="/api" lx={437} ly={112} />
            <Edge m="arrow-wide" d="M160 252H455V196H500" label="/mcp" lx={300} ly={242} />
            <Edge m="arrow-wide" d="M590 120V18H330V40" label="SSE events" lx={460} ly={10} dashed />
            <Edge m="arrow-wide" d="M680 150H705V72H730" label="" lx={0} ly={0} />
            <Edge m="arrow-wide" d="M680 190H705V268H730" label="" lx={0} ly={0} />
            <Node x={20} y={40} w={140} h={56} title="Person" sub="browser" />
            <Node x={20} y={224} w={140} h={56} title="Claude Code" sub="MCP client" claude />
            <Node x={250} y={40} w={160} h={64} title="web" sub="React UI" />
            <Node x={500} y={120} w={180} h={100} title="api" sub="REST + MCP + SSE" claude />
            <Node x={730} y={40} w={150} h={64} title="db" sub="PostgreSQL 17" db />
            <Node x={730} y={236} w={150} h={64} title="images" sub="volume" db />
          </svg>
          <svg className="arch-tall" viewBox="0 0 360 520" role="img" aria-label={DESCRIPTION}>
            <Defs id="arrow-tall" />
            <Edge m="arrow-tall" d="M95 62V120" label="browser" lx={128} ly={96} />
            <Edge m="arrow-tall" d="M265 62V250" label="/mcp" lx={290} ly={150} />
            <Edge m="arrow-tall" d="M60 176V285H150" label="/api" lx={40} ly={240} />
            <Edge m="arrow-tall" d="M150 262H120V176" label="SSE" lx={135} ly={215} dashed />
            <Edge m="arrow-tall" d="M200 330V375H95V420" label="" lx={0} ly={0} />
            <Edge m="arrow-tall" d="M290 330V420" label="" lx={0} ly={0} />
            <Node x={20} y={10} w={150} h={52} title="Person" sub="browser" />
            <Node x={190} y={10} w={150} h={52} title="Claude Code" sub="MCP client" claude />
            <Node x={20} y={120} w={150} h={56} title="web" sub="React UI" />
            <Node x={150} y={250} w={200} h={80} title="api" sub="REST + MCP + SSE" claude />
            <Node x={20} y={420} w={150} h={64} title="db" sub="PostgreSQL 17" db />
            <Node x={200} y={420} w={150} h={64} title="images" sub="volume" db />
          </svg>
          <figcaption>
            Plum marks what Claude touches. <code>make up</code> starts it all with Docker Compose; PostgreSQL 17 keeps the data
            and the images volume keeps uploads.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
