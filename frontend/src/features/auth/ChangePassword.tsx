import { SquareKanban } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useSignOut } from "@/lib/auth";
import type { Me } from "@/lib/types";
import { PasswordForm } from "./PasswordForm";

/** Shown instead of the app while an administrator-set password is still in use. */
export function ChangePassword({ me }: { me: Me }) {
  const qc = useQueryClient();
  const signOut = useSignOut();
  return (
    <div className="grid min-h-full place-items-center bg-bg px-4 py-10">
      <div className="animate-pop-in w-[min(26rem,100%)] rounded-card border border-line bg-surface p-6 shadow-2xl">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-chip bg-accent text-accent-ink shadow-sm">
            <SquareKanban size={19} />
          </span>
          <p className="font-[family-name:var(--font-display)] text-lg leading-none font-bold">Tasks Tracker</p>
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold">Choose your own password</h1>
        <p className="mt-1 mb-4 text-ink-soft">
          {me.username}, an administrator set your current password. Pick a new one that only you know.
        </p>
        <PasswordForm
          onChanged={async () => {
            qc.setQueryData(["me"], await api.me());
          }}
        />
        <button onClick={() => signOut()} className="mt-4 text-xs text-ink-soft hover:text-ink">
          Sign out
        </button>
      </div>
    </div>
  );
}
