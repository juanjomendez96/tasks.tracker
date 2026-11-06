/**
 * Put `text` on the clipboard; resolves to whether it worked (TT-033).
 *
 * `navigator.clipboard` exists only in a secure context (https or localhost). Over plain http on a LAN
 * address it is undefined, so the fallback copies a temporary text area with `execCommand("copy")`.
 * The text area goes into `near` (the button's own container), so a dialog's focus trap lets it take
 * focus, and it is removed straight away: a token or password never stays in the page.
 */
export async function copyText(text: string, near: HTMLElement = document.body): Promise<boolean> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* blocked: try the fallback */
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.setAttribute("aria-hidden", "true");
  area.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none";
  near.appendChild(area);
  try {
    area.focus();
    area.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}
