"use client";

import { useSyncExternalStore } from "react";
import { siteUrl } from "./catalog-data";

/** Origem real da página, para montar os links de compartilhamento. */
export function useOrigin() {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => siteUrl,
  );
}
