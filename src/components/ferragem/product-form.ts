/**
 * Cadastro de produtos pelo lojista: regras do formulário, valendo no navegador e no servidor.
 * O servidor sempre revalida: o navegador só ajuda a mostrar o erro antes de enviar.
 */
import { STORE, optionKey, productPhotos, type Category, type ComboPart, type Product, type VariationOption } from "./catalog-data";

export const LIMITS = {
  name: 90, brand: 40, unit: 20, badge: 24, summary: 240, description: 3000, specs: 12, specText: 60, image: 160, images: 5, sku: 11, maxPrice: 99_999_99,
  moreCategories: 10, together: 8, comboParts: 10, comboQty: 99, services: 10, options: 30, optionText: 30,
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
  /** Combo: os produtos que formam este, pelo código, com a quantidade de cada. Vazio = produto comum. */
  combo: ComboPart[];
  /** Serviços (slugs) anunciados na página deste produto. */
  services: string[];
  /**
   * Variação do produto (uma só): o nome do tipo e as opções marcadas, cada uma com o preço em texto.
   * `null` = sem variação, vale o preço do produto. Com variação, o preço do produto vem da opção mais barata.
   */
  variation: VariationInput | null;
};

/** Preço de uma opção, em texto, como os preços do produto. */
export type OptionInput = { option: string; cash: string; card: string; list: string };
export type VariationInput = { name: string; options: OptionInput[] };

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

export const slugify = (text: string) => nameKey(text).slice(0, 80);

/** O mesmo texto do slug, sem cortar: serve para comparar nomes longos. */
export function nameKey(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/["']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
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
    combo: (product?.combo ?? []).map((part) => ({ ...part })),
    services: product?.services ?? [],
    variation: product?.variation
      ? {
          name: product.variation.name,
          options: product.variation.options.map((item) => ({ option: item.option, cash: moneyInput(item.cashPrice), card: moneyInput(item.cardPrice), list: moneyInput(item.listPrice) })),
        }
      : null,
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

  // Variação: cada opção marcada tem preço próprio; o preço do produto passa a ser o da opção mais barata.
  const variation = readVariation(raw.variation);
  if (variation.error) errors.variation = variation.error;
  let cash: Parsed = null;
  let card: Parsed = null;
  let list: Parsed = null;
  if (variation.value) {
    const cheapest = variation.value.options.reduce((min, item) => (item.cashPrice < min.cashPrice ? item : min));
    cash = cheapest.cashPrice;
    card = cheapest.cardPrice;
    list = cheapest.listPrice ?? null;
  } else if (!raw.variation) {
    cash = parseMoney(raw.cashPrice ?? "");
    card = parseMoney(raw.cardPrice ?? "");
    list = parseMoney(raw.listPrice ?? "");
    const prices = checkPrices(cash, card, list);
    if (prices.cash) errors.cashPrice = prices.cash;
    if (prices.card) errors.cardPrice = prices.card;
    if (prices.list) errors.listPrice = prices.list;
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

  // Combo: cada item é um produto cadastrado (o servidor confere se existe e não é outro combo), sem repetir.
  const combo: ComboPart[] = [];
  for (const part of Array.isArray(raw.combo) ? raw.combo : []) {
    const code = line(part?.sku, 20).toUpperCase();
    const qty = Number(part?.qty);
    if (!SKU.test(code)) { errors.combo = "Item do combo inválido. Tire e escolha de novo."; break; }
    if (!Number.isInteger(qty) || qty < 1 || qty > LIMITS.comboQty) { errors.combo = `Quantidade de cada item: de 1 a ${LIMITS.comboQty}.`; break; }
    if (code === sku) { errors.combo = "O combo não pode conter ele mesmo."; break; }
    const same = combo.find((item) => item.sku === code);
    if (same) same.qty = Math.min(LIMITS.comboQty, same.qty + qty);
    else combo.push({ sku: code, qty });
  }
  if (!errors.combo && combo.length && raw.variation) errors.combo = "Combo não tem variação: tire a variação ou os itens do combo.";
  else if (!errors.combo && combo.length > LIMITS.comboParts) errors.combo = `No máximo ${LIMITS.comboParts} produtos por combo.`;
  else if (!errors.combo && combo.length === 1 && combo[0].qty === 1) errors.combo = "O combo precisa de pelo menos dois itens (ou mais de uma unidade do mesmo).";

  const services = [...new Set((Array.isArray(raw.services) ? raw.services : []).map((item) => line(item, 60)).filter(Boolean))];
  if (services.some((item) => !/^[a-z0-9-]{1,60}$/.test(item))) errors.services = "Serviço inválido. Desmarque e marque de novo.";
  else if (services.length > LIMITS.services) errors.services = `No máximo ${LIMITS.services} serviços por produto.`;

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
      ...(combo.length ? { combo } : {}),
      ...(services.length ? { services } : {}),
      ...(variation.value ? { variation: variation.value } : {}),
    },
    errors,
  };
}

/**
 * Confere a variação do formulário: nome, opções sem repetir (nem no Estoque, onde "110 V" e "110v" seriam a mesma
 * linha) e o preço de cada opção. Sem variação, `value` fica vazio e não há erro.
 */
function readVariation(raw: unknown): { value?: { name: string; options: VariationOption[] }; error?: string } {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Partial<VariationInput>;
  const name = line(r.name, LIMITS.optionText);
  if (!name) return { error: "Escolha a variação de novo." };
  const options: VariationOption[] = [];
  const keys = new Map<string, string>();
  for (const item of Array.isArray(r.options) ? r.options : []) {
    const option = line(item?.option, LIMITS.optionText);
    if (!option || options.some((other) => other.option === option)) continue;
    const twin = keys.get(optionKey(option));
    if (twin) return { error: `"${twin}" e "${option}" ficam iguais no Estoque. Deixe só uma das duas.` };
    keys.set(optionKey(option), option);
    const cash = parseMoney(typeof item.cash === "string" ? item.cash : "");
    const card = parseMoney(typeof item.card === "string" ? item.card : "");
    const list = parseMoney(typeof item.list === "string" ? item.list : "");
    const check = checkPrices(cash, card, list);
    const problem = check.cash ?? check.card ?? check.list;
    if (problem) return { error: `${option}: ${problem}` };
    options.push({ option, cashPrice: cash as number, cardPrice: card as number, ...(typeof list === "number" ? { listPrice: list } : {}) });
  }
  if (!options.length) return { error: `Marque as opções de ${name} que este produto tem, ou tire a variação.` };
  if (options.length > LIMITS.options) return { error: `No máximo ${LIMITS.options} opções.` };
  return { value: { name, options } };
}
