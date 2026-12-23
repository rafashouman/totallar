/** Locação de ferramentas: a página /locacao e o cadastro no painel. Regras valendo no navegador e no servidor. */
import { IMAGE_PATH, moneyInput, parseMoney, slugify } from "./product-form";

export const RENTAL_LIMITS = { name: 60, summary: 300, uses: 8, use: 90 } as const;

export type Rental = {
  slug: string;
  name: string;
  /** Valor da diária, em centavos. */
  price: number;
  summary?: string;
  /** "Uso indicado": um uso por item. */
  uses?: string[];
  image?: string;
};
export type AdminRental = Rental & { active: boolean; position: number };
export type RentalInput = { slug: string; name: string; price: string; summary: string; uses: string; image: string; active: boolean };
export type RentalErrors = Partial<Record<keyof RentalInput, string>>;

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");
/** Texto colado com marcadores ("- item", "• item") vira lista limpa. */
const list = (value: unknown, max: number, size: number) =>
  (Array.isArray(value) ? value : typeof value === "string" ? value.split("\n") : [])
    .map((item) => line(typeof item === "string" ? item.replace(/^\s*[-•*]\s+/, "") : "", size))
    .filter(Boolean)
    .slice(0, max);

export const toRentalInput = (rental?: AdminRental): RentalInput => ({
  slug: rental?.slug ?? "", name: rental?.name ?? "", price: moneyInput(rental?.price), summary: rental?.summary ?? "",
  uses: (rental?.uses ?? []).join("\n"), image: rental?.image ?? "", active: rental?.active ?? true,
});

export function fromRentalInput(raw: Partial<RentalInput>, isNew: boolean): { rental: Omit<AdminRental, "position"> | null; errors: RentalErrors } {
  const errors: RentalErrors = {};
  const name = line(raw.name, RENTAL_LIMITS.name);
  const slug = isNew ? slugify(name).slice(0, 60) : line(raw.slug, 60);
  const summary = line(raw.summary, RENTAL_LIMITS.summary);
  const uses = list(raw.uses, RENTAL_LIMITS.uses, RENTAL_LIMITS.use);
  const image = line(raw.image, 200);
  const price = parseMoney(typeof raw.price === "string" ? raw.price : "");
  if (name.length < 3 || !slug) errors.name = "Informe o nome da ferramenta.";
  if (price === null || price === "erro") errors.price = "Informe o valor da diária, como 30,00.";
  if (image && !IMAGE_PATH.test(image)) errors.image = "Foto inválida. Envie de novo.";
  if (Object.keys(errors).length) return { rental: null, errors };
  return {
    rental: {
      slug, name, price: price as number, ...(summary ? { summary } : {}), ...(uses.length ? { uses } : {}), ...(image ? { image } : {}),
      active: raw.active !== false,
    },
    errors,
  };
}

export const RENTAL_PAGE_LIMITS = { kicker: 60, titleLines: 4, titleLine: 40, lead: 260, cta: 32, info: 20, infoLine: 260 } as const;

export type RentalPage = {
  /** Linha pequena acima do título. Vazia, some. */
  kicker: string;
  /** Frases do título, uma por linha: a 2ª fica em laranja e as seguintes em contorno. */
  title: string[];
  lead: string;
  cta: string;
  /** "Informações importantes sobre a locação", um item por linha. */
  info: string[];
};

export const DEFAULT_RENTAL_PAGE: RentalPage = {
  kicker: "Locação de ferramentas",
  title: ["Precisou de uma ferramenta?", "Não precisa comprar.", "Alugue na Total Lar."],
  lead: "Diversas ferramentas à sua disposição para realizar seus projetos com praticidade, economia e eficiência.",
  cta: "Ver ferramentas",
  info: [
    "Os valores anunciados correspondem a uma diária de locação.",
    "A locação está sujeita à disponibilidade do equipamento.",
    "Consulte as condições para locação por períodos maiores.",
    "Confirme a voltagem do equipamento antes da contratação.",
    "Consulte quais acessórios acompanham a ferramenta.",
    "Consulte as condições de fornecimento de materiais de consumo, como brocas, discos, lixas, lâminas e eletrodos.",
    "Utilize os equipamentos conforme as orientações do fabricante e com os equipamentos de proteção individual adequados.",
    "Consulte nossa equipe sobre as condições de contratação, retirada e devolução.",
  ],
};

/** Limpa o que veio do navegador ou do banco. Sem nada gravado, vale o texto inicial. */
export function parseRentalPage(value: unknown): RentalPage {
  if (!value || typeof value !== "object") return DEFAULT_RENTAL_PAGE;
  const raw = value as Partial<Record<keyof RentalPage, unknown>>;
  const L = RENTAL_PAGE_LIMITS;
  const title = list(raw.title, L.titleLines, L.titleLine);
  return {
    // Texto gravado antes de este campo existir: vale o inicial.
    kicker: typeof raw.kicker === "string" ? line(raw.kicker, L.kicker) : DEFAULT_RENTAL_PAGE.kicker,
    title: title.length ? title : DEFAULT_RENTAL_PAGE.title,
    lead: line(raw.lead, L.lead),
    cta: line(raw.cta, L.cta) || DEFAULT_RENTAL_PAGE.cta,
    info: list(raw.info, L.info, L.infoLine),
  };
}
