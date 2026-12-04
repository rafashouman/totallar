/**
 * Carrossel do topo da home: só entra o produto que a loja escolher em Painel > Banners.
 * Regras valendo no navegador e no servidor.
 */
import type { Product } from "./catalog-data";
import { IMAGE_PATH } from "./product-form";

export const BANNER_MAX = 8;
export const BANNER_LABEL_MAX = 24;

export type Banner = {
  slug: string;
  /** Foto do produto mostrada no banner. Sem escolha, vale a principal. */
  image?: string;
  /** Chamada do mini-banner. Vazia, vale a automática. */
  label?: string;
  /** A foto preenche o quadro, cortando as bordas. Sem isso, o produto aparece inteiro. */
  fill?: boolean;
};

/** Um slide pronto para a home. */
export type HeroSlide = { product: Product; image: string; label: string; fill: boolean };

export const defaultLabel = (discount: number) => (discount > 0 ? "Oferta no Pix" : "Destaque da loja");

/** Limpa o que veio do navegador ou do banco: sem repetidos, no máximo `BANNER_MAX`. */
export function parseBanners(value: unknown): Banner[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const list: Banner[] = [];
  for (const raw of value as Partial<Banner>[]) {
    const slug = typeof raw?.slug === "string" ? raw.slug : "";
    if (!/^[a-z0-9-]{1,80}$/.test(slug) || seen.has(slug)) continue;
    seen.add(slug);
    const image = typeof raw.image === "string" && IMAGE_PATH.test(raw.image) && !raw.image.includes("..") ? raw.image : "";
    const label = typeof raw.label === "string" ? raw.label.replace(/\s+/g, " ").trimStart().slice(0, BANNER_LABEL_MAX).trimEnd() : "";
    list.push({ slug, ...(image ? { image } : {}), ...(label ? { label } : {}), ...(raw.fill === true ? { fill: true } : {}) });
    if (list.length === BANNER_MAX) break;
  }
  return list;
}
