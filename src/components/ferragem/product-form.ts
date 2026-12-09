/**
 * Cadastro de produtos pelo lojista: regras do formulário, valendo no navegador e no servidor.
 * O servidor sempre revalida: o navegador só ajuda a mostrar o erro antes de enviar.
 */
import { STORE, optionKey, productPhotos, type Category, type OptionPrice, type Product, type Variation } from "./catalog-data";

export const LIMITS = {
  name: 90, brand: 40, unit: 20, badge: 24, summary: 240, description: 3000, specs: 12, specText: 60, image: 160, images: 5, sku: 11, maxPrice: 99_999_99,
  moreCategories: 10, together: 8, variations: 4, options: 30, optionText: 30,
} as const;

/** Código do produto (SKU): de 1 a 11 letras sem acento e números. */
export const SKU = /^[A-Z0-9]{1,11}$/;

/** Produto como o painel vê: com situação (ativo aparece na loja) e ordem na lista. */
export type AdminProduct = Product & {
  active: boolean;
  position: number;
  updatedAt: number;
  /** Preço de custo, em centavos. Só o painel vê. */
  costPrice?: number;
};
/** O que se grava: o produto mais os campos que nunca vão para a loja. */
export type StoredProduct = Product & { costPrice?: number };

/** O que o formulário envia. Preços em texto ("12,90"), especificações uma por linha ("Peso: 23 g"). */
export type ProductInput = {
  slug: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  /** Subcategoria (slug) ou vazio. */
  subcategory: string;
  unit: string;
  listPrice: string;
  cashPrice: string;
  cardPrice: string;
  /** Máximo de parcelas ("3") ou vazio para o máximo possível. */
  installments: string;
  badge: string;
  /** Foto principal. */
  image: string;
  /** Todas as fotos, na ordem escolhida no painel. */
  images: string[];
  summary: string;
  specs: string;
  heavy: boolean;
  description: string;
  barcode: string;
  /** Em kg, texto ("1,5"). */
  weight: string;
  costPrice: string;
  /** Outras categorias (slugs), além do departamento e da subcategoria principais. */
  moreCategories: string[];
  /** "Compre junto": slugs de outros produtos, na ordem escolhida. */
  together: string[];
  /** Variações do produto: o nome do tipo e as opções que este produto tem. */
  variations: Variation[];
  /** Nome da variação que muda o preço, ou vazio quando o preço é um só. */
  priceBy: string;
  /** Preço de cada opção da variação `priceBy`, em texto, como os preços do produto. */
  optionPrices: Record<string, OptionPriceInput>;
  /** Nome da variação que separa o estoque (cada opção com saldo próprio), ou vazio quando o estoque é do produto. */
  stockBy: string;
};

export type OptionPriceInput = { cash: string; card: string; list: string };

/** Foto que vem com o site (/images/…) ou enviada pelo painel (/fotos/…). */
export const IMAGE_PATH = /^\/(images\/[\w./-]+\.(webp|png|jpe?g)|fotos\/[a-f0-9]{24}\.webp)$/i;

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** "1.234,56", "1234.56" ou "12" → centavos. Vazio → null. */
export function parseMoney(value: string): number | null | "erro" {
  const text = value.replace(/[R$\s]/g, "");
  if (!text) return null;
  const normalized = text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return "erro";
  const cents = Math.round(Number(normalized) * 100);
  return cents > 0 && cents <= LIMITS.maxPrice ? cents : "erro";
}

export const moneyInput = (cents?: number) => (cents ? (cents / 100).toFixed(2).replace(".", ",") : "");

export function slugify(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/["']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

/** "1,5" kg → 1500 g. Vazio → null. */
export function parseWeight(value: string): number | null | "erro" {
  const text = value.replace(/kg|\s/gi, "").replace(",", ".");
  if (!text) return null;
  if (!/^\d+(\.\d{1,3})?$/.test(text)) return "erro";
  const grams = Math.round(Number(text) * 1000);
  return grams > 0 && grams <= 5_000_000 ? grams : "erro";
}

export const weightInput = (grams?: number) => (grams ? String(grams / 1000).replace(".", ",") : "");

export function toInput(product?: StoredProduct): ProductInput {
  return {
    slug: product?.slug ?? "",
    sku: product?.sku ?? "",
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? "",
    subcategory: product?.subcategory ?? "",
    unit: product?.unit ?? "unidade",
    listPrice: moneyInput(product?.listPrice),
    cashPrice: moneyInput(product?.cashPrice),
    cardPrice: moneyInput(product?.cardPrice),
    installments: product?.installments ? String(product.installments) : "",
    badge: product?.badge ?? "",
    image: product?.image ?? "",
    images: product?.images ?? (product?.image ? [product.image] : []),
    summary: product?.summary ?? "",
    specs: (product?.specs ?? []).map(([label, value]) => `${label}: ${value}`).join("\n"),
    heavy: Boolean(product?.heavy),
    description: product?.description ?? "",
    barcode: product?.barcode ?? "",
    weight: weightInput(product?.weight),
    costPrice: moneyInput(product?.costPrice),
    moreCategories: product?.moreCategories ?? [],
    together: product?.together ?? [],
    variations: (product?.variations ?? []).map(({ name, options }) => ({ name, options })),
    stockBy: product?.variations?.find((variation) => variation.stock)?.name ?? "",
    priceBy: product?.variations?.find((variation) => variation.prices?.length)?.name ?? "",
    optionPrices: Object.fromEntries(
      (product?.variations?.find((variation) => variation.prices?.length)?.prices ?? []).map((price) => [
        price.option,
        { cash: moneyInput(price.cashPrice), card: moneyInput(price.cardPrice), list: moneyInput(price.listPrice) },
      ]),
    ),
  };
}

export type FieldErrors = Partial<Record<keyof ProductInput, string>>;

/** Troca a foto principal por outra enviada de fora (planilha ou lote), mantendo as demais. Vazio apaga todas. */
export function replaceMainPhoto(current: Pick<Product, "image" | "images">, next: string): { image: string; images: string[] } {
  if (!next) return { image: "", images: [] };
  const photos = productPhotos(current);
  if (photos.includes(next)) return { image: next, images: current.images ?? photos };
  const kept = current.images ?? photos;
  return { image: next, images: current.image ? kept.map((path) => (path === current.image ? next : path)) : [next, ...kept] };
}

type Parsed = number | null | "erro";

/** Regras de preço, iguais para o produto e para cada opção. */
function checkPrices(cash: Parsed, card: Parsed, list: Parsed): { cash?: string; card?: string; list?: string } {
  const out: { cash?: string; card?: string; list?: string } = {};
  if (cash === null || cash === "erro") out.cash = "Preço à vista inválido.";
  if (card === null || card === "erro") out.card = "Preço no cartão inválido.";
  if (list === "erro") out.list = "Preço \"de\" inválido.";
  if (typeof cash === "number" && typeof card === "number" && card < cash) out.card = "O cartão não pode ser menor que o à vista.";
  if (typeof cash === "number" && typeof list === "number" && list <= cash) out.list = "O preço \"de\" precisa ser maior que o à vista.";
  return out;
}

/** Valida e monta o produto contra as categorias cadastradas. `errors` vazio = pode salvar. */
export function fromInput(raw: Partial<ProductInput>, categories: readonly Category[]): { product: StoredProduct | null; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const name = line(raw.name, LIMITS.name);
  const slug = line(raw.slug, 80) || slugify(name);
  const sku = line(raw.sku, 20).toUpperCase();
  const brand = line(raw.brand, LIMITS.brand);
  const category = line(raw.category, 80);
  const subcategory = line(raw.subcategory, 80);
  const unit = line(raw.unit, LIMITS.unit) || "unidade";
  const badge = line(raw.badge, LIMITS.badge);
  const chosen = line(raw.image, LIMITS.image);
  const listed = (Array.isArray(raw.images) ? raw.images : []).map((path) => line(path, LIMITS.image)).filter(Boolean);
  // A principal sempre faz parte da lista; sem escolha, vale a primeira foto.
  const photos = [...new Set(chosen && !listed.includes(chosen) ? [chosen, ...listed] : listed)];
  const image = chosen || photos[0] || "";
  const summary = line(raw.summary, LIMITS.summary);

  if (name.length < 3) errors.name = "Informe o nome do produto.";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) errors.slug = "Use só letras minúsculas, números e hífen.";
  if (!SKU.test(sku)) errors.sku = `Código com até ${LIMITS.sku} letras e números, sem espaço, hífen ou acento (ex.: FM1001).`;
  if (!brand) errors.brand = "Informe a marca.";
  if (!categories.some((item) => item.slug === category && !item.parent)) errors.category = "Escolha um departamento.";
  else if (subcategory && !categories.some((item) => item.slug === subcategory && item.parent === category)) errors.subcategory = "Escolha uma subcategoria deste departamento.";
  if (photos.some((path) => path.includes("..") || !IMAGE_PATH.test(path))) errors.image = "Envie uma foto ou use o caminho de uma foto do site.";
  else if (photos.length > LIMITS.images) errors.image = `No máximo ${LIMITS.images} fotos por produto.`;
  const description = (typeof raw.description === "string" ? raw.description : "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, LIMITS.description);
  const barcode = line(raw.barcode, 20).replace(/[\s.-]/g, "");
  if (barcode && !/^\d{8,14}$/.test(barcode)) errors.barcode = "Código de barras tem de 8 a 14 números.";
  const weight = parseWeight(raw.weight ?? "");
  if (weight === "erro") errors.weight = "Peso inválido. Use kg, como 1,5.";
  const cost = parseMoney(raw.costPrice ?? "");
  if (cost === "erro") errors.costPrice = "Preço de custo inválido.";

  // Com preço por opção, o preço do produto vem da opção mais barata (calculado mais abaixo).
  const priceBy = line(raw.priceBy, LIMITS.optionText);
  let cash = priceBy ? null : parseMoney(raw.cashPrice ?? "");
  let card = priceBy ? null : parseMoney(raw.cardPrice ?? "");
  let list = priceBy ? null : parseMoney(raw.listPrice ?? "");
  if (!priceBy) {
    const check = checkPrices(cash, card, list);
    if (check.cash) errors.cashPrice = check.cash;
    if (check.card) errors.cardPrice = check.card;
    if (check.list) errors.listPrice = check.list;
  }
  // Vazio = máximo possível. O limite só diminui as parcelas; a parcela mínima continua valendo.
  const installmentsText = line(raw.installments, 3).replace(/x$/i, "");
  const installments = installmentsText ? Number(installmentsText) : null;
  if (installments !== null && !(Number.isInteger(installments) && installments >= 1 && installments <= STORE.maxInstallments)) {
    errors.installments = `Parcelas: de 1 a ${STORE.maxInstallments}, ou vazio para o máximo possível.`;
  }

  const specs: [string, string][] = [];
  for (const row of (typeof raw.specs === "string" ? raw.specs : "").split("\n")) {
    if (!row.trim()) continue;
    const at = row.indexOf(":");
    const label = line(at > 0 ? row.slice(0, at) : "", LIMITS.specText);
    const value = line(at > 0 ? row.slice(at + 1) : "", LIMITS.specText);
    if (!label || !value) { errors.specs = "Cada linha precisa ser \"Nome: valor\"."; break; }
    specs.push([label, value]);
  }
  if (specs.length > LIMITS.specs) errors.specs = `No máximo ${LIMITS.specs} especificações.`;

  // Outras categorias: precisam existir e não repetir a principal.
  const moreCategories = [...new Set((Array.isArray(raw.moreCategories) ? raw.moreCategories : []).map((slug) => line(slug, 80)).filter(Boolean))]
    .filter((slug) => slug !== category && slug !== subcategory);
  if (moreCategories.some((slug) => !categories.some((item) => item.slug === slug))) errors.moreCategories = "Uma das outras categorias não existe mais. Desmarque e marque de novo.";
  else if (moreCategories.length > LIMITS.moreCategories) errors.moreCategories = `No máximo ${LIMITS.moreCategories} outras categorias.`;

  const together = [...new Set((Array.isArray(raw.together) ? raw.together : []).map((item) => line(item, 80)).filter(Boolean))].filter((item) => item !== slug);
  if (together.some((item) => !/^[a-z0-9-]{1,80}$/.test(item))) errors.together = "Produto sugerido inválido.";
  else if (together.length > LIMITS.together) errors.together = `No máximo ${LIMITS.together} produtos em "compre junto".`;

  const variations: Variation[] = [];
  for (const item of Array.isArray(raw.variations) ? raw.variations : []) {
    const name = line(item?.name, LIMITS.optionText);
    const options = [...new Set((Array.isArray(item?.options) ? item.options : []).map((option) => line(option, LIMITS.optionText)).filter(Boolean))];
    if (!name) { errors.variations = "Variação sem nome."; break; }
    if (options.length > LIMITS.options) { errors.variations = `No máximo ${LIMITS.options} opções em ${name}.`; break; }
    if (variations.some((other) => other.name === name)) continue;
    if (options.length) variations.push({ name, options });
  }
  if (variations.length > LIMITS.variations) errors.variations = `No máximo ${LIMITS.variations} variações por produto.`;

  // Preço por opção: toda opção marcada precisa de à vista e cartão.
  if (priceBy) {
    const variation = variations.find((item) => item.name === priceBy);
    if (!variation) errors.optionPrices = "Marque as opções da variação que muda o preço.";
    else {
      const prices: OptionPrice[] = [];
      for (const option of variation.options) {
        // Opção marcada depois de ligar o preço por opção começa com o preço do produto (é o que o formulário mostra).
        const text = raw.optionPrices?.[option] ?? { cash: raw.cashPrice ?? "", card: raw.cardPrice ?? "", list: raw.listPrice ?? "" };
        const optionCash = parseMoney(text?.cash ?? "");
        const optionCard = parseMoney(text?.card ?? "");
        const optionList = parseMoney(text?.list ?? "");
        const check = checkPrices(optionCash, optionCard, optionList);
        const problem = check.cash ?? check.card ?? check.list;
        if (problem) { errors.optionPrices = `${option}: ${problem}`; break; }
        prices.push({ option, cashPrice: optionCash as number, cardPrice: optionCard as number, ...(typeof optionList === "number" ? { listPrice: optionList } : {}) });
      }
      if (!errors.optionPrices) {
        variation.prices = prices;
        const cheapest = prices.reduce((min, price) => (price.cashPrice < min.cashPrice ? price : min));
        cash = cheapest.cashPrice;
        card = cheapest.cardPrice;
        list = cheapest.listPrice ?? null;
      }
    }
  }

  // Estoque por opção: cada opção vira uma linha no Estoque, com chave própria.
  const stockBy = line(raw.stockBy, LIMITS.optionText);
  if (stockBy) {
    const variation = variations.find((item) => item.name === stockBy);
    if (!variation) errors.stockBy = "Marque as opções da variação que separa o estoque.";
    else {
      const seen = new Map<string, string>();
      for (const option of variation.options) {
        const twin = seen.get(optionKey(option));
        if (twin) { errors.stockBy = `"${twin}" e "${option}" ficam iguais no Estoque. Deixe só uma das duas.`; break; }
        seen.set(optionKey(option), option);
      }
      if (!errors.stockBy) variation.stock = true;
    }
  }

  if (Object.keys(errors).length) return { product: null, errors };
  return {
    product: {
      slug, sku, name, brand, category, ...(subcategory ? { subcategory } : {}), unit,
      ...(typeof list === "number" ? { listPrice: list } : {}),
      cashPrice: cash as number,
      cardPrice: card as number,
      // Igual ou acima do teto da loja é o mesmo que "máximo possível": não grava.
      ...(installments && installments < STORE.maxInstallments ? { installments } : {}),
      summary,
      specs,
      ...(badge ? { badge } : {}),
      ...(image ? { image } : {}),
      ...(photos.length > 1 ? { images: photos } : {}),
      ...(raw.heavy ? { heavy: true } : {}),
      ...(description ? { description } : {}),
      ...(barcode ? { barcode } : {}),
      ...(typeof weight === "number" ? { weight } : {}),
      ...(typeof cost === "number" ? { costPrice: cost } : {}),
      ...(moreCategories.length ? { moreCategories } : {}),
      ...(together.length ? { together } : {}),
      ...(variations.length ? { variations } : {}),
    },
    errors,
  };
}
