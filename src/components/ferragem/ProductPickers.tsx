"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import g from "@/components/gestao/gestao.module.css";
import { departments, isCombo, money, subcategoriesOf, variationOf, type Category, type ComboPart } from "./catalog-data";
import { normalize } from "./panel-utils";
import { LIMITS, type AdminProduct, type OptionInput, type VariationInput } from "./product-form";
import type { AdminService } from "./service-form";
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
 * Itens do combo: busca produtos já cadastrados (combos e produtos com variação não entram) e define a quantidade de cada um.
 * Mostra quanto os itens custam separados, para a loja comparar com o preço do combo.
 */
export function ComboPicker({ products, self, value, onChange, error }: {
  products: readonly AdminProduct[];
  /** Código deste produto: não entra no próprio combo. */
  self: string;
  value: readonly ComboPart[];
  onChange: (value: ComboPart[]) => void;
  error?: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const id = useId();
  const bySku = new Map(products.map((product) => [product.sku, product]));
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const results = terms.length
    ? products.filter((product) => !isCombo(product) && !variationOf(product) && product.sku !== self && !value.some((part) => part.sku === product.sku)
      && terms.every((term) => normalize(`${product.name} ${product.sku} ${product.brand}`).includes(term))).slice(0, 8)
    : [];
  const full = value.length >= LIMITS.comboParts;
  const known = value.every((part) => bySku.has(part.sku));
  const separate = value.reduce((sum, part) => sum + (bySku.get(part.sku)?.cashPrice ?? 0) * part.qty, 0);
  const setQty = (sku: string, qty: number) => onChange(value.map((part) => (part.sku === sku ? { ...part, qty } : part)));
  return (
    <fieldset className={g.picker}>
      <legend>Itens do combo</legend>
      <small>Escolha os produtos já cadastrados que formam o combo e quantas unidades de cada. O estoque do combo vem dos itens: ele fica disponível enquanto der para montar um, e a venda dá baixa em cada item.</small>
      <ol className={g.comboParts} aria-label="Itens escolhidos">
        {value.map((part) => {
          const product = bySku.get(part.sku);
          return (
            <li key={part.sku} data-off={!product || product.active === false ? "" : undefined}>
              <span>{product ? product.name : "Produto apagado"}<small>{part.sku}{product ? ` · ${money(product.cashPrice)} à vista` : ""}{product?.active === false ? " · fora da loja" : ""}</small></span>
              <label>Qtd
                <input type="number" min={1} max={LIMITS.comboQty} inputMode="numeric" value={part.qty} onChange={(e) => setQty(part.sku, Math.max(1, Math.min(LIMITS.comboQty, Number(e.target.value) || 1)))} />
              </label>
              <button type="button" className={g.ghost} aria-label={`Tirar ${product?.name ?? part.sku}`} title="Tirar" onClick={() => onChange(value.filter((item) => item.sku !== part.sku))}><X size={14} aria-hidden="true" /></button>
            </li>
          );
        })}
        {value.length === 0 && <li><small>Nenhum item escolhido.</small></li>}
      </ol>
      {value.length > 0 && known && <small>Os itens separados custam {money(separate)} à vista.</small>}
      <label htmlFor={`${id}-busca`} className={g.srOnly}>Buscar produto para o combo</label>
      <input id={`${id}-busca`} type="search" value={query} disabled={full} onChange={(e) => setQuery(e.target.value)} placeholder={full ? `Limite de ${LIMITS.comboParts} produtos` : "Buscar produto por nome, código ou marca"} autoComplete="off" />
      {results.length > 0 && (
        <ul className={g.pickResults}>
          {results.map((product) => (
            <li key={product.slug}>
              <button type="button" onClick={() => { onChange([...value, { sku: product.sku, qty: 1 }]); setQuery(""); }}>
                + {product.name}<small>{product.sku} · {money(product.cashPrice)}{product.active ? "" : " · fora da loja"}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {terms.length > 0 && results.length === 0 && <small>Nenhum produto com essa busca (combos e produtos com variação não entram no combo).</small>}
      {error}
    </fieldset>
  );
}

/** Serviços anunciados na página deste produto (cadastrados na aba Serviços). */
export function ServicesPicker({ services, value, onChange, onManage, error }: {
  services: readonly AdminService[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  onManage: () => void;
  error?: React.ReactNode;
}) {
  // Serviço que saiu do cadastro mas ainda está no produto aparece até ser desmarcado.
  const gone = value.filter((slug) => !services.some((service) => service.slug === slug));
  const toggle = (slug: string) => onChange(value.includes(slug) ? value.filter((item) => item !== slug) : [...value, slug]);
  return (
    <fieldset className={g.picker}>
      <legend>Serviços para este produto (opcional)</legend>
      {services.length === 0 && gone.length === 0 && <small>Nenhum serviço cadastrado ainda.</small>}
      <div className={g.chips} role="group" aria-label="Serviços oferecidos com este produto">
        {services.map((service) => (
          <button key={service.slug} type="button" className={g.chipToggle} aria-pressed={value.includes(service.slug)} onClick={() => toggle(service.slug)}>
            {service.name} · {money(service.price)}{service.active ? "" : " (fora da loja)"}
          </button>
        ))}
        {gone.map((slug) => (
          <button key={slug} type="button" className={g.chipToggle} aria-pressed onClick={() => toggle(slug)}>Serviço apagado ({slug})</button>
        ))}
      </div>
      <div className={g.addRow}>
        <button type="button" className={g.ghost} onClick={onManage}>Criar ou editar serviços</button>
      </div>
      <small>A página do produto mostra o aviso “Precisa instalar?” com link para o serviço, e o produto aparece em “Produtos relacionados” na página do serviço.</small>
      {error}
    </fieldset>
  );
}

/**
 * Variação do produto (uma só): escolhe no menu um tipo da aba Variações, marca as opções que este produto tem e põe
 * o preço de cada uma. Produto novo também recebe o estoque inicial de cada opção. Opção marcada começa com o preço
 * da última opção preenchida (ou o do produto), para só ajustar o que muda.
 */
export function VariationPicker({ types, value, onChange, onManage, basePrice, error, stock, onStock, isNew, hadVariation }: {
  types: readonly VariationType[];
  value: VariationInput | null;
  onChange: (value: VariationInput | null) => void;
  onManage: () => void;
  /** Preço do produto antes da variação, para começar a primeira opção com ele. */
  basePrice: Omit<OptionInput, "option">;
  error?: React.ReactNode;
  /** Estoque inicial de cada opção (só produto novo). */
  stock: Record<string, string>;
  onStock: (value: Record<string, string>) => void;
  isNew: boolean;
  /** O produto já tinha variação salva: o saldo já está separado por opção. */
  hadVariation: boolean;
}) {
  const id = useId();
  const type = value ? types.find((item) => item.name === value.name) : undefined;
  // Opções na ordem da aba Variações; opção que saiu de lá mas o produto ainda tem vem no fim.
  const marked = value?.options.map((item) => item.option) ?? [];
  const all = type ? [...type.options, ...marked.filter((option) => !type.options.includes(option))] : marked;

  function pick(name: string) {
    if (!name) return;
    onChange({ name, options: [] });
    onStock({});
  }

  function toggle(option: string) {
    if (!value) return;
    const has = value.options.find((item) => item.option === option);
    const last = value.options.at(-1);
    const chosen = has ? value.options.filter((item) => item !== has) : [...value.options, { ...(last ?? { ...basePrice, option }), option }];
    // Mantém a ordem da aba Variações.
    onChange({ ...value, options: all.flatMap((name) => chosen.find((item) => item.option === name) ?? []) });
  }

  const setPrice = (option: string, key: keyof Omit<OptionInput, "option">, text: string) =>
    value && onChange({ ...value, options: value.options.map((item) => (item.option === option ? { ...item, [key]: text } : item)) });

  return (
    <fieldset className={g.picker}>
      <legend>Variação (opcional)</legend>
      {!value ? (
        <div className={g.addRow}>
          <label htmlFor={`${id}-tipo`} className={g.srOnly}>Escolher a variação</label>
          <select id={`${id}-tipo`} value="" disabled={types.length === 0} onChange={(e) => pick(e.target.value)}>
            <option value="">{types.length ? "Escolher variação (Tensão, Cor…)" : "Nenhuma variação cadastrada"}</option>
            {types.map((item) => <option key={item.slug} value={item.name}>{item.name}</option>)}
          </select>
          <button type="button" className={g.ghost} onClick={onManage}>Criar ou editar variações</button>
        </div>
      ) : (
        <div className={g.pickGroup}>
          <div className={g.chips}>
            <b style={{ alignSelf: "center" }}>{value.name}</b>
            <small style={{ alignSelf: "center" }}>{value.options.length ? `${value.options.length} de ${all.length} opções` : "Marque as opções que este produto tem"}</small>
            <button type="button" className={g.ghost} style={{ padding: "2px 8px" }} onClick={() => { onChange(null); onStock({}); }}>Tirar variação</button>
          </div>
          {!type && <small>Esta variação não existe mais na aba Variações. Dá para manter as opções que o produto já tem ou tirar a variação.</small>}
          <div className={g.chips} role="group" aria-label={`Opções de ${value.name}`}>
            {all.map((option) => (
              <button key={option} type="button" className={g.chipToggle} aria-pressed={marked.includes(option)} onClick={() => toggle(option)}>{option}</button>
            ))}
          </div>
          {value.options.length > 0 && (
            <div className={g.optionPrices} data-stock={isNew || undefined} role="group" aria-label="Preço de cada opção">
              <span aria-hidden="true">Opção</span>
              <span aria-hidden="true">À vista (Pix)</span>
              <span aria-hidden="true">Total no cartão</span>
              <span aria-hidden="true">Preço &quot;de&quot; (opcional)</span>
              {isNew && <span aria-hidden="true">Estoque inicial</span>}
              {value.options.map((item) => (
                <div key={item.option} className={g.optionPriceRow}>
                  <b>{item.option}</b>
                  <input inputMode="decimal" aria-label={`${item.option}: à vista no Pix`} value={item.cash} placeholder="44,90" onChange={(e) => setPrice(item.option, "cash", e.target.value)} />
                  <input inputMode="decimal" aria-label={`${item.option}: total no cartão`} value={item.card} placeholder="47,90" onChange={(e) => setPrice(item.option, "card", e.target.value)} />
                  <input inputMode="decimal" aria-label={`${item.option}: preço "de" (opcional)`} value={item.list} placeholder="59,90" onChange={(e) => setPrice(item.option, "list", e.target.value)} />
                  {isNew && (
                    <input
                      inputMode="numeric" maxLength={5} aria-label={`${item.option}: estoque inicial`} placeholder="0" value={stock[item.option] ?? ""}
                      onChange={(e) => onStock({ ...stock, [item.option]: e.target.value.replace(/\D/g, "") })}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <small>
        Uma variação por produto. O cliente escolhe a opção antes de pôr no carrinho; cada opção tem preço e estoque próprios, e a loja mostra
        &quot;a partir de&quot; com o menor preço. No Estoque, cada opção vira uma linha; opção sem saldo aparece como esgotada.
        {value && !isNew && !hadVariation && " Ao salvar, o saldo atual do produto vai para a primeira opção: acerte as outras na aba Estoque."}
        {value && isNew && " Estoque vazio ou 0: a opção fica esgotada até a entrada no Estoque."}
      </small>
      {error}
    </fieldset>
  );
}
