"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import g from "@/components/gestao/gestao.module.css";
import { departments, subcategoriesOf, type Category, type Variation } from "./catalog-data";
import { normalize } from "./panel-utils";
import { LIMITS, type AdminProduct, type OptionPriceInput } from "./product-form";
import type { VariationType } from "./variation-form";

/**
 * Categorias do produto num lugar só: uma linha por categoria, cada uma com departamento e subcategoria.
 * A primeira linha é a principal (link de navegação, Google e relatórios); as outras fazem o produto aparecer nelas também.
 * Linha nova ainda sem departamento fica como "" na lista e é descartada ao salvar.
 */
export function CategoriesField({ categories, category, subcategory, more, onChange, errors, onManage }: {
  categories: readonly Category[];
  category: string;
  subcategory: string;
  more: readonly string[];
  onChange: (value: { category: string; subcategory: string; moreCategories: string[] }) => void;
  errors: { category?: React.ReactNode; subcategory?: React.ReactNode; moreCategories?: React.ReactNode };
  onManage: () => void;
}) {
  const id = useId();
  const tops = departments(categories);
  // Linha extra: o slug guardado é o da subcategoria, se houver, senão o do departamento.
  const split = (slug: string) => {
    const found = categories.find((item) => item.slug === slug);
    return found?.parent ? { dept: found.parent, sub: found.slug } : { dept: slug, sub: "" };
  };
  const rows = [{ dept: category, sub: subcategory }, ...more.map(split)];
  const emit = (next: { dept: string; sub: string }[]) =>
    onChange({ category: next[0].dept, subcategory: next[0].sub, moreCategories: next.slice(1).map((row) => row.sub || row.dept) });
  const setRow = (index: number, row: { dept: string; sub: string }) => emit(rows.map((item, at) => (at === index ? row : item)));
  const full = rows.length - 1 >= LIMITS.moreCategories;

  return (
    <fieldset className={g.picker}>
      <legend>Categorias</legend>
      {rows.map((row, index) => {
        const subs = row.dept ? subcategoriesOf(categories, row.dept) : [];
        return (
          <div key={index} className={g.categoryRow}>
            <label htmlFor={`${id}-d${index}`}>{index === 0 ? "Departamento (principal)" : "Departamento"}
              <select id={`${id}-d${index}`} value={row.dept} onChange={(e) => setRow(index, { dept: e.target.value, sub: "" })}>
                <option value="">Escolha…</option>
                {tops.map((top) => <option key={top.slug} value={top.slug}>{top.name}</option>)}
              </select>
            </label>
            <label htmlFor={`${id}-s${index}`}>Subcategoria (opcional)
              <select id={`${id}-s${index}`} value={row.sub} disabled={subs.length === 0} onChange={(e) => setRow(index, { ...row, sub: e.target.value })}>
                <option value="">{!row.dept ? "Escolha o departamento" : subs.length ? "Nenhuma" : "Sem subcategorias"}</option>
                {subs.map((sub) => <option key={sub.slug} value={sub.slug}>{sub.name}</option>)}
              </select>
            </label>
            {index > 0 ? (
              <button type="button" className={g.ghost} onClick={() => emit(rows.filter((_, at) => at !== index))} aria-label={`Tirar categoria ${index + 1}`}>Tirar</button>
            ) : <span />}
          </div>
        );
      })}
      {tops.length === 0 && <small>Nenhum departamento ainda. <button type="button" className={g.ghost} style={{ padding: "2px 8px" }} onClick={onManage}>Criar em Categorias</button></small>}
      <div className={g.addRow}>
        <button type="button" className={g.ghost} disabled={full || !category} onClick={() => emit([...rows, { dept: "", sub: "" }])}>+ Outra categoria</button>
      </div>
      <small>O produto aparece em todas. A primeira é a principal: é a usada no caminho da página e no Google.</small>
      {errors.category}{errors.subcategory}{errors.moreCategories}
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
 * Variações do produto: escolhe no menu um tipo cadastrado na aba Variações e marca as opções que este produto tem.
 * Uma variação que saiu do cadastro continua aqui até ser tirada.
 */
export type Pricing = { priceBy: string; optionPrices: Record<string, OptionPriceInput> };

export function VariationsPicker({ types, value, onChange, onManage, error, pricing, onPricing, basePrice, priceError, stockBy, onStockBy, stockError, isNew }: {
  types: readonly VariationType[];
  value: readonly Variation[];
  onChange: (value: Variation[]) => void;
  onManage: () => void;
  error?: React.ReactNode;
  /** Qual variação muda o preço e o preço de cada opção. */
  pricing: Pricing;
  onPricing: (value: Pricing) => void;
  /** Preço do produto, para começar as opções com ele. */
  basePrice: OptionPriceInput;
  priceError?: React.ReactNode;
  /** Variação que separa o estoque (cada opção com saldo próprio), ou vazio. */
  stockBy: string;
  onStockBy: (name: string) => void;
  stockError?: React.ReactNode;
  /** Produto novo: ainda não tem saldo para levar à primeira opção. */
  isNew: boolean;
}) {
  const id = useId();
  const byName = new Map(types.map((type) => [type.name, type]));
  // Opções na ordem da aba Variações; opção que saiu de lá mas o produto ainda tem vem no fim.
  const optionsOf = (variation: Variation) => {
    const type = byName.get(variation.name);
    return type ? [...type.options, ...variation.options.filter((option) => !type.options.includes(option))] : variation.options;
  };
  const available = types.filter((type) => !value.some((variation) => variation.name === type.name));
  const full = value.length >= LIMITS.variations;
  const toggle = (index: number, option: string) => {
    const variation = value[index];
    const chosen = variation.options.includes(option) ? variation.options.filter((item) => item !== option) : [...variation.options, option];
    const ordered = optionsOf({ ...variation, options: chosen }).filter((item) => chosen.includes(item));
    onChange(value.map((item, at) => (at === index ? { ...item, options: ordered } : item)));
  };
  return (
    <fieldset className={g.picker}>
      <legend>Variações (opcional)</legend>
      <div className={g.addRow}>
        <label htmlFor={`${id}-tipo`} className={g.srOnly}>Adicionar variação</label>
        <select
          id={`${id}-tipo`}
          value=""
          disabled={full || available.length === 0}
          onChange={(e) => { const type = byName.get(e.target.value); if (type) onChange([...value, { name: type.name, options: [] }]); }}
        >
          <option value="">{full ? `Limite de ${LIMITS.variations} variações` : available.length ? "Adicionar variação…" : "Todas as variações já estão no produto"}</option>
          {available.map((type) => <option key={type.slug} value={type.name}>{type.name}</option>)}
        </select>
        <button type="button" className={g.ghost} onClick={onManage}>Criar ou editar variações</button>
      </div>
      {value.map((variation, index) => {
        const options = optionsOf(variation);
        return (
          <div key={variation.name} className={g.pickGroup}>
            <div className={g.chips}>
              <b style={{ alignSelf: "center" }}>{variation.name}</b>
              <small style={{ alignSelf: "center" }}>{variation.options.length ? `${variation.options.length} de ${options.length} opções` : "Marque as opções que este produto tem"}</small>
              <button
                type="button"
                className={g.ghost}
                style={{ padding: "2px 8px" }}
                onClick={() => {
                  onChange(value.filter((_, at) => at !== index));
                  if (pricing.priceBy === variation.name) onPricing({ priceBy: "", optionPrices: {} });
                  if (stockBy === variation.name) onStockBy("");
                }}
              >
                Tirar
              </button>
            </div>
            <div className={g.chips} role="group" aria-label={`Opções de ${variation.name}`}>
              {options.map((option) => (
                <button key={option} type="button" className={g.chipToggle} aria-pressed={variation.options.includes(option)} onClick={() => toggle(index, option)}>{option}</button>
              ))}
            </div>
            <label className={g.check}>
              <input
                type="checkbox"
                checked={pricing.priceBy === variation.name}
                onChange={(e) => {
                  if (!e.target.checked) { onPricing({ priceBy: "", optionPrices: {} }); return; }
                  // Começa cada opção com o preço atual do produto; é só ajustar o que muda.
                  const start = pricing.priceBy === variation.name ? pricing.optionPrices : {};
                  onPricing({ priceBy: variation.name, optionPrices: Object.fromEntries(options.map((option) => [option, start[option] ?? { ...basePrice }])) });
                }}
              />
              O preço muda conforme {variation.name.toLowerCase()}
            </label>
            {pricing.priceBy === variation.name && (
              <OptionPrices
                options={variation.options}
                value={pricing.optionPrices}
                basePrice={basePrice}
                onChange={(optionPrices) => onPricing({ priceBy: variation.name, optionPrices })}
              />
            )}
            <label className={g.check}>
              <input type="checkbox" checked={stockBy === variation.name} onChange={(e) => onStockBy(e.target.checked ? variation.name : "")} />
              Cada {variation.name.toLowerCase()} tem estoque próprio
            </label>
            {stockBy === variation.name && (
              <small>
                No Estoque, cada opção marcada vira uma linha com saldo próprio. Na loja, a opção sem saldo aparece como esgotada.
                {isNew ? " Depois de salvar, dê entrada de cada opção na aba Estoque." : " Ao salvar, o saldo atual do produto vai para a primeira opção; acerte as outras na aba Estoque."}
              </small>
            )}
          </div>
        );
      })}
      <small>
        O cliente escolhe uma opção de cada variação antes de pôr no carrinho. Se o preço muda conforme a opção, marque isso na variação
        (só uma por produto): a loja mostra &quot;a partir de&quot; com o menor preço. O estoque é do produto, a não ser que uma variação
        (só uma) tenha estoque próprio por opção. Variação sem opção marcada não é salva.
      </small>
      {error}
      {priceError}
      {stockError}
    </fieldset>
  );
}

/** Preço de cada opção marcada: à vista, cartão e "de" (opcional). */
function OptionPrices({ options, value, basePrice, onChange }: {
  options: readonly string[];
  value: Record<string, OptionPriceInput>;
  basePrice: OptionPriceInput;
  onChange: (value: Record<string, OptionPriceInput>) => void;
}) {
  if (!options.length) return <small>Marque as opções acima para pôr o preço de cada uma.</small>;
  const set = (option: string, key: keyof OptionPriceInput, text: string) =>
    onChange({ ...value, [option]: { ...(value[option] ?? basePrice), [key]: text } });
  return (
    <div className={g.optionPrices} role="group" aria-label="Preço de cada opção">
      <span aria-hidden="true">Opção</span>
      <span aria-hidden="true">À vista (Pix)</span>
      <span aria-hidden="true">Total no cartão</span>
      <span aria-hidden="true">Preço &quot;de&quot; (opcional)</span>
      {options.map((option) => {
        const price = value[option] ?? basePrice;
        return (
          <div key={option} className={g.optionPriceRow}>
            <b>{option}</b>
            <input inputMode="decimal" aria-label={`${option}: à vista no Pix`} value={price.cash} placeholder="44,90" onChange={(e) => set(option, "cash", e.target.value)} />
            <input inputMode="decimal" aria-label={`${option}: total no cartão`} value={price.card} placeholder="47,90" onChange={(e) => set(option, "card", e.target.value)} />
            <input inputMode="decimal" aria-label={`${option}: preço "de" (opcional)`} value={price.list} placeholder="59,90" onChange={(e) => set(option, "list", e.target.value)} />
          </div>
        );
      })}
    </div>
  );
}
