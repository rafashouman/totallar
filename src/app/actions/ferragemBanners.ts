"use server";

import { updateTag } from "next/cache";
import { parseBanners, type Banner } from "@/components/ferragem/banner-model";
import { BANNERS_TAG, readBanners, saveBannerSettings } from "@/lib/banner-settings";
import { hasSession } from "@/lib/ferragem-auth";
import { listAdminProducts } from "@/lib/ferragem-catalog";

/** Devolve `null` sem sessão válida; lança erro se o banco não responder. */
export async function loadFerragemBanners(): Promise<Banner[] | null> {
  if (!(await hasSession())) return null;
  return readBanners();
}

/** Grava a lista inteira, na ordem recebida. Produto que não existe mais sai. `null` = sessão terminou. */
export async function saveFerragemBanners(list: Banner[]): Promise<Banner[] | null> {
  if (!(await hasSession())) return null;
  const known = new Set((await listAdminProducts()).map((product) => product.slug));
  const banners = parseBanners(list).filter((banner) => known.has(banner.slug));
  await saveBannerSettings(banners);
  updateTag(BANNERS_TAG);
  return banners;
}
