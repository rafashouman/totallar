import "server-only";

import { randomBytes } from "node:crypto";
import { Binary } from "mongodb";
import { unstable_cache } from "next/cache";
import { PRODUCTS, productPhotos, toCard, type Product } from "@/components/ferragem/catalog-data";
import { replaceMainPhoto, type AdminProduct, type StoredProduct } from "@/components/ferragem/product-form";
import { getDb } from "@/lib/mongodb";

/**
 * Catálogo da Total Lar no MongoDB (`ferragem_produtos`, um documento por produto, `_id` = slug).
 * A lista de `catalog-data.ts` é a carga inicial e o plano B: sem banco (build local, queda), a loja mostra ela.
 * O site lê com cache; salvar no painel chama `updateTag(CATALOG_TAG)` e a loja atualiza na hora.
 */
export const CATALOG_TAG = "ferragem-produtos";
const COLLECTION = "ferragem_produtos";
const PHOTOS = "ferragem_fotos";
const OPTIONAL = ["listPrice", "badge", "image", "images", "heavy", "description", "barcode", "weight", "costPrice"] as const;

type ProductDoc = Omit<StoredProduct, "slug"> & { _id: string; active: boolean; position: number; updatedAt: Date };

/** Produto como a loja vê: sem preço de custo nem dados do painel. */
const toProduct = (doc: ProductDoc): Product => {
  const { _id, active, position, updatedAt, costPrice, ...rest } = doc;
  void active; void position; void updatedAt; void costPrice;
  return { slug: _id, ...rest };
};

const collection = async () => (await getDb()).collection<ProductDoc>(COLLECTION);

// Cada item do cache do Next cabe em 2 MB: a lista vai sem ficha técnica e textos longos; a página do produto lê o dela.
// Erro de banco não entra no cache: a função lança e quem chama usa o plano B.
const readCatalog = unstable_cache(
  async (): Promise<Product[]> => {
    const products = await collection();
    const docs = await products.find({ active: true }).sort({ position: 1 }).toArray();
    if (docs.length) return docs.map((doc) => toCard(toProduct(doc)));
    // Banco vazio e nunca cadastrado: mostra a lista do código. Se todos foram desativados, a loja fica vazia de propósito.
    return (await products.estimatedDocumentCount()) ? [] : PRODUCTS;
  },
  ["ferragem-catalogo"],
  { tags: [CATALOG_TAG], revalidate: 60 },
);

/** Produtos ativos, na ordem do painel, sem ficha técnica. Nunca falha: sem banco, devolve a lista do código. */
export async function getCatalog(): Promise<Product[]> {
  try {
    return await readCatalog();
  } catch {
    return PRODUCTS;
  }
}

const readProduct = unstable_cache(
  async (slug: string): Promise<Product | null> => {
    const products = await collection();
    const doc = await products.findOne({ _id: slug, active: true });
    if (doc) return toProduct(doc);
    return (await products.estimatedDocumentCount()) ? null : PRODUCTS.find((product) => product.slug === slug) ?? null;
  },
  ["ferragem-produto"],
  { tags: [CATALOG_TAG], revalidate: 60 },
);

/** Um produto ativo, completo. */
export async function getCatalogProduct(slug: string): Promise<Product | undefined> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return undefined;
  try {
    return (await readProduct(slug)) ?? undefined;
  } catch {
    return PRODUCTS.find((product) => product.slug === slug);
  }
}

/** Primeira abertura do painel: grava a lista do código como ponto de partida. */
export async function seedIfEmpty() {
  const products = await collection();
  if (await products.estimatedDocumentCount()) return;
  const now = new Date();
  await products.insertMany(
    PRODUCTS.map(({ slug, ...rest }, position) => ({ _id: slug, ...rest, active: true, position, updatedAt: now })),
    { ordered: false },
  ).catch(() => undefined); // outra aba pode ter semeado ao mesmo tempo
}

/** Todos os produtos, ativos e inativos, para o painel. Sem cache. */
export async function listAdminProducts(): Promise<AdminProduct[]> {
  await seedIfEmpty();
  const docs = await (await collection()).find({}).sort({ position: 1 }).toArray();
  return docs.map((doc) => ({
    ...toProduct(doc), active: doc.active, position: doc.position, updatedAt: doc.updatedAt.getTime(),
    ...(doc.costPrice ? { costPrice: doc.costPrice } : {}),
  }));
}

export async function adminSkus(): Promise<Set<string>> {
  try {
    const docs = await (await collection()).find({}, { projection: { sku: 1 } }).toArray();
    if (docs.length) return new Set(docs.map((doc) => doc.sku));
  } catch { /* sem banco: usa o código */ }
  return new Set(PRODUCTS.map((product) => product.sku));
}

/** Custo e categoria por código, para gravar na venda. */
export async function saleDetails(skus: readonly string[]) {
  const docs = await (await collection()).find({ sku: { $in: [...skus] } }, { projection: { sku: 1, category: 1, costPrice: 1 } }).toArray();
  const known = new Map(docs.map((doc) => [doc.sku, { category: doc.category, cost: doc.costPrice ?? null }]));
  return (sku: string): { category: string; cost: number | null } =>
    known.get(sku) ?? { category: PRODUCTS.find((product) => product.sku === sku)?.category ?? "", cost: null };
}

export type SaveResult = "ok" | "slug-em-uso" | "sku-em-uso" | "sumiu";

const duplicated = (error: unknown) => Boolean(error && typeof error === "object" && (error as { code?: unknown }).code === 11000);

/** Cria (`isNew`) ou atualiza. Slug e código não mudam depois de criados: são o link do produto e a chave do estoque. */
export async function saveAdminProduct(product: StoredProduct, isNew: boolean, active?: boolean): Promise<SaveResult> {
  const products = await collection();
  const { slug, ...fields } = product;
  const now = new Date();
  if (isNew) {
    if (await products.findOne({ _id: slug }, { projection: { _id: 1 } })) return "slug-em-uso";
    if (await products.findOne({ sku: fields.sku }, { projection: { _id: 1 } })) return "sku-em-uso";
    const last = await products.find({}).sort({ position: -1 }).limit(1).next();
    try {
      await products.insertOne({ _id: slug, ...fields, active: active ?? true, position: (last?.position ?? -1) + 1, updatedAt: now });
    } catch (error) {
      if (duplicated(error)) return "sku-em-uso"; // dois cadastros ao mesmo tempo
      throw error;
    }
    return "ok";
  }
  const current = await products.findOne({ _id: slug });
  if (!current) return "sumiu";
  const { sku: _sku, ...editable } = fields;
  void _sku;
  const unset: Record<string, ""> = {};
  for (const key of OPTIONAL) if (!(key in editable)) unset[key] = "";
  await products.updateOne(
    { _id: slug },
    { $set: { ...editable, ...(active === undefined ? {} : { active }), updatedAt: now }, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
  );
  const kept = new Set(productPhotos(fields));
  for (const path of productPhotos(current)) if (!kept.has(path)) await dropPhoto(path);
  return "ok";
}

export async function setAdminProductActive(slug: string, active: boolean): Promise<boolean> {
  const result = await (await collection()).updateOne({ _id: slug }, { $set: { active, updatedAt: new Date() } });
  return result.matchedCount > 0;
}

/** Apaga do cadastro. Pedidos e vendas guardam a própria cópia do nome e do preço, então não mudam. */
export async function deleteAdminProduct(slug: string): Promise<boolean> {
  const doc = await (await collection()).findOneAndDelete({ _id: slug });
  if (!doc) return false;
  for (const path of productPhotos(doc)) await dropPhoto(path);
  return true;
}

// ---------- fotos enviadas pelo painel ----------
// Ficam no banco porque a publicação do site troca a pasta inteira a cada deploy.

type PhotoDoc = { _id: string; data: Binary; createdAt: Date };
const photos = async () => (await getDb()).collection<PhotoDoc>(PHOTOS);
const photoId = (path: string) => /^\/fotos\/([a-f0-9]{24})\.webp$/.exec(path)?.[1] ?? null;

export async function savePhoto(data: Buffer): Promise<string> {
  const id = randomBytes(12).toString("hex");
  await (await photos()).insertOne({ _id: id, data: new Binary(data), createdAt: new Date() });
  return `/fotos/${id}.webp`;
}

export async function readPhoto(path: string): Promise<Buffer | null> {
  const id = photoId(path);
  if (!id) return null;
  const doc = await (await photos()).findOne({ _id: id });
  return doc ? Buffer.from(doc.data.value()) : null;
}

/** Apaga a foto só se nenhum outro produto (uma cópia, por exemplo) ainda usa. */
export async function dropPhoto(path: string) {
  const id = photoId(path);
  if (!id || (await (await collection()).findOne({ $or: [{ image: path }, { images: path }] }, { projection: { _id: 1 } }))) return;
  await (await photos()).deleteOne({ _id: id });
}

/** Troca a foto principal do produto com este código. Devolve o nome do produto ou `null` se o código não existe. */
export async function setPhotoBySku(sku: string, path: string): Promise<string | null> {
  const products = await collection();
  const before = await products.findOne({ sku });
  if (!before) return null;
  const { image, images } = replaceMainPhoto(before, path);
  await products.updateOne(
    { _id: before._id },
    { $set: { image, ...(images.length > 1 ? { images } : {}), updatedAt: new Date() }, ...(images.length > 1 ? {} : { $unset: { images: "" } }) },
  );
  if (before.image) await dropPhoto(before.image);
  return before.name;
}
