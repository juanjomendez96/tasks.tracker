import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, ShieldCheck, SquareKanban } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { api } from "@/lib/api";
import { endedSession, useSignedIn } from "@/lib/auth";
import type { EnrolStart, Me } from "@/lib/types";

const field =
  "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

type Step =
  | { name: "password" }
  | { name: "code" }
  | { name: "enrol"; start: EnrolStart }
  | { name: "recovery"; codes: string[]; me: Me };

/** The URI's `secret=` value, for people who type it into the app instead of scanning. */
const secretOf = (uri: string) => new URL(uri).searchParams.get("secret") ?? "";

export function SignIn() {
  const done = useSignedIn();
  const qc = useQueryClient();
  const [ended] = useState(() => endedSession(qc)); // TT-053: why this page is shown
  const [step, setStep] = useState<Step>({ name: "password" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);

  // Run one step; show its error under the form instead of throwing.
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { state } = await api.signIn(username.trim(), password);
      setCode("");
      if (state === "enrol_required") setStep({ name: "enrol", start: await api.enrolStart() });
      else setStep({ name: "code" });
    });
  };

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (step.name === "enrol") {
        const { recovery_codes, ...me } = await api.enrolConfirm(code);
        setStep({ name: "recovery", codes: recovery_codes, me });
      } else {
        done(await api.submitCode(useRecovery ? { recovery_code: code } : { code }));
      }
    });
  };

  return (
    <div className="grid min-h-full place-items-center bg-bg px-4 py-10">
      <div className="animate-pop-in w-[min(26rem,100%)] rounded-card border border-line bg-surface p-6 shadow-2xl">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-chip bg-accent text-accent-ink shadow-sm">
            <SquareKanban size={19} />
          </span>
          <p className="font-[family-name:var(--font-display)] text-lg leading-none font-bold">
            Tasks Tracker
          </p>
        </div>

        {step.name === "password" && (
          <form onSubmit={submitPassword} className="flex flex-col gap-4">
            <Heading title="Sign in" hint="Use the account an administrator created for you." />
            {ended && (
              <p role="status" className="rounded-chip border border-line bg-surface-2 px-3 py-2 text-ink">
                Your session ended. Sign in again.
              </p>
            )}
            <Labelled label="Username">
              <input
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={field}
              />
            </Labelled>
            <Labelled label="Password">
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={field}
              />
            </Labelled>
            <Problem message={error} />
            <Button type="submit" disabled={busy || !username.trim() || !password}>
              {busy ? "Checking…" : "Continue"}
            </Button>
          </form>
        )}

        {step.name === "code" && (
          <form onSubmit={submitCode} className="flex flex-col gap-4">
            <Heading
              title={useRecovery ? "Recovery code" : "Your authenticator code"}
              hint={
                useRecovery
                  ? "Enter one of the recovery codes you saved. Each works once."
                  : "Open your authenticator app and enter the 6-digit code for Tasks Tracker."
              }
            />
            <Labelled label={useRecovery ? "Recovery code" : "6-digit code"}>
              <input
                autoFocus
                inputMode={useRecovery ? "text" : "numeric"}
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={`${field} font-mono tracking-widest`}
              />
            </Labelled>
            <Problem message={error} />
            <Button type="submit" disabled={busy || !code.trim()}>
              {busy ? "Checking…" : "Sign in"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setUseRecovery(!useRecovery);
                setCode("");
                setError(null);
              }}
              className="flex items-center justify-center gap-1.5 text-xs text-ink-soft hover:text-ink"
            >
              <KeyRound size={13} />
              {useRecovery ? "Use my authenticator app" : "Lost your phone? Use a recovery code"}
            </button>
          </form>
        )}

        {step.name === "enrol" && (
          <form onSubmit={submitCode} className="flex flex-col gap-4">
            <Heading
              title="Set up your authenticator"
              hint="Scan this QR code with an authenticator app (Google Authenticator, 1Password, Aegis…), then enter the code it shows."
            />
            <img
              alt="QR code to add Tasks Tracker to your authenticator app"
              src={`data:image/svg+xml;utf8,${encodeURIComponent(step.start.qr_svg)}`}
              className="mx-auto h-48 w-48 rounded-chip bg-white p-2"
            />
            <p className="text-center text-xs text-ink-soft">
              Cannot scan? Enter this key by hand:
              <br />
              <code className="text-ink break-all select-all">{secretOf(step.start.otpauth_uri)}</code>
            </p>
            <Labelled label="6-digit code">
              <input
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={`${field} font-mono tracking-widest`}
              />
            </Labelled>
            <Problem message={error} />
            <Button type="submit" disabled={busy || !code.trim()}>
              {busy ? "Checking…" : "Confirm and continue"}
            </Button>
          </form>
        )}

        {step.name === "recovery" && (
          <RecoveryCodes codes={step.codes} onDone={() => done(step.me)} />
        )}
      </div>
    </div>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Heading
        title="Save your recovery codes"
        hint="If you lose your phone, each of these signs you in once. They are shown only now: keep them somewhere safe."
      />
      <ul
        aria-label="Recovery codes"
        className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-chip border border-line bg-bg/40 p-3 font-mono text-[13px]"
      >
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex flex-col items-start gap-2">
        <CopyButton value={codes.join("\n")} label="Copy all" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />I have saved
        these codes
      </label>
      <Button type="button" onClick={onDone} disabled={!saved}>
        <ShieldCheck size={15} />
        Continue to Tasks Tracker
      </Button>
    </div>
  );
}

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-xl font-bold">{title}</h1>
      <p className="mt-1 text-ink-soft">{hint}</p>
    </div>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-ink-soft">
      {label}
      {children}
    </label>
  );
}

function Problem({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-prio-urgent">
      {message}
    </p>
  ) : null;
}
