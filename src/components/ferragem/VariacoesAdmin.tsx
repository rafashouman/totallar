"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { deleteFerragemVariation, moveFerragemVariation, saveFerragemVariation } from "@/app/actions/ferragemVariacoes";
import g from "@/components/gestao/gestao.module.css";
import type { AdminProduct } from "./product-form";
import { LIMITS } from "./product-form";
import { fromVariationInput, splitOptions, toVariationInput, type VariationErrors, type VariationInput, type VariationType } from "./variation-form";

type Editing = { mode: "novo" | "editar"; input: VariationInput; errors: VariationErrors };

/** Tipos de variação (Tensão, Cor, Litros…) e as opções de cada um. O produto escolhe um tipo no cadastro dele. */
export function VariacoesAdmin({ types, products, reload, onExpired }: {
  types: readonly VariationType[] | null;
  products: readonly AdminProduct[] | null;
  reload: () => Promise<void>;
  onExpired: () => void;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [option, setOption] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const list = types ?? [];
  const usedBy = (name: string) => (products ?? []).filter((product) => product.variation?.name === name).length;

  function open(mode: Editing["mode"], input: VariationInput) {
    setEditing({ mode, input, errors: {} });
    setOption("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function update(patch: Partial<VariationInput>) {
    setEditing((current) => current && { ...current, input: { ...current.input, ...patch }, errors: {} });
  }

  /** Junta as opções digitadas (várias de uma vez, separadas por vírgula ou ponto e vírgula), sem repetir. */
  function withTyped(options: readonly string[]) {
    const next = [...options];
    for (const text of splitOptions(option)) {
      if (!next.some((item) => item.toLowerCase() === text.toLowerCase())) next.push(text);
    }
    return next;
  }

  function addOption() {
    if (!editing) return;
    update({ options: withTyped(editing.input.options) });
    setOption("");
  }

  function onOptionKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addOption();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    // Opções digitadas e não incluídas ainda: entram junto.
    const input = { ...editing.input, options: withTyped(editing.input.options) };
    const isNew = editing.mode === "novo";
    const check = fromVariationInput(input, list, isNew);
    if (!check.type) { setEditing({ ...editing, input, errors: check.errors }); return; }
    const before = list.find((type) => type.slug === input.slug);
    const removed = before ? before.options.filter((item) => !check.type!.options.includes(item)) : [];
    const users = before ? usedBy(before.name) : 0;
    if (removed.length && users && !window.confirm(`Tirar ${removed.join(", ")}? Os produtos que usam ${before!.name} perdem essa opção, e o saldo dela vai para a primeira opção que ficar.`)) return;
    setBusy("form");
    try {
      const result = await saveFerragemVariation(input, isNew);
      if (result.ok) {
        setNotice(`${check.type.name} ${isNew ? "criada" : "atualizada"}.${!isNew && users ? " Os produtos que usam esta variação já mostram a mudança." : ""}`);
        setEditing(null);
        setOption("");
        await reload();
        return;
      }
      if (result.reason === "expirou") { onExpired(); return; }
      setEditing({ ...editing, input, errors: result.errors ?? {} });
      if (result.message) setNotice(result.message);
    } catch {
      setNotice("Não foi possível salvar. Confira a internet e tente de novo.");
    } finally {
      setBusy("");
    }
  }

  async function remove(type: VariationType) {
    const users = usedBy(type.name);
    if (!window.confirm(`Apagar a variação ${type.name}?${users ? ` Ela sai de ${users} ${users === 1 ? "produto" : "produtos"}: o saldo das opções volta para o produto e o preço fica o da opção mais barata.` : ""} Não dá para desfazer.`)) return;
    setBusy(type.slug);
    setNotice("");
    try {
      const result = await deleteFerragemVariation(type.slug);
      if (!result.ok) {
        if (result.reason === "expirou") { onExpired(); return; }
        setNotice("Essa variação não existe mais.");
      } else {
        setNotice(`${type.name} foi apagada.`);
      }
      await reload();
    } catch {
      setNotice("Não foi possível apagar. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  async function move(type: VariationType, direction: -1 | 1) {
    setBusy(type.slug);
    try {
      const result = await moveFerragemVariation(type.slug, direction);
      if (result === "expirou") { onExpired(); return; }
      await reload();
    } catch {
      setNotice("Não foi possível mudar a ordem. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  const err = (key: keyof VariationInput) => editing?.errors[key] && <span className={g.fieldError}>{editing.errors[key]}</span>;

  return (
    <section className={g.module} aria-labelledby="gestao-variacoes">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-variacoes" className={g.title}>Variações</h2>
          <p className={g.sub}>
            Tipos de variação (como Tensão, Cor ou Litros) e as opções de cada um. No cadastro do produto você escolhe uma variação e marca as opções que ele tem,
            cada uma com preço e estoque próprios. Na loja o cliente escolhe a opção antes de pôr no carrinho, e a escolha vai escrita no pedido e dá baixa no estoque dela.
          </p>
        </div>
        <div className={g.formActions}>
          <button type="button" className={g.primary} onClick={() => open("novo", toVariationInput())}>+ Nova variação</button>
        </div>
      </div>

      {editing && (
        <form className={g.productForm} onSubmit={save} noValidate>
          <h3>{editing.mode === "novo" ? "Nova variação" : `Editar · ${list.find((type) => type.slug === editing.input.slug)?.name ?? editing.input.name}`}</h3>
          <div className={g.formGrid}>
            <label>Nome<input value={editing.input.name} maxLength={LIMITS.optionText} required onChange={(e) => update({ name: e.target.value })} placeholder="Ex.: Tensão, Cor, Tamanho" />{err("name")}{err("slug")}</label>
            <div className={g.wide}>
              <label htmlFor="variacao-opcao">Opções</label>
              <ul className={g.chips} aria-label="Opções desta variação">
                {editing.input.options.map((item, index) => (
                  <li key={item} className={g.chip}>
                    {item}
                    <button type="button" aria-label={`Tirar ${item}`} title="Tirar" onClick={() => update({ options: editing.input.options.filter((_, at) => at !== index) })}><X size={14} aria-hidden="true" /></button>
                  </li>
                ))}
                {editing.input.options.length === 0 && <li><small>Nenhuma opção ainda.</small></li>}
              </ul>
              <div className={g.addRow} style={{ marginTop: 8 }}>
                <input id="variacao-opcao" value={option} maxLength={2000} onChange={(e) => setOption(e.target.value)} onKeyDown={onOptionKey} placeholder="Ex.: 110 V, 220 V; Bivolt" />
                <button type="button" className={g.ghost} onClick={addOption}>+ Incluir opções</button>
              </div>
              <small>Dá para incluir várias de uma vez, separando por vírgula ou ponto e vírgula (110 V, 220 V; Bivolt). Vírgula entre números fica no valor: 0,9 L é uma opção só. Toque em Enter para incluir. Até {LIMITS.options} opções.</small>
              {err("options")}
            </div>
          </div>
          <div className={g.formActions}>
            <button type="submit" className={g.primary} disabled={busy === "form"}>{busy === "form" ? "Salvando…" : "Salvar"}</button>
            <button type="button" className={g.ghost} onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <p className={g.notice} role="status">{notice}</p>
      {!types && <p className={g.empty}>Carregando as variações…</p>}

      {types && (
        <div className={g.tableWrap}>
          <table className={g.table}>
            <caption className={g.srOnly}>Tipos de variação</caption>
            <thead><tr><th scope="col">Variação</th><th scope="col">Produtos</th><th scope="col"><span className={g.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={3} className={g.empty}>Nenhuma variação ainda. Crie a primeira.</td></tr>}
              {list.map((type, index) => (
                <tr key={type.slug} data-state="ok">
                  <th scope="row"><b>{type.name}</b><small>{type.options.join(" · ")}</small></th>
                  <td className={g.num}>{usedBy(type.name)}</td>
                  <td className={g.actions}>
                    <button type="button" disabled={busy === type.slug || index === 0} onClick={() => move(type, -1)} aria-label={`Subir ${type.name}`} title="Subir"><ArrowUp size={16} aria-hidden="true" /></button>
                    <button type="button" disabled={busy === type.slug || index === list.length - 1} onClick={() => move(type, 1)} aria-label={`Descer ${type.name}`} title="Descer"><ArrowDown size={16} aria-hidden="true" /></button>
                    <button type="button" onClick={() => open("editar", toVariationInput(type))}>Editar</button>
                    <button type="button" disabled={busy === type.slug} onClick={() => remove(type)}>Apagar</button>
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
