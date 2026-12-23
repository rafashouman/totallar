/**
 * Página de serviços (/servicos). O texto do topo vem de Painel > Páginas > Página de serviços (o do banner da home fica em home-model.ts);
 * os serviços mostrados são os ativos de Painel > Serviços > Serviços. Regras valendo no navegador e no servidor.
 */

export const SERVICE_ICON_KEYS = [
  "shower", "toilet", "faucet", "droplets", "bath", "wrench", "zap", "plug", "lightbulb", "lamp",
  "fan", "tv", "curtain", "paint", "drill", "hammer", "lock", "house", "sparkles",
] as const;
export type ServiceIconKey = (typeof SERVICE_ICON_KEYS)[number];

export const SERVICE_ICON_LABELS: Record<ServiceIconKey, string> = {
  shower: "Chuveiro", toilet: "Vaso / caixa acoplada", faucet: "Torneira", droplets: "Água / vazamento", bath: "Banheira / banheiro",
  wrench: "Chave inglesa", zap: "Elétrica", plug: "Tomada", lightbulb: "Lâmpada", lamp: "Luminária", fan: "Ventilador", tv: "Televisão", curtain: "Cortina / persiana",
  paint: "Pintura", drill: "Furadeira", hammer: "Martelo", lock: "Fechadura", house: "Casa", sparkles: "Acabamento",
};

export const isServiceIcon = (value: unknown): value is ServiceIconKey => SERVICE_ICON_KEYS.includes(value as ServiceIconKey);

export const SERVICES_PAGE_LIMITS = { kicker: 60, titleLines: 4, titleLine: 40, lead: 260 } as const;

export type ServicesPage = {
  /** Linha pequena acima do título. Vazia, some. */
  kicker: string;
  /** Frases do título, uma por linha: a 2ª fica em laranja e as seguintes em contorno. */
  title: string[];
  lead: string;
};

/** Serviço como /servicos e a página dele mostram (só os ativos, na ordem do painel). */
export type PageService = {
  slug: string; name: string; price: number; summary?: string; icon: ServiceIconKey; includes: string[];
  /** Vantagem em destaque, como "Economia de até R$ 120,00". */
  highlight?: string;
  conditions?: string;
};

export const DEFAULT_SERVICES_PAGE: ServicesPage = {
  kicker: "Serviços com parceiros",
  title: ["Você escolhe.", "A gente entrega.", "Nossos parceiros instalam."],
  lead: "Conte com nossos parceiros de confiança para instalar seus produtos. Mais comodidade e menos preocupação para você e sua família.",
};

/** Modelos para começar um serviço novo no painel: só falta o preço. */
export const SERVICE_MODELS: readonly { name: string; icon: ServiceIconKey; summary: string; includes: string[] }[] = [
  {
    name: "Troca de chuveiro elétrico",
    icon: "shower",
    summary: "Tiramos o chuveiro antigo e instalamos o novo no ponto que você já tem, com tudo vedado e testado.",
    includes: ["Retirada do chuveiro antigo", "Instalação e vedação do novo", "Teste de funcionamento"],
  },
  {
    name: "Troca de mecanismo de caixa acoplada",
    icon: "toilet",
    summary: "Descarga que não para ou caixa vazando? Trocamos o mecanismo de entrada e saída da sua caixa acoplada.",
    includes: ["Troca do mecanismo de entrada e saída", "Regulagem do nível da água", "Teste de descarga e vedação"],
  },
  {
    name: "Troca de torneira",
    icon: "faucet",
    summary: "Torneira pingando ou gasta? Trocamos a da pia, do tanque ou do lavatório, com vedação nova nas conexões.",
    includes: ["Retirada da torneira antiga", "Instalação com vedação nova", "Teste de vazamento"],
  },
];

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");

export const serviceAnchor = (slug: string) => `servico-${slug}`;
export const servicePath = (slug: string) => `/servicos/${slug}`;

/** Limpa o que veio do navegador ou do banco. Sem nada gravado, vale o texto inicial. */
export function parseServicesPage(value: unknown): ServicesPage {
  if (!value || typeof value !== "object") return DEFAULT_SERVICES_PAGE;
  const raw = value as Partial<Record<keyof ServicesPage, unknown>>;
  const L = SERVICES_PAGE_LIMITS;
  const title = (Array.isArray(raw.title) ? raw.title : typeof raw.title === "string" ? raw.title.split("\n") : [])
    .map((item) => line(item, L.titleLine))
    .filter(Boolean)
    .slice(0, L.titleLines);
  return {
    // Texto gravado antes de este campo existir: vale o inicial.
    kicker: typeof raw.kicker === "string" ? line(raw.kicker, L.kicker) : DEFAULT_SERVICES_PAGE.kicker,
    title: title.length ? title : DEFAULT_SERVICES_PAGE.title,
    lead: line(raw.lead, L.lead),
  };
}
