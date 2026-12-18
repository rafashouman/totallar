import "server-only";

import type { Collection } from "mongodb";

type Ordered = { _id: string; position: number };

/** Posição para um item novo: depois do último. */
export async function nextPosition<T extends Ordered>(collection: Collection<T>): Promise<number> {
  const last = await (collection as unknown as Collection<Ordered>).find({}).sort({ position: -1 }).limit(1).next();
  return (last?.position ?? -1) + 1;
}

/** Sobe ou desce uma posição. `false` = o item não existe mais. */
export async function moveItem<T extends Ordered>(collection: Collection<T>, id: string, direction: -1 | 1): Promise<boolean> {
  const items = collection as unknown as Collection<Ordered>;
  const list = await items.find({}).sort({ position: 1, _id: 1 }).toArray();
  const index = list.findIndex((item) => item._id === id);
  if (index < 0) return false;
  const target = index + direction;
  if (target < 0 || target >= list.length) return true;
  [list[index], list[target]] = [list[target], list[index]];
  await items.bulkWrite(list.map((item, position) => ({ updateOne: { filter: { _id: item._id }, update: { $set: { position } } } })));
  return true;
}

export const isDuplicate = (error: unknown) => (error as { code?: unknown })?.code === 11000;
