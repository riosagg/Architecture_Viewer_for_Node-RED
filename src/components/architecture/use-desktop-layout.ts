"use client";

import { useSyncExternalStore } from "react";

export const DESKTOP_INSPECTOR_QUERY = "(min-width: 1280px)";

function subscribe(listener: () => void) {
  const media = window.matchMedia(DESKTOP_INSPECTOR_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function getSnapshot() {
  return window.matchMedia(DESKTOP_INSPECTOR_QUERY).matches;
}

export function useDesktopLayout() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
