import { ShieldAlert } from "lucide-react";
import { Navigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useMe } from "@/lib/auth";
import { useSecurityEvents } from "@/lib/queries";

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "medium" });
const FAILURES = new Set(["auth.failed", "auth.locked"]);

/** Who signed in, who failed to, and who changed accounts, roles or tokens. For admins and auditors. */
export function SecurityEvents() {
  const me = useMe();
  const { data: events = [], isLoading } = useSecurityEvents();
  if (me && me.app_role === "user") return <Navigate to="/" replace />;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">Security events</h1>
        <p className="text-ink-soft">
          Sign-ins, failed attempts, lockouts, authenticator, password, token, role and membership changes. Newest first. Nobody can
          edit or delete these rows.
        </p>
      </div>
      <ol aria-label="Security events" className="flex flex-col divide-y divide-line/60 rounded-card border border-line bg-surface">
        {isLoading && <li className="p-4 text-ink-soft">Loading…</li>}
        {events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
            {FAILURES.has(e.action) ? (
              <ShieldAlert size={15} className="shrink-0 text-prio-urgent" />
            ) : (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink-soft" />
            )}
            <span className="min-w-60 flex-1">{e.summary}</span>
            {e.actor === "claude" && <Badge tone="claude">via Claude</Badge>}
            <time dateTime={e.created_at} className="text-xs text-ink-soft">
              {when(e.created_at)}
            </time>
          </li>
        ))}
        {!isLoading && events.length === 0 && <li className="p-4 text-ink-soft">Nothing recorded yet.</li>}
      </ol>
    </div>
  );
}
