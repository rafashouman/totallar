import "server-only";

import { unstable_cache } from "next/cache";
import { defaultLabel, parseBanners, type Banner, type HeroSlide } from "@/components/ferragem/banner-model";
import { discountPercent, isUnavailable, productPhotos, toCard } from "@/components/ferragem/catalog-data";
import { getCatalogProduct } from "@/lib/ferragem-catalog";
import { getDb } from "@/lib/mongodb";

export const BANNERS_TAG = "ferragem-banners";

const config = async () => (await getDb()).collection<{ _id: string; value: unknown; updatedAt: Date }>("ferragem_config");

/** Banners cadastrados, sem cache: para o painel. Lança erro se o banco não responder. */
export async function readBanners(): Promise<Banner[]> {
  return parseBanners((await (await config()).findOne({ _id: "banners" }))?.value);
}

export async function saveBannerSettings(value: Banner[]) {
  await (await config()).updateOne({ _id: "banners" }, { $set: { value, updatedAt: new Date() } }, { upsert: true });
}

const cachedBanners = unstable_cache(readBanners, ["ferragem-banners"], { tags: [BANNERS_TAG], revalidate: 60 });

/** Slides da home, na ordem do painel. Produto fora da loja, apagado ou sem foto fica de fora. Sem banco, nenhum. */
export async function getHeroSlides(): Promise<HeroSlide[]> {
  let banners: Banner[];
  try {
    banners = await cachedBanners();
  } catch {
    return [];
  }
  const slides = await Promise.all(banners.map(async (banner): Promise<HeroSlide | null> => {
    const product = await getCatalogProduct(banner.slug);
    // Sem estoque o preço não aparece: o banner (que mostra o preço) fica de fora até repor.
    if (!product || isUnavailable(product)) return null;
    const photos = productPhotos(product);
    const image = banner.image && photos.includes(banner.image) ? banner.image : photos[0];
    if (!image) return null;
    return { product: toCard(product), image, label: banner.label || defaultLabel(discountPercent(product)), fill: Boolean(banner.fill) };
  }));
  return slides.filter((slide) => slide !== null);
}
