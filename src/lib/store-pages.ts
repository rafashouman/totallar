import "server-only";

import { unstable_cache } from "next/cache";
import type { AdminPage, StorePage } from "@/components/ferragem/page-model";
import { dropPhoto } from "@/lib/ferragem-catalog";
import { getDb } from "@/lib/mongodb";
import { isDuplicate, moveItem, nextPosition } from "@/lib/position";

/** Páginas criadas pela loja (`ferragem_paginas`, `_id` = endereço). */
export const PAGES_TAG = "ferragem-paginas";

type PageDoc = Omit<AdminPage, "slug"> & { _id: string; updatedAt: Date };
const collection = async () => (await getDb()).collection<PageDoc>("ferragem_paginas");

/** Todas, publicadas ou não, para o painel. Sem cache; lança erro se o banco não responder. */
export async function listAdminPages(): Promise<AdminPage[]> {
  const docs = await (await collection()).find({}).sort({ position: 1, _id: 1 }).toArray();
  return docs.map(({ _id, title, lead, body, image, menu, footer, whatsapp, active, position }) => ({
    slug: _id, title, ...(lead ? { lead } : {}), body, ...(image ? { image } : {}), menu, footer, whatsapp, active, position,
  }));
}

const readPages = unstable_cache(
  async (): Promise<StorePage[]> => (await listAdminPages()).filter((page) => page.active),
  ["ferragem-paginas"],
  { tags: [PAGES_TAG], revalidate: 60 },
);

/** As publicadas. Nunca falha: sem banco, lista vazia. */
export async function getPages(): Promise<StorePage[]> {
  try {
    return await readPages();
  } catch {
    return [];
  }
}

export async function savePage(page: Omit<AdminPage, "position">, isNew: boolean): Promise<"ok" | "slug-em-uso" | "sumiu"> {
  const pages = await collection();
  const { slug, ...fields } = page;
  const updatedAt = new Date();
  if (isNew) {
    try {
      await pages.insertOne({ _id: slug, ...fields, position: await nextPosition(pages), updatedAt });
      return "ok";
    } catch (error) {
      if (isDuplicate(error)) return "slug-em-uso";
      throw error;
    }
  }
  const empty = (["lead", "image"] as const).filter((key) => !fields[key]);
  const before = await pages.findOneAndUpdate(
    { _id: slug },
    { $set: { ...fields, updatedAt }, ...(empty.length ? { $unset: Object.fromEntries(empty.map((key) => [key, ""])) } : {}) },
  );
  if (!before) return "sumiu";
  if (before.image && before.image !== fields.image) await dropPhoto(before.image);
  return "ok";
}

export async function deletePage(slug: string): Promise<boolean> {
  const before = await (await collection()).findOneAndDelete({ _id: slug });
  if (before?.image) await dropPhoto(before.image);
  return Boolean(before);
}

export const movePage = async (slug: string, direction: -1 | 1) => moveItem(await collection(), slug, direction);
