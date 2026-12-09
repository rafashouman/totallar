/**
 * Sugestões de produtos.
 *
 * "Compre junto" vem do campo `together` do cadastro de cada produto (escolhido no painel, na ordem de importância).
 * Os títulos da página não afirmam o que outros clientes viram ou compraram: a lista é escolhida pela loja.
 * Só aparecem produtos ativos e disponíveis no catálogo atual.
 */
import { isIn, isUnavailable, type Category, type Product } from "./catalog-data";

const LIMIT = 4;

/** Produtos ativos e com estoque, na ordem dos slugs pedidos. */
function found(slugs: readonly string[], catalog: readonly Product[]) {
  const bySlug = new Map(catalog.map((product) => [product.slug, product]));
  return slugs.flatMap((slug) => {
    const product = bySlug.get(slug);
    return product && !isUnavailable(product) ? [product] : [];
  });
}

/** "Compre junto" de quem está vendo `product`. */
export function goesWith(product: Pick<Product, "slug" | "together">, catalog: readonly Product[]) {
  return found((product.together ?? []).filter((slug) => slug !== product.slug), catalog).slice(0, LIMIT);
}

/** Outros da mesma categoria principal, a partir do seguinte na lista, sem repetir o que já está em `skip`. */
export function similarTo(product: Product, catalog: readonly Product[], categories: readonly Category[], skip: readonly Product[] = []) {
  const same = catalog.filter((item) => item.slug === product.slug || (isIn(item, product.category, categories) && !isUnavailable(item)));
  const start = same.findIndex((item) => item.slug === product.slug);
  const skipped = new Set(skip.map((item) => item.slug));
  return [...same.slice(start + 1), ...same.slice(0, Math.max(0, start))].filter((item) => item.slug !== product.slug && !skipped.has(item.slug)).slice(0, LIMIT);
}

/**
 * Complementos do carrinho inteiro, pelo "compre junto" de cada item:
 * o que é sugerido por mais itens (e vem antes em cada lista) aparece primeiro.
 */
export function forCart(slugs: readonly string[], catalog: readonly Product[]) {
  const bySlug = new Map(catalog.map((product) => [product.slug, product]));
  const inCart = new Set(slugs);
  const score = new Map<string, number>();
  for (const slug of inCart) {
    (bySlug.get(slug)?.together ?? []).forEach((other, index) => {
      if (!inCart.has(other)) score.set(other, (score.get(other) ?? 0) + 10 - index);
    });
  }
  return found([...score].sort((a, b) => b[1] - a[1]).map(([slug]) => slug), catalog).slice(0, LIMIT);
}
