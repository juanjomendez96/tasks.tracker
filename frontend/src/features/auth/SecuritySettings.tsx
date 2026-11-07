import { ShieldCheck } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useMe } from "@/lib/auth";
import { PasswordForm } from "./PasswordForm";
import { Tokens } from "./Tokens";

export function SecuritySection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {hint && <p className="text-ink-soft">{hint}</p>}
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

/** Your own account: password, authenticator and (below) personal tokens. */
export function SecuritySettings() {
  const me = useMe();
  const [changed, setChanged] = useState(false);
  if (!me) return null;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">Password and sign-in</h1>
        <p className="text-ink-soft">
          Signed in as <strong className="text-ink">{me.username}</strong> ({me.app_role}).
        </p>
      </div>
      <SecuritySection title="Password" hint="Changing it signs you out everywhere else.">
        <PasswordForm onChanged={() => setChanged(true)} />
        {changed && (
          <p role="status" className="text-ok">
            Password changed.
          </p>
        )}
      </SecuritySection>
      <SecuritySection
        title="Authenticator"
        hint="Every sign-in asks for a code from your authenticator app. If you lose your phone, use a recovery code, or ask an administrator to reset it."
      >
        <p className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-ok" /> Two-step sign-in is on for your account.
        </p>
      </SecuritySection>
      <SecuritySection
        title="Personal API tokens"
        hint="Claude (through MCP) and scripts act as you with a token, with your roles and nothing more. Revoke one the moment it leaks."
      >
        <Tokens />
      </SecuritySection>
    </div>
  );
}
