"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { deleteFerragemPage, listFerragemPages, moveFerragemPage, saveFerragemPage } from "@/app/actions/ferragemPaginas";
import g from "@/components/gestao/gestao.module.css";
import { STORE } from "./catalog-data";
import { PageBody } from "./PageBody";
import { PAGE_LIMITS as L, fromPageInput, pageSlug, toPageInput, type AdminPage, type PageErrors, type PageInput } from "./page-model";
import { PhotoField } from "./PhotoField";

type Editing = { isNew: boolean; input: PageInput; errors: PageErrors };

/** Botões de formatação: o que entra antes e depois do trecho escolhido, e o exemplo quando nada está selecionado. */
const FORMATS = [
  { label: "Título", before: "## ", after: "", sample: "Título", block: true },
  { label: "Subtítulo", before: "### ", after: "", sample: "Subtítulo", block: true },
  { label: "Lista", before: "- ", after: "", sample: "Item da lista", block: true },
  { label: "Negrito", before: "*", after: "*", sample: "texto", block: false },
  { label: "Link", before: "[", after: "](https://)", sample: "texto do link", block: false },
] as const;

/** Páginas novas do site, criadas pela loja: texto, foto e onde o link aparece. */
export function PaginasAdmin({ onExpired }: { onExpired: () => void }) {
  const [list, setList] = useState<AdminPage[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    try {
      const result = await listFerragemPages();
      if (result === null) onExpired();
      else setList(result);
    } catch {
      setNotice("Não conseguimos buscar as páginas. Confira a internet e o banco de dados.");
    }
  }, [onExpired]);

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    return () => window.clearTimeout(first);
  }, [load]);

  function open(page?: AdminPage) {
    setEditing({ isNew: !page, input: toPageInput(page), errors: {} });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const update = (patch: Partial<PageInput>) =>
    setEditing((current) => current && { ...current, input: { ...current.input, ...patch }, errors: {} });

  function format({ before, after, sample, block }: (typeof FORMATS)[number]) {
    const field = bodyRef.current;
    if (!field || !editing) return;
    const { selectionStart: start, selectionEnd: end } = field;
    const text = editing.input.body;
    const chosen = text.slice(start, end) || sample;
    const newLine = block && start > 0 && text[start - 1] !== "\n" ? "\n" : "";
    // Várias linhas escolhidas: marca cada uma.
    const middle = block ? chosen.split("\n").map((row) => (row.trim() ? before + row : row)).join("\n") : before + chosen + after;
    update({ body: text.slice(0, start) + newLine + middle + text.slice(end) });
    const caret = start + newLine.length + middle.length;
    window.requestAnimationFrame(() => { field.focus(); field.setSelectionRange(caret, caret); });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const check = fromPageInput(editing.input, editing.isNew);
    if (!check.page) { setEditing({ ...editing, errors: check.errors }); return; }
    setBusy("form");
    try {
      const result = await saveFerragemPage(editing.input, editing.isNew);
      if (result.ok) {
        setNotice(check.page.active ? `${check.page.title}: publicada em /${check.page.slug}. O link aparece no site em até 1 minuto.` : `${check.page.title}: salva como rascunho. Ainda não aparece no site.`);
        setEditing(null);
        await load();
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

  async function run(slug: string, action: () => Promise<"ok" | "expirou" | "sumiu">, done = "") {
    setBusy(slug);
    setNotice("");
    try {
      const result = await action();
      if (result === "expirou") { onExpired(); return; }
      setNotice(result === "ok" ? done : "Essa página não existe mais.");
      await load();
    } catch {
      setNotice("Não deu certo. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  function remove(page: AdminPage) {
    if (!window.confirm(`Apagar a página ${page.title}? Quem tiver o link não abre mais. Não dá para desfazer.`)) return;
    void run(page.slug, () => deleteFerragemPage(page.slug), `${page.title}: apagada.`);
  }

  const err = (key: keyof PageInput) => editing?.errors[key] && <span className={g.fieldError}>{editing.errors[key]}</span>;
  const check = (key: "menu" | "footer" | "whatsapp" | "active", label: string) => editing && (
    <label className={g.check}><input type="checkbox" checked={editing.input[key]} onChange={(e) => update({ [key]: e.target.checked })} />{label}</label>
  );

  return (
    <section className={g.module} aria-labelledby="gestao-paginas">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-paginas" className={g.title}>Páginas do site</h2>
          <p className={g.sub}>
            Crie páginas novas, como promoções, dúvidas frequentes ou garantia. Você escolhe se o link aparece no menu do topo,
            no rodapé ou só para quem receber o endereço.
          </p>
        </div>
        <button type="button" className={g.primary} onClick={() => open()}>+ Nova página</button>
      </div>

      {editing && (
        <form className={g.productForm} onSubmit={save} noValidate>
          <h3>{editing.isNew ? "Nova página" : `Editar · ${editing.input.title}`}</h3>
          <div className={g.formGrid}>
            <label className={g.wide}>Título<input value={editing.input.title} maxLength={L.title} onChange={(e) => update({ title: e.target.value })} placeholder="Ex.: Dúvidas frequentes" />{err("title")}</label>
            <label className={g.wide}>
              Endereço
              <input value={editing.input.slug} maxLength={L.slug} readOnly={!editing.isNew} onChange={(e) => update({ slug: e.target.value })} placeholder="Em branco, usa o título" />
              <small>{STORE.domain}/{(editing.isNew ? pageSlug(editing.input) : editing.input.slug) || "…"} · não muda depois de criada</small>
              {err("slug")}
            </label>
            <label className={g.wide}>Frase de abertura (opcional)<textarea rows={2} value={editing.input.lead} maxLength={L.lead} onChange={(e) => update({ lead: e.target.value })} /><small>Aparece abaixo do título e no resultado do Google.</small></label>
            <div className={`${g.chips} ${g.wide}`} role="group" aria-label="Formatar o texto da página">
              {FORMATS.map((item) => <button key={item.label} type="button" className={g.chipToggle} onClick={() => format(item)}>{item.label}</button>)}
            </div>
            <label className={g.wide}>
              Texto da página
              <textarea
                ref={bodyRef} rows={14} value={editing.input.body} maxLength={L.body} onChange={(e) => update({ body: e.target.value })}
                placeholder={"## Um título\nEscreva o texto aqui. *Negrito* é entre asteriscos, como no WhatsApp.\n\n- Item da lista\n- Outro item"}
              />
              <small>Linha em branco separa parágrafos. Link para outra página do site: use só o final do endereço, como [Serviços](/servicos).</small>
              {err("body")}
            </label>
            <PhotoField
              value={editing.input.image} onChange={(image) => update({ image })} onExpired={onExpired} error={editing.errors.image}
              hint="Aparece inteira, no topo da página. JPG, PNG ou WebP, até 12 MB."
            />
            {check("menu", "Link no menu do topo")}
            {check("footer", "Link no rodapé")}
            {check("whatsapp", "Botão de WhatsApp no fim da página")}
            {check("active", "Publicada (desmarcada, fica como rascunho)")}
          </div>
          {editing.input.body.trim() && <div className={g.pagePreview}><b>Prévia do texto</b><PageBody body={editing.input.body} /></div>}
          <div className={g.formActions}>
            <button type="submit" className={g.primary} disabled={busy === "form"}>{busy === "form" ? "Salvando…" : editing.input.active ? "Salvar e publicar" : "Salvar rascunho"}</button>
            <button type="button" className={g.ghost} onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <p className={g.notice} role="status">{notice}</p>
      {!list && <p className={g.empty}>Carregando as páginas…</p>}
      {list && (
        <div className={g.tableWrap}>
          <table className={g.table}>
            <caption className={g.srOnly}>Páginas criadas</caption>
            <thead><tr><th scope="col">Página</th><th scope="col">Link em</th><th scope="col">Situação</th><th scope="col"><span className={g.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={4} className={g.empty}>Nenhuma página criada ainda.</td></tr>}
              {list.map((page, index) => (
                <tr key={page.slug} data-state={page.active ? "ok" : "sem-controle"}>
                  <th scope="row">
                    <b>{page.title}</b>
                    <small>{page.active ? <a href={`/${page.slug}`} target="_blank" rel="noopener noreferrer">/{page.slug}<span className={g.srOnly}> (abre em nova aba)</span></a> : `/${page.slug}`}</small>
                  </th>
                  <td>{[page.menu && "Menu", page.footer && "Rodapé"].filter(Boolean).join(" e ") || "Só pelo endereço"}</td>
                  <td><span className={g.badge} data-state={page.active ? "ok" : "sem-controle"}>{page.active ? "Publicada" : "Rascunho"}</span></td>
                  <td className={g.actions}>
                    <button type="button" disabled={Boolean(busy) || index === 0} onClick={() => run(page.slug, () => moveFerragemPage(page.slug, -1))} aria-label={`Subir ${page.title}`} title="Subir"><ArrowUp size={16} aria-hidden="true" /></button>
                    <button type="button" disabled={Boolean(busy) || index === list.length - 1} onClick={() => run(page.slug, () => moveFerragemPage(page.slug, 1))} aria-label={`Descer ${page.title}`} title="Descer"><ArrowDown size={16} aria-hidden="true" /></button>
                    <button type="button" onClick={() => open(page)}>Editar</button>
                    <button type="button" disabled={Boolean(busy)} onClick={() => remove(page)}>Apagar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
