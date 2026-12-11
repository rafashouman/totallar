"use server";

import { updateTag } from "next/cache";
import { CSV_CHUNK, buildRows, type CsvRow } from "@/components/ferragem/product-csv";
import { isCombo } from "@/components/ferragem/catalog-data";
import { fromInput, type AdminProduct, type FieldErrors, type ProductInput, type StoredProduct } from "@/components/ferragem/product-form";
import { hasSession } from "@/lib/ferragem-auth";
import { listAdminCategories } from "@/lib/ferragem-categories";
import { CATALOG_TAG, deleteAdminProduct, ensureStockRecords, listAdminProducts, refreshStoreStock, saveAdminProduct, setAdminProductActive, unwindVariations } from "@/lib/ferragem-catalog";
import { setStockLevel } from "@/lib/gestao-stock";
import { STOCK_BASE } from "@/lib/orders";

export async function listFerragemProducts(): Promise<AdminProduct[] | null> {
  if (!(await hasSession())) return null;
  await unwindVariations();
  const products = await listAdminProducts();
  // Todo produto é controlado pelo Estoque: quem ainda não tinha ganha saldo 0 aqui. Combo não tem saldo próprio.
  await ensureStockRecords(products.filter((product) => !isCombo(product)).map((product) => product.sku));
  return products;
}

/**
 * Confere o combo contra o cadastro: cada item existe e não é outro combo, e um produto que já faz parte de um combo
 * não vira combo. Produto pesado no combo deixa o combo pesado (a entrega dele tem frete).
 */
function checkCombo(product: StoredProduct, all: readonly AdminProduct[]): { product: StoredProduct; error?: string } {
  if (!product.combo?.length) return { product };
  const others = all.filter((item) => item.sku !== product.sku);
  const bySku = new Map(others.map((item) => [item.sku, item]));
  const missing = product.combo.filter((part) => !bySku.has(part.sku)).map((part) => part.sku);
  if (missing.length) return { product, error: `Produto ${missing.join(", ")} não existe mais. Tire do combo.` };
  const nested = product.combo.find((part) => isCombo(bySku.get(part.sku)!));
  if (nested) return { product, error: `${bySku.get(nested.sku)!.name} já é um combo: combo não entra em outro combo.` };
  const inside = others.find((item) => item.combo?.some((part) => part.sku === product.sku));
  if (inside) return { product, error: `Este produto faz parte do combo ${inside.name}: não pode virar combo.` };
  const heavy = product.heavy || product.combo.some((part) => bySku.get(part.sku)!.heavy);
  return { product: heavy ? { ...product, heavy: true } : product };
}

export type ProductSaveResult =
  | { ok: true }
  | { ok: false; reason: "expirou" | "sumiu" | "erro"; errors?: FieldErrors; message?: string };

/** Cria ou atualiza um produto. Ao salvar, a loja passa a mostrar a mudança na próxima visita. */
export async function saveFerragemProduct(input: ProductInput, isNew: boolean, stock?: { qty: string; min: string }): Promise<ProductSaveResult> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const checked = fromInput(input, await listAdminCategories());
  if (!checked.product) return { ok: false, reason: "erro", errors: checked.errors };
  const whole = (value: unknown) => (typeof value === "string" && /^\d{1,5}$/.test(value.trim()) ? Number(value) : undefined);
  const combo = checkCombo(checked.product, await listAdminProducts());
  if (combo.error) return { ok: false, reason: "erro", errors: { combo: combo.error } };
  const product = combo.product;
  const result = await saveAdminProduct(product, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { slug: "Já existe um produto com esse link." } };
  if (result === "sku-em-uso") return { ok: false, reason: "erro", errors: { sku: "Já existe um produto com esse código." } };
  if (result === "sumiu") return { ok: false, reason: "sumiu" };
  if (isNew && !isCombo(product)) {
    // Sem estoque inicial informado, começa com 0: fica indisponível até a entrada no Estoque.
    await setStockLevel(STOCK_BASE, product.sku, whole(stock?.qty) ?? 0, whole(stock?.min) ?? 0, "Estoque inicial");
  }
  if (!isCombo(product)) await ensureStockRecords([product.sku]);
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

export async function deleteFerragemProduct(slug: string): Promise<"ok" | "expirou" | "sumiu" | { combo: string }> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string") return "sumiu";
  // Item de combo não sai do cadastro: o combo perderia o estoque e o preço de referência.
  const all = await listAdminProducts();
  const sku = all.find((item) => item.slug === slug)?.sku;
  const inside = sku ? all.find((item) => item.combo?.some((part) => part.sku === sku)) : undefined;
  if (inside) return { combo: inside.name };
  if (!(await deleteAdminProduct(slug))) return "sumiu";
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
  for (const item of buildRows(rows, current, await listAdminCategories())) {
    if (!item.product) { result.failed.push({ line: item.line, sku: item.sku, text: item.errors.join("; ") }); continue; }
    const combo = checkCombo(item.product, current);
    if (combo.error) { result.failed.push({ line: item.line, sku: item.sku, text: `combo: ${combo.error}` }); continue; }
    item.product = combo.product;
    const saved = await saveAdminProduct(item.product, item.isNew, item.active);
    if (saved !== "ok") {
      result.failed.push({ line: item.line, sku: item.sku, text: saved === "slug-em-uso" ? "já existe produto com esse nome" : "o cadastro mudou durante a importação" });
      continue;
    }
    if (!isCombo(item.product)) {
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
