import "server-only";

import { unstable_cache } from "next/cache";
import { DEFAULT_CATEGORIES, type Category } from "@/components/ferragem/catalog-data";
import { dropPhoto } from "@/lib/ferragem-catalog";
import { getDb } from "@/lib/mongodb";

/**
 * Departamentos e subcategorias (`ferragem_categorias`, `_id` = slug).
 * A loja lê com cache; salvar no painel chama `updateTag(CATEGORIES_TAG)` e a loja atualiza na hora.
 */
export const CATEGORIES_TAG = "ferragem-categorias";
const COLLECTION = "ferragem_categorias";
/** Marca no `ferragem_config`: a lista inicial já foi gravada uma vez e não volta se a loja apagar tudo. */
const SEEDED = "categorias-iniciais";

type CategoryDoc = Omit<Category, "slug"> & { _id: string; updatedAt: Date };

const collection = async () => (await getDb()).collection<CategoryDoc>(COLLECTION);
const toCategory = ({ _id, updatedAt, ...rest }: CategoryDoc): Category => {
  void updatedAt;
  return { slug: _id, ...rest };
};

async function seedOnce() {
  const db = await getDb();
  const config = db.collection<{ _id: string; value: unknown; updatedAt: Date }>("ferragem_config");
  if (await config.findOne({ _id: SEEDED }, { projection: { _id: 1 } })) return;
  const categories = await collection();
  if (!(await categories.estimatedDocumentCount())) {
    const now = new Date();
    await categories.insertMany(
      DEFAULT_CATEGORIES.map(({ slug, ...rest }, position) => ({ _id: slug, ...rest, position, updatedAt: now })),
      { ordered: false },
    ).catch(() => undefined); // outra aba pode ter gravado ao mesmo tempo
  }
  await config.updateOne({ _id: SEEDED }, { $set: { value: true, updatedAt: new Date() } }, { upsert: true });
}

async function readAll(): Promise<Category[]> {
  await seedOnce();
  return (await (await collection()).find({}).sort({ position: 1 }).toArray()).map(toCategory);
}

const cached = unstable_cache(readAll, ["ferragem-categorias"], { tags: [CATEGORIES_TAG], revalidate: 60 });

/** Todas as categorias, para a loja. Nunca falha: sem banco, devolve lista vazia. */
export async function getCategories(): Promise<Category[]> {
  try {
    return await cached();
  } catch {
    return [];
  }
}

/** Sem cache, para o painel e para validar o que se grava. */
export const listAdminCategories = readAll;

export type CategorySaveResult = "ok" | "slug-em-uso" | "sumiu";

export async function saveCategory(category: Omit<Category, "position">, isNew: boolean): Promise<CategorySaveResult> {
  const categories = await collection();
  const { slug, ...fields } = category;
  const now = new Date();
  if (isNew) {
    const last = await categories.find({}).sort({ position: -1 }).limit(1).next();
    try {
      await categories.insertOne({ _id: slug, ...fields, position: (last?.position ?? -1) + 1, updatedAt: now });
    } catch (error) {
      if ((error as { code?: unknown }).code === 11000) return "slug-em-uso";
      throw error;
    }
    return "ok";
  }
  const before = await categories.findOne({ _id: slug });
  if (!before) return "sumiu";
  const unset: Record<string, ""> = {};
  for (const key of ["short", "parent", "iconImage"] as const) if (!(key in fields)) unset[key] = "";
  await categories.updateOne(
    { _id: slug },
    { $set: { ...fields, updatedAt: now }, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
  );
  // Ícone enviado que foi trocado ou tirado: apaga o arquivo antigo.
  if (before.iconImage && before.iconImage !== fields.iconImage) await dropPhoto(before.iconImage);
  // Departamento que troca de ícone: as subcategorias acompanham.
  if (!fields.parent) await categories.updateMany({ parent: slug }, { $set: { icon: fields.icon, updatedAt: now } });
  // Os produtos acompanham quando a categoria muda de lugar na árvore.
  const products = (await getDb()).collection("ferragem_produtos");
  if (!before.parent && fields.parent) {
    // Departamento virou subcategoria: os produtos dele passam para o novo departamento, nesta subcategoria.
    await products.updateMany({ category: slug }, { $set: { category: fields.parent, subcategory: slug, updatedAt: now } });
  } else if (before.parent && !fields.parent) {
    // Subcategoria virou departamento.
    await products.updateMany({ subcategory: slug }, { $set: { category: slug, updatedAt: now }, $unset: { subcategory: "" } });
  } else if (before.parent && fields.parent && before.parent !== fields.parent) {
    // Subcategoria mudou de departamento.
    await products.updateMany({ subcategory: slug }, { $set: { category: fields.parent, updatedAt: now } });
  }
  return "ok";
}

export type CategoryDeleteResult = "ok" | "sumiu" | { produtos: number } | { subcategorias: number };

/**
 * Só apaga categoria sem subcategoria e que não é a principal de nenhum produto.
 * Produto que só tinha esta como categoria extra perde a marcação e continua nas outras.
 */
export async function deleteCategory(slug: string): Promise<CategoryDeleteResult> {
  const categories = await collection();
  const children = await categories.countDocuments({ parent: slug });
  if (children) return { subcategorias: children };
  const productList = (await getDb()).collection<{ _id: string; moreCategories?: string[]; updatedAt: Date }>("ferragem_produtos");
  const products = await productList.countDocuments({ $or: [{ category: slug }, { subcategory: slug }] });
  if (products) return { produtos: products };
  const doc = await categories.findOneAndDelete({ _id: slug });
  if (!doc) return "sumiu";
  await productList.updateMany({ moreCategories: slug }, { $pull: { moreCategories: slug }, $set: { updatedAt: new Date() } });
  await productList.updateMany({ moreCategories: { $size: 0 } }, { $unset: { moreCategories: "" } });
  if (doc.iconImage) await dropPhoto(doc.iconImage);
  return "ok";
}

/** Sobe ou desce uma posição entre as irmãs (mesmo pai). */
export async function moveCategory(slug: string, direction: -1 | 1): Promise<boolean> {
  const categories = await collection();
  const current = await categories.findOne({ _id: slug });
  if (!current) return false;
  const siblings = await categories.find(current.parent ? { parent: current.parent } : { parent: { $exists: false } }).sort({ position: 1, _id: 1 }).toArray();
  const index = siblings.findIndex((item) => item._id === slug);
  const target = index + direction;
  if (target < 0 || target >= siblings.length) return true;
  [siblings[index], siblings[target]] = [siblings[target], siblings[index]];
  // Regrava a ordem das irmãs de 0 em diante: conserta também posições repetidas.
  await categories.bulkWrite(siblings.map((item, position) => ({ updateOne: { filter: { _id: item._id }, update: { $set: { position } } } })));
  return true;
}
