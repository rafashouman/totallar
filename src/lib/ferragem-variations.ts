import "server-only";

import type { Variation } from "@/components/ferragem/catalog-data";
import { DEFAULT_VARIATIONS, type VariationType } from "@/components/ferragem/variation-form";
import { settleStockKeys } from "@/lib/ferragem-catalog";
import { getDb } from "@/lib/mongodb";

/**
 * Tipos de variação (`ferragem_variacoes`, `_id` = slug). Só o painel lê: o produto guarda uma cópia do nome
 * e das opções que usa (com o preço de cada uma), então a loja não depende desta coleção.
 * Renomear ou tirar opção aqui atualiza os produtos que usam o tipo.
 */
const COLLECTION = "ferragem_variacoes";
/** Marca no `ferragem_config`: o modelo inicial já foi gravado uma vez e não volta se a loja apagar tudo. */
const SEEDED = "variacoes-iniciais";

type VariationDoc = Omit<VariationType, "slug"> & { _id: string; updatedAt: Date };

const collection = async () => (await getDb()).collection<VariationDoc>(COLLECTION);
type ProductDoc = { _id: string; sku: string; variation?: Variation; cashPrice: number; cardPrice: number; listPrice?: number; updatedAt: Date };
const products = async () => (await getDb()).collection<ProductDoc>("ferragem_produtos");

/**
 * Troca a variação de cada produto que usa o tipo `name` pelo que `change` devolver (`null` tira a variação).
 * O preço do produto volta a ser o da opção mais barata que ficou, e o estoque acompanha: o saldo das opções
 * que saíram vai para a primeira opção que ficou, ou para o produto quando a variação sai.
 */
async function changeProducts(name: string, change: (variation: Variation) => Variation | null): Promise<number> {
  const list = await products();
  const docs = await list.find({ "variation.name": name }).toArray();
  const now = new Date();
  for (const doc of docs) {
    const next = change(doc.variation!);
    const options = next?.options ?? [];
    if (!options.length) {
      await list.updateOne({ _id: doc._id }, { $unset: { variation: "" }, $set: { updatedAt: now } });
    } else {
      const cheapest = options.reduce((min, item) => (item.cashPrice < min.cashPrice ? item : min));
      await list.updateOne(
        { _id: doc._id },
        {
          $set: { variation: next!, cashPrice: cheapest.cashPrice, cardPrice: cheapest.cardPrice, ...(cheapest.listPrice ? { listPrice: cheapest.listPrice } : {}), updatedAt: now },
          ...(cheapest.listPrice ? {} : { $unset: { listPrice: "" as const } }),
        },
      );
    }
    await settleStockKeys({ sku: doc.sku, ...(options.length ? { variation: next! } : {}) }, { sku: doc.sku, variation: doc.variation });
  }
  return docs.length;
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
  const removed = new Set(before.options.filter((option) => !fields.options.includes(option)));
  if (removed.size || before.name !== fields.name) {
    await changeProducts(before.name, (variation) => ({ name: fields.name, options: variation.options.filter((item) => !removed.has(item.option)) }));
  }
  return "ok";
}

/** Apaga o tipo e tira a variação dos produtos que usavam. Devolve quantos produtos mudaram. */
export async function deleteVariationType(slug: string): Promise<number | null> {
  const before = await (await collection()).findOneAndDelete({ _id: slug });
  if (!before) return null;
  return changeProducts(before.name, () => null);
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
