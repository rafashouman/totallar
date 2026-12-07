"use client";

import { useSyncExternalStore } from "react";

/**
 * Filtros da loja que moram na URL (`?busca=`, `?sub=`): dá para recarregar ou enviar o link.
 * Cada filtro é um estado compartilhado entre componentes, sem tirar a página do cache estático.
 */
function urlState(param: string, max: number) {
  const listeners = new Set<() => void>();
  let value: string | null = null;

  const fromUrl = () => {
    try {
      return new URLSearchParams(window.location.search).get(param)?.slice(0, max) ?? "";
    } catch {
      return "";
    }
  };
  const notify = () => listeners.forEach((listener) => listener());
  const read = () => {
    if (value === null) value = fromUrl();
    return value;
  };

  return {
    /** Atualiza. `mirror` escreve também na URL da página atual, sem criar item no histórico. */
    set(next: string, mirror = true) {
      value = next.slice(0, max);
      if (mirror) {
        const url = new URL(window.location.href);
        if (value.trim()) url.searchParams.set(param, value);
        else url.searchParams.delete(param);
        window.history.replaceState(window.history.state, "", url);
      }
      notify();
    },
    /** Relê a URL depois de uma troca de página (voltar, link, logo). */
    sync() {
      const next = fromUrl();
      if (next === value) return;
      value = next;
      notify();
    },
    use() {
      return useSyncExternalStore(
        (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        read,
        () => "",
      );
    },
  };
}

/** Texto da busca do topo. */
export const SEARCH_PARAM = "busca";
const search = urlState(SEARCH_PARAM, 80);
export const setSearch = search.set;
export const useSearch = search.use;

/** Subcategoria escolhida na página do departamento. */
export const SUB_PARAM = "sub";
const sub = urlState(SUB_PARAM, 80);
export const setSubFilter = sub.set;
export const useSubFilter = sub.use;

/** Relê todos os filtros da URL. */
export function syncFiltersFromUrl() {
  search.sync();
  sub.sync();
}
