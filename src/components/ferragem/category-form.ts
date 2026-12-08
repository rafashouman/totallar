/**
 * Cadastro de categorias pelo lojista: regras do formulário, valendo no navegador e no servidor.
 * Departamento = categoria sem pai (tem ícone e aparece no menu). Subcategoria = filha de um departamento.
 */
import { MENU_LIMIT, inMenu, type Category, type IconKey } from "./catalog-data";
import { slugify } from "./product-form";

/** Ícones disponíveis para os departamentos, com o nome que aparece no painel. */
export const ICON_LABELS: Record<IconKey, string> = {
  hammer: "Martelo", wrench: "Chave inglesa", ruler: "Régua", drill: "Furadeira", zap: "Raio", plug: "Tomada",
  cable: "Cabo", lightbulb: "Lâmpada", shower: "Chuveiro", droplets: "Gotas", paint: "Lata de tinta", brush: "Pincel",
  spray: "Spray", brick: "Tijolos", shovel: "Pá", construction: "Obra", bolt: "Porca", lock: "Cadeado", key: "Chave",
  sprout: "Planta", scissors: "Tesoura", toolbox: "Caixa de ferramentas", fan: "Ventilador", lamp: "Luminária",
  container: "Caixa", layers: "Camadas",
};
export const ICON_KEYS = Object.keys(ICON_LABELS) as IconKey[];

export const CATEGORY_LIMITS = { name: 40, short: 18 } as const;

export type CategoryInput = { slug: string; name: string; short: string; icon: string; parent: string; menu: boolean };
export type CategoryErrors = Partial<Record<keyof CategoryInput, string>>;

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function toCategoryInput(category?: Category, parent = ""): CategoryInput {
  return {
    slug: category?.slug ?? "",
    name: category?.name ?? "",
    short: category?.short ?? "",
    icon: category?.icon ?? "toolbox",
    parent: category?.parent ?? parent,
    menu: category ? inMenu(category) : true,
  };
}

/**
 * Valida contra a lista atual. `isNew` gera o slug pelo nome; na edição o slug não muda (é o link da página).
 * Devolve a categoria sem `position`: quem grava decide a ordem.
 */
export function fromCategoryInput(raw: Partial<CategoryInput>, list: readonly Category[], isNew: boolean): { category: Omit<Category, "position"> | null; errors: CategoryErrors } {
  const errors: CategoryErrors = {};
  const name = line(raw.name, CATEGORY_LIMITS.name);
  const short = line(raw.short, CATEGORY_LIMITS.short);
  const parent = line(raw.parent, 80);
  const icon = line(raw.icon, 20) as IconKey;
  const slug = isNew ? slugify(name).slice(0, 60) : line(raw.slug, 80);
  const current = isNew ? undefined : list.find((category) => category.slug === slug);

  if (name.length < 2) errors.name = "Informe o nome.";
  else if (isNew && !slug) errors.name = "Use letras ou números no nome.";
  else if (isNew && list.some((category) => category.slug === slug)) errors.name = "Já existe uma categoria com esse nome.";
  if (!isNew && !current) errors.slug = "Essa categoria não existe mais.";
  if (parent) {
    const top = list.find((category) => category.slug === parent);
    if (!top || top.parent) errors.parent = "Escolha um departamento.";
    else if (parent === slug) errors.parent = "A categoria não pode ficar dentro dela mesma.";
    else if (list.some((category) => category.parent === slug)) errors.parent = "Este departamento tem subcategorias: ele não pode virar subcategoria.";
  }
  if (!parent && !ICON_KEYS.includes(icon)) errors.icon = "Escolha um ícone.";
  const menu = raw.menu !== false;
  if (!parent && menu && list.filter((category) => !category.parent && category.slug !== slug && inMenu(category)).length >= MENU_LIMIT) {
    errors.menu = `O menu já tem ${MENU_LIMIT} departamentos. Tire um do menu antes de incluir este.`;
  }

  if (Object.keys(errors).length) return { category: null, errors };
  // Subcategoria herda o ícone do departamento: guarda o dele para a lista nunca ficar sem ícone.
  const inherited = parent ? list.find((category) => category.slug === parent)!.icon : icon;
  return {
    category: { slug, name, ...(short && !parent ? { short } : {}), icon: inherited, ...(parent ? { parent } : {}), menu },
    errors,
  };
}
