"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import g from "@/components/gestao/gestao.module.css";
import { departments, subcategoriesOf, type Category, type Variation } from "./catalog-data";
import { normalize } from "./panel-utils";
import { LIMITS, type AdminProduct } from "./product-form";
import type { VariationType } from "./variation-form";

/** Outras categorias do produto: departamentos e subcategorias, fora a principal (que vale para o Google e os relatórios). */
export function MoreCategoriesPicker({ categories, category, subcategory, value, onChange, error }: {
  categories: readonly Category[];
  category: string;
  subcategory: string;
  value: readonly string[];
  onChange: (value: string[]) => void;
  error?: React.ReactNode;
}) {
  const primary = new Set([category, subcategory].filter(Boolean));
  const toggle = (slug: string) => onChange(value.includes(slug) ? value.filter((item) => item !== slug) : [...value, slug]);
  const chip = (item: Category) => {
    const main = primary.has(item.slug);
    return (
      <button key={item.slug} type="button" className={g.chipToggle} aria-pressed={main || value.includes(item.slug)} disabled={main} onClick={() => toggle(item.slug)} title={main ? "Categoria principal" : undefined}>
        {item.name}{main ? " (principal)" : ""}
      </button>
    );
  };
  return (
    <fieldset className={g.picker}>
      <legend>Outras categorias (opcional)</legend>
      <small>O produto aparece também nestas categorias. A principal (departamento e subcategoria acima) é a usada no link de navegação e no Google.</small>
      {departments(categories).map((top) => (
        <div key={top.slug} className={g.chips}>
          {chip(top)}
          {subcategoriesOf(categories, top.slug).map(chip)}
        </div>
      ))}
      {value.length > 0 && <small>{value.length} {value.length === 1 ? "categoria a mais" : "categorias a mais"} (até {LIMITS.moreCategories}).</small>}
      {error}
    </fieldset>
  );
}

/** "Compre junto": busca e escolhe outros produtos, na ordem em que aparecem na página. */
export function TogetherPicker({ products, self, value, onChange, error }: {
  products: readonly AdminProduct[];
  self: string;
  value: readonly string[];
  onChange: (value: string[]) => void;
  error?: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const id = useId();
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const results = terms.length
    ? products.filter((product) => product.slug !== self && !value.includes(product.slug) && terms.every((term) => normalize(`${product.name} ${product.sku} ${product.brand}`).includes(term))).slice(0, 8)
    : [];
  const full = value.length >= LIMITS.together;
  return (
    <fieldset className={g.picker}>
      <legend>Compre junto (opcional)</legend>
      <small>Produtos sugeridos na página deste produto e no carrinho de quem levar ele. Produto indisponível ou fora da loja não aparece para o cliente.</small>
      <ol className={g.chips} aria-label="Produtos escolhidos">
        {value.map((slug, index) => {
          const product = bySlug.get(slug);
          return (
            <li key={slug} className={g.chip} data-off={product?.active === false ? "" : undefined}>
              {index + 1}. {product ? product.name : "Produto apagado"}{product?.active === false ? " (fora da loja)" : ""}
              <button type="button" aria-label={`Tirar ${product?.name ?? "produto"}`} title="Tirar" onClick={() => onChange(value.filter((item) => item !== slug))}><X size={14} aria-hidden="true" /></button>
            </li>
          );
        })}
        {value.length === 0 && <li><small>Nenhum produto escolhido.</small></li>}
      </ol>
      <label htmlFor={`${id}-busca`} className={g.srOnly}>Buscar produto para sugerir</label>
      <input id={`${id}-busca`} type="search" value={query} disabled={full} onChange={(e) => setQuery(e.target.value)} placeholder={full ? `Limite de ${LIMITS.together} produtos` : "Buscar por nome, código ou marca"} autoComplete="off" />
      {results.length > 0 && (
        <ul className={g.pickResults}>
          {results.map((product) => (
            <li key={product.slug}>
              <button type="button" onClick={() => { onChange([...value, product.slug]); setQuery(""); }}>
                + {product.name}<small>{product.sku}{product.active ? "" : " · fora da loja"}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {terms.length > 0 && results.length === 0 && <small>Nenhum produto com essa busca.</small>}
      {error}
    </fieldset>
  );
}

/**
 * Variações do produto: marca os tipos cadastrados na aba Variações e as opções que este produto tem.
 * Uma variação que saiu do cadastro continua aparecendo aqui até ser desmarcada.
 */
export function VariationsPicker({ types, value, onChange, onManage, error }: {
  types: readonly VariationType[];
  value: readonly Variation[];
  onChange: (value: Variation[]) => void;
  onManage: () => void;
  error?: React.ReactNode;
}) {
  const used = new Map(value.map((variation) => [variation.name, variation.options]));
  const rows = [
    ...types.map((type) => ({ name: type.name, options: [...type.options, ...(used.get(type.name) ?? []).filter((option) => !type.options.includes(option))] })),
    ...value.filter((variation) => !types.some((type) => type.name === variation.name)),
  ];
  // Mantém a ordem da aba Variações e, dentro de cada uma, a ordem das opções de lá.
  const emit = (next: Map<string, string[]>) =>
    onChange(rows.flatMap((row) => (next.has(row.name) ? [{ name: row.name, options: row.options.filter((option) => next.get(row.name)!.includes(option)) }] : [])));
  const toggleType = (name: string) => {
    const next = new Map(used);
    if (next.has(name)) next.delete(name); else next.set(name, []);
    emit(next);
  };
  const toggleOption = (name: string, option: string) => {
    const next = new Map(used);
    const options = next.get(name) ?? [];
    next.set(name, options.includes(option) ? options.filter((item) => item !== option) : [...options, option]);
    emit(next);
  };
  return (
    <fieldset className={g.picker}>
      <legend>Variações (opcional)</legend>
      <small>
        O cliente escolhe uma opção de cada variação marcada antes de pôr no carrinho. Preço e estoque continuam os do produto.{" "}
        <button type="button" className={g.ghost} style={{ padding: "2px 8px" }} onClick={onManage}>Criar ou editar variações</button>
      </small>
      {rows.length === 0 && <small>Nenhuma variação cadastrada.</small>}
      {rows.map((row) => {
        const on = used.has(row.name);
        const chosen = used.get(row.name) ?? [];
        return (
          <div key={row.name} className={g.pickGroup}>
            <div className={g.chips}>
              <button type="button" className={g.chipToggle} aria-pressed={on} onClick={() => toggleType(row.name)}>{on ? "✓ " : ""}{row.name}</button>
              {on && <small style={{ alignSelf: "center" }}>{chosen.length ? `${chosen.length} de ${row.options.length} opções` : "Marque as opções que este produto tem"}</small>}
            </div>
            {on && (
              <div className={g.chips} role="group" aria-label={`Opções de ${row.name}`}>
                {row.options.map((option) => (
                  <button key={option} type="button" className={g.chipToggle} aria-pressed={chosen.includes(option)} onClick={() => toggleOption(row.name, option)}>{option}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {error}
    </fieldset>
  );
}
