import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

/** A big dialog on a phone: the whole screen, clear of the home indicator (TT-052). */
const PHONE_FULL =
  "max-md:top-0 max-md:left-0 max-md:h-dvh max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0 max-md:pb-[env(safe-area-inset-bottom)]";

export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  wide = false,
  xl = false,
  flush = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  xl?: boolean;
  /** No padding and no built-in close button: the content brings its own header (see DialogClose). */
  flush?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px] data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // Big dialogs bring their own header: don't light up its first control on open.
          onOpenAutoFocus={flush ? (e) => e.preventDefault() : undefined}
          // `xl` fills the visible screen on a phone (TT-052); dvh, so a phone browser's bars are left out.
          className={`fixed top-1/2 left-1/2 z-50 ${xl ? `h-[calc(100dvh-3rem)] w-[calc(100vw-4rem)] max-w-[100rem] ${PHONE_FULL}` : "max-h-[88dvh]"} ${xl ? "" : wide ? "w-[min(48rem,calc(100vw-2rem))]" : "w-[min(40rem,calc(100vw-2rem))]"} -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-card border border-line bg-surface ${flush ? "" : "p-5"} shadow-2xl data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in`}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {!flush && (
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute top-3 right-3 rounded-chip p-1 text-ink-soft hover:bg-surface-2"
            >
              <X size={16} />
            </DialogPrimitive.Close>
          )}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** A close button for headers of `flush` dialogs. */
export function DialogClose() {
  return (
    <DialogPrimitive.Close
      aria-label="Close"
      title="Close"
      className="grid h-8 w-8 place-items-center rounded-chip border border-line bg-surface text-ink-soft transition-colors hover:border-ink-soft/50 hover:bg-surface-2 hover:text-ink"
    >
      <X size={15} />
    </DialogPrimitive.Close>
  );
}
