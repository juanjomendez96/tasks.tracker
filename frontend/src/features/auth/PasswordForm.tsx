import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const field =
  "w-full rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";

/** Change your own password: the current one, then the new one twice. */
export function PasswordForm({ onChanged }: { onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== again) return setError("The new passwords do not match.");
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      setCurrent("");
      setNext("");
      setAgain("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex max-w-sm flex-col gap-3">
      {[
        ["Current password", current, setCurrent, "current-password"],
        ["New password (12 characters or more)", next, setNext, "new-password"],
        ["New password again", again, setAgain, "new-password"],
      ].map(([label, value, set, autoComplete]) => (
        <label key={label as string} className="flex flex-col gap-1 text-xs text-ink-soft">
          {label as string}
          <input
            type="password"
            autoComplete={autoComplete as string}
            value={value as string}
            onChange={(e) => (set as (v: string) => void)(e.target.value)}
            className={field}
          />
        </label>
      ))}
      {error && (
        <p role="alert" className="text-prio-urgent">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy || !current || !next || !again} className="self-start">
        {busy ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
