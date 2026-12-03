"use client";

import { useEffect, useState } from "react";
import { Download, KeyRound, MessageCircle, Search } from "lucide-react";
import { customerResetLink, listFerragemCustomers, type PanelCustomer } from "@/app/actions/ferragemPainel";
import { STORE, money } from "./catalog-data";
import { csvMoney, dateOf, downloadCsv, normalize, whatsAppTo } from "./panel-utils";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

/** Clientes com conta: quem são, quanto já compraram e ajuda com a senha. */
export function ClientesTab({ onExpired }: { onExpired: () => void }) {
  const [list, setList] = useState<PanelCustomer[] | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    listFerragemCustomers()
      .then((result) => { if (!alive) return; if (result) setList(result); else onExpired(); })
      .catch(() => { if (alive) setError("Não conseguimos buscar os clientes. Confira a internet e o banco de dados."); });
    return () => { alive = false; };
  }, [onExpired]);

  async function sendReset(customer: PanelCustomer) {
    if (!window.confirm(`Gerar um link de nova senha para ${customer.name}? Confirme antes que é a própria pessoa: quem abrir o link entra na conta.`)) return;
    // A aba abre já no toque: aberta depois da espera, o navegador bloqueia.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const result = await customerResetLink(customer.id);
      if (!result.ok) {
        tab?.close();
        if (result.reason === "expirou") onExpired(); else setNotice("Essa conta não existe mais.");
        return;
      }
      const url = whatsAppTo(customer.phone, `Olá, ${customer.name.split(" ")[0]}! Para criar uma nova senha na ${STORE.name}, abra este link em até 30 minutos (só vale uma vez):\n${result.url}`);
      if (tab) tab.location.href = url; else window.location.assign(url);
      setNotice(`Link de nova senha pronto no WhatsApp de ${customer.name}.`);
    } catch {
      tab?.close();
      setNotice("Não foi possível gerar o link. Tente de novo.");
    }
  }

  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const shown = (list ?? []).filter((customer) => {
    const haystack = normalize(`${customer.name} ${customer.email} ${customer.phone} ${customer.city}`);
    return terms.every((term) => haystack.includes(term));
  });

  const exportCsv = () => downloadCsv("clientes.csv", [
    ["Nome", "E-mail", "WhatsApp", "Bairro e cidade", "Conta criada em", "Pedidos", "Comprou"],
    ...shown.map((c) => [c.name, c.email, c.phone, c.city, dateOf(c.createdAt), c.orders, csvMoney(c.bought)]),
  ]);

  return (
    <section aria-label="Clientes">
      <div className={p.reportFilters}>
        <div className={s.searchBox}>
          <Search size={18} aria-hidden="true" />
          <label htmlFor="clientes-busca" className={s.srOnly}>Buscar cliente</label>
          <input id="clientes-busca" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, e-mail, WhatsApp ou bairro" autoComplete="off" />
        </div>
        <div className={p.reportActions}>
          <button type="button" className={p.ghost} disabled={!shown.length} onClick={exportCsv}><Download size={16} aria-hidden="true" />CSV</button>
        </div>
      </div>
      <p className={p.notice} role="status">{notice}</p>
      {error && <p className={s.fieldError} role="alert">{error}</p>}
      {!list && !error && <p className={p.empty}>Buscando os clientes…</p>}
      {list && (
        <div className={p.tableWrap}>
          <table className={p.table}>
            <caption className={s.srOnly}>Clientes com conta no site</caption>
            <thead><tr><th scope="col">Cliente</th><th scope="col">Contato</th><th scope="col">Onde</th><th scope="col">Pedidos</th><th scope="col">Comprou</th><th scope="col"><span className={s.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={6}>{list.length ? "Nenhum cliente com essa busca." : "Ninguém criou conta ainda."}</td></tr>}
              {shown.map((customer) => (
                <tr key={customer.id}>
                  <th scope="row">{customer.name}<small>desde {dateOf(customer.createdAt)}</small></th>
                  <td>{customer.phone}<small>{customer.email}</small></td>
                  <td>{customer.city || "—"}</td>
                  <td>{customer.orders}{customer.lastOrder && <small>último em {dateOf(customer.lastOrder)}</small>}</td>
                  <td>{money(customer.bought)}</td>
                  <td>
                    <div className={p.rowActions}>
                      <a href={whatsAppTo(customer.phone, `Olá, ${customer.name.split(" ")[0]}! Aqui é da ${STORE.name}.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden="true" />WhatsApp<span className={s.srOnly}> de {customer.name} (abre em nova aba)</span></a>
                      <button type="button" onClick={() => sendReset(customer)}><KeyRound size={16} aria-hidden="true" />Nova senha<span className={s.srOnly}> para {customer.name}</span></button>
                    </div>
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
