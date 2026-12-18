import "server-only";

import { unstable_cache } from "next/cache";
import { DEFAULT_RENTAL_PAGE, parseRentalPage, type AdminRental, type Rental, type RentalPage } from "@/components/ferragem/rental-model";
import { dropPhoto } from "@/lib/ferragem-catalog";
import { getDb } from "@/lib/mongodb";
import { isDuplicate, moveItem, nextPosition } from "@/lib/position";

/** Ferramentas para locação (`ferragem_locacoes`, `_id` = slug) e o texto da página (`ferragem_config`, `_id: "locacao-pagina"`). */
export const RENTALS_TAG = "ferragem-locacoes";
const PAGE_ID = "locacao-pagina";

type RentalDoc = Omit<AdminRental, "slug"> & { _id: string; updatedAt: Date };
const collection = async () => (await getDb()).collection<RentalDoc>("ferragem_locacoes");
const config = async () => (await getDb()).collection<{ _id: string; value: unknown; updatedAt: Date }>("ferragem_config");

/** Todas, para o painel. Sem cache; lança erro se o banco não responder. */
export async function listAdminRentals(): Promise<AdminRental[]> {
  const docs = await (await collection()).find({}).sort({ position: 1, _id: 1 }).toArray();
  return docs.map(({ _id, name, price, summary, uses, image, active, position }) => ({
    slug: _id, name, price, ...(summary ? { summary } : {}), ...(uses?.length ? { uses } : {}), ...(image ? { image } : {}), active, position,
  }));
}

const readRentals = unstable_cache(
  async (): Promise<Rental[]> => (await listAdminRentals()).filter((rental) => rental.active),
  ["ferragem-locacoes"],
  { tags: [RENTALS_TAG], revalidate: 60 },
);

/** As que estão na loja. Nunca falha: sem banco, lista vazia. */
export async function getRentals(): Promise<Rental[]> {
  try {
    return await readRentals();
  } catch {
    return [];
  }
}

export async function saveRental(rental: Omit<AdminRental, "position">, isNew: boolean): Promise<"ok" | "slug-em-uso" | "sumiu"> {
  const rentals = await collection();
  const { slug, ...fields } = rental;
  const updatedAt = new Date();
  if (isNew) {
    try {
      await rentals.insertOne({ _id: slug, ...fields, position: await nextPosition(rentals), updatedAt });
      return "ok";
    } catch (error) {
      if (isDuplicate(error)) return "slug-em-uso";
      throw error;
    }
  }
  const empty = (["summary", "uses", "image"] as const).filter((key) => !fields[key]);
  const before = await rentals.findOneAndUpdate(
    { _id: slug },
    { $set: { ...fields, updatedAt }, ...(empty.length ? { $unset: Object.fromEntries(empty.map((key) => [key, ""])) } : {}) },
  );
  if (!before) return "sumiu";
  if (before.image && before.image !== fields.image) await dropPhoto(before.image);
  return "ok";
}

export async function deleteRental(slug: string): Promise<boolean> {
  const before = await (await collection()).findOneAndDelete({ _id: slug });
  if (before?.image) await dropPhoto(before.image);
  return Boolean(before);
}

export const moveRental = async (slug: string, direction: -1 | 1) => moveItem(await collection(), slug, direction);

/** Texto da página para o painel, sem cache. */
export async function readRentalPage(): Promise<RentalPage> {
  return parseRentalPage((await (await config()).findOne({ _id: PAGE_ID }))?.value);
}

const cachedPage = unstable_cache(readRentalPage, ["ferragem-locacao-pagina"], { tags: [RENTALS_TAG], revalidate: 60 });

/** Para a loja, com cache. Sem banco, o texto inicial. */
export async function getRentalPage(): Promise<RentalPage> {
  try {
    return await cachedPage();
  } catch {
    return DEFAULT_RENTAL_PAGE;
  }
}

export async function saveRentalPage(value: RentalPage) {
  await (await config()).updateOne({ _id: PAGE_ID }, { $set: { value, updatedAt: new Date() } }, { upsert: true });
}
