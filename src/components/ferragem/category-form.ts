/**
 * Cadastro de categorias pelo lojista: regras do formulário, valendo no navegador e no servidor.
 * Departamento = categoria sem pai (tem ícone e aparece no menu). Subcategoria = filha de um departamento.
 */
import { inMenu, type Category, type IconKey } from "./catalog-data";
import { nameKey } from "./product-form";

/** Ícones disponíveis para os departamentos, com o nome que aparece no painel. */
export const ICON_LABELS: Record<IconKey, string> = {
  hammer: "Martelo", wrench: "Chave inglesa", ruler: "Régua", drill: "Furadeira", zap: "Raio", plug: "Tomada",
  cable: "Cabo", lightbulb: "Lâmpada", shower: "Chuveiro", droplets: "Gotas", paint: "Lata de tinta", brush: "Pincel",
  spray: "Spray", brick: "Tijolos", shovel: "Pá", construction: "Obra", bolt: "Porca", lock: "Cadeado", key: "Chave",
  sprout: "Planta", scissors: "Tesoura", toolbox: "Caixa de ferramentas", fan: "Ventilador", lamp: "Luminária",
  container: "Caixa", layers: "Camadas",
};
export const ICON_KEYS = Object.keys(ICON_LABELS) as IconKey[];

export type CategoryInput = { slug: string; name: string; short: string; icon: string; parent: string; menu: boolean; /** Ícone enviado (/fotos/….webp) ou vazio. */ iconImage: string };

/** Ícone enviado pelo painel: fica no banco, como as fotos dos produtos. */
export const ICON_IMAGE = /^\/fotos\/[a-f0-9]{24}\.webp$/;
export type CategoryErrors = Partial<Record<keyof CategoryInput, string>>;

const line = (value: unknown, max = Infinity) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function toCategoryInput(category?: Category, parent = ""): CategoryInput {
  return {
    slug: category?.slug ?? "",
    name: category?.name ?? "",
    short: category?.short ?? "",
    icon: category?.icon ?? "toolbox",
    parent: category?.parent ?? parent,
    menu: category ? inMenu(category) : true,
    iconImage: category?.iconImage ?? "",
  };
}

const SLUG_MAX = 60;

/** Link da página. O nome não tem limite, o link tem: dois nomes longos com o mesmo começo ganham -2, -3… */
function newSlug(name: string, list: readonly Category[]) {
  const full = nameKey(name);
  const base = full.slice(0, SLUG_MAX).replace(/-+$/, "");
  if (full.length <= SLUG_MAX) return base;
  let slug = base;
  for (let n = 2; list.some((category) => category.slug === slug); n++) slug = `${base}-${n}`;
  return slug;
}

/**
 * Valida contra a lista atual. `isNew` gera o slug pelo nome; na edição o slug não muda (é o link da página).
 * Devolve a categoria sem `position`: quem grava decide a ordem.
 */
export function fromCategoryInput(raw: Partial<CategoryInput>, list: readonly Category[], isNew: boolean): { category: Omit<Category, "position"> | null; errors: CategoryErrors } {
  const errors: CategoryErrors = {};
  const name = line(raw.name);
  const short = line(raw.short);
  const parent = line(raw.parent, 80);
  const icon = line(raw.icon, 20) as IconKey;
  const slug = isNew ? newSlug(name, list) : line(raw.slug, 80);
  const current = isNew ? undefined : list.find((category) => category.slug === slug);

  if (name.length < 2) errors.name = "Informe o nome.";
  else if (isNew && !slug) errors.name = "Use letras ou números no nome.";
  else if (isNew && list.some((category) => category.slug === slug || (nameKey(name).length > SLUG_MAX && nameKey(category.name) === nameKey(name)))) errors.name = "Já existe uma categoria com esse nome.";
  if (!isNew && !current) errors.slug = "Essa categoria não existe mais.";
  if (parent) {
    const top = list.find((category) => category.slug === parent);
    if (!top || top.parent) errors.parent = "Escolha um departamento.";
    else if (parent === slug) errors.parent = "A categoria não pode ficar dentro dela mesma.";
    else if (list.some((category) => category.parent === slug)) errors.parent = "Este departamento tem subcategorias: ele não pode virar subcategoria.";
  }
  if (!parent && !ICON_KEYS.includes(icon)) errors.icon = "Escolha um ícone.";
  const iconImage = parent ? "" : line(raw.iconImage, 60);
  if (iconImage && !ICON_IMAGE.test(iconImage)) errors.iconImage = "Envie o ícone de novo.";
  const menu = raw.menu !== false;

  if (Object.keys(errors).length) return { category: null, errors };
  // Subcategoria herda o ícone do departamento: guarda o dele para a lista nunca ficar sem ícone.
  const inherited = parent ? list.find((category) => category.slug === parent)!.icon : icon;
  return {
    category: { slug, name, ...(short && !parent ? { short } : {}), icon: inherited, ...(parent ? { parent } : {}), menu, ...(iconImage ? { iconImage } : {}) },
    errors,
  };
}
