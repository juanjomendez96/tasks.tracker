import { useEffect, useState, useSyncExternalStore } from "react";

/** `value`, but only after it has stopped changing for `ms` (keeps typing from hitting the API). */
export function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

/** The phone layout's width, the same as the sidebar's and Tailwind's `max-md:` (TT-052). */
const PHONE = "(max-width: 767px)";

const subscribePhone = (onChange: () => void) => {
  const media = window.matchMedia(PHONE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/**
 * True on a phone-sized screen (TT-052), for markup that differs: phone-only controls are not rendered
 * on a desktop at all. Styling alone uses the `max-md:` variants instead.
 */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches);
}
