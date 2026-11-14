import { useEffect, useId, useRef, useState } from "react";
import { MODES, PRESETS, type ModeId, type PresetId } from "../themes";

type Props = {
  preset: PresetId;
  mode: ModeId;
  onPreset: (p: PresetId) => void;
  onMode: (m: ModeId) => void;
};

/** The app's presets and Light / Dark / System (REQ-TT-077-07). A button that opens a small panel. */
export function ThemeSwitcher({ preset, mode, onPreset, onMode }: Props) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <div
      className="theme"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="btn btn-ghost theme-trigger"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="swatch" data-swatch={preset} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        Theme
      </button>
      {open && (
        <div id={panel} className="theme-panel">
          <fieldset>
            <legend>Colours</legend>
            <div className="presets">
              {PRESETS.map((p) => (
                <label key={p.id} className="choice">
                  <input type="radio" name="preset" checked={preset === p.id} onChange={() => onPreset(p.id)} />
                  <span className="swatch" data-swatch={p.id} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Mode</legend>
            <div className="modes">
              {MODES.map((m) => (
                <label key={m.id} className="choice mode">
                  <input type="radio" name="mode" checked={mode === m.id} onChange={() => onMode(m.id)} />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </div>
  );
}
