import { Check, Copy, KeyRound, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useInvalidating, useTokens } from "@/lib/queries";

const input = "rounded-chip border border-line bg-bg/40 px-2.5 py-1.5 outline-none focus:border-accent";
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "never");

/** Personal tokens: how Claude (and scripts) act as you. The value is shown once, when it is made. */
export function Tokens() {
  const { data: tokens = [] } = useTokens();
  const [name, setName] = useState("");
  const [expires, setExpires] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const create = useInvalidating(api.createToken, ["tokens"]);
  const revoke = useInvalidating(api.revokeToken, ["tokens"]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      // The token lapses at the end of the chosen day.
      { name: name.trim(), expires_at: expires ? new Date(`${expires}T23:59:59`).toISOString() : undefined },
      {
        onSuccess: (made) => {
          setFresh(made.token);
          setCopied(false);
          setName("");
          setExpires("");
        },
      },
    );
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fresh ?? "");
      setCopied(true);
    } catch {
      /* clipboard can be blocked; the token is on screen */
    }
  };

  return (
    <>
      {fresh && (
        <div role="status" className="rounded-chip border border-ok/40 bg-ok/10 p-3">
          <p className="font-medium">Copy your new token now. It is not shown again.</p>
          <code className="my-2 block break-all select-all" aria-label="New token">
            {fresh}
          </code>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={copy}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setFresh(null)}>
              I have saved it
            </Button>
          </div>
          <p className="mt-2 text-xs text-ink-soft">
            For Claude Code: <code>export TRACKER_API_TOKEN=…</code> in the shell that starts it, and the repository’s
            <code> .mcp.json</code> sends it as the bearer token.
          </p>
        </div>
      )}
      {tokens.length === 0 && <p className="text-ink-soft">No tokens yet.</p>}
      {tokens.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-chip border border-line/70 p-3">
          <KeyRound size={15} className="text-ink-soft" />
          <div className="min-w-40 flex-1">
            <p className="font-medium">{t.name}</p>
            <p className="text-xs text-ink-soft">
              <code>{t.token_prefix}…</code> · created {day(t.created_at)} · last used {day(t.last_used_at)} · expires{" "}
              {day(t.expires_at)}
            </p>
          </div>
          {t.revoked_at ? (
            <Badge>Revoked</Badge>
          ) : (
            <Button variant="danger" size="sm" aria-label={`Revoke ${t.name}`} onClick={() => revoke.mutate(t.id)}>
              <Trash2 size={13} /> Revoke
            </Button>
          )}
        </div>
      ))}
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2 rounded-chip bg-surface-2 p-2">
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Claude on my laptop" className={input} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">
          Expires (optional)
          <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className={input} />
        </label>
        <Button type="submit" disabled={!name.trim() || create.isPending}>
          Create token
        </Button>
      </form>
      {(create.error ?? revoke.error) && <p className="text-prio-urgent">{(create.error ?? revoke.error)?.message}</p>}
    </>
  );
}
