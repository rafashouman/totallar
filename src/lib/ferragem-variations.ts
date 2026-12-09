import "server-only";

import type { Variation } from "@/components/ferragem/catalog-data";
import { settleStockKeys } from "@/lib/ferragem-catalog";
import { DEFAULT_VARIATIONS, type VariationType } from "@/components/ferragem/variation-form";
import { getDb } from "@/lib/mongodb";

/**
 * Tipos de variação (`ferragem_variacoes`, `_id` = slug). Só o painel lê: o produto guarda uma cópia do nome
 * e das opções que usa, então a loja não depende desta coleção. Renomear ou tirar opção aqui atualiza os produtos.
 */
const COLLECTION = "ferragem_variacoes";
/** Marca no `ferragem_config`: o modelo inicial já foi gravado uma vez e não volta se a loja apagar tudo. */
const SEEDED = "variacoes-iniciais";

type VariationDoc = Omit<VariationType, "slug"> & { _id: string; updatedAt: Date };

const collection = async () => (await getDb()).collection<VariationDoc>(COLLECTION);
type ProductDoc = { _id: string; sku: string; variations?: Variation[]; cashPrice: number; cardPrice: number; listPrice?: number; updatedAt: Date };
const products = async () => (await getDb()).collection<ProductDoc>("ferragem_produtos");

/** Depois de tirar opções com preço próprio, o preço do produto volta a ser o da opção mais barata que ficou. */
async function refreshOptionPrices(name: string) {
  const list = await products();
  const docs = await list.find({ variations: { $elemMatch: { name, prices: { $exists: true } } } }).toArray();
  for (const doc of docs) {
    const prices = doc.variations?.find((variation) => variation.name === name)?.prices ?? [];
    if (!prices.length) {
      await list.updateOne({ _id: doc._id }, { $unset: { "variations.$[v].prices": "" } }, { arrayFilters: [{ "v.name": name }] });
      continue;
    }
    const cheapest = prices.reduce((min, price) => (price.cashPrice < min.cashPrice ? price : min));
    await list.updateOne(
      { _id: doc._id },
      cheapest.listPrice
        ? { $set: { cashPrice: cheapest.cashPrice, cardPrice: cheapest.cardPrice, listPrice: cheapest.listPrice } }
        : { $set: { cashPrice: cheapest.cashPrice, cardPrice: cheapest.cardPrice }, $unset: { listPrice: "" } },
    );
  }
}

/**
 * Roda a mudança e acerta o estoque dos produtos que separam o estoque por esta variação: se ela sumiu do produto
 * (ou ficou sem opção), o saldo das opções volta para o produto em vez de sumir.
 */
async function keepingStock<T>(name: string, run: () => Promise<T>): Promise<T> {
  const list = await products();
  const before = await list.find({ variations: { $elemMatch: { name, stock: true } } }, { projection: { sku: 1, variations: 1 } }).toArray();
  const result = await run();
  for (const doc of before) {
    const after = await list.findOne({ _id: doc._id }, { projection: { sku: 1, variations: 1 } });
    if (after) await settleStockKeys(after, doc);
  }
  return result;
}

async function seedOnce() {
  const db = await getDb();
  const config = db.collection<{ _id: string; value: unknown; updatedAt: Date }>("ferragem_config");
  if (await config.findOne({ _id: SEEDED }, { projection: { _id: 1 } })) return;
  const types = await collection();
  if (!(await types.estimatedDocumentCount())) {
    const now = new Date();
    await types.insertMany(
      DEFAULT_VARIATIONS.map(({ slug, ...rest }, position) => ({ _id: slug, ...rest, position, updatedAt: now })),
      { ordered: false },
    ).catch(() => undefined); // outra aba pode ter gravado ao mesmo tempo
  }
  await config.updateOne({ _id: SEEDED }, { $set: { value: true, updatedAt: new Date() } }, { upsert: true });
}

export async function listVariationTypes(): Promise<VariationType[]> {
  await seedOnce();
  const docs = await (await collection()).find({}).sort({ position: 1, _id: 1 }).toArray();
  return docs.map(({ _id, updatedAt, ...rest }) => {
    void updatedAt;
    return { slug: _id, ...rest };
  });
}

export type VariationSaveResult = "ok" | "slug-em-uso" | "sumiu";

/** Cria ou atualiza. Na edição, os produtos que usam o tipo acompanham o nome novo e perdem as opções tiradas. */
export async function saveVariationType(type: Omit<VariationType, "position">, isNew: boolean): Promise<VariationSaveResult> {
  const types = await collection();
  const { slug, ...fields } = type;
  const now = new Date();
  if (isNew) {
    const last = await types.find({}).sort({ position: -1 }).limit(1).next();
    try {
      await types.insertOne({ _id: slug, ...fields, position: (last?.position ?? -1) + 1, updatedAt: now });
    } catch (error) {
      if ((error as { code?: unknown }).code === 11000) return "slug-em-uso";
      throw error;
    }
    return "ok";
  }
  const before = await types.findOneAndUpdate({ _id: slug }, { $set: { ...fields, updatedAt: now } });
  if (!before) return "sumiu";
  return keepingStock(before.name, async () => {
    const list = await products();
    const removed = before.options.filter((option) => !fields.options.includes(option));
    if (removed.length) {
      await list.updateMany(
        { "variations.name": before.name },
        { $pull: { "variations.$[v].options": { $in: removed }, "variations.$[v].prices": { option: { $in: removed } } }, $set: { updatedAt: now } },
        { arrayFilters: [{ "v.name": before.name }] },
      );
      await refreshOptionPrices(before.name);
    }
    if (before.name !== fields.name) {
      await list.updateMany(
        { "variations.name": before.name },
        { $set: { "variations.$[v].name": fields.name, updatedAt: now } },
        { arrayFilters: [{ "v.name": before.name }] },
      );
    }
    // Variação que ficou sem nenhuma opção no produto sai dele.
    await list.updateMany({ "variations.options": { $size: 0 } }, { $pull: { variations: { options: { $size: 0 } } } });
    return "ok" as const;
  });
}

/** Apaga o tipo e tira a variação dos produtos que usavam. Devolve quantos produtos mudaram. */
export async function deleteVariationType(slug: string): Promise<number | null> {
  const before = await (await collection()).findOneAndDelete({ _id: slug });
  if (!before) return null;
  const result = await keepingStock(before.name, async () =>
    (await products()).updateMany({ "variations.name": before.name }, { $pull: { variations: { name: before.name } }, $set: { updatedAt: new Date() } }));
  return result.modifiedCount;
}

/** Sobe ou desce uma posição. */
export async function moveVariationType(slug: string, direction: -1 | 1): Promise<boolean> {
  const types = await collection();
  const list = await types.find({}).sort({ position: 1, _id: 1 }).toArray();
  const index = list.findIndex((item) => item._id === slug);
  if (index < 0) return false;
  const target = index + direction;
  if (target < 0 || target >= list.length) return true;
  [list[index], list[target]] = [list[target], list[index]];
  await types.bulkWrite(list.map((item, position) => ({ updateOne: { filter: { _id: item._id }, update: { $set: { position } } } })));
  return true;
}
