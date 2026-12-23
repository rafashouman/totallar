"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { listFerragemStock } from "@/app/actions/ferragemPainel";
import { deleteFerragemProduct, saveFerragemProduct, setFerragemProductActive } from "@/app/actions/ferragemProdutos";
import g from "@/components/gestao/gestao.module.css";
import { STORE, categoryNames, directPlaces, discountPercent, hasPriceRange, installmentText, installmentsFor, isCombo, money, productPath, variationOf, type Category } from "./catalog-data";
import { download, normalize } from "./panel-utils";
import { PhotoManager } from "./PhotoManager";
import { CategoriesField, ComboPicker, ServicesPicker, TogetherPicker, VariationPicker } from "./ProductPickers";
import { ProductImport } from "./ProductImport";
import { exportCsv } from "./product-csv";
import { LIMITS, fromInput, moneyInput, parseMoney, slugify, toInput, type AdminProduct, type FieldErrors, type ProductInput } from "./product-form";
import type { AdminService } from "./service-form";
import type { VariationType } from "./variation-form";

const PAGE = 60;

const FILTERS = [
  { id: "ativos", label: "Na loja" },
  { id: "inativos", label: "Fora da loja" },
  { id: "combos", label: "Combos" },
  { id: "sem-foto", label: "Sem foto" },
  { id: "todos", label: "Todos" },
] as const;

/** `combo`: o formulário pede os itens do combo e não pede estoque (vem dos itens). */
type Editing = { mode: "novo" | "editar"; combo: boolean; input: ProductInput; errors: FieldErrors };

/** Cadastro de produtos pelo lojista: lista, busca, criar, editar, duplicar e tirar da loja. */
export function ProdutosAdmin({ products, categories: loadedCategories, services, variations, reload, onExpired, onCategories, onServices, onVariations }: {
  products: readonly AdminProduct[] | null;
  categories: readonly Category[] | null;
  services: readonly AdminService[] | null;
  variations: readonly VariationType[] | null;
  /** Leva para a aba de variações. */
  onVariations: () => void;
  /** Leva para a aba de categorias. */
  onCategories: () => void;
  /** Leva para a aba de serviços. */
  onServices: () => void;
  reload: () => Promise<void>;
  onExpired: () => void;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("ativos");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [importing, setImporting] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [stock, setStock] = useState<{ qty: string; min: string; options: Record<string, string> }>({ qty: "", min: "", options: {} });
  const [uploading, setUploading] = useState("");
  /** Muda a cada formulário aberto: um envio demorado não cai no produto seguinte. */
  const formId = useRef(0);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  const list = products ?? [];
  const categories = loadedCategories ?? [];
  const categoryName = categoryNames(categories);
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const shown = list.filter((product) => {
    if (filter === "ativos" && !product.active) return false;
    if (filter === "inativos" && product.active) return false;
    if (filter === "combos" && !isCombo(product)) return false;
    if (filter === "sem-foto" && product.image) return false;
    const haystack = normalize(`${product.name} ${product.sku} ${product.brand} ${product.barcode ?? ""} ${directPlaces(product).map((slug) => categoryName.get(slug) ?? "").join(" ")}`);
    return terms.every((term) => haystack.includes(term));
  });

  function startNew(base?: AdminProduct, combo = base ? isCombo(base) : false) {
    const input = toInput(base);
    if (base) { input.name = `${base.name} (cópia)`; input.slug = ""; input.sku = ""; input.together = input.together.filter((slug) => slug !== base.slug); }
    if (!base && combo) input.unit = "combo";
    formId.current += 1;
    setEditing({ mode: "novo", combo, input, errors: {} });
    setStock({ qty: "", min: "", options: {} });
    setImporting(false);
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function update<K extends keyof ProductInput>(key: K, value: ProductInput[K]) {
    setEditing((current) => current && { ...current, input: { ...current.input, [key]: value }, errors: { ...current.errors, [key]: undefined } });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const input = {
      ...editing.input, slug: editing.input.slug || slugify(editing.input.name), combo: editing.combo ? editing.input.combo : [],
      variation: editing.combo ? null : editing.input.variation,
    };
    const check = fromInput(input, categories);
    if (editing.combo && !input.combo.length) check.errors.combo = "Escolha os produtos do combo.";
    if (!check.product || check.errors.combo) { setEditing({ ...editing, input, errors: check.errors }); return; }
    setBusy("form");
    try {
      const result = await saveFerragemProduct(input, editing.mode === "novo", input.variation ? { ...stock, qty: "" } : { ...stock, options: {} });
      if (result.ok) {
        setNotice(`${check.product.name} ${editing.mode === "novo" ? "cadastrado e já está na loja" : "atualizado na loja"}.`);
        setEditing(null);
        await reload();
        return;
      }
      if (result.reason === "expirou") { onExpired(); return; }
      if (result.reason === "sumiu") { setNotice("Esse produto não existe mais. Atualize a lista."); return; }
      setEditing({ ...editing, input, errors: result.errors ?? {} });
      if (result.message) setNotice(result.message);
    } catch {
      setNotice("Não foi possível salvar. Confira a internet e tente de novo.");
    } finally {
      setBusy("");
    }
  }

  function setPhotos(change: (current: ProductInput) => Pick<ProductInput, "image" | "images">) {
    setEditing((current) => current && { ...current, input: { ...current.input, ...change(current.input) }, errors: { ...current.errors, image: undefined } });
  }

  function photoError(text: string) {
    setEditing((current) => current && { ...current, errors: { ...current.errors, image: text } });
  }

  async function upload(files: File[]) {
    if (!editing || !files.length) return;
    const form = formId.current;
    const room = LIMITS.images - editing.input.images.length;
    const list = files.slice(0, Math.max(0, room));
    const failed: string[] = [];
    if (files.length > list.length) failed.push(`Cada produto leva até ${LIMITS.images} fotos.`);
    try {
      for (const [index, file] of list.entries()) {
        setUploading(list.length > 1 ? `Enviando ${index + 1} de ${list.length}…` : "Enviando…");
        const body = new FormData();
        body.set("foto", file);
        const response = await fetch("/painel/foto", { method: "POST", body });
        const answer = (await response.json().catch(() => ({}))) as { path?: string; error?: string };
        if (response.status === 401) { onExpired(); return; }
        if (formId.current !== form) return;
        const path = answer.path;
        if (path) setPhotos((input) => ({ image: input.image || path, images: [...input.images, path] }));
        else failed.push(`${file.name}: ${answer.error ?? "não enviada. Tente de novo."}`);
      }
    } catch {
      failed.push("Sem conexão. Tente de novo.");
    } finally {
      setUploading("");
    }
    if (failed.length && formId.current === form) photoError(failed.join(" "));
  }

  async function remove(product: AdminProduct) {
    if (!window.confirm(`Apagar ${product.name} do cadastro? Não dá para desfazer. Os pedidos e as vendas antigas continuam.`)) return;
    setBusy(product.slug);
    setNotice("");
    try {
      const result = await deleteFerragemProduct(product.slug);
      if (result === "expirou") { onExpired(); return; }
      setNotice(typeof result === "object"
        ? `${product.name} faz parte do combo ${result.combo}. Tire ele do combo antes de apagar.`
        : result === "ok" ? `${product.name} foi apagado.` : "Esse produto não existe mais.");
      await reload();
    } catch {
      setNotice("Não foi possível apagar. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  async function exportAll() {
    setNotice("");
    try {
      const snapshot = await listFerragemStock();
      if (!snapshot) { onExpired(); return; }
      download("produtos.csv", exportCsv(list, new Map(snapshot.levels.map((level) => [level.key, level])), categories));
    } catch {
      setNotice("Não foi possível exportar. Tente de novo.");
    }
  }

  async function toggle(product: AdminProduct) {
    setBusy(product.slug);
    setNotice("");
    try {
      const result = await setFerragemProductActive(product.slug, !product.active);
      if (result === "expirou") { onExpired(); return; }
      setNotice(result === "ok" ? `${product.name} ${product.active ? "saiu da loja" : "voltou para a loja"}.` : "Esse produto não existe mais.");
      await reload();
    } catch {
      setNotice("Não foi possível alterar. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  const err = (key: keyof ProductInput) => editing?.errors[key] && <span className={g.fieldError}>{editing.errors[key]}</span>;
  const preview = editing ? fromInput({ ...editing.input, slug: editing.input.slug || slugify(editing.input.name) }, categories).product : null;
  const varied = Boolean(editing && !editing.combo && editing.input.variation);
  const before = editing?.mode === "editar" ? list.find((product) => product.slug === editing.input.slug) : undefined;

  return (
    <section className={g.module} aria-labelledby="gestao-produtos">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-produtos" className={g.title}>Seus produtos</h2>
          <p className={g.sub}>Preço, nome, foto e categoria que você salva aqui aparecem na loja na próxima visita do cliente. Produto fora da loja não some dos pedidos antigos.</p>
        </div>
        <div className={g.formActions}>
          <button type="button" className={g.ghost} aria-expanded={importing} disabled={!products} onClick={() => { setImporting(!importing); formId.current += 1; setEditing(null); }}>Cadastrar por arquivo (.csv)</button>
          <button type="button" className={g.ghost} onClick={() => startNew(undefined, true)}>+ Novo combo</button>
          <button type="button" className={g.primary} onClick={() => startNew()}>+ Novo produto</button>
        </div>
      </div>

      <dl className={g.kpis}>
        <div><dt>Na loja</dt><dd>{list.filter((p) => p.active).length}</dd><span>visíveis para o cliente</span></div>
        <div><dt>Fora da loja</dt><dd>{list.filter((p) => !p.active).length}</dd><span>guardados no cadastro</span></div>
        <div><dt>Em oferta</dt><dd>{list.filter((p) => p.active && discountPercent(p) > 0).length}</dd><span>com preço &quot;de&quot;</span></div>
        <div><dt>Sem foto</dt><dd>{list.filter((p) => p.active && !p.image).length}</dd><span>mostram a imagem padrão</span></div>
      </dl>

      {importing && products && <ProductImport products={products} categories={categories} reload={reload} onExpired={onExpired} onExport={exportAll} />}

      {editing && (
        <form className={g.productForm} onSubmit={save} noValidate>
          <h3>{editing.mode === "novo" ? (editing.combo ? "Novo combo" : "Novo produto") : `Editar${editing.combo ? " combo" : ""} · ${editing.input.name}`}</h3>
          <div className={g.formGrid}>
            <label className={g.wide}>Nome<input value={editing.input.name} maxLength={LIMITS.name} required onChange={(e) => update("name", e.target.value)} />{err("name")}</label>
            <label>Código (SKU)<input value={editing.input.sku} maxLength={LIMITS.sku} disabled={editing.mode === "editar"} onChange={(e) => update("sku", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="FM1010" />{err("sku")}</label>
            <label>Link do produto
              <input value={editing.input.slug || slugify(editing.input.name)} disabled={editing.mode === "editar"} onChange={(e) => update("slug", slugify(e.target.value))} />
              <small>{editing.mode === "editar" ? "O link não muda depois de publicado." : "Gerado pelo nome; pode ajustar antes de salvar."}</small>{err("slug")}
            </label>
            <label>Marca<input value={editing.input.brand} maxLength={LIMITS.brand} onChange={(e) => update("brand", e.target.value)} />{err("brand")}</label>
            <div className={g.wide}>
              <CategoriesField
                categories={categories}
                category={editing.input.category}
                subcategory={editing.input.subcategory}
                more={editing.input.moreCategories}
                onChange={(value) => setEditing((current) => current && { ...current, input: { ...current.input, ...value }, errors: { ...current.errors, category: undefined, subcategory: undefined, moreCategories: undefined } })}
                errors={{ category: err("category"), subcategory: err("subcategory"), moreCategories: err("moreCategories") }}
                onManage={onCategories}
              />
            </div>
            <label>Unidade<input value={editing.input.unit} maxLength={LIMITS.unit} onChange={(e) => update("unit", e.target.value)} placeholder="unidade, kit, rolo, saco" /></label>
            {editing.combo && (
              <div className={g.wide}>
                <ComboPicker products={list} self={editing.input.sku} value={editing.input.combo} onChange={(value) => update("combo", value)} error={err("combo")} />
              </div>
            )}
            {!editing.combo && (
              <div className={g.wide}>
                <VariationPicker
                  types={variations ?? []}
                  value={editing.input.variation}
                  onChange={(value) => update("variation", value)}
                  onManage={onVariations}
                  basePrice={{ cash: editing.input.cashPrice, card: editing.input.cardPrice, list: editing.input.listPrice }}
                  error={err("variation")}
                  stock={stock.options}
                  onStock={(options) => setStock({ ...stock, options })}
                  isNew={editing.mode === "novo"}
                  hadVariation={Boolean(before && variationOf(before))}
                />
              </div>
            )}
            {!varied && (
              <>
                <label>Preço &quot;de&quot; (opcional)<input inputMode="decimal" value={editing.input.listPrice} onChange={(e) => update("listPrice", e.target.value)} placeholder="59,90" />{err("listPrice")}</label>
                <label>À vista (Pix)<input inputMode="decimal" value={editing.input.cashPrice} onChange={(e) => update("cashPrice", e.target.value)} placeholder="44,90" />{err("cashPrice")}</label>
                <label>Total no cartão<input inputMode="decimal" value={editing.input.cardPrice} onChange={(e) => update("cardPrice", e.target.value)} placeholder="47,90" />{err("cardPrice")}</label>
              </>
            )}
            {/* Com variação, as parcelas acompanham o cartão da opção mais barata. */}
            <InstallmentsSelect cardPrice={varied ? moneyInput(preview?.cardPrice) : editing.input.cardPrice} value={editing.input.installments} onChange={(value) => update("installments", value)} error={err("installments")} />
            <label>Selo (opcional)<input value={editing.input.badge} maxLength={LIMITS.badge} onChange={(e) => update("badge", e.target.value)} placeholder="Oferta, Mais procurado" /></label>
            <div className={g.wide}>
              <PhotoManager input={editing.input} uploading={uploading} onUpload={upload} onChange={setPhotos} />
              {err("image")}
            </div>
            <label>Custo (só a loja vê)<input inputMode="decimal" value={editing.input.costPrice} onChange={(e) => update("costPrice", e.target.value)} placeholder="22,00" /><small>Usado na margem do painel de vendas.</small>{err("costPrice")}</label>
            <label>Peso em kg (opcional)<input inputMode="decimal" value={editing.input.weight} onChange={(e) => update("weight", e.target.value)} placeholder="1,5" />{err("weight")}</label>
            <label>Código de barras (opcional)<input inputMode="numeric" maxLength={14} value={editing.input.barcode} onChange={(e) => update("barcode", e.target.value)} />{err("barcode")}</label>
            {editing.mode === "novo" && !editing.combo && (
              <>
                {!varied && <label>Estoque inicial<input inputMode="numeric" maxLength={5} value={stock.qty} placeholder="0" onChange={(e) => setStock({ ...stock, qty: e.target.value.replace(/\D/g, "") })} /><small>Vazio ou 0: o produto aparece como indisponível até a entrada no Estoque.</small></label>}
                <label>Estoque mínimo (opcional)<input inputMode="numeric" maxLength={5} value={stock.min} onChange={(e) => setStock({ ...stock, min: e.target.value.replace(/\D/g, "") })} />{varied && <small>Vale para cada opção.</small>}</label>
              </>
            )}
            <label className={g.wide}>Resumo<textarea rows={4} value={editing.input.summary} maxLength={LIMITS.summary} onChange={(e) => update("summary", e.target.value)} /><small>{editing.input.summary.length} de {LIMITS.summary} caracteres{editing.input.summary.length >= LIMITS.summary && " · limite atingido"}</small>{err("summary")}</label>
            <label className={g.wide}>Descrição completa (opcional)<textarea rows={4} value={editing.input.description} maxLength={LIMITS.description} onChange={(e) => update("description", e.target.value)} />{err("description")}</label>
            <label className={g.wide}>Especificações (uma por linha, &quot;Nome: valor&quot;)<textarea rows={4} value={editing.input.specs} onChange={(e) => update("specs", e.target.value)} placeholder={"Peso: 23 g\nCura: 10 min"} />{err("specs")}</label>
            <label className={g.check}><input type="checkbox" checked={editing.input.heavy} onChange={(e) => update("heavy", e.target.checked)} />Produto pesado ou volumoso (cobra o frete da entrega)</label>
            <div className={g.wide}>
              <ServicesPicker services={services ?? []} value={editing.input.services} onChange={(value) => update("services", value)} onManage={onServices} error={err("services")} />
            </div>
            <div className={g.wide}>
              <TogetherPicker products={list} self={editing.input.slug || slugify(editing.input.name)} value={editing.input.together} onChange={(value) => update("together", value)} error={err("together")} />
            </div>
          </div>
          {preview && <p className={g.sub}>Na loja: {hasPriceRange(preview) ? "a partir de " : ""}<b>{money(preview.cashPrice)}</b> à vista ou {installmentText(preview.cardPrice, preview.installments)}{discountPercent(preview) > 0 && ` · ${discountPercent(preview)}% off`}.</p>}
          <div className={g.formActions}>
            <button type="submit" className={g.primary} disabled={busy === "form" || Boolean(uploading)}>{busy === "form" ? "Salvando…" : "Salvar na loja"}</button>
            <button type="button" className={g.ghost} onClick={() => { formId.current += 1; setEditing(null); }}>Cancelar</button>
          </div>
        </form>
      )}

      <div className={g.toolbar}>
        <div className={g.segmented} role="group" aria-label="Filtrar produtos">
          {FILTERS.map((option) => <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => { setFilter(option.id); setLimit(PAGE); }}>{option.label}</button>)}
        </div>
        <label className={g.search}>
          <span className={g.srOnly}>Buscar produto</span>
          <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} placeholder="Nome, código, marca ou categoria" autoComplete="off" />
        </label>
      </div>
      <p className={g.notice} role="status">{notice}</p>
      {!products && <p className={g.empty}>Carregando os produtos…</p>}

      {products && (
        <div className={g.tableWrap}>
          <table className={g.table}>
            <caption className={g.srOnly}>Produtos cadastrados</caption>
            <thead><tr><th scope="col">Produto</th><th scope="col">À vista</th><th scope="col">Cartão</th><th scope="col">Situação</th><th scope="col"><span className={g.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={5} className={g.empty}>Nenhum produto com esse filtro.</td></tr>}
              {shown.slice(0, limit).map((product) => (
                <tr key={product.slug} data-state={product.active ? "ok" : "sem-controle"}>
                  <th scope="row"><b>{product.name}</b><small>{categoryName.get(product.category) ?? "Sem departamento"}{product.subcategory ? ` › ${categoryName.get(product.subcategory) ?? ""}` : ""}{product.moreCategories?.length ? ` (+${product.moreCategories.length})` : ""} · {product.sku}{product.badge ? ` · ${product.badge}` : ""}{isCombo(product) ? ` · Combo de ${product.combo!.length} ${product.combo!.length === 1 ? "item" : "itens"}` : ""}{variationOf(product) ? ` · ${variationOf(product)!.name}: ${variationOf(product)!.options.map((item) => item.option).join(", ")}` : ""}</small></th>
                  <td className={g.num}>{hasPriceRange(product) && <small>a partir de</small>}{money(product.cashPrice)}{product.listPrice ? <small className={g.strike}>{money(product.listPrice)}</small> : null}</td>
                  <td>{installmentText(product.cardPrice, product.installments)}</td>
                  <td><span className={g.badge} data-state={product.active ? "ok" : "sem-controle"}>{product.active ? "Na loja" : "Fora da loja"}</span></td>
                  <td className={g.actions}>
                    <button type="button" onClick={() => { formId.current += 1; setEditing({ mode: "editar", combo: isCombo(product), input: toInput(product), errors: {} }); setImporting(false); setNotice(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</button>
                    <button type="button" onClick={() => startNew(product)}>Duplicar</button>
                    <button type="button" disabled={busy === product.slug} onClick={() => toggle(product)}>{product.active ? "Tirar da loja" : "Voltar para a loja"}</button>
                    {!product.active && <button type="button" disabled={busy === product.slug} onClick={() => remove(product)}>Apagar</button>}
                    {product.active && <a href={productPath(product)} target="_blank" rel="noopener noreferrer">Ver</a>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown.length > limit && <p><button type="button" className={g.ghost} onClick={() => setLimit(limit + PAGE)}>Mostrar mais ({shown.length - limit})</button></p>}
    </section>
  );
}

/**
 * Máximo de parcelas do produto. Vazio = o máximo possível pela regra da loja (até STORE.maxInstallments,
 * parcela mínima de STORE.minInstallment), que acompanha o preço. As outras opções só diminuem as parcelas.
 */
function InstallmentsSelect({ cardPrice, value, onChange, error }: { cardPrice: string; value: string; onChange: (value: string) => void; error: ReactNode }) {
  const parsed = parseMoney(cardPrice);
  const card = typeof parsed === "number" ? parsed : null;
  const max = card === null ? STORE.maxInstallments : installmentsFor(card).count;
  const chosen = Number(value) || 0;
  // Abaixo do máximo de agora; um limite salvo que ficou acima (o preço baixou) continua na lista para não sumir.
  const counts = Array.from({ length: Math.max(max - 1, chosen) }, (_, index) => index + 1).reverse();
  const label = (count: number) => (card === null ? `Até ${count}x` : count > 1 ? `Até ${count}x (${count}x de ${money(Math.round(card / count))})` : `Só 1x (${money(card)})`);
  return (
    <label>Parcelas no cartão
      <select value={chosen ? String(chosen) : ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{card === null ? "Máximo possível" : `Máximo possível (${max}x)`}</option>
        {counts.map((count) => <option key={count} value={String(count)}>{label(count)}{count >= max ? " · acima do possível" : ""}</option>)}
      </select>
      <small>Parcela mínima de {money(STORE.minInstallment)}. Escolha menos parcelas para limitar este produto.</small>
      {error}
    </label>
  );
}
