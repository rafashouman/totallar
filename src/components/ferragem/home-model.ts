/**
 * Textos do topo da home: os três banners de texto, os números, o aviso de entrega e a faixa rolante.
 * Vêm de Painel > Banners > Banners de texto. Regras valendo no navegador e no servidor.
 */
import { STORE } from "./catalog-data";

export const HOME_LIMITS = {
  kicker: 60, titleLines: 4, titleLine: 40, lead: 260, cta: 32, contact: 32,
  stats: 3, statLabel: 18, statValue: 10, noticeTitle: 80, noticeText: 100, ticker: 8, tickerLine: 40,
} as const;

/** Escrito em qualquer texto do banner, vira o total de produtos da loja. */
export const PRODUCTS_TOKEN = "{produtos}";

/** Um número do banner. Sem `value`, vale o automático da posição: produtos, categorias e parcelas. */
export type HomeStat = { label: string; value: string };

/** Banner de serviços ou de locação. O texto é só do banner: a página tem o dela, em Painel > Páginas. */
export type TextBanner = { show: boolean; kicker: string; title: string[]; lead: string; cta: string };

/** Os três banners de texto, na ordem inicial. */
export const TEXT_BANNERS = ["catalog", "services", "rentals"] as const;
export type TextBannerKey = (typeof TEXT_BANNERS)[number];

export type HomeTexts = {
  /** Ordem em que os banners passam: sempre os três, cada um uma vez. */
  order: TextBannerKey[];
  /** Mostra o banner do catálogo. Os outros dois têm o próprio `show`. */
  showCatalog: boolean;
  /** Linha pequena acima do título. Vazia, some. */
  kicker: string;
  /** Frases do título, uma por linha: a 2ª fica em laranja e as seguintes em contorno. */
  title: string[];
  lead: string;
  /** Botão que desce até os produtos. */
  cta: string;
  /** Botão do WhatsApp. Vazio, some. */
  contact: string;
  /** Sempre `HOME_LIMITS.stats` posições; a que está sem nome não aparece. */
  stats: HomeStat[];
  services: TextBanner;
  rentals: TextBanner;
  notice: { show: boolean; title: string; text: string };
  /** Frases da faixa laranja rolante, antes dos nomes dos departamentos. */
  ticker: string[];
};

export const DEFAULT_HOME_TEXTS: HomeTexts = {
  order: [...TEXT_BANNERS],
  showCatalog: true,
  kicker: `Catálogo ${STORE.name} · ${PRODUCTS_TOKEN} produtos`,
  title: ["Tudo pra", "obra", "e pra casa."],
  lead: "Ferramentas, material elétrico e hidráulico, tintas e construção. Veja o preço à vista e parcelado e mande o produto para a loja ou para quem vai comprar com você.",
  cta: "Ver produtos",
  contact: "Falar com a loja",
  stats: [{ label: "Produtos", value: "" }, { label: "Categorias", value: "" }, { label: "No cartão", value: "" }],
  services: {
    show: true,
    kicker: "Serviços com parceiros",
    title: ["Você escolhe.", "A gente entrega.", "Nossos parceiros instalam."],
    lead: "Conte com nossos parceiros de confiança para instalar seus produtos. Mais comodidade e menos preocupação para você e sua família.",
    cta: "Conheça nossos serviços",
  },
  rentals: {
    show: true,
    kicker: "Locação de ferramentas",
    title: ["Precisou de uma ferramenta?", "Não precisa comprar.", "Alugue na Total Lar."],
    lead: "Diversas ferramentas à sua disposição para realizar seus projetos com praticidade, economia e eficiência.",
    cta: "Ver ferramentas",
  },
  notice: { show: true, title: "Entrega rápida no Total Ville em horário comercial", text: "Total Ville, Santa Maria e Conviver" },
  ticker: ["À vista no Pix", `Até ${STORE.maxInstallments}x no cartão`, "Pedido pronto no WhatsApp"],
};

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");
const lines = (value: unknown, max: number, size: number) =>
  (Array.isArray(value) ? value : typeof value === "string" ? value.split("\n") : []).map((item) => line(item, size)).filter(Boolean).slice(0, max);

function parseTextBanner(value: unknown, initial: TextBanner): TextBanner {
  if (!value || typeof value !== "object") return initial;
  const raw = value as Partial<Record<keyof TextBanner, unknown>>;
  const L = HOME_LIMITS;
  const title = lines(raw.title, L.titleLines, L.titleLine);
  return {
    show: raw.show !== false,
    kicker: typeof raw.kicker === "string" ? line(raw.kicker, L.kicker) : initial.kicker,
    title: title.length ? title : initial.title,
    lead: line(raw.lead, L.lead),
    cta: line(raw.cta, L.cta) || initial.cta,
  };
}

/** Limpa o que veio do navegador ou do banco. Sem nada gravado, vale o texto inicial. */
export function parseHomeTexts(value: unknown): HomeTexts {
  if (!value || typeof value !== "object") return DEFAULT_HOME_TEXTS;
  const raw = value as Partial<Record<keyof HomeTexts, unknown>>;
  const L = HOME_LIMITS;
  const title = lines(raw.title, L.titleLines, L.titleLine);
  const stats = (Array.isArray(raw.stats) ? raw.stats : []) as (Partial<HomeStat> | null)[];
  const order = (Array.isArray(raw.order) ? raw.order : []).filter((key): key is TextBannerKey => TEXT_BANNERS.includes(key as TextBannerKey));
  const notice = (raw.notice && typeof raw.notice === "object" ? raw.notice : {}) as Partial<HomeTexts["notice"]>;
  return {
    // Repetido sai; o que faltar entra no fim.
    order: [...new Set([...order, ...TEXT_BANNERS])],
    showCatalog: raw.showCatalog !== false,
    kicker: line(raw.kicker, L.kicker),
    title: title.length ? title : DEFAULT_HOME_TEXTS.title,
    lead: line(raw.lead, L.lead),
    cta: line(raw.cta, L.cta) || DEFAULT_HOME_TEXTS.cta,
    contact: line(raw.contact, L.contact),
    stats: Array.from({ length: L.stats }, (_, index) => ({ label: line(stats[index]?.label, L.statLabel), value: line(stats[index]?.value, L.statValue) })),
    services: parseTextBanner(raw.services, DEFAULT_HOME_TEXTS.services),
    rentals: parseTextBanner(raw.rentals, DEFAULT_HOME_TEXTS.rentals),
    notice: { show: notice.show !== false, title: line(notice.title, L.noticeTitle), text: line(notice.text, L.noticeText) },
    ticker: lines(raw.ticker, L.ticker, L.tickerLine),
  };
}

/** Troca `{produtos}` pelo total de produtos. */
export const fillProducts = (text: string, total: number) => text.replaceAll(PRODUCTS_TOKEN, String(total));
