import { ImagePlus } from "lucide-react";
import {
  type ClipboardEvent,
  type Dispatch,
  type DragEvent,
  type RefObject,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import type { ImageOwner } from "@/lib/types";

// Images on tasks and ideas (TT-071). The server checks the bytes and strips metadata; the browser
// only refuses what is obviously too large, with the server's wording.

export const IMAGE_TYPES = "image/png,image/jpeg,image/gif,image/webp";
const MAX_BYTES = 10 * 1024 * 1024;
/** This app's images: the only ones a page loads (TT-071 D9). */
export const OWN_IMAGE = /^\/api\/images\/[0-9a-f]{32}$/;

/** `md` on its own line at `at` in `text`. */
function insertLine(text: string, at: number, md: string): string {
  const before = text.slice(0, at);
  const after = text.slice(at);
  const pre = before && !before.endsWith("\n") ? "\n" : "";
  const post = after && !after.startsWith("\n") ? "\n" : "";
  return before + pre + md + post + after;
}

const firstFile = (files: FileList | undefined | null) => (files && files.length > 0 ? files[0] : null);

/**
 * Paste, drop and pick an image into a markdown box: each file is uploaded to `owner` and
 * `![image](url)` goes in at the caret. Without an owner nothing is handled (plain text paste stays).
 */
export function useImageInsert(
  owner: ImageOwner | undefined,
  box: RefObject<HTMLTextAreaElement | null>,
  setDraft: Dispatch<SetStateAction<string>>,
) {
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const add = async (file: File) => {
    if (!owner) return;
    setError(null);
    if (file.size > MAX_BYTES) {
      setError("Images can be at most 10 MB");
      return;
    }
    setUploading((n) => n + 1);
    try {
      const image = await api.uploadImage(owner, file);
      const el = box.current;
      setDraft((text) => insertLine(text, el ? el.selectionStart : text.length, `![image](${image.url})`));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading((n) => n - 1);
    }
  };

  return {
    uploading: uploading > 0,
    error,
    pick: add,
    onPaste: (e: ClipboardEvent<HTMLTextAreaElement>) => {
      const file = owner && firstFile(e.clipboardData?.files);
      if (!file) return; // text: the browser pastes it
      e.preventDefault();
      void add(file);
    },
    onDragOver: (e: DragEvent<HTMLTextAreaElement>) => {
      if (owner && e.dataTransfer?.types.includes("Files")) e.preventDefault();
    },
    onDrop: (e: DragEvent<HTMLTextAreaElement>) => {
      const file = owner && firstFile(e.dataTransfer?.files);
      if (!file) return;
      e.preventDefault();
      void add(file);
    },
  };
}

/** "Add image": the browser's file picker, which a phone offers as its photo library or camera. */
export function AddImageButton({ onPick, disabled }: { onPick: (file: File) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="max-md:h-11 max-md:min-w-11"
      >
        <ImagePlus size={14} /> Add image
      </Button>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES}
        hidden
        tabIndex={-1}
        onChange={(e) => {
          const file = firstFile(e.target.files);
          if (file) onPick(file);
          e.target.value = ""; // the same file can be picked again
        }}
      />
    </>
  );
}

/** What an image upload is doing, under the box. */
export function ImageStatus({ uploading, error }: { uploading: boolean; error: string | null }) {
  if (uploading)
    return (
      <p role="status" className="text-xs text-ink-soft">
        Uploading image…
      </p>
    );
  return error ? <p className="text-xs text-prio-urgent">{error}</p> : null;
}

/** An image in rendered markdown: column-wide at most, full size in a lightbox on click. */
export function MarkdownImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false); // local: it only enlarges what is on screen (TT-071 D10)
  return (
    <>
      <button
        type="button"
        data-image
        aria-label="Open image"
        onClick={() => setOpen(true)}
        className="my-1 block max-w-full cursor-zoom-in rounded-chip focus-visible:outline-2 focus-visible:outline-accent"
      >
        <img src={src} alt={alt} loading="lazy" className="h-auto max-w-full rounded-chip border border-line" />
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Image" xl>
        <div className="grid h-full place-items-center overflow-auto pt-6">
          <img src={src} alt={alt} className="max-w-none" />
        </div>
      </Dialog>
    </>
  );
}
