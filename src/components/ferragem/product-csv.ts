/**
 * Importação e exportação de produtos em CSV. Mesmas regras no navegador (prévia) e no servidor (gravação).
 * Aceita ponto e vírgula, vírgula ou tabulação; nomes de coluna em português, com ou sem acento.
 */
import { categoryNames, departments, stockKeyOf, type Category } from "./catalog-data";
import { fromInput, moneyInput, replaceMainPhoto, slugify, toInput, weightInput, type AdminProduct, type FieldErrors, type ProductInput, type StoredProduct } from "./product-form";
import { splitOptions } from "./variation-form";

export const CSV_MAX_ROWS = 3000;
export const CSV_CHUNK = 150;

type ColumnKey = Exclude<keyof ProductInput, "slug" | "images" | "priceBy" | "stockBy"> | "active" | "stock" | "minStock" | "optionStock";

const COLUMNS: { key: ColumnKey; header: string; aliases?: string[] }[] = [
  { key: "sku", header: "codigo", aliases: ["sku", "cod", "referencia", "ref", "codigo_produto"] },
  { key: "name", header: "nome", aliases: ["produto", "titulo"] },
  { key: "brand", header: "marca", aliases: ["fabricante"] },
  { key: "category", header: "categoria", aliases: ["departamento", "grupo"] },
  { key: "subcategory", header: "subcategoria", aliases: ["sub_categoria", "subgrupo"] },
  { key: "unit", header: "unidade", aliases: ["un", "und", "medida"] },
  { key: "cashPrice", header: "preco_a_vista", aliases: ["preco", "preco_venda", "valor", "preco_pix", "a_vista"] },
  { key: "cardPrice", header: "preco_cartao", aliases: ["cartao", "preco_prazo", "a_prazo"] },
  { key: "installments", header: "parcelas", aliases: ["max_parcelas", "parcelas_maximas"] },
  { key: "listPrice", header: "preco_de", aliases: ["de", "preco_cheio", "preco_antigo"] },
  { key: "costPrice", header: "preco_custo", aliases: ["custo"] },
  { key: "stock", header: "estoque", aliases: ["quantidade", "qtd", "saldo"] },
  { key: "minStock", header: "estoque_minimo", aliases: ["minimo"] },
  { key: "optionStock", header: "estoque_variacao", aliases: ["estoque_por_opcao", "estoque_opcoes"] },
  { key: "barcode", header: "codigo_barras", aliases: ["ean", "gtin", "barras"] },
  { key: "weight", header: "peso_kg", aliases: ["peso"] },
  { key: "heavy", header: "pesado", aliases: ["volumoso", "produto_pesado"] },
  { key: "badge", header: "selo", aliases: ["etiqueta"] },
  { key: "image", header: "foto", aliases: ["imagem"] },
  { key: "summary", header: "resumo", aliases: ["descricao_curta", "descricao_resumida"] },
  { key: "description", header: "descricao", aliases: ["descricao_completa", "detalhes"] },
  { key: "specs", header: "especificacoes", aliases: ["ficha", "ficha_tecnica"] },
  { key: "moreCategories", header: "outras_categorias", aliases: ["categorias_extras", "mais_categorias"] },
  { key: "together", header: "compre_junto", aliases: ["leve_junto", "sugestoes"] },
  { key: "variations", header: "variacoes", aliases: ["variacao", "opcoes"] },
  { key: "optionPrices", header: "precos_variacao", aliases: ["preco_variacao", "precos_opcoes", "precos_por_opcao"] },
  { key: "active", header: "na_loja", aliases: ["ativo", "publicado"] },
];

const headerKey = (text: string) => slugify(text).replace(/-/g, "_");
const BY_HEADER = new Map(COLUMNS.flatMap((column) => [column.header, ...(column.aliases ?? [])].map((name) => [name, column.key] as const)));
/** Acha a categoria pelo nome, nome curto ou slug, sem ligar para acento e maiúscula. */
function categoryLookup(list: readonly Category[]) {
  const map = new Map<string, Category>();
  for (const category of list) {
    for (const name of [category.slug, slugify(category.name), category.short ? slugify(category.short) : ""]) {
      // Departamento ganha da subcategoria de mesmo nome.
      if (name && (!map.has(name) || !category.parent)) map.set(name, category);
    }
  }
  return (text: string, parent?: string) => {
    const key = slugify(text);
    if (parent) return list.find((category) => category.parent === parent && [category.slug, slugify(category.name)].includes(key));
    return map.get(key);
  };
}

/** Lê o arquivo do Excel brasileiro (Windows-1252) ou UTF-8. */
export function decodeCsv(bytes: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Separa em linhas e células, respeitando aspas. */
export function splitCsv(text: string): string[][] {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const count = (mark: string) => firstLine.split(mark).length - 1;
  const separator = [";", "\t", ","].reduce((best, mark) => (count(mark) > count(best) ? mark : best), ";");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell.trim() === "") { quoted = true; cell = ""; }
    else if (char === separator) { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += char;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((cells) => cells.some((value) => value.trim()));
}

/** Uma linha do arquivo: só as colunas que existem nele. */
export type CsvRow = { line: number; values: Partial<Record<ColumnKey, string>> };

export function readCsv(text: string): { rows: CsvRow[]; unknown: string[]; error: string } {
  const [head, ...body] = splitCsv(text);
  if (!head) return { rows: [], unknown: [], error: "O arquivo está vazio." };
  const keys = head.map((name) => BY_HEADER.get(headerKey(name)));
  const unknown = head.filter((name, index) => name.trim() && !keys[index]).map((name) => name.trim());
  if (!keys.includes("sku")) return { rows: [], unknown, error: "Falta a coluna \"codigo\" na primeira linha. Baixe o modelo para ver as colunas." };
  if (body.length > CSV_MAX_ROWS) return { rows: [], unknown, error: `O arquivo tem ${body.length} linhas. O limite por arquivo é ${CSV_MAX_ROWS}.` };
  const rows = body.map((cells, index) => {
    const values: CsvRow["values"] = {};
    keys.forEach((key, column) => {
      // O apóstrofo na frente vem da exportação, que protege a planilha de fórmulas.
      if (key && values[key] === undefined) values[key] = (cells[column] ?? "").trim().replace(/^'(?=[=+\-@])/, "");
    });
    return { line: index + 2, values };
  });
  return { rows, unknown, error: "" };
}

const YES = /^(1|s|sim|x|true|verdadeiro|y|yes)$/i;
const NO = /^(0|n|nao|não|false|falso|no)$/i;

export type CsvItem = {
  line: number;
  sku: string;
  name: string;
  isNew: boolean;
  product: StoredProduct | null;
  /** `undefined` = não mexer. */
  active?: boolean;
  stock?: number;
  minStock?: number;
  /** Saldo de cada opção (estoque por opção), pela chave de estoque. `undefined` = não mexer. */
  optionStock?: Record<string, number>;
  errors: string[];
};

const LABEL: Record<string, string> = Object.fromEntries(COLUMNS.map((column) => [column.key, column.header]));

/**
 * Monta o produto de uma linha. Código existente atualiza: célula vazia mantém o que já está cadastrado e "-" apaga campo opcional.
 * Código novo cria, com o link gerado pelo nome.
 */
export function buildRow(row: CsvRow, existing: StoredProduct | undefined, takenSlugs: ReadonlySet<string>, categories: readonly Category[], slugBySku: ReadonlyMap<string, string> = new Map()): CsvItem {
  const v = row.values;
  const sku = (v.sku ?? "").toUpperCase();
  const errors: string[] = [];
  const input = toInput(existing);
  const isNew = !existing;
  input.sku = sku;
  if (isNew) { input.unit = "unidade"; input.category = ""; input.subcategory = ""; }
  const find = categoryLookup(categories);

  for (const key of ["name", "brand", "unit", "cashPrice", "cardPrice", "installments", "listPrice", "costPrice", "barcode", "weight", "badge", "summary", "description", "specs"] as const) {
    const value = v[key];
    if (value === undefined || value === "") continue;
    input[key] = value === "-" ? "" : key === "specs" ? value.replace(/\s*\|\s*/g, "\n") : value;
  }
  // A coluna "foto" é a principal: um caminho novo substitui a atual e "-" apaga todas as fotos.
  if (v.image) Object.assign(input, replaceMainPhoto(existing ?? {}, v.image === "-" ? "" : v.image));
  let badCategory = false;
  if (v.category) {
    const found = find(v.category);
    if (found) {
      // Nome de subcategoria na coluna "categoria" também vale: entra no departamento dela.
      if (found.parent) { input.category = found.parent; input.subcategory = found.slug; }
      else { if (found.slug !== input.category) input.subcategory = ""; input.category = found.slug; }
    } else {
      badCategory = true;
      errors.push(`categoria "${v.category.slice(0, 40)}" não existe (use: ${departments(categories).map((category) => category.name).join(", ") || "cadastre as categorias no painel"})`);
    }
  } else if (isNew) {
    badCategory = true;
    errors.push("falta a categoria");
  }
  if (v.subcategory && !badCategory) {
    if (v.subcategory === "-") input.subcategory = "";
    else {
      const found = input.category ? find(v.subcategory, input.category) : undefined;
      if (found) input.subcategory = found.slug;
      else errors.push(`subcategoria "${v.subcategory.slice(0, 40)}" não existe em ${categoryNames(categories).get(input.category) ?? "nenhum departamento"}`);
    }
  }
  // Listas separadas por "|". "-" apaga.
  const parts = (value: string) => value.split("|").map((part) => part.trim()).filter(Boolean);
  if (v.moreCategories) {
    if (v.moreCategories === "-") input.moreCategories = [];
    else {
      const found = parts(v.moreCategories).map((name) => ({ name, category: find(name) }));
      const missing = found.filter((item) => !item.category).map((item) => item.name);
      if (missing.length) errors.push(`outras_categorias: "${missing.join(", ").slice(0, 60)}" não existe`);
      else input.moreCategories = found.map((item) => item.category!.slug);
    }
  }
  if (v.together) {
    if (v.together === "-") input.together = [];
    else {
      const codes = parts(v.together).map((code) => code.toUpperCase());
      const missing = codes.filter((code) => !slugBySku.has(code));
      if (missing.length) errors.push(`compre_junto: código ${missing.join(", ").slice(0, 60)} não existe`);
      else input.together = codes.map((code) => slugBySku.get(code)!);
    }
  }
  if (v.variations) {
    if (v.variations === "-") input.variations = [];
    else {
      // "Tensão: 110 V, 220 V | Cor: Branco, Preto"
      const list = parts(v.variations).map((part) => {
        const at = part.indexOf(":");
        return { name: at > 0 ? part.slice(0, at).trim() : "", options: splitOptions(at > 0 ? part.slice(at + 1) : "") };
      });
      if (list.some((item) => !item.name || !item.options.length)) errors.push("variacoes: use \"Tensão: 110 V, 220 V | Cor: Branco, Preto\"");
      else input.variations = list;
    }
  }
  if (v.optionPrices) {
    if (v.optionPrices === "-") { input.priceBy = ""; input.optionPrices = {}; }
    else {
      // "Tensão: 110 V = 89,90 / 94,90 | 220 V = 99,90 / 104,90" (à vista / cartão / "de", opcional)
      const at = v.optionPrices.indexOf(":");
      const name = at > 0 ? v.optionPrices.slice(0, at).trim() : "";
      const rows = parts(at > 0 ? v.optionPrices.slice(at + 1) : "").map((part) => {
        const [option = "", prices = ""] = part.split("=").map((piece) => piece.trim());
        const [cash = "", card = "", list = ""] = prices.split("/").map((piece) => piece.trim());
        return { option, cash, card: card || cash, list };
      });
      if (!name || !rows.length || rows.some((row) => !row.option || !row.cash)) errors.push("precos_variacao: use \"Tensão: 110 V = 89,90 / 94,90 | 220 V = 99,90 / 104,90\"");
      else {
        input.priceBy = name;
        input.optionPrices = Object.fromEntries(rows.map(({ option, ...prices }) => [option, prices]));
      }
    }
  }
  if (v.heavy) {
    if (YES.test(v.heavy)) input.heavy = true;
    else if (NO.test(v.heavy)) input.heavy = false;
    else errors.push("pesado: use sim ou nao");
  }
  let active: boolean | undefined;
  if (v.active) {
    if (YES.test(v.active)) active = true;
    else if (NO.test(v.active)) active = false;
    else errors.push("na_loja: use sim ou nao");
  }
  const whole = (key: "stock" | "minStock") => {
    const value = v[key];
    if (!value) return undefined;
    const n = Number(value.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    if (!Number.isInteger(n) || n < 0 || n > 99_999) { errors.push(`${LABEL[key]}: use um número inteiro`); return undefined; }
    return n;
  };
  const stock = whole("stock");
  const minStock = whole("minStock");
  let optionStock: Record<string, number> | undefined;
  const stockRows: { option: string; qty: number }[] = [];
  if (v.optionStock) {
    if (v.optionStock === "-") input.stockBy = "";
    else {
      // "Tensão: 110 V = 5 | 220 V = 3"
      const at = v.optionStock.indexOf(":");
      const name = at > 0 ? v.optionStock.slice(0, at).trim() : "";
      const rows = parts(at > 0 ? v.optionStock.slice(at + 1) : "").map((part) => {
        const [option = "", qty = ""] = part.split("=").map((piece) => piece.trim());
        return { option, qty: qty === "" ? NaN : Number(qty) };
      });
      if (!name || !rows.length || rows.some((row) => !row.option || !Number.isInteger(row.qty) || row.qty < 0 || row.qty > 99_999)) {
        errors.push("estoque_variacao: use \"Tensão: 110 V = 5 | 220 V = 3\" (números inteiros)");
      } else {
        input.stockBy = name;
        stockRows.push(...rows);
      }
    }
  }

  if (!existing) {
    if (!input.brand) input.brand = "Sem marca";
    if (!input.cardPrice) input.cardPrice = input.cashPrice;
    let slug = slugify(input.name);
    if (takenSlugs.has(slug)) slug = `${slug.slice(0, 58)}-${slugify(sku)}`;
    input.slug = slug;
  } else if (v.cashPrice && !v.cardPrice && existing.cardPrice === existing.cashPrice) {
    input.cardPrice = input.cashPrice;
  }

  const check = fromInput(input, categories);
  for (const [key, text] of Object.entries(check.errors as FieldErrors)) {
    if (key === "category" && badCategory) continue;
    if (key === "slug" && check.errors.name) continue;
    errors.push(`${key === "stockBy" ? "estoque_variacao" : LABEL[key] ?? key}: ${text}`);
  }
  const split = check.product?.variations?.find((variation) => variation.stock);
  if (split && stock !== undefined) errors.push(`estoque: o estoque deste produto é por ${split.name}. Use a coluna estoque_variacao`);
  if (split && stockRows.length) {
    const unknown = stockRows.filter((row) => !split.options.includes(row.option)).map((row) => row.option);
    if (unknown.length) errors.push(`estoque_variacao: "${unknown.join(", ").slice(0, 60)}" não é opção de ${split.name} neste produto`);
    else optionStock = Object.fromEntries(stockRows.map((row) => [stockKeyOf(sku, row.option), row.qty]));
  }
  return { line: row.line, sku, name: input.name || "(sem nome)", isNew, product: errors.length ? null : check.product, active, stock, minStock, optionStock, errors };
}

/** Monta todas as linhas e marca códigos repetidos. */
export function buildRows(rows: readonly CsvRow[], products: readonly StoredProduct[], categories: readonly Category[]): CsvItem[] {
  const bySku = new Map(products.map((product) => [product.sku, product]));
  const slugs = new Set(products.map((product) => product.slug));
  const seen = new Set<string>();
  const slugBySku = new Map(products.map((product) => [product.sku, product.slug]));
  return rows.map((row) => {
    const sku = (row.values.sku ?? "").toUpperCase();
    const item = buildRow(row, bySku.get(sku), slugs, categories, slugBySku);
    if (seen.has(sku)) { item.errors.push("código repetido no arquivo"); item.product = null; }
    seen.add(sku);
    if (item.product) slugs.add(item.product.slug);
    return item;
  });
}

/** Protege quem abre a planilha: texto que começa como fórmula ganha apóstrofo. */
export function csvCell(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Com BOM e ponto e vírgula, que é o que o Excel em português abre direto. */
export const toCsv = (rows: readonly (readonly (string | number)[])[]) => `﻿${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}\r\n`;

const HEADERS = COLUMNS.map((column) => column.header);

const split = (product: AdminProduct) => product.variations?.find((variation) => variation.stock);

export function exportCsv(products: readonly AdminProduct[], stock: ReadonlyMap<string, { qty: number; min: number }>, categories: readonly Category[]) {
  const names = categoryNames(categories);
  const skuBySlug = new Map(products.map((product) => [product.slug, product.sku]));
  return toCsv([HEADERS, ...products.map((product) => COLUMNS.map(({ key }) => {
    switch (key) {
      case "category": return names.get(product.category) ?? product.category;
      case "subcategory": return product.subcategory ? names.get(product.subcategory) ?? product.subcategory : "";
      case "cashPrice": case "cardPrice": case "listPrice": case "costPrice": return moneyInput(product[key]);
      // Estoque por opção vai em estoque_variacao; as colunas do produto ficam vazias.
      case "stock": return split(product) ? "" : stock.get(product.sku)?.qty ?? "";
      case "minStock": return split(product) ? "" : stock.get(product.sku)?.min ?? "";
      case "optionStock": {
        const by = split(product);
        return by ? `${by.name}: ${by.options.map((option) => `${option} = ${stock.get(stockKeyOf(product.sku, option))?.qty ?? 0}`).join(" | ")}` : "";
      }
      case "weight": return weightInput(product.weight);
      case "heavy": return product.heavy ? "sim" : "nao";
      case "installments": return product.installments ?? "";
      case "active": return product.active ? "sim" : "nao";
      case "specs": return product.specs.map(([label, value]) => `${label}: ${value}`).join(" | ");
      case "moreCategories": return (product.moreCategories ?? []).map((slug) => names.get(slug) ?? slug).join(" | ");
      case "together": return (product.together ?? []).flatMap((slug) => skuBySlug.get(slug) ?? []).join(" | ");
      case "variations": return (product.variations ?? []).map((variation) => `${variation.name}: ${variation.options.join("; ")}`).join(" | ");
      case "optionPrices": {
        const priced = product.variations?.find((variation) => variation.prices?.length);
        return priced
          ? `${priced.name}: ${priced.prices!.map((price) => `${price.option} = ${[price.cashPrice, price.cardPrice, ...(price.listPrice ? [price.listPrice] : [])].map(moneyInput).join(" / ")}`).join(" | ")}`
          : "";
      }
      default: return product[key] ?? "";
    }
  }))]);
}

export const templateCsv = () => toCsv([
  HEADERS,
  ["EX0001", "Martelo de borracha 60 mm", "Marca do produto", "Ferramentas manuais", "", "unidade", "39,90", "42,90", "", "49,90", "22,00", 12, 3, "", "", "0,6", "nao", "", "", "Cabeça de borracha que não marca o piso.", "Texto longo da página do produto (opcional).", "Cabeça: 60 mm | Cabo: Madeira", "", "", "", "", "sim"],
]);
