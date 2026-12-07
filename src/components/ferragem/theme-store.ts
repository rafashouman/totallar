"use client";

import { useSyncExternalStore } from "react";

/**
 * Tema claro ou escuro. Fica em `data-theme` no <html>; a escolha do cliente fica no aparelho (localStorage).
 * Sem escolha, segue o tema do sistema. O script de THEME_SCRIPT aplica antes da pintura, sem piscar.
 */
export type Theme = "claro" | "escuro";
export const THEME_KEY = "totallar:tema";

/** Roda no <head>, antes de qualquer pintura. Mantido curto e sem dependências. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="escuro"||(t!=="claro"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"escuro":"claro"}catch(e){}})()`;

const root = () => document.documentElement;
const current = (): Theme => (root().dataset.theme === "escuro" ? "escuro" : "claro");

function subscribe(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(root(), { attributes: true, attributeFilter: ["data-theme"] });
  // Sem escolha salva, acompanha a troca de tema do sistema com a página aberta.
  const media = matchMedia("(prefers-color-scheme: dark)");
  const follow = () => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch { /* sem armazenamento */ }
    if (!saved) root().dataset.theme = media.matches ? "escuro" : "claro";
  };
  media.addEventListener("change", follow);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", follow);
  };
}

export function setTheme(theme: Theme) {
  root().dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* vale só nesta visita */ }
}

export function useTheme() {
  return useSyncExternalStore(subscribe, current, () => "claro" as Theme);
}
