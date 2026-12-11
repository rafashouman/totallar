"use client";

import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { deleteFerragemService, moveFerragemService, saveFerragemService } from "@/app/actions/ferragemServicos";
import g from "@/components/gestao/gestao.module.css";
import { money } from "./catalog-data";
import type { AdminProduct } from "./product-form";
import { SERVICE_LIMITS, fromServiceInput, toServiceInput, type AdminService, type ServiceErrors, type ServiceInput } from "./service-form";

type Editing = { mode: "novo" | "editar"; input: ServiceInput; errors: ServiceErrors };

/** Serviços da loja (instalação de chuveiro, hidráulica…), com preço por serviço. O produto escolhe quais oferece no cadastro dele. */
export function ServicosAdmin({ services, products, reload, onExpired }: {
  services: readonly AdminService[] | null;
  products: readonly AdminProduct[] | null;
  reload: () => Promise<void>;
  onExpired: () => void;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const list = services ?? [];
  const usedBy = (slug: string) => (products ?? []).filter((product) => product.services?.includes(slug)).length;

  function open(mode: Editing["mode"], input: ServiceInput) {
    setEditing({ mode, input, errors: {} });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function update(patch: Partial<ServiceInput>) {
    setEditing((current) => current && { ...current, input: { ...current.input, ...patch }, errors: {} });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const isNew = editing.mode === "novo";
    const check = fromServiceInput(editing.input, list, isNew);
    if (!check.service) { setEditing({ ...editing, errors: check.errors }); return; }
    setBusy("form");
    try {
      const result = await saveFerragemService(editing.input, isNew);
      if (result.ok) {
        setNotice(`${check.service.name} ${isNew ? "criado" : "atualizado"}.`);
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

  async function remove(service: AdminService) {
    const users = usedBy(service.slug);
    if (!window.confirm(`Apagar o serviço ${service.name}?${users ? ` Ele sai de ${users} ${users === 1 ? "produto" : "produtos"}.` : ""} Pedidos antigos continuam com ele. Não dá para desfazer.`)) return;
    setBusy(service.slug);
    setNotice("");
    try {
      const result = await deleteFerragemService(service.slug);
      if (!result.ok) {
        if (result.reason === "expirou") { onExpired(); return; }
        setNotice("Esse serviço não existe mais.");
      } else {
        setNotice(`${service.name} foi apagado.`);
      }
      await reload();
    } catch {
      setNotice("Não foi possível apagar. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  async function move(service: AdminService, direction: -1 | 1) {
    setBusy(service.slug);
    try {
      const result = await moveFerragemService(service.slug, direction);
      if (result === "expirou") { onExpired(); return; }
      await reload();
    } catch {
      setNotice("Não foi possível mudar a ordem. Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  const err = (key: keyof ServiceInput) => editing?.errors[key] && <span className={g.fieldError}>{editing.errors[key]}</span>;

  return (
    <section className={g.module} aria-labelledby="gestao-servicos">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-servicos" className={g.title}>Serviços</h2>
          <p className={g.sub}>
            Serviços que a loja faz, como instalação de chuveiro ou instalação hidráulica, com o preço de cada um. No cadastro do produto você marca
            quais serviços ele oferece; na página do produto o cliente inclui o serviço junto, e ele vai no carrinho e no pedido. Serviço não tem estoque.
          </p>
        </div>
        <div className={g.formActions}>
          <button type="button" className={g.primary} onClick={() => open("novo", toServiceInput())}>+ Novo serviço</button>
        </div>
      </div>

      {editing && (
        <form className={g.productForm} onSubmit={save} noValidate>
          <h3>{editing.mode === "novo" ? "Novo serviço" : `Editar · ${list.find((item) => item.slug === editing.input.slug)?.name ?? editing.input.name}`}</h3>
          <div className={g.formGrid}>
            <label className={g.wide}>Nome<input value={editing.input.name} maxLength={SERVICE_LIMITS.name} required onChange={(e) => update({ name: e.target.value })} placeholder="Ex.: Instalação de chuveiro" />{err("name")}{err("slug")}</label>
            <label>Preço por serviço<input inputMode="decimal" value={editing.input.price} onChange={(e) => update({ price: e.target.value })} placeholder="80,00" /><small>Vale à vista e no cartão.</small>{err("price")}</label>
            <label className={g.check}><input type="checkbox" checked={editing.input.active} onChange={(e) => update({ active: e.target.checked })} />Oferecer na loja</label>
            <label className={g.wide}>O que está incluído (opcional)<textarea rows={2} value={editing.input.summary} maxLength={SERVICE_LIMITS.summary} onChange={(e) => update({ summary: e.target.value })} placeholder="Ex.: Mão de obra para instalar no ponto elétrico existente. Não inclui material extra." />{err("summary")}</label>
          </div>
          <div className={g.formActions}>
            <button type="submit" className={g.primary} disabled={busy === "form"}>{busy === "form" ? "Salvando…" : "Salvar"}</button>
            <button type="button" className={g.ghost} onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <p className={g.notice} role="status">{notice}</p>
      {!services && <p className={g.empty}>Carregando os serviços…</p>}

      {services && (
        <div className={g.tableWrap}>
          <table className={g.table}>
            <caption className={g.srOnly}>Serviços cadastrados</caption>
            <thead><tr><th scope="col">Serviço</th><th scope="col">Preço</th><th scope="col">Produtos</th><th scope="col">Situação</th><th scope="col"><span className={g.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={5} className={g.empty}>Nenhum serviço ainda. Crie o primeiro, como &quot;Instalação de chuveiro&quot;.</td></tr>}
              {list.map((service, index) => (
                <tr key={service.slug} data-state={service.active ? "ok" : "sem-controle"}>
                  <th scope="row"><b>{service.name}</b>{service.summary && <small>{service.summary}</small>}</th>
                  <td className={g.num}>{money(service.price)}</td>
                  <td className={g.num}>{usedBy(service.slug)}</td>
                  <td><span className={g.badge} data-state={service.active ? "ok" : "sem-controle"}>{service.active ? "Na loja" : "Fora da loja"}</span></td>
                  <td className={g.actions}>
                    <button type="button" disabled={busy === service.slug || index === 0} onClick={() => move(service, -1)} aria-label={`Subir ${service.name}`} title="Subir"><ArrowUp size={16} aria-hidden="true" /></button>
                    <button type="button" disabled={busy === service.slug || index === list.length - 1} onClick={() => move(service, 1)} aria-label={`Descer ${service.name}`} title="Descer"><ArrowDown size={16} aria-hidden="true" /></button>
                    <button type="button" onClick={() => open("editar", toServiceInput(service))}>Editar</button>
                    <button type="button" disabled={busy === service.slug} onClick={() => remove(service)}>Apagar</button>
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
