import "server-only";

import { unstable_cache } from "next/cache";
import { DEFAULT_HOME_TEXTS, parseHomeTexts, type HomeTexts } from "@/components/ferragem/home-model";
import { getDb } from "@/lib/mongodb";

/** Textos do topo da home: um documento em `ferragem_config` (`_id: "home-textos"`). */
export const HOME_TEXTS_TAG = "ferragem-home-textos";
const ID = "home-textos";

const config = async () => (await getDb()).collection<{ _id: string; value: unknown; updatedAt: Date }>("ferragem_config");

type Raw = Record<string, unknown>;
const asRaw = (value: unknown): Raw => (value && typeof value === "object" ? (value as Raw) : {});

/**
 * Antes o banner e a página de serviços (ou de locação) usavam o mesmo texto. Enquanto o banner não tem
 * texto próprio gravado, vale o que está na página.
 */
async function load(): Promise<{ texts: HomeTexts; own: boolean }> {
  const docs = await (await config()).find({ _id: { $in: [ID, "servicos-pagina", "locacao-pagina"] } }).toArray();
  const find = (id: string) => docs.find((doc) => doc._id === id)?.value;
  const home = asRaw(find(ID));
  const fromPage = (id: string) => {
    const page = find(id);
    return page ? { ...asRaw(page), show: asRaw(page).home } : undefined;
  };
  const base = find(ID) ? home : DEFAULT_HOME_TEXTS;
  return {
    texts: parseHomeTexts({ ...base, services: home.services ?? fromPage("servicos-pagina"), rentals: home.rentals ?? fromPage("locacao-pagina") }),
    own: Boolean(home.services && home.rentals),
  };
}

/** Para o painel, sem cache. Lança erro se o banco não responder. */
export const readHomeTexts = async (): Promise<HomeTexts> => (await load()).texts;

/** Antes de gravar uma página: guarda o texto atual dos banners, para eles não mudarem junto com ela. */
export async function detachBanners() {
  const { texts, own } = await load();
  if (!own) await saveHomeTexts(texts);
}

export async function saveHomeTexts(value: HomeTexts) {
  await (await config()).updateOne({ _id: ID }, { $set: { value, updatedAt: new Date() } }, { upsert: true });
}

const cached = unstable_cache(readHomeTexts, ["ferragem-home-textos"], { tags: [HOME_TEXTS_TAG], revalidate: 60 });

/** Para a loja, com cache. Nunca falha: sem banco, o texto inicial. */
export async function getHomeTexts(): Promise<HomeTexts> {
  try {
    return await cached();
  } catch {
    return DEFAULT_HOME_TEXTS;
  }
}
