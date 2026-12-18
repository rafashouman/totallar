/** Páginas criadas pela loja no painel (/<endereço>). O texto usa uma marcação simples, a mesma do WhatsApp para negrito. */
import { IMAGE_PATH, slugify } from "./product-form";

export const PAGE_LIMITS = { title: 60, lead: 260, body: 20_000, slug: 60 } as const;

export type PageLink = { slug: string; title: string };
export type StorePage = PageLink & {
  lead?: string;
  body: string;
  image?: string;
  /** Onde o link aparece. */
  menu: boolean;
  footer: boolean;
  /** Botão "Falar com a loja" no fim da página. */
  whatsapp: boolean;
};
export type AdminPage = StorePage & { active: boolean; position: number };
export type PageInput = {
  slug: string; title: string; lead: string; body: string; image: string;
  menu: boolean; footer: boolean; whatsapp: boolean; active: boolean;
};
export type PageErrors = Partial<Record<keyof PageInput, string>>;

/** Endereços que já são do site: uma página nova neles nunca abriria. Criou rota em src/app, inclua aqui. */
const RESERVED = new Set([
  "api", "cadastro", "carrinho", "categoria", "confirmar-email", "conta", "entrar", "fotos", "images", "locacao", "pagamento-demonstracao",
  "painel", "pedido", "premios", "privacidade", "produto", "recuperar-senha", "redefinir-senha", "servicos", "sobre", "templates",
]);
export const PAGE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");

export const toPageInput = (page?: AdminPage): PageInput => ({
  slug: page?.slug ?? "", title: page?.title ?? "", lead: page?.lead ?? "", body: page?.body ?? "", image: page?.image ?? "",
  menu: page?.menu ?? false, footer: page?.footer ?? true, whatsapp: page?.whatsapp ?? true, active: page?.active ?? false,
});

/** Endereço da página: o digitado ou, em branco, o próprio título. */
export const pageSlug = (input: Pick<PageInput, "slug" | "title">) =>
  slugify(input.slug.trim() || input.title).slice(0, PAGE_LIMITS.slug).replace(/-+$/, "");

export function fromPageInput(raw: Partial<PageInput>, isNew: boolean): { page: Omit<AdminPage, "position"> | null; errors: PageErrors } {
  const errors: PageErrors = {};
  const title = line(raw.title, PAGE_LIMITS.title);
  const slug = isNew ? pageSlug({ slug: typeof raw.slug === "string" ? raw.slug : "", title }) : line(raw.slug, PAGE_LIMITS.slug);
  const lead = line(raw.lead, PAGE_LIMITS.lead);
  const body = typeof raw.body === "string" ? raw.body.replace(/\r\n?/g, "\n").trim() : "";
  const image = line(raw.image, 200);
  if (title.length < 3) errors.title = "Informe o título da página.";
  else if (!PAGE_SLUG.test(slug)) errors.slug = "Use letras e números no endereço.";
  else if (isNew && RESERVED.has(slug)) errors.slug = `O endereço /${slug} já é usado pelo site. Escolha outro.`;
  if (!body) errors.body = "Escreva o texto da página.";
  else if (body.length > PAGE_LIMITS.body) errors.body = `O texto passa de ${PAGE_LIMITS.body.toLocaleString("pt-BR")} letras.`;
  if (image && !IMAGE_PATH.test(image)) errors.image = "Foto inválida. Envie de novo.";
  if (Object.keys(errors).length) return { page: null, errors };
  return {
    page: {
      slug, title, ...(lead ? { lead } : {}), body, ...(image ? { image } : {}),
      menu: raw.menu === true, footer: raw.footer === true, whatsapp: raw.whatsapp === true, active: raw.active === true,
    },
    errors,
  };
}

// ---------- texto da página ----------

export type Inline = { text: string; bold?: true; href?: string };
export type Block = { type: "h2" | "h3" | "p"; lines: Inline[][] } | { type: "ul" | "ol"; items: Inline[][] };

/** *negrito* e [texto](link). Só links http(s) ou internos: qualquer outra coisa fica como texto. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const mark = /\*\*([^*]+)\*\*|\*([^*\s](?:[^*]*[^*\s])?)\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/(?![/\\])[^\s)]*)\)/g;
  let last = 0;
  for (const match of text.matchAll(mark)) {
    if (match.index > last) out.push({ text: text.slice(last, match.index) });
    out.push(match[3] ? { text: match[3], href: match[4] } : { text: match[1] ?? match[2], bold: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** "## título", "### subtítulo", "- item", "1. item"; linha em branco separa parágrafos. */
export function parseBody(body: string): Block[] {
  const blocks: Block[] = [];
  let open = false;
  for (const raw of body.split("\n")) {
    const text = raw.trim();
    if (!text) { open = false; continue; }
    const heading = /^(#{1,3})\s+(.+)$/.exec(text);
    const item = /^(?:([-•*])|\d{1,2}[.)])\s+(.+)$/.exec(text);
    const last = blocks[blocks.length - 1];
    if (heading) {
      blocks.push({ type: heading[1].length === 3 ? "h3" : "h2", lines: [parseInline(heading[2])] });
      open = false;
    } else if (item) {
      const type = item[1] ? "ul" : "ol";
      // Linha em branco entre itens não quebra a lista (nem recomeça a numeração).
      if (last && "items" in last && last.type === type) last.items.push(parseInline(item[2]));
      else blocks.push({ type, items: [parseInline(item[2])] });
      open = false;
    } else if (open && last && "lines" in last) {
      last.lines.push(parseInline(text));
    } else {
      blocks.push({ type: "p", lines: [parseInline(text)] });
      open = true;
    }
  }
  return blocks;
}
