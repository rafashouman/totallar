/**
 * Tipos de variação (Tensão, Cor, Litros…) cadastrados pela loja, com as opções de cada um.
 * O produto usa um tipo só e marca as opções que tem, cada uma com preço e estoque próprios; o cliente escolhe a opção antes de pôr no carrinho.
 * Regras do formulário valendo no navegador e no servidor.
 */
import { LIMITS, slugify } from "./product-form";

export type VariationType = { slug: string; name: string; options: string[]; position: number };

/** Modelo gravado na primeira vez que o painel abre. Dá para editar e apagar depois. */
export const DEFAULT_VARIATIONS: Omit<VariationType, "position">[] = [
  { slug: "tensao", name: "Tensão", options: ["110 V", "220 V", "Bivolt"] },
  { slug: "kg", name: "Peso (kg)", options: ["1 kg", "5 kg", "10 kg", "15 kg", "20 kg", "25 kg", "50 kg"] },
  { slug: "litro", name: "Volume (L)", options: ["0,9 L", "1 L", "3,6 L", "5 L", "18 L"] },
  { slug: "mililitro", name: "Volume (ml)", options: ["100 ml", "250 ml", "400 ml", "500 ml", "900 ml"] },
  { slug: "cor", name: "Cor", options: ["Branco", "Preto", "Cinza", "Azul", "Vermelho", "Amarelo", "Verde", "Marrom"] },
];

/**
 * Várias opções de uma vez: "110 V, 220 V; Bivolt". Separa por ";" e por vírgula, menos a vírgula decimal
 * entre dois números ("0,9 L" continua uma opção só).
 */
export function splitOptions(text: string): string[] {
  return text.split(/;|,(?!\d)|(?<!\d),/).map((part) => line(part, LIMITS.optionText)).filter(Boolean);
}

export type VariationInput = { slug: string; name: string; options: string[] };
export type VariationErrors = Partial<Record<keyof VariationInput, string>>;

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export const toVariationInput = (type?: VariationType): VariationInput => ({ slug: type?.slug ?? "", name: type?.name ?? "", options: type?.options ?? [] });

/** Valida contra a lista atual. Na criação o slug vem do nome; na edição não muda. */
export function fromVariationInput(raw: Partial<VariationInput>, list: readonly VariationType[], isNew: boolean): { type: Omit<VariationType, "position"> | null; errors: VariationErrors } {
  const errors: VariationErrors = {};
  const name = line(raw.name, LIMITS.optionText);
  const slug = isNew ? slugify(name).slice(0, 40) : line(raw.slug, 40);
  const seen = new Set<string>();
  const options: string[] = [];
  for (const option of Array.isArray(raw.options) ? raw.options : []) {
    const text = line(option, LIMITS.optionText);
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    options.push(text);
  }

  if (name.length < 1) errors.name = "Informe o nome da variação.";
  else if (isNew && !slug) errors.name = "Use letras ou números no nome.";
  else if (list.some((type) => type.slug !== slug && type.name.toLowerCase() === name.toLowerCase())) errors.name = "Já existe uma variação com esse nome.";
  else if (isNew && list.some((type) => type.slug === slug)) errors.name = "Já existe uma variação com esse nome.";
  if (!isNew && !list.some((type) => type.slug === slug)) errors.slug = "Essa variação não existe mais.";
  if (!options.length) errors.options = "Inclua pelo menos uma opção.";
  else if (options.length > LIMITS.options) errors.options = `No máximo ${LIMITS.options} opções.`;

  if (Object.keys(errors).length) return { type: null, errors };
  return { type: { slug, name, options }, errors };
}
