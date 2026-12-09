"use client";

import { useDeferredValue, useId, useState } from "react";
import { directPlaces, discountPercent, isUnavailable, type Category, type Product } from "./catalog-data";
import { ProductCard } from "./ProductCard";
import { setSearch, setSubFilter, useSearch, useSubFilter } from "./search-store";
import s from "./ferragem.module.css";

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Quantos cards aparecem por vez: catálogo grande não trava o celular. */
const PAGE = 48;

type Sort = "relevancia" | "menor-preco" | "maior-desconto";

/**
 * Filtro de ofertas e ordenação sobre a lista recebida (todas ou uma categoria).
 * Com `searchable`, aplica também a busca do topo (página inicial).
 */
export function CatalogBrowser({ products, scopeLabel, searchable = false, subcategories = [] }: {
  products: Product[];
  scopeLabel: string;
  searchable?: boolean;
  /** Subcategorias do departamento: viram botões de filtro acima da lista. */
  subcategories?: readonly Category[];
}) {
  const search = useSearch();
  const chosen = useSubFilter();
  const sub = subcategories.find((item) => item.slug === chosen);
  const query = searchable ? search : "";
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [sort, setSort] = useState<Sort>("relevancia");
  const [limit, setLimit] = useState(PAGE);
  const deferred = useDeferredValue(query);
  const ids = useId();

  const terms = normalize(deferred).split(/\s+/).filter(Boolean);
  const list = products
    .filter((product) => {
      if (sub && !directPlaces(product).includes(sub.slug)) return false;
      if (onlyDeals && (discountPercent(product) === 0 || isUnavailable(product))) return false;
      const haystack = normalize(`${product.name} ${product.brand} ${product.sku} ${product.summary}`);
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => {
      // Indisponível não tem preço na tela: vai para o fim quando a ordem é por preço ou desconto.
      if (sort !== "relevancia" && isUnavailable(a) !== isUnavailable(b)) return isUnavailable(a) ? 1 : -1;
      if (sort === "menor-preco") return a.cashPrice - b.cashPrice;
      if (sort === "maior-desconto") return discountPercent(b) - discountPercent(a);
      return 0;
    });

  return (
    <div className={s.browser}>
      {subcategories.length > 0 && (
        <div className={s.subFilters} role="group" aria-label="Subcategorias">
          <button type="button" aria-pressed={!sub} onClick={() => { setSubFilter(""); setLimit(PAGE); }}>Todas</button>
          {subcategories.map((item) => (
            <button key={item.slug} type="button" aria-pressed={sub?.slug === item.slug} onClick={() => { setSubFilter(item.slug); setLimit(PAGE); }}>
              {item.name}
            </button>
          ))}
        </div>
      )}
      <div className={s.tools} role="search">
        <label className={s.toggle}>
          <input type="checkbox" checked={onlyDeals} onChange={(event) => setOnlyDeals(event.target.checked)} />
          <span>Só ofertas</span>
        </label>
        <div className={s.sort}>
          <label htmlFor={`${ids}-ordem`}>Ordenar</label>
          <select id={`${ids}-ordem`} value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
            <option value="relevancia">Destaques</option>
            <option value="menor-preco">Menor preço</option>
            <option value="maior-desconto">Maior desconto</option>
          </select>
        </div>
      </div>

      <p className={s.count} aria-live="polite">
        {list.length === 1 ? "1 produto" : `${list.length} produtos`}
        {deferred.trim() ? <> para “{deferred.trim()}” <button type="button" className={s.linkButton} onClick={() => setSearch("")}>limpar busca</button></> : <> em {sub ? sub.name.toLowerCase() : scopeLabel}</>}
      </p>

      {list.length ? (
        <ul className={s.grid}>
          {list.slice(0, limit).map((product, index) => (
            <li key={product.slug} data-reveal style={{ "--i": index % 4 } as React.CSSProperties}><ProductCard product={product} /></li>
          ))}
        </ul>
      ) : (
        <div className={s.empty}>
          <p>{deferred.trim() ? `Nenhum produto encontrado para “${deferred.trim()}”.` : "Nenhuma oferta nesta seção agora."}</p>
          <p>Confira a grafia ou pergunte para a loja: muita coisa ainda não está no catálogo.</p>
        </div>
      )}
      {list.length > limit && (
        <p className={s.more}>
          <button type="button" className={s.primary} onClick={() => setLimit(limit + PAGE)}>Mostrar mais {Math.min(PAGE, list.length - limit)} produtos</button>
        </p>
      )}
    </div>
  );
}
