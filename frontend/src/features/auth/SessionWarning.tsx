import { Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Me } from "@/lib/types";

const WARN_BEFORE = 5 * 60_000;

/**
 * A session ends 12 hours after signing in, whatever the person is doing (TT-053): five minutes before,
 * a notice says when, so work can be saved. It blocks nothing; at the end the next request is refused
 * and the sign-in page says why.
 */
export function SessionWarning({ me }: { me: Me }) {
  const ends = Date.parse(me.session_expires_at);
  const [due, setDue] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDue(true), Math.max(0, ends - WARN_BEFORE - Date.now()));
    return () => window.clearTimeout(timer);
  }, [ends]);

  if (!due || dismissed || Number.isNaN(ends)) return null;
  const at = new Date(ends).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <div
      role="status"
      className="animate-pop-in fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-xl print:hidden"
    >
      <Clock size={16} className="shrink-0 text-ink-soft" aria-hidden />
      <p className="min-w-0 flex-1">Your session ends at {at}. Save your work, then sign in again.</p>
      <Button variant="ghost" size="sm" onClick={() => setDismissed(true)}>
        Dismiss
      </Button>
    </div>
  );
}
