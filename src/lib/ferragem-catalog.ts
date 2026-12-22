import "server-only";

import { randomBytes } from "node:crypto";
import { Binary } from "mongodb";
import { revalidateTag, unstable_cache } from "next/cache";
import { comboStock, productPhotos, stockKeyOf, stockKeysOf, toCard, variationOf, type Product } from "@/components/ferragem/catalog-data";
import { replaceMainPhoto, type AdminProduct, type StoredProduct } from "@/components/ferragem/product-form";
import { transferStock } from "@/lib/gestao-stock";
import { getDb } from "@/lib/mongodb";

/**
 * Catálogo da Total Lar no MongoDB (`ferragem_produtos`, um documento por produto, `_id` = slug).
 * Banco vazio ou fora do ar: a loja mostra o catálogo vazio (não volta a lista de demonstração).
 * O site lê com cache; salvar no painel chama `updateTag(CATALOG_TAG)` e a loja atualiza na hora.
 */
export const CATALOG_TAG = "ferragem-produtos";
/** Saldo de estoque que a loja mostra (indisponível e limite do carrinho). Muda mais que o catálogo: cache próprio. */
export const STOCK_TAG = "ferragem-estoque";
/** Prefixo das coleções de estoque desta loja (`ferragem_estoque`, `ferragem_estoque_mov`). */
export const STOCK_BASE = "ferragem";
const COLLECTION = "ferragem_produtos";
const PHOTOS = "ferragem_fotos";
const OPTIONAL = ["subcategory", "listPrice", "installments", "badge", "image", "images", "heavy", "description", "barcode", "weight", "costPrice", "moreCategories", "together", "combo", "services", "variation"] as const;

type ProductDoc = Omit<StoredProduct, "slug"> & { _id: string; active: boolean; position: number; updatedAt: Date };

/** Produto como a loja vê: sem preço de custo nem dados do painel. */
const toProduct = (doc: ProductDoc): Product => {
  const { _id, active, position, updatedAt, costPrice, ...rest } = doc;
  void active; void position; void updatedAt; void costPrice;
  return { slug: _id, ...rest };
};

const collection = async () => (await getDb()).collection<ProductDoc>(COLLECTION);
const stockLevels = async () => (await getDb()).collection<{ _id: string; qty: number }>(`${STOCK_BASE}_estoque`);

/** Saldo por chave de estoque (código do produto, ou "código.opção" no produto com variação). */
async function stockBySku(keys?: readonly string[]): Promise<Record<string, number>> {
  const docs = await (await stockLevels()).find(keys ? { _id: { $in: [...keys] } } : {}, { projection: { qty: 1 } }).toArray();
  return Object.fromEntries(docs.map((doc) => [doc._id, Math.max(0, Number(doc.qty) || 0)]));
}

const readStockMap = unstable_cache(() => stockBySku(), ["ferragem-estoque-loja"], { tags: [STOCK_TAG], revalidate: 60 });

/** Saldo de agora, sem cache: o servidor confere o pedido com ele. */
export const currentStock = (keys: readonly string[]) => stockBySku(keys);

/** A loja volta a ler o estoque. Chame depois de qualquer entrada, saída ou baixa de pedido. */
export const refreshStoreStock = () => revalidateTag(STOCK_TAG, { expire: 0 });

/** `null` quando o estoque não respondeu: aí a loja não marca nada como indisponível (o pedido ainda confere no servidor). */
async function storeStock(): Promise<Record<string, number> | null> {
  try {
    return await readStockMap();
  } catch {
    return null;
  }
}

/**
 * Todo produto tem estoque controlado: sem saldo lançado, vale 0 (indisponível até a loja dar entrada).
 * O combo não tem saldo próprio: vale quantos combos dá para montar com o saldo dos itens.
 * Com variação, cada opção tem saldo próprio (`optionStock`) e `stock` é a soma delas.
 */
function withStock<T extends Product>(product: T, stock: Record<string, number> | null): T {
  if (!stock) return product;
  if (product.combo?.length) return { ...product, stock: comboStock(product.combo, stock) };
  const variation = variationOf(product);
  if (!variation) return { ...product, stock: stock[product.sku] ?? 0 };
  const optionStock = Object.fromEntries(variation.options.map(({ option }) => [option, stock[stockKeyOf(product.sku, option)] ?? 0]));
  return { ...product, stock: Object.values(optionStock).reduce((sum, qty) => sum + qty, 0), optionStock };
}

/**
 * Cria o controle de estoque (saldo 0) dos produtos que ainda não têm. Pode repetir: só grava o que falta.
 * Assim o painel de Estoque mostra todos os produtos, e nenhum fica "sem controle".
 */
export async function ensureStockRecords(keys: readonly string[]) {
  if (!keys.length) return;
  const levels = await stockLevels();
  const known = new Set((await levels.find({ _id: { $in: [...keys] } }, { projection: { _id: 1 } }).toArray()).map((doc) => doc._id));
  const missing = [...new Set(keys)].filter((key) => !known.has(key));
  if (!missing.length) return;
  const now = new Date();
  await (await getDb()).collection<{ _id: string; qty: number; min: number; updatedAt: Date }>(`${STOCK_BASE}_estoque`).bulkWrite(
    missing.map((sku) => ({ updateOne: { filter: { _id: sku }, update: { $setOnInsert: { qty: 0, min: 0, updatedAt: now } }, upsert: true } })),
    { ordered: false },
  );
  refreshStoreStock();
}

/**
 * Depois de salvar: cria as chaves de estoque do produto e, se ele ganhou ou perdeu a variação (ou trocou de tipo),
 * leva o saldo das chaves que saíram para a primeira chave nova. Assim nenhum saldo some.
 * Opção tirada de uma variação que continua: o saldo dela também vai para a primeira opção.
 */
export async function settleStockKeys(product: Pick<Product, "sku" | "combo" | "variation">, before?: Pick<Product, "sku" | "combo" | "variation">) {
  const keys = stockKeysOf(product).map((item) => item.key);
  if (!keys.length) return;
  await ensureStockRecords(keys);
  if (!before) return;
  const fresh = new Set(keys);
  const old = stockKeysOf(before).map((item) => item.key).filter((key) => !fresh.has(key));
  if (!old.length) return;
  const name = variationOf(product)?.name;
  const reason = !name ? "Variação tirada: saldo das opções voltou para o produto"
    : !variationOf(before) ? `Estoque separado por ${name}: saldo do produto foi para a primeira opção`
    : `Opções de ${name} mudaram: saldo das opções tiradas foi para a primeira opção`;
  await transferStock(STOCK_BASE, old, keys[0], reason);
  // Linha zerada que não é mais de nenhum produto sai do Estoque.
  await (await stockLevels()).deleteMany({ _id: { $in: old }, qty: 0 });
  refreshStoreStock();
}

// Cada item do cache do Next cabe em 2 MB: a lista vai sem ficha técnica e textos longos; a página do produto lê o dela.
// Erro de banco não entra no cache: a função lança e quem chama usa o plano B.
const readCatalog = unstable_cache(
  async (): Promise<Product[]> => {
    const products = await collection();
    const docs = await products.find({ active: true }).sort({ position: 1 }).toArray();
    return docs.map((doc) => toCard(toProduct(doc)));
  },
  ["ferragem-catalogo"],
  { tags: [CATALOG_TAG], revalidate: 60 },
);

/** Produtos ativos, na ordem do painel, sem ficha técnica. Nunca falha: sem banco, devolve lista vazia. */
export async function getCatalog(): Promise<Product[]> {
  try {
    const [products, stock] = await Promise.all([readCatalog(), storeStock()]);
    return products.map((product) => withStock(product, stock));
  } catch {
    return [];
  }
}

const readProduct = unstable_cache(
  async (slug: string): Promise<Product | null> => {
    const doc = await (await collection()).findOne({ _id: slug, active: true });
    return doc ? toProduct(doc) : null;
  },
  ["ferragem-produto"],
  { tags: [CATALOG_TAG], revalidate: 60 },
);

/** Um produto ativo, completo. */
export async function getCatalogProduct(slug: string): Promise<Product | undefined> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return undefined;
  try {
    const [product, stock] = await Promise.all([readProduct(slug), storeStock()]);
    return product ? withStock(product, stock) : undefined;
  } catch {
    return undefined;
  }
}

/** Todos os produtos, ativos e inativos, para o painel. Sem cache. */
export async function listAdminProducts(): Promise<AdminProduct[]> {
  const docs = await (await collection()).find({}).sort({ position: 1 }).toArray();
  return docs.map((doc) => ({
    ...toProduct(doc), active: doc.active, position: doc.position, updatedAt: doc.updatedAt.getTime(),
    ...(doc.costPrice ? { costPrice: doc.costPrice } : {}),
  }));
}

/** Chaves de estoque do cadastro (código do produto ou de cada opção; combo não tem): só elas aceitam entrada e saída. */
export async function adminStockKeys(): Promise<Set<string>> {
  try {
    const docs = await (await collection()).find({}, { projection: { sku: 1, combo: 1, variation: 1 } }).toArray();
    return new Set(docs.flatMap((doc) => stockKeysOf(doc).map((item) => item.key)));
  } catch {
    return new Set();
  }
}

/** Custo e categoria por código, para gravar na venda. */
export async function saleDetails(skus: readonly string[]) {
  const docs = await (await collection()).find({ sku: { $in: [...skus] } }, { projection: { sku: 1, category: 1, costPrice: 1 } }).toArray();
  const known = new Map(docs.map((doc) => [doc.sku, { category: doc.category, cost: doc.costPrice ?? null }]));
  return (sku: string): { category: string; cost: number | null } =>
    known.get(sku) ?? { category: "", cost: null };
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

/** Apaga a foto só se nenhum outro produto (uma cópia, por exemplo) nem categoria (ícone) ainda usa. */
export async function dropPhoto(path: string) {
  const id = photoId(path);
  if (!id || (await (await collection()).findOne({ $or: [{ image: path }, { images: path }] }, { projection: { _id: 1 } }))) return;
  if (await (await getDb()).collection("ferragem_categorias").findOne({ iconImage: path }, { projection: { _id: 1 } })) return;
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
