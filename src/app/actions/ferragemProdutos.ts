"use server";

import { updateTag } from "next/cache";
import { CSV_CHUNK, buildRows, type CsvRow } from "@/components/ferragem/product-csv";
import { isCombo, stockKeysOf, variationOf } from "@/components/ferragem/catalog-data";
import { fromInput, type AdminProduct, type FieldErrors, type ProductInput, type StoredProduct } from "@/components/ferragem/product-form";
import { hasSession } from "@/lib/ferragem-auth";
import { listAdminCategories } from "@/lib/ferragem-categories";
import { CATALOG_TAG, deleteAdminProduct, ensureStockRecords, listAdminProducts, refreshStoreStock, saveAdminProduct, setAdminProductActive, settleStockKeys } from "@/lib/ferragem-catalog";
import { setStockLevel } from "@/lib/gestao-stock";
import { STOCK_BASE } from "@/lib/orders";

export async function listFerragemProducts(): Promise<AdminProduct[] | null> {
  if (!(await hasSession())) return null;
  const products = await listAdminProducts();
  // Todo produto é controlado pelo Estoque (cada opção da variação também): quem ainda não tinha ganha saldo 0 aqui.
  // Combo não tem saldo próprio.
  await ensureStockRecords(products.flatMap((product) => stockKeysOf(product).map((item) => item.key)));
  return products;
}

/**
 * Confere o combo contra o cadastro: cada item existe e não é outro combo nem produto com variação (o combo não escolhe
 * opção), e um produto que já faz parte de um combo não vira combo nem ganha variação.
 * Produto pesado no combo deixa o combo pesado (a entrega dele tem frete).
 */
function checkCombo(product: StoredProduct, all: readonly AdminProduct[]): { product: StoredProduct; error?: string; field?: "combo" | "variation" } {
  const others = all.filter((item) => item.sku !== product.sku);
  if (variationOf(product)) {
    const inside = others.find((item) => item.combo?.some((part) => part.sku === product.sku));
    return inside ? { product, field: "variation", error: `Este produto faz parte do combo ${inside.name}: tire dele antes de pôr variação.` } : { product };
  }
  if (!product.combo?.length) return { product };
  const bySku = new Map(others.map((item) => [item.sku, item]));
  const missing = product.combo.filter((part) => !bySku.has(part.sku)).map((part) => part.sku);
  if (missing.length) return { product, error: `Produto ${missing.join(", ")} não existe mais. Tire do combo.` };
  const nested = product.combo.find((part) => isCombo(bySku.get(part.sku)!));
  if (nested) return { product, error: `${bySku.get(nested.sku)!.name} já é um combo: combo não entra em outro combo.` };
  const varied = product.combo.find((part) => variationOf(bySku.get(part.sku)!));
  if (varied) return { product, error: `${bySku.get(varied.sku)!.name} tem variação: produto com variação não entra em combo.` };
  const inside = others.find((item) => item.combo?.some((part) => part.sku === product.sku));
  if (inside) return { product, error: `Este produto faz parte do combo ${inside.name}: não pode virar combo.` };
  const heavy = product.heavy || product.combo.some((part) => bySku.get(part.sku)!.heavy);
  return { product: heavy ? { ...product, heavy: true } : product };
}

export type ProductSaveResult =
  | { ok: true }
  | { ok: false; reason: "expirou" | "sumiu" | "erro"; errors?: FieldErrors; message?: string };

/** Cria ou atualiza um produto. Ao salvar, a loja passa a mostrar a mudança na próxima visita. */
export async function saveFerragemProduct(input: ProductInput, isNew: boolean, stock?: { qty: string; min: string; options?: Record<string, string> }): Promise<ProductSaveResult> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const checked = fromInput(input, await listAdminCategories());
  if (!checked.product) return { ok: false, reason: "erro", errors: checked.errors };
  const whole = (value: unknown) => (typeof value === "string" && /^\d{1,5}$/.test(value.trim()) ? Number(value) : undefined);
  if (stock?.options !== undefined && (typeof stock.options !== "object" || stock.options === null)) return { ok: false, reason: "erro", message: "Formulário inválido." };
  const all = await listAdminProducts();
  const combo = checkCombo(checked.product, all);
  if (combo.error) return { ok: false, reason: "erro", errors: { [combo.field ?? "combo"]: combo.error } };
  const product = combo.product;
  const before = isNew ? undefined : all.find((item) => item.slug === product.slug);
  const result = await saveAdminProduct(product, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { slug: "Já existe um produto com esse link." } };
  if (result === "sku-em-uso") return { ok: false, reason: "erro", errors: { sku: "Já existe um produto com esse código." } };
  if (result === "sumiu") return { ok: false, reason: "sumiu" };
  // Produto novo: o estoque inicial vale para o produto ou, com variação, para cada opção (o formulário manda por opção).
  // Sem estoque informado, começa com 0: fica indisponível até a entrada no Estoque.
  if (isNew) {
    for (const { key, option } of stockKeysOf(product)) {
      const qty = whole(option === undefined ? stock?.qty : stock?.options?.[option]);
      await setStockLevel(STOCK_BASE, key, qty ?? 0, whole(stock?.min) ?? 0, "Estoque inicial");
    }
  }
  // Ganhou, perdeu ou mudou a variação: cria as linhas novas no Estoque e leva o saldo junto.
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
  const bySku = new Map(current.map((product) => [product.sku, product]));
  for (const item of buildRows(rows, current, await listAdminCategories())) {
    if (!item.product) { result.failed.push({ line: item.line, sku: item.sku, text: item.errors.join("; ") }); continue; }
    const combo = checkCombo(item.product, current);
    if (combo.error) { result.failed.push({ line: item.line, sku: item.sku, text: `${combo.field === "variation" ? "variacao" : "combo"}: ${combo.error}` }); continue; }
    item.product = combo.product;
    const saved = await saveAdminProduct(item.product, item.isNew, item.active);
    if (saved !== "ok") {
      result.failed.push({ line: item.line, sku: item.sku, text: saved === "slug-em-uso" ? "já existe produto com esse nome" : "o cadastro mudou durante a importação" });
      continue;
    }
    await settleStockKeys(item.product, bySku.get(item.product.sku));
    // Produto novo sem a coluna de estoque começa com 0; existente sem a coluna mantém o saldo.
    // Com variação, o saldo vem de estoque_variacao (por opção) e o mínimo, se veio, vale para cada opção.
    for (const { key, option } of stockKeysOf(item.product)) {
      const qty = (option === undefined ? item.stock : item.optionStock?.[option]) ?? (item.isNew ? 0 : undefined);
      const min = item.minStock ?? (item.isNew ? 0 : undefined);
      if (qty !== undefined || min !== undefined) await setStockLevel(STOCK_BASE, key, qty, min, "Importação por arquivo");
    }
    if (item.isNew) result.created += 1; else result.updated += 1;
  }
  updateTag(CATALOG_TAG);
  refreshStoreStock();
  return result;
}
