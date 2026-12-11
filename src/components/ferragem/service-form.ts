/**
 * Serviços da loja (instalação de chuveiro, instalação hidráulica…): regras do formulário, valendo no navegador e no servidor.
 * O preço é um só por serviço (à vista e no cartão).
 */
import type { Service } from "./catalog-data";
import { moneyInput, parseMoney, slugify } from "./product-form";

export const SERVICE_LIMITS = { name: 60, summary: 200 } as const;

/** Serviço como o painel vê: com situação (ativo aparece na loja) e ordem na lista. */
export type AdminService = Service & { active: boolean; position: number };

export type ServiceInput = { slug: string; name: string; price: string; summary: string; active: boolean };
export type ServiceErrors = Partial<Record<keyof ServiceInput, string>>;

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export const toServiceInput = (service?: AdminService): ServiceInput => ({
  slug: service?.slug ?? "",
  name: service?.name ?? "",
  price: moneyInput(service?.price),
  summary: service?.summary ?? "",
  active: service?.active ?? true,
});

/** Valida contra a lista atual. Na criação o slug vem do nome; na edição não muda (os produtos guardam o slug). */
export function fromServiceInput(raw: Partial<ServiceInput>, list: readonly AdminService[], isNew: boolean): { service: Omit<AdminService, "position"> | null; errors: ServiceErrors } {
  const errors: ServiceErrors = {};
  const name = line(raw.name, SERVICE_LIMITS.name);
  const slug = isNew ? slugify(name).slice(0, 60) : line(raw.slug, 60);
  const summary = line(raw.summary, SERVICE_LIMITS.summary);
  const price = parseMoney(raw.price ?? "");

  if (name.length < 3) errors.name = "Informe o nome do serviço.";
  else if (isNew && !slug) errors.name = "Use letras ou números no nome.";
  else if (list.some((item) => item.slug !== slug && item.name.toLowerCase() === name.toLowerCase())) errors.name = "Já existe um serviço com esse nome.";
  else if (isNew && list.some((item) => item.slug === slug)) errors.name = "Já existe um serviço com esse nome.";
  if (!isNew && !list.some((item) => item.slug === slug)) errors.slug = "Esse serviço não existe mais.";
  if (price === null || price === "erro") errors.price = "Informe o preço do serviço, como 80,00.";

  if (Object.keys(errors).length) return { service: null, errors };
  return { service: { slug, name, price: price as number, ...(summary ? { summary } : {}), active: raw.active !== false }, errors };
}
