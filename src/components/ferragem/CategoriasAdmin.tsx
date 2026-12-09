"use client";

import { Fragment, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { deleteFerragemCategory, moveFerragemCategory, saveFerragemCategory } from "@/app/actions/ferragemCategorias";
import g from "@/components/gestao/gestao.module.css";
import { QUICK_LIMIT, STORE, departments, inMenu, isIn, subcategoriesOf, type Category } from "./catalog-data";
import { CATEGORY_LIMITS, ICON_KEYS, ICON_LABELS, fromCategoryInput, toCategoryInput, type CategoryErrors, type CategoryInput } from "./category-form";
import type { AdminProduct } from "./product-form";
import { CategoryIcon } from "./ProductArt";

type Editing = { mode: "novo" | "editar"; input: CategoryInput; errors: CategoryErrors };

/** Departamentos e subcategorias: criar, renomear, trocar ícone, mudar de lugar, ordenar e apagar. */
export function CategoriasAdmin({ categories, products, reload, onExpired }: {
  categories: readonly Category[] | null;
  products: readonly AdminProduct[] | null;
  reload: () => Promise<void>;
  onExpired: () => void;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);

  const list = categories ?? [];
  const tops = departments(list);
  // Só produtos ativos contam para o menu: é o que a loja mostra.
  // Conta também os produtos que têm a categoria como extra.
  const count = (slug: string) => (products ?? []).filter((product) => isIn(product, slug, list)).length;
  const activeCount = (slug: string) => (products ?? []).filter((product) => product.active && isIn(product, slug, list)).length;

  function open(mode: Editing["mode"], input: CategoryInput) {
    setEditing({ mode, input, errors: {} });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function update<K extends keyof CategoryInput>(key: K, value: CategoryInput[K]) {
    setEditing((current) => current && { ...current, input: { ...current.input, [key]: value }, errors: { ...current.errors, [key]: undefined } });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const isNew = editing.mode === "novo";
    const check = fromCategoryInput(editing.input, list, isNew);
    if (!check.category) { setEditing({ ...editing, errors: check.errors }); return; }
    setBusy("form");
    try {
      const result = await saveFerragemCategory(editing.input, isNew);
      if (result.ok) {
        setNotice(`${check.category.name} ${isNew ? "criada" : "atualizada"}. A loja já mostra a mudança.`);
        setEditing(null);
        await reload();
        return;
      }
      if (result.reason === "expirou") { onExpired(); return; }
      setEditing({ ...editing, errors: result.errors ?? {} });
      if (result.message) setNotice(result.message);
    } catch {
      setNotice("Não foi possível salvar. Confira a internet e tente de novo.");
    } finally {
      setBusy("");
    }
  }

  /** Envia o ícone e guarda o caminho no formulário. Só vale depois de salvar. */
  async function uploadIcon(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.set("foto", file);
      body.set("tipo", "icone");
      const response = await fetch("/painel/foto", { method: "POST", body });
      if (response.status === 401) { onExpired(); return; }
      const answer = (await response.json().catch(() => ({}))) as { path?: string; error?: string };
      if (answer.path) update("iconImage", answer.path);
      else setEditing((current) => current && { ...current, errors: { ...current.errors, iconImage: answer.error ?? "Ícone não enviado. Tente de novo." } });
    } catch {
      setEditing((current) => current && { ...current, errors: { ...current.errors, iconImage: "Sem conexão. Tente de novo." } });
    } finally {
      setUploading(false);
    }
  }

  async function remove(category: Category) {
    if (!window.confirm(`Apagar a categoria ${category.name}? Não dá para desfazer.`)) return;
    setBusy(category.slug);
    setNotice("");
    try {
      const result = await deleteFerragemCategory(category.slug);
      if (result === "expirou") { onExpired(); return; }
      if (typeof result === "object") { setNotice(result.blocked); return; }
      setNotice(result === "ok" ? `${category.name} foi apagada.` : "Essa categoria não existe mais.");
      await reload();
    } catch {
      setNotice("Não foi possível apagar. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  async function move(category: Category, direction: -1 | 1) {
    setBusy(category.slug);
    try {
      const result = await moveFerragemCategory(category.slug, direction);
      if (result === "expirou") { onExpired(); return; }
      await reload();
    } catch {
      setNotice("Não foi possível mudar a ordem. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  const err = (key: keyof CategoryInput) => editing?.errors[key] && <span className={g.fieldError}>{editing.errors[key]}</span>;
  const isSub = Boolean(editing?.input.parent);
  // Departamento com subcategorias não pode virar subcategoria; a lista de destinos exclui a própria categoria.
  const hasChildren = editing?.mode === "editar" && list.some((category) => category.parent === editing.input.slug);

  const row = (category: Category, siblings: readonly Category[], index: number) => {
    const total = count(category.slug);
    const parentHidden = category.parent ? !inMenu(list.find((item) => item.slug === category.parent) ?? category) : false;
    const menuNote = !inMenu(category) ? "fora do menu"
      : parentHidden ? "fora do menu (departamento fora)"
      : products && !activeCount(category.slug) ? "no menu quando tiver produto"
      : "no menu";
    return (
      <tr key={category.slug} data-state="ok">
        <th scope="row">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, paddingLeft: category.parent ? 28 : 0 }}>
            {!category.parent && <CategoryIcon category={category} size={18} />}
            <span>
              <b>{category.parent ? `↳ ${category.name}` : category.name}</b>
              <small>{category.parent ? "Subcategoria" : `Departamento${category.short ? ` · nome no menu: ${category.short}` : ""}`} · {menuNote}</small>
            </span>
          </span>
        </th>
        <td className={g.num}>{total}</td>
        <td className={g.actions}>
          <button type="button" disabled={busy === category.slug || index === 0} onClick={() => move(category, -1)} aria-label={`Subir ${category.name}`} title="Subir"><ArrowUp size={16} aria-hidden="true" /></button>
          <button type="button" disabled={busy === category.slug || index === siblings.length - 1} onClick={() => move(category, 1)} aria-label={`Descer ${category.name}`} title="Descer"><ArrowDown size={16} aria-hidden="true" /></button>
          <button type="button" onClick={() => open("editar", toCategoryInput(category))}>Editar</button>
          {!category.parent && <button type="button" onClick={() => open("novo", toCategoryInput(undefined, category.slug))}>+ Subcategoria</button>}
          <button type="button" disabled={busy === category.slug} onClick={() => remove(category)}>Apagar</button>
          {!category.parent && <a href={`${STORE.basePath}/categoria/${category.slug}`} target="_blank" rel="noopener noreferrer">Ver</a>}
        </td>
      </tr>
    );
  };

  return (
    <section className={g.module} aria-labelledby="gestao-categorias">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-categorias" className={g.title}>Categorias</h2>
          <p className={g.sub}>Marque o que aparece no menu do topo. Subcategorias abrem numa lista ao passar sobre o departamento no menu e viram filtros dentro dele. Na página inicial, o acesso rápido mostra os {QUICK_LIMIT} primeiros departamentos desta lista que têm produto. Categoria sem produto ativo não aparece no menu nem no acesso rápido.</p>
        </div>
        <div className={g.formActions}>
          <button type="button" className={g.primary} onClick={() => open("novo", toCategoryInput())}>+ Novo departamento</button>
        </div>
      </div>

      {editing && (
        <form className={g.productForm} onSubmit={save} noValidate>
          <h3>
            {editing.mode === "novo"
              ? isSub ? `Nova subcategoria em ${list.find((category) => category.slug === editing.input.parent)?.name ?? ""}` : "Novo departamento"
              : `Editar · ${list.find((category) => category.slug === editing.input.slug)?.name ?? editing.input.name}`}
          </h3>
          <div className={g.formGrid}>
            <label>Nome<input value={editing.input.name} maxLength={CATEGORY_LIMITS.name} required onChange={(e) => update("name", e.target.value)} placeholder={isSub ? "Ex.: Chaves de fenda" : "Ex.: Ferramentas manuais"} />{err("name")}{err("slug")}</label>
            <label>Fica em
              <select value={editing.input.parent} disabled={hasChildren} onChange={(e) => update("parent", e.target.value)}>
                <option value="">Nenhum (é um departamento)</option>
                {tops.filter((category) => category.slug !== editing.input.slug).map((category) => <option key={category.slug} value={category.slug}>Dentro de {category.name}</option>)}
              </select>
              {hasChildren && <small>Tem subcategorias, então continua sendo departamento.</small>}
              {editing.mode === "editar" && !hasChildren && <small>Os produtos acompanham a categoria se ela mudar de lugar.</small>}
              {err("parent")}
            </label>
            {!isSub && (
              <>
                <label>Nome curto no menu (opcional)<input value={editing.input.short} maxLength={CATEGORY_LIMITS.short} onChange={(e) => update("short", e.target.value)} placeholder="Ex.: Manuais" /><small>Sem ele, o menu mostra o nome.</small></label>
                <label>Ícone da lista
                  <select value={editing.input.icon} onChange={(e) => update("icon", e.target.value)}>
                    {ICON_KEYS.map((icon) => <option key={icon} value={icon}>{ICON_LABELS[icon]}</option>)}
                  </select>
                  <small>{editing.input.iconImage ? "Usado só se tirar o ícone enviado." : "Aparece no menu e na página inicial."}</small>
                  {err("icon")}
                </label>
                <div>
                  <label htmlFor="categoria-icone">Ou envie um ícone (opcional)</label>
                  <div className={g.addRow} style={{ alignItems: "center", marginTop: 4 }}>
                    <span className={g.iconPreview}><CategoryIcon category={{ icon: editing.input.icon as Category["icon"], iconImage: editing.input.iconImage || undefined }} size={40} /></span>
                    <input id="categoria-icone" type="file" accept="image/png,image/svg+xml,image/webp,image/jpeg" disabled={uploading} onChange={(e) => { uploadIcon(e.target.files?.[0]); e.target.value = ""; }} />
                    {editing.input.iconImage && <button type="button" className={g.ghost} onClick={() => update("iconImage", "")}>Tirar</button>}
                  </div>
                  <small>{uploading ? "Enviando…" : "PNG ou SVG com fundo transparente, de preferência quadrado. Fica no lugar do ícone da lista."}</small>
                  {err("iconImage")}
                </div>
              </>
            )}
            <label className={g.check}><input type="checkbox" checked={editing.input.menu} onChange={(e) => update("menu", e.target.checked)} />Mostrar no menu principal</label>
            <p className={g.wide}>
              <small>{isSub
                ? "Aparece na lista do departamento no menu do topo, se tiver produto ativo."
                : "Só aparece se tiver produto ativo."}</small>
              {err("menu")}
            </p>
            {editing.mode === "editar" && <p className={g.wide}><small>Link da página: {STORE.basePath}/categoria/{editing.input.slug}. O link não muda ao renomear.</small></p>}
          </div>
          <div className={g.formActions}>
            <button type="submit" className={g.primary} disabled={busy === "form" || uploading}>{busy === "form" ? "Salvando…" : "Salvar"}</button>
            <button type="button" className={g.ghost} onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <p className={g.notice} role="status">{notice}</p>
      {!categories && <p className={g.empty}>Carregando as categorias…</p>}

      {categories && (
        <div className={g.tableWrap}>
          <table className={g.table}>
            <caption className={g.srOnly}>Departamentos e subcategorias</caption>
            <thead><tr><th scope="col">Categoria</th><th scope="col">Produtos</th><th scope="col"><span className={g.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {tops.length === 0 && <tr><td colSpan={3} className={g.empty}>Nenhuma categoria ainda. Crie o primeiro departamento.</td></tr>}
              {tops.map((top, index) => {
                const subs = subcategoriesOf(list, top.slug);
                return (
                  <Fragment key={top.slug}>
                    {row(top, tops, index)}
                    {subs.map((child, childIndex) => row(child, subs, childIndex))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
