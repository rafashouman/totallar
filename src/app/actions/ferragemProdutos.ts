"use server";

import { updateTag } from "next/cache";
import { CSV_CHUNK, buildRows, type CsvRow } from "@/components/ferragem/product-csv";
import { stockKeysOf } from "@/components/ferragem/catalog-data";
import { fromInput, type AdminProduct, type FieldErrors, type ProductInput } from "@/components/ferragem/product-form";
import { hasSession } from "@/lib/ferragem-auth";
import { listAdminCategories } from "@/lib/ferragem-categories";
import { CATALOG_TAG, deleteAdminProduct, ensureStockRecords, listAdminProducts, refreshStoreStock, saveAdminProduct, setAdminProductActive, settleStockKeys } from "@/lib/ferragem-catalog";
import { setStockLevel } from "@/lib/gestao-stock";
import { STOCK_BASE } from "@/lib/orders";

export async function listFerragemProducts(): Promise<AdminProduct[] | null> {
  if (!(await hasSession())) return null;
  const products = await listAdminProducts();
  // Todo produto é controlado pelo Estoque: quem ainda não tinha ganha saldo 0 aqui.
  await ensureStockRecords(products.flatMap((product) => stockKeysOf(product).map((item) => item.key)));
  return products;
}

export type ProductSaveResult =
  | { ok: true }
  | { ok: false; reason: "expirou" | "sumiu" | "erro"; errors?: FieldErrors; message?: string };

/** Cria ou atualiza um produto. Ao salvar, a loja passa a mostrar a mudança na próxima visita. */
export async function saveFerragemProduct(input: ProductInput, isNew: boolean, stock?: { qty: string; min: string }): Promise<ProductSaveResult> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const { product, errors } = fromInput(input, await listAdminCategories());
  if (!product) return { ok: false, reason: "erro", errors };
  const whole = (value: unknown) => (typeof value === "string" && /^\d{1,5}$/.test(value.trim()) ? Number(value) : undefined);
  const before = isNew ? undefined : (await listAdminProducts()).find((item) => item.slug === product.slug);
  const result = await saveAdminProduct(product, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { slug: "Já existe um produto com esse link." } };
  if (result === "sku-em-uso") return { ok: false, reason: "erro", errors: { sku: "Já existe um produto com esse código." } };
  if (result === "sumiu") return { ok: false, reason: "sumiu" };
  const keys = stockKeysOf(product);
  if (isNew && !keys[0].option) {
    // Sem estoque inicial informado, começa com 0: fica indisponível até a entrada no Estoque.
    await setStockLevel(STOCK_BASE, product.sku, whole(stock?.qty) ?? 0, whole(stock?.min) ?? 0, "Estoque inicial");
  }
  // Estoque por opção: cada opção ganha a sua linha no Estoque; mudou a forma de controlar, o saldo vai junto.
  await settleStockKeys(product, before);
  refreshStoreStock();
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function setFerragemProductActive(slug: string, active: boolean): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || typeof active !== "boolean") return "sumiu";
  if (!(await setAdminProductActive(slug, active))) return "sumiu";
  updateTag(CATALOG_TAG);
  return "ok";
}

export async function deleteFerragemProduct(slug: string): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || !(await deleteAdminProduct(slug))) return "sumiu";
  updateTag(CATALOG_TAG);
  return "ok";
}

export type ImportResult = { created: number; updated: number; failed: { line: number; sku: string; text: string }[] } | "expirou" | "erro";

const isRow = (row: unknown): row is CsvRow => {
  const r = row as CsvRow | null;
  return Boolean(r) && typeof r === "object" && Number.isInteger(r!.line) && Boolean(r!.values) && typeof r!.values === "object"
    && Object.values(r!.values).every((value) => typeof value === "string" && value.length <= 5000);
};

/** Grava um pedaço do arquivo. O servidor refaz toda a conferência: a prévia do navegador é só ajuda. */
export async function importFerragemProducts(rows: CsvRow[]): Promise<ImportResult> {
  if (!(await hasSession())) return "expirou";
  if (!Array.isArray(rows) || rows.length > CSV_CHUNK || !rows.every(isRow)) return "erro";
  const result: Exclude<ImportResult, string> = { created: 0, updated: 0, failed: [] };
  const current = await listAdminProducts();
  const bySku = new Map(current.map((product) => [product.sku, product]));
  for (const item of buildRows(rows, current, await listAdminCategories())) {
    if (!item.product) { result.failed.push({ line: item.line, sku: item.sku, text: item.errors.join("; ") }); continue; }
    const saved = await saveAdminProduct(item.product, item.isNew, item.active);
    if (saved !== "ok") {
      result.failed.push({ line: item.line, sku: item.sku, text: saved === "slug-em-uso" ? "já existe produto com esse nome" : "o cadastro mudou durante a importação" });
      continue;
    }
    await settleStockKeys(item.product, bySku.get(item.product.sku));
    const keys = stockKeysOf(item.product);
    if (keys[0].option) {
      // Estoque por opção: o saldo vem de estoque_variacao; o mínimo, se veio, vale para cada opção.
      for (const { key } of keys) {
        const qty = item.optionStock?.[key];
        if (qty !== undefined || item.minStock !== undefined) await setStockLevel(STOCK_BASE, key, qty, item.minStock, "Importação por arquivo");
      }
    } else {
      // Produto novo sem a coluna de estoque começa com 0; existente sem a coluna mantém o saldo.
      const qty = item.stock ?? (item.isNew ? 0 : undefined);
      const min = item.minStock ?? (item.isNew ? 0 : undefined);
      if (qty !== undefined || min !== undefined) await setStockLevel(STOCK_BASE, item.product.sku, qty, min, "Importação por arquivo");
    }
    if (item.isNew) result.created += 1; else result.updated += 1;
  }
  updateTag(CATALOG_TAG);
  refreshStoreStock();
  return result;
}
