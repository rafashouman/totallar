"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import { deleteFerragemRental, listFerragemRentals, moveFerragemRental, saveFerragemRental } from "@/app/actions/ferragemLocacao";
import g from "@/components/gestao/gestao.module.css";
import { money } from "./catalog-data";
import { PhotoField } from "./PhotoField";
import { RENTAL_LIMITS as L, fromRentalInput, toRentalInput, type AdminRental, type RentalErrors, type RentalInput } from "./rental-model";

type Editing = { isNew: boolean; input: RentalInput; errors: RentalErrors };

/** Ferramentas para alugar, com o valor da diária. As que estão na loja aparecem em /locacao. */
export function LocacaoAdmin({ onExpired }: { onExpired: () => void }) {
  const [list, setList] = useState<AdminRental[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await listFerragemRentals();
      if (result === null) onExpired();
      else setList(result);
    } catch {
      setNotice("Não conseguimos buscar as ferramentas. Confira a internet e o banco de dados.");
    }
  }, [onExpired]);

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    return () => window.clearTimeout(first);
  }, [load]);

  function open(rental?: AdminRental) {
    setEditing({ isNew: !rental, input: toRentalInput(rental), errors: {} });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const update = (patch: Partial<RentalInput>) =>
    setEditing((current) => current && { ...current, input: { ...current.input, ...patch }, errors: {} });

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const check = fromRentalInput(editing.input, editing.isNew);
    if (!check.rental) { setEditing({ ...editing, errors: check.errors }); return; }
    setBusy("form");
    try {
      const result = await saveFerragemRental(editing.input, editing.isNew);
      if (result.ok) {
        setNotice(`${check.rental.name}: salvo.`);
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
      setNotice(result === "ok" ? done : "Essa ferramenta não existe mais.");
      await load();
    } catch {
      setNotice("Não deu certo. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  function remove(item: AdminRental) {
    if (window.confirm(`Apagar ${item.name}? Não dá para desfazer.`)) void run(item.slug, () => deleteFerragemRental(item.slug), `${item.name}: apagada.`);
  }

  const err = (key: keyof RentalInput) => editing?.errors[key] && <span className={g.fieldError}>{editing.errors[key]}</span>;

  return (
    <section className={g.module} aria-labelledby="gestao-locacao">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-locacao" className={g.title}>Ferramentas para locação</h2>
          <p className={g.sub}>
            Cada ferramenta aparece na página de locação com o valor da diária. O cliente consulta a disponibilidade pelo WhatsApp:
            a locação não entra no carrinho nem mexe no estoque.
          </p>
        </div>
        <div className={g.formActions}>
          <a className={g.ghost} href="/locacao" target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" /> Ver a página<span className={g.srOnly}> (abre em nova aba)</span></a>
          <button type="button" className={g.primary} onClick={() => open()}>+ Nova ferramenta</button>
        </div>
      </div>

      {editing && (
        <form className={g.productForm} onSubmit={save} noValidate>
          <h3>{editing.isNew ? "Nova ferramenta" : `Editar · ${editing.input.name}`}</h3>
          <div className={g.formGrid}>
            <label className={g.wide}>Nome<input value={editing.input.name} maxLength={L.name} onChange={(e) => update({ name: e.target.value })} placeholder="Ex.: Furadeira de impacto 650 W" />{err("name")}</label>
            <label>Valor da diária<input inputMode="decimal" value={editing.input.price} onChange={(e) => update({ price: e.target.value })} placeholder="30,00" />{err("price")}</label>
            <label className={g.check}><input type="checkbox" checked={editing.input.active} onChange={(e) => update({ active: e.target.checked })} />Mostrar na página de locação</label>
            <label className={g.wide}>Descrição (opcional)<textarea rows={3} value={editing.input.summary} maxLength={L.summary} onChange={(e) => update({ summary: e.target.value })} /></label>
            <label className={g.wide}>Uso indicado (opcional, um por linha, até {L.uses})<textarea rows={4} value={editing.input.uses} onChange={(e) => update({ uses: e.target.value })} placeholder={"Montagem de móveis\nInstalação de acessórios"} /></label>
            <PhotoField
              value={editing.input.image} onChange={(image) => update({ image })} onExpired={onExpired} error={editing.errors.image}
              hint="JPG, PNG ou WebP, até 12 MB. Sem foto, aparece um ícone."
            />
          </div>
          <div className={g.formActions}>
            <button type="submit" className={g.primary} disabled={busy === "form"}>{busy === "form" ? "Salvando…" : "Salvar"}</button>
            <button type="button" className={g.ghost} onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <p className={g.notice} role="status">{notice}</p>
      {!list && <p className={g.empty}>Carregando as ferramentas…</p>}
      {list && (
        <div className={g.tableWrap}>
          <table className={g.table}>
            <caption className={g.srOnly}>Ferramentas para locação</caption>
            <thead><tr><th scope="col">Ferramenta</th><th scope="col">Diária</th><th scope="col">Situação</th><th scope="col"><span className={g.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={4} className={g.empty}>Nenhuma ferramenta ainda.</td></tr>}
              {list.map((item, index) => (
                <tr key={item.slug} data-state={item.active ? "ok" : "sem-controle"}>
                  <th scope="row"><b>{item.name}</b>{item.summary && <small>{item.summary}</small>}</th>
                  <td className={g.num}>{money(item.price)}</td>
                  <td><span className={g.badge} data-state={item.active ? "ok" : "sem-controle"}>{item.active ? "Na loja" : "Fora da loja"}</span></td>
                  <td className={g.actions}>
                    <button type="button" disabled={Boolean(busy) || index === 0} onClick={() => run(item.slug, () => moveFerragemRental(item.slug, -1))} aria-label={`Subir ${item.name}`} title="Subir"><ArrowUp size={16} aria-hidden="true" /></button>
                    <button type="button" disabled={Boolean(busy) || index === list.length - 1} onClick={() => run(item.slug, () => moveFerragemRental(item.slug, 1))} aria-label={`Descer ${item.name}`} title="Descer"><ArrowDown size={16} aria-hidden="true" /></button>
                    <button type="button" onClick={() => open(item)}>Editar</button>
                    <button type="button" disabled={Boolean(busy)} onClick={() => remove(item)}>Apagar</button>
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
