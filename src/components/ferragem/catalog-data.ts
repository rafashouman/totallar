/**
 * Dados do template de catálogo para ferragem / casa e construção (pasta `ferragem-total`).
 *
 * Para usar com outro cliente:
 * - troque STORE (nome, logo, domínio, WhatsApp, endereço). `city`, `address` e `hours`
 *   são opcionais: sem valor, somem do cabeçalho e do rodapé (não invente dados da loja);
 * - os produtos são cadastrados no painel (MongoDB). Cada produto tem três preços:
 *   `listPrice` (preço "de", opcional), `cashPrice` (à vista) e `cardPrice` (total no cartão).
 *   O número de parcelas é calculado por `installmentsFor()`, a partir de STORE.maxInstallments
 *   e STORE.minInstallment, e o produto pode ter um limite menor (`installments`);
 * - `image` aceita o caminho de uma foto (ex.: "/images/ferragem/martelo.webp").
 *   Sem foto, aparece a imagem padrão (NO_PHOTO).
 */

type Store = {
  name: string;
  tagline: string;
  /** Logo (PNG/SVG em /public). Sem logo, o cabeçalho mostra um ícone e o nome. */
  logo?: { src: string; width: number; height: number };
  /** Domínio da loja no ar: entra nos links enviados e nos dados para o Google. */
  domain: string;
  /** Base real das rotas desta demo. */
  basePath: string;
  whatsapp: string;
  /** O mesmo número, como aparece escrito na página. */
  whatsappLabel: string;
  city?: string;
  address?: string;
  hours?: string;
  maxInstallments: number;
  /** Valor mínimo de cada parcela, em centavos. */
  minInstallment: number;
  /**
   * Frete cobrado uma vez por pedido, só quando a entrega leva produto pesado (`heavy: true`).
   * Sem produto pesado a entrega não tem frete. Retirada na loja nunca tem frete. Em centavos.
   */
  heavyFreight: number;
  /** Cidade/UF somada ao endereço no link do mapa, para o Google achar a rua certa. */
  mapsRegion?: string;
  /** Dias que o pedido fica gravado antes de o banco apagar sozinho. */
  retentionDays: number;
};

export const STORE: Store = {
  name: "Total Lar",
  tagline: "Casa e construção",
  logo: { src: "/images/ferragem/totallar-logo-vertical.png", width: 144, height: 72 },
  domain: "www.totallar.com",
  basePath: "",
  // Número informado para a loja: os pedidos da demonstração chegam nele.
  whatsapp: "556131420595",
  whatsappLabel: "(61) 3142-0595",
  maxInstallments: 10,
  minInstallment: 3000,
  // Definido com a loja: R$ 25,00 uma vez por pedido, só na entrega com produto pesado.
  heavyFreight: 2500,
  retentionDays: 90,
};

/** Imagem mostrada quando o produto não tem foto. */
export const NO_PHOTO = "/images/ferragem/sem-foto.webp";

/** Fotos do produto na ordem de exibição: a principal primeiro, depois as outras na ordem do cadastro. */
export const productPhotos = ({ image, images }: Pick<Product, "image" | "images">): string[] =>
  image ? [image, ...(images ?? []).filter((path) => path !== image)] : [...(images ?? [])];

export const painelPath = `${STORE.basePath}/painel`;

/** Limites do carrinho, valendo no navegador e no servidor. */
export const MAX_QTY = 999;
export const NOTE_MAX = 300;
export const ADDRESS_MAX = 120;

export type IconKey =
  | "hammer" | "wrench" | "ruler" | "drill" | "zap" | "plug" | "cable" | "lightbulb"
  | "shower" | "droplets" | "paint" | "brush" | "spray" | "brick" | "shovel" | "construction"
  | "bolt" | "lock" | "key" | "sprout" | "scissors" | "toolbox" | "fan" | "lamp" | "container" | "layers";

/**
 * Categoria cadastrada no painel (MongoDB). Sem `parent` é um departamento, que aparece no menu com ícone;
 * com `parent` é uma subcategoria daquele departamento (um nível só).
 */
export type Category = {
  slug: string;
  name: string;
  /** Nome curto no menu do topo. Sem ele, vale `name`. */
  short?: string;
  /** Ícone do departamento no menu e na página inicial. */
  icon: IconKey;
  parent?: string;
  /** Aparece no menu principal do topo. Sem o campo (categorias antigas), aparece. */
  menu?: boolean;
  /** Ícone enviado pela loja (/fotos/….webp). Quando existe, aparece no lugar de `icon`. Só departamentos. */
  iconImage?: string;
  position: number;
};

/** Máximo de departamentos no acesso rápido da página inicial ("Departamentos"). */
export const QUICK_LIMIT = 8;

export const inMenu = (category: Pick<Category, "menu">) => category.menu !== false;

export type MenuItem = Category & { subs: Category[] };

type Placed = Pick<Product, "category" | "subcategory" | "moreCategories">;

/** Categorias em que o produto foi cadastrado direto: a principal (vale para SEO e relatórios) e as outras. */
export const directPlaces = (product: Placed) =>
  [product.category, ...(product.subcategory ? [product.subcategory] : []), ...(product.moreCategories ?? [])];

/** Todas as categorias em que o produto aparece: as diretas e o departamento de cada subcategoria. */
export function placesOf(product: Placed, list: readonly Category[]) {
  const slugs = new Set<string>();
  for (const slug of directPlaces(product)) {
    slugs.add(slug);
    const parent = list.find((category) => category.slug === slug)?.parent;
    if (parent) slugs.add(parent);
  }
  return slugs;
}

/** Produto aparece nesta categoria (departamento ou subcategoria)? */
export const isIn = (product: Placed, slug: string, list: readonly Category[]) => placesOf(product, list).has(slug);

/** Slugs de departamentos e subcategorias com pelo menos um produto ativo. */
function withProducts(products: readonly Placed[], list: readonly Category[]) {
  const slugs = new Set<string>();
  for (const product of products) for (const slug of placesOf(product, list)) slugs.add(slug);
  return slugs;
}

/**
 * Menu principal: departamentos marcados para o menu e com produto ativo (sem limite),
 * cada um com as subcategorias marcadas que também têm produto.
 */
export function menuTree(list: readonly Category[], products: readonly Placed[]): MenuItem[] {
  const filled = withProducts(products, list);
  return departments(list)
    .filter((top) => inMenu(top) && filled.has(top.slug))
    .map((top) => ({ ...top, subs: subcategoriesOf(list, top.slug).filter((sub) => inMenu(sub) && filled.has(sub.slug)) }));
}

/** Acesso rápido da página inicial: os primeiros QUICK_LIMIT departamentos com produto ativo, na ordem do painel. */
export function quickDepartments(list: readonly Category[], products: readonly Placed[]): Category[] {
  const filled = withProducts(products, list);
  return departments(list).filter((top) => filled.has(top.slug)).slice(0, QUICK_LIMIT);
}

/** Departamentos que o painel grava na primeira vez, para a loja não começar vazia. Dá para editar e apagar depois. */
export const DEFAULT_CATEGORIES: Omit<Category, "position">[] = [
  { slug: "ferramentas-manuais", name: "Ferramentas manuais", short: "Manuais", icon: "hammer" },
  { slug: "ferramentas-eletricas", name: "Ferramentas elétricas", short: "Elétricas", icon: "drill" },
  { slug: "material-eletrico", name: "Material elétrico", short: "Elétrico", icon: "plug" },
  { slug: "hidraulica", name: "Hidráulica", short: "Hidráulica", icon: "droplets" },
  { slug: "tintas", name: "Tintas e pintura", short: "Tintas", icon: "paint" },
  { slug: "construcao", name: "Construção", short: "Construção", icon: "brick" },
  { slug: "fixacao", name: "Fixação e ferragens", short: "Fixação", icon: "bolt" },
  { slug: "jardim-e-casa", name: "Jardim e casa", short: "Jardim", icon: "sprout" },
];

const byPosition = (a: Category, b: Category) => a.position - b.position || a.name.localeCompare(b.name, "pt-BR");

/** Departamentos (sem pai), na ordem do painel. */
export const departments = (list: readonly Category[]) => list.filter((category) => !category.parent).sort(byPosition);

/** Subcategorias de um departamento, na ordem do painel. */
export const subcategoriesOf = (list: readonly Category[], parent: string) => list.filter((category) => category.parent === parent).sort(byPosition);

export const findCategory = (list: readonly Category[], slug: string | undefined) => (slug ? list.find((category) => category.slug === slug) : undefined);

/** Nome de cada categoria pelo slug, para listas e relatórios. */
export const categoryNames = (list: readonly Category[]) => new Map(list.map((category) => [category.slug, category.name]));

export type Product = {
  slug: string;
  name: string;
  brand: string;
  /** Departamento (slug). */
  category: string;
  /** Subcategoria dentro do departamento (slug). Opcional. */
  subcategory?: string;
  sku: string;
  unit: string;
  /** Preço "de", em centavos. Opcional. */
  listPrice?: number;
  /** Preço à vista (Pix ou dinheiro), em centavos. */
  cashPrice: number;
  /** Preço total no cartão, em centavos. */
  cardPrice: number;
  /**
   * Máximo de parcelas escolhido no painel para este produto. Sem o campo, vale o máximo possível
   * (STORE.maxInstallments sem parcela abaixo de STORE.minInstallment). Nunca aumenta esse máximo.
   */
  installments?: number;
  summary: string;
  specs: [string, string][];
  badge?: string;
  /** Foto principal: é a que aparece nos cards, no carrinho e na prévia do link. */
  image?: string;
  /** Todas as fotos, incluindo a principal. Só existe quando há duas ou mais. */
  images?: string[];
  /** Produto pesado ou volumoso (cimento, argamassa, galão de 18 L…): a entrega dele tem frete. */
  heavy?: boolean;
  /** Texto longo da página do produto. */
  description?: string;
  /** Código de barras (EAN), só números. */
  barcode?: string;
  /** Peso em gramas. */
  weight?: number;
  /** Outras categorias (slugs de departamento ou subcategoria) em que o produto também aparece. */
  moreCategories?: string[];
  /** "Compre junto": slugs escolhidos no cadastro, na ordem de importância. */
  together?: string[];
  /** Variações que o cliente escolhe antes de pôr no carrinho (Tensão: 110 V, 220 V…). */
  variations?: Variation[];
  /**
   * Saldo em estoque. Todo produto é controlado pelo Estoque do painel: sem saldo lançado, vale 0.
   * Vem do estoque na leitura (não é gravado no produto). Só falta quando o estoque não respondeu:
   * aí a loja não limita e o servidor confere o pedido.
   */
  stock?: number;
  /** Saldo de cada opção da variação que separa o estoque (opção → saldo). Vem do estoque na leitura, como `stock`. */
  optionStock?: Record<string, number>;
};

/** Preço de uma opção, em centavos. Mesmo formato do preço do produto. */
export type OptionPrice = { option: string; cashPrice: number; cardPrice: number; listPrice?: number };

/**
 * Um tipo de variação usado no produto, com as opções que ele tem. Com `prices`, cada opção tem preço próprio
 * (no máximo uma variação por produto muda o preço); o preço do produto passa a ser o da opção mais barata.
 * Com `stock`, cada opção tem saldo próprio no Estoque (no máximo uma variação por produto).
 */
export type Variation = { name: string; options: string[]; prices?: OptionPrice[]; stock?: true };

/** O que a lista de produtos precisa: sem ficha técnica e textos longos, para o catálogo grande abrir rápido. */
export const toCard = ({ slug, name, brand, category, subcategory, sku, unit, listPrice, cashPrice, cardPrice, installments, summary, badge, image, heavy, moreCategories, together, variations, stock, optionStock }: Product): Product => ({
  slug, name, brand, category, ...(subcategory ? { subcategory } : {}), sku, unit, listPrice, cashPrice, cardPrice, ...(installments ? { installments } : {}), summary, badge, image, heavy, specs: [],
  ...(moreCategories?.length ? { moreCategories } : {}), ...(together?.length ? { together } : {}), ...(variations?.length ? { variations } : {}), ...(stock === undefined ? {} : { stock }),
  ...(optionStock ? { optionStock } : {}),
});

// ---------- estoque na loja ----------

/** Produto com saldo zerado: aparece como indisponível, sem preço. */
export const isUnavailable = (product: Pick<Product, "stock">) => product.stock !== undefined && product.stock <= 0;

/**
 * Quanto cabe no carrinho. Com estoque por opção e a opção escolhida (`picks`, na ordem das variações), é o saldo dela;
 * sem escolha, o total do produto.
 */
export const stockLimit = (product: Pick<Product, "stock" | "optionStock" | "variations">, picks?: readonly string[]) =>
  Math.max(0, Math.min(MAX_QTY, variantStock(product, picks) ?? MAX_QTY));

/** Saldo da opção escolhida (estoque por opção) ou do produto. `undefined` = estoque não respondeu. */
export function variantStock(product: Pick<Product, "stock" | "optionStock" | "variations">, picks?: readonly string[]) {
  const split = stockVariation(product);
  const option = split && picks?.[split.index];
  if (!option || !product.optionStock) return product.stock;
  return product.optionStock[option] ?? 0;
}

/** Opção esgotada (só na variação que separa o estoque). */
export const optionSoldOut = (product: Pick<Product, "optionStock" | "variations">, variationIndex: number, option: string) =>
  Boolean(product.optionStock) && stockVariation(product)?.index === variationIndex && (product.optionStock![option] ?? 0) <= 0;

/** Mensagem do botão de produto indisponível. */
export const availabilityMessage = (product: Pick<Product, "name" | "sku">, url?: string) =>
  `Olá! Quero saber se vocês têm este produto disponível:\n*${product.name}* (cód. ${product.sku})${url ? `\n${url}` : ""}`;

// ---------- variações ----------

/** Variações com pelo menos uma opção: as outras não pedem escolha. */
export const variationsOf = (product: Pick<Product, "variations">) => (product.variations ?? []).filter((variation) => variation.options.length > 0);

/** Confere a escolha do cliente (uma opção por variação, na ordem do produto). `null` = escolha inválida. */
export function validVariant(product: Pick<Product, "variations">, picks: unknown): string[] | null {
  const list = variationsOf(product);
  const chosen = Array.isArray(picks) ? picks : [];
  if (chosen.length !== list.length) return null;
  return list.every((variation, index) => typeof chosen[index] === "string" && variation.options.includes(chosen[index])) ? (chosen as string[]) : null;
}

/** A variação que muda o preço, com a posição dela entre as variações do produto. */
export function pricedVariation(product: Pick<Product, "variations">) {
  const list = variationsOf(product);
  const index = list.findIndex((variation) => variation.prices?.length);
  return index < 0 ? null : { index, variation: list[index] };
}

/** Preço de cada opção da variação que muda o preço. Opção sem preço próprio usa o do produto. */
export function optionPrices(product: Pick<Product, "variations" | "cashPrice" | "cardPrice" | "listPrice">) {
  const priced = pricedVariation(product);
  if (!priced) return [];
  return priced.variation.options.map((option) => {
    const own = priced.variation.prices?.find((price) => price.option === option);
    return own ?? { option, cashPrice: product.cashPrice, cardPrice: product.cardPrice, ...(product.listPrice ? { listPrice: product.listPrice } : {}) };
  });
}

/** O preço muda conforme a opção: card e página mostram "a partir de". */
export const hasPriceRange = (product: Pick<Product, "variations" | "cashPrice" | "cardPrice" | "listPrice">) =>
  new Set(optionPrices(product).map((price) => price.cashPrice)).size > 1;

/** O produto com o preço da opção escolhida (escolhas na ordem das variações). Sem escolha, fica o preço do produto. */
export function withVariantPrice<T extends Product>(product: T, picks?: readonly string[]): T {
  const priced = pricedVariation(product);
  const option = priced && picks?.[priced.index];
  const price = option ? priced.variation.prices?.find((item) => item.option === option) : undefined;
  if (!price) return product;
  return { ...product, cashPrice: price.cashPrice, cardPrice: price.cardPrice, listPrice: price.listPrice };
}

/** A variação que separa o estoque, com a posição dela entre as variações do produto. */
export function stockVariation(product: Pick<Product, "variations">) {
  const list = variationsOf(product);
  const index = list.findIndex((variation) => variation.stock);
  return index < 0 ? null : { index, variation: list[index] };
}

/** Parte da chave de estoque que vem da opção: "110 V" → "110-v". */
export const optionKey = (option: string) =>
  option.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "opcao";

/** Chave no Estoque: o código do produto, ou "código.opção" quando o estoque é por opção. */
export const stockKeyOf = (sku: string, option?: string) => (option ? `${sku}.${optionKey(option)}` : sku);

/** Todas as chaves de estoque do produto, com a opção de cada uma (sem opção = estoque do produto). */
export function stockKeysOf(product: Pick<Product, "sku" | "variations">): { key: string; option?: string }[] {
  const split = stockVariation(product);
  return split ? split.variation.options.map((option) => ({ key: stockKeyOf(product.sku, option), option })) : [{ key: product.sku }];
}

/** Chave de estoque da escolha do cliente. */
export function pickedStockKey(product: Pick<Product, "sku" | "variations">, picks?: readonly string[]) {
  const split = stockVariation(product);
  return stockKeyOf(product.sku, split ? picks?.[split.index] : undefined);
}

/** Nome do saldo da escolha: o do produto, ou "Produto (Tensão: 220 V)" no estoque por opção. */
export function stockName(product: Pick<Product, "name" | "variations">, picks?: readonly string[]) {
  const split = stockVariation(product);
  const option = split && picks?.[split.index];
  return option ? `${product.name} (${split.variation.name}: ${option})` : product.name;
}

/** Diz se outra escolha do mesmo produto tira do mesmo saldo que `picks` (sempre, sem estoque por opção). */
export function sameStockAs(product: Pick<Product, "variations">, picks: readonly string[]) {
  const split = stockVariation(product);
  return (other: { variant?: readonly string[] }) => !split || (other.variant ?? [])[split.index] === picks[split.index];
}

/** "Tensão: 220 V · Cor: Preto". Vazio sem variações. */
export const variantLabel = (product: Pick<Product, "variations">, picks: readonly string[] = []) =>
  variationsOf(product).map((variation, index) => `${variation.name}: ${picks[index] ?? ""}`).join(" · ");



/** Endereço público da loja, sem barra no fim. */
export const siteUrl = `https://${STORE.domain}`;

export const cartPath = `${STORE.basePath}/carrinho`;

export function productPath(product: Pick<Product, "slug">) {
  return `${STORE.basePath}/produto/${product.slug}`;
}

/**
 * Parcelas sem juros: no máximo STORE.maxInstallments, sem parcela abaixo de STORE.minInstallment
 * e, se houver, sem passar do limite escolhido para o produto (`limit`).
 */
export function installmentsFor(cardPrice: number, limit?: number) {
  const count = Math.max(1, Math.min(STORE.maxInstallments, limit || Infinity, Math.floor(cardPrice / STORE.minInstallment)));
  return { count, value: Math.round(cardPrice / count) };
}

/** Limite de parcelas de um carrinho: o menor limite entre os produtos que têm um. Sem nenhum, não há limite extra. */
export function cartInstallmentLimit(lines: readonly { product: Pick<Product, "installments"> }[]) {
  const limits = lines.map((line) => line.product.installments).filter((value): value is number => Boolean(value));
  return limits.length ? Math.min(...limits) : undefined;
}

export function discountPercent(product: Product) {
  if (!product.listPrice || product.listPrice <= product.cashPrice) return 0;
  return Math.round((1 - product.cashPrice / product.listPrice) * 100);
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function money(cents: number) {
  return brl.format(cents / 100).replace(/ /g, " ");
}

/** Texto do parcelamento, igual em card, página e mensagem. */
export function installmentText(cardPrice: number, limit?: number) {
  const { count, value } = installmentsFor(cardPrice, limit);
  return count > 1 ? `${count}x de ${money(value)} sem juros` : `${money(cardPrice)} no cartão`;
}

export const installmentLabel = (product: Pick<Product, "cardPrice" | "installments">) => installmentText(product.cardPrice, product.installments);

// ---------- como o cliente quer pagar ----------

/** A loja não cobra pelo site: parcelado é por link de pagamento que ela envia, ou na maquininha. */
export const PAY_CHOICES = ["avista", "link", "maquininha"] as const;
export type PayChoice = (typeof PAY_CHOICES)[number];
export type PayPlan = { choice: PayChoice; installments: number };
export const CASH_PLAN: PayPlan = { choice: "avista", installments: 1 };

/** Link usado enquanto a loja não cadastra o dela no painel. A página não cobra nada. */
export const DEMO_PAYMENT_LINK = `${STORE.basePath}/pagamento-demonstracao`;

/** Plano válido para este total no cartão: parcelas dentro do limite; à vista não parcela. */
export function readPlan(raw: unknown, cardTotal?: number, limit?: number): PayPlan {
  const r = (raw ?? {}) as { choice?: unknown; installments?: unknown };
  const choice = PAY_CHOICES.find((option) => option === r.choice) ?? "avista";
  if (choice === "avista") return CASH_PLAN;
  const max = cardTotal === undefined ? Math.min(STORE.maxInstallments, limit || Infinity) : installmentsFor(cardTotal, limit).count;
  const wanted = Number(r.installments);
  return { choice, installments: Number.isInteger(wanted) && wanted >= 1 ? Math.min(wanted, max) : max };
}

export const splitText = (cardTotal: number, installments: number) =>
  installments > 1 ? `${installments}x de ${money(Math.round(cardTotal / installments))} sem juros` : `1x de ${money(cardTotal)}`;

export const machinePlace = (mode: Delivery["mode"]) => (mode === "retirada" ? "na loja" : "na entrega");

/** Uma frase com a forma de pagamento escolhida. */
export function planText(plan: PayPlan, totals: { cashTotal: number; cardTotal: number }, mode: Delivery["mode"]) {
  if (plan.choice === "avista") return `À vista (Pix, dinheiro ou débito): ${money(totals.cashTotal)}`;
  const how = plan.choice === "link" ? "Cartão por link de pagamento" : `Cartão na maquininha ${machinePlace(mode)}`;
  return `${how}: ${splitText(totals.cardTotal, plan.installments)} (total ${money(totals.cardTotal)})`;
}

/** Link aceito: o demonstrativo ou um endereço https. Vazio volta ao demonstrativo; o resto é recusado. */
export function paymentLinkOf(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text === DEMO_PAYMENT_LINK) return DEMO_PAYMENT_LINK;
  if (text.length > 500 || /\s/.test(text)) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** Link de WhatsApp da loja com mensagem pronta. */
export function storeWhatsApp(message: string) {
  return `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(message)}`;
}

export type Delivery = {
  /** Nome e WhatsApp de quem compra: a loja usa no painel para retornar. */
  name: string;
  phone: string;
  mode: "entrega" | "retirada" | null;
  /** Só números. A loja só entrega nos CEPs da área cadastrada. */
  cep: string;
  street: string;
  number: string;
  district: string;
  city: string;
  reference: string;
  /** Localização do aparelho, quando o cliente toca em "Usar minha localização". */
  coords: { lat: number; lng: number } | null;
};

/** "Rua das Acácias, 120". Pedidos antigos têm o número dentro da rua. */
export const streetLine = (address: { street: string; number?: string }) => [address.street, address.number].map((part) => part?.trim()).filter(Boolean).join(", ");

/** Frete do pedido: só na entrega e só se houver produto pesado. */
export function freightFor(lines: { product: Product }[], mode: Delivery["mode"]) {
  return mode === "entrega" && lines.some((line) => line.product.heavy) ? STORE.heavyFreight : 0;
}

/** Link do Google Maps: o ponto exato, se o cliente mandou a localização, ou a busca pelo endereço digitado. */
export function mapsLink(delivery: Delivery) {
  if (delivery.coords) return `https://maps.google.com/?q=${delivery.coords.lat.toFixed(6)},${delivery.coords.lng.toFixed(6)}`;
  const query = [streetLine(delivery), delivery.district, delivery.city || STORE.mapsRegion].map((part) => part?.trim()).filter(Boolean).join(", ");
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;
}

/** O que falta preencher para a loja conseguir entregar. Vazio = pode enviar. */
export function deliveryErrors(delivery: Delivery) {
  const errors: Partial<Record<"name" | "phone" | "mode" | "cep" | "street" | "number" | "district", string>> = {};
  if (delivery.name.trim().length < 2) errors.name = "Informe seu nome.";
  const digits = delivery.phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) errors.phone = "Informe o WhatsApp com DDD, como (61) 99999-0000.";
  if (!delivery.mode) errors.mode = "Escolha entre entrega no endereço ou retirada na loja.";
  if (delivery.mode === "entrega") {
    if (!/^\d{8}$/.test(delivery.cep)) errors.cep = "Informe o CEP da entrega.";
    if (delivery.street.trim().length < 3) errors.street = "Informe a rua ou quadra.";
    if (!delivery.number.trim()) errors.number = "Informe o número (ou s/n).";
    if (delivery.district.trim().length < 2) errors.district = "Informe o bairro.";
  }
  return errors;
}

/** Uma linha só e sem asteriscos, para o texto do cliente não imitar outras partes do pedido. */
const oneLine = (text: string) => text.replace(/\*/g, "").replace(/\s+/g, " ").trim();

/** Pedido com todos os itens do carrinho, para enviar à loja. */
export function orderMessage(lines: { product: Product; qty: number; variant?: string }[], note: string, delivery: Delivery, code?: string, eta?: string, plan: PayPlan = CASH_PLAN) {
  const freight = freightFor(lines, delivery.mode);
  const cash = lines.reduce((sum, line) => sum + line.product.cashPrice * line.qty, 0) + freight;
  const card = lines.reduce((sum, line) => sum + line.product.cardPrice * line.qty, 0) + freight;
  const cleanNote = oneLine(note);
  const items = lines.flatMap(({ product, qty, variant }) => [
    `${qty}x ${product.name}${variant ? ` (${oneLine(variant)})` : ""} (cód. ${product.sku})`,
    `   ${money(product.cashPrice)} cada = ${money(product.cashPrice * qty)}`,
  ]);
  const limit = cartInstallmentLimit(lines);
  const installments = installmentsFor(card, limit).count > 1 ? ` (${installmentText(card, limit)})` : "";

  return [
    `*Pedido${code ? ` ${code}` : ""} pelo catálogo ${STORE.name}*`,
    ...(delivery.name.trim() ? [`Cliente: ${oneLine(delivery.name)}${delivery.phone.trim() ? ` · ${oneLine(delivery.phone)}` : ""}`] : []),
    "",
    ...items,
    "",
    ...(delivery.mode === "entrega" ? [freight ? `Frete (produto pesado): ${money(freight)}` : "Frete: grátis"] : []),
    `*Total à vista no Pix: ${money(cash)}*`,
    `No cartão: ${money(card)}${installments}`,
    `*Quero pagar:* ${planText(readPlan(plan, card, limit), { cashTotal: cash, cardTotal: card }, delivery.mode)}`,
    ...(plan.choice === "link" ? ["Aguardo o link de pagamento."] : []),
    "",
    ...(delivery.mode === "entrega" ? [...deliveryLines(delivery), ...(eta ? [`Prazo estimado no site: ${oneLine(eta)}`] : [])] : delivery.mode === "retirada" ? pickupLines() : []),
    ...(cleanNote ? ["", `Observação: ${cleanNote}`] : []),
    "",
    delivery.mode === "entrega" ? "Podem confirmar estoque e prazo de entrega?" : "Podem confirmar estoque e quando posso retirar?",
  ].join("\n");
}

function deliveryLines(delivery: Delivery) {
  const map = mapsLink(delivery);
  return [
    "*Entregar em:*",
    `${oneLine(streetLine(delivery))} – ${oneLine(delivery.district)}${delivery.city.trim() ? `, ${oneLine(delivery.city)}` : ""}`,
    ...(delivery.cep ? [`CEP: ${delivery.cep.slice(0, 5)}-${delivery.cep.slice(5)}`] : []),
    ...(delivery.reference.trim() ? [`Referência: ${oneLine(delivery.reference)}`] : []),
    ...(map ? [`Mapa${delivery.coords ? " (localização enviada pelo cliente)" : ""}: ${map}`] : []),
  ];
}

function pickupLines() {
  const place = [STORE.address, STORE.city].filter(Boolean).join(", ");
  return ["*Vou retirar na loja.*", ...(place ? [place] : [])];
}

/** Mensagem pronta para compartilhar o produto. */
export function shareMessage(product: Product, url: string) {
  if (isUnavailable(product)) return [`*${product.name}*`, "Consulte a disponibilidade com a loja.", "", `Veja no catálogo da ${STORE.name}: ${url}`].join("\n");
  const lines = [
    `*${product.name}*`,
    product.listPrice ? `De ${money(product.listPrice)}` : null,
    `${hasPriceRange(product) ? "A partir de " : ""}${money(product.cashPrice)} à vista no Pix`,
    `ou ${installmentLabel(product)}`,
    "",
    `Veja no catálogo da ${STORE.name}: ${url}`,
  ];
  return lines.filter((line) => line !== null).join("\n");
}
