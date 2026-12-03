"use client";

import { useState } from "react";
import { Download, Printer, Search } from "lucide-react";
import { STORE, money, planText } from "./catalog-data";
import { paymentLabel, type PanelOrder } from "./order-model";
import { ORDER_STATUSES, isOpen, statusLabel, type OrderStatus } from "./order-status";
import { csvMoney, dateOf, downloadCsv, normalize, whenOf } from "./panel-utils";
import { PeriodBar, useReport } from "./Periodo";
import { longDay } from "./sales-report";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const SHOWN = 200;

/** Tempo médio do pedido ao fechamento, em palavras. */
function pace(orders: readonly PanelOrder[]) {
  const closed = orders.filter((order) => order.closedAt);
  if (!closed.length) return "";
  const hours = closed.reduce((sum, order) => sum + (order.closedAt! - order.createdAt), 0) / closed.length / 3_600_000;
  return hours < 1 ? `${Math.max(1, Math.round(hours * 60))} min` : hours < 48 ? `${Math.round(hours)} h` : `${(hours / 24).toFixed(1).replace(".", ",")} dias`;
}

const value = (order: PanelOrder) => order.payment?.amount ?? order.cashTotal;
const sum = (orders: readonly PanelOrder[]) => money(orders.reduce((total, order) => total + value(order), 0));
const filterLabel = (status: OrderStatus) => (status === "entregue" ? "Entregue ou retirado" : status === "pronto" ? "Pronto ou a caminho" : statusLabel(status, "entrega"));

/** Relatório de pedidos recebidos: filtros, totais, CSV e impressão (ou PDF pelo navegador). */
export function RelatorioTab({ onExpired, onOpen }: { onExpired: () => void; onOpen: (code: string) => void }) {
  const state = useReport(onExpired);
  const { data, error, loading } = state;
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [mode, setMode] = useState("");
  const [origin, setOrigin] = useState("");
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);

  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const list = (data?.report.orders ?? []).filter((order) => {
    if ((status && order.status !== status) || (mode && order.mode !== mode) || (origin && order.origin !== origin)) return false;
    if (!terms.length) return true;
    const haystack = normalize(`${order.code} ${order.customer.name} ${order.customer.phone} ${order.address?.district ?? ""} ${order.items.map((item) => `${item.name} ${item.sku}`).join(" ")}`);
    return terms.every((term) => haystack.includes(term));
  });
  const closed = list.filter((order) => order.status === "entregue");
  const cancelled = list.filter((order) => order.status === "cancelado");
  const open = list.filter((order) => isOpen(order.status));
  const average = pace(list);
  const range = data ? `${longDay(data.period.from)} a ${longDay(data.period.to)}` : "";

  function exportCsv() {
    if (!data) return;
    downloadCsv(`pedidos-${data.period.from}-a-${data.period.to}.csv`, [
      ["Pedido", "Feito em", "Situação", "Origem", "Cliente", "WhatsApp", "E-mail", "Recebimento", "CEP", "Bairro", "Cidade", "Produtos", "Frete", "Desconto", "Total à vista", "Total no cartão", "Quer pagar", "Pagamento", "Valor recebido", "Fechado em"],
      ...list.map((order) => [
        order.code, whenOf(order.createdAt).replace(", ", " "), statusLabel(order.status, order.mode), order.origin === "balcao" ? "Lançado pela loja" : "Site",
        order.customer.name, order.customer.phone, order.customer.email, order.mode === "entrega" ? "Entrega" : "Retirada",
        order.address?.cep ?? "", order.address?.district ?? "", order.address?.city ?? "", order.items.map((item) => `${item.qty}x ${item.name}`).join(" | "),
        csvMoney(order.freight), csvMoney(order.discount), csvMoney(order.cashTotal), csvMoney(order.cardTotal),
        order.pay ? planText(order.pay, order, order.mode) : "", order.payment ? paymentLabel[order.payment.method] : "", order.payment ? csvMoney(order.payment.amount) : "", order.closedAt ? whenOf(order.closedAt).replace(", ", " ") : "",
      ]),
    ]);
  }

  function print() {
    setAll(true);
    window.setTimeout(() => window.print(), 100);
  }

  return (
    <section className={p.printArea} aria-label="Relatório de pedidos" aria-busy={loading}>
      <p className={p.printTitle}>{STORE.name} · Relatório de pedidos · {range}</p>
      <PeriodBar {...state} />
      <div className={p.reportFilters}>
        <label>Situação
          <select value={status} onChange={(event) => setStatus(event.target.value as OrderStatus | "")}>
            <option value="">Todas</option>
            {ORDER_STATUSES.map((option) => <option key={option} value={option}>{filterLabel(option)}</option>)}
          </select>
        </label>
        <label>Recebimento
          <select value={mode} onChange={(event) => setMode(event.target.value)}><option value="">Todos</option><option value="entrega">Entrega</option><option value="retirada">Retirada</option></select>
        </label>
        <label>Origem
          <select value={origin} onChange={(event) => setOrigin(event.target.value)}><option value="">Todas</option><option value="site">Site</option><option value="balcao">Lançado pela loja</option></select>
        </label>
        <div className={s.searchBox}>
          <Search size={18} aria-hidden="true" />
          <label htmlFor="relatorio-busca" className={s.srOnly}>Buscar no relatório</label>
          <input id="relatorio-busca" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cliente, bairro, produto ou código" autoComplete="off" />
        </div>
        <div className={p.reportActions}>
          <button type="button" className={p.ghost} onClick={exportCsv} disabled={!list.length}><Download size={16} aria-hidden="true" />CSV</button>
          <button type="button" className={p.ghost} onClick={print} disabled={!list.length}><Printer size={16} aria-hidden="true" />Imprimir</button>
        </div>
      </div>
      {error && <p className={s.fieldError} role="alert">{error}</p>}
      {!data ? <p className={p.empty}>{error ? "Sem dados para mostrar." : "Buscando os pedidos…"}</p> : (
        <div data-loading={loading || undefined} className={p.dash}>
          <dl className={p.stats}>
            <div><dt>Pedidos</dt><dd>{list.length}</dd><span>{sum(list)}</span></div>
            <div data-tone="feito"><dt>Viraram venda</dt><dd>{closed.length}</dd><span>{list.length > 0 && `${Math.round((closed.length / list.length) * 100)}% dos pedidos · `}{sum(closed)}</span></div>
            <div data-tone="andamento"><dt>Em aberto</dt><dd>{open.length}</dd><span>{sum(open)}</span></div>
            <div data-tone="pendencia"><dt>Cancelados</dt><dd>{cancelled.length}</dd><span>{sum(cancelled)}</span></div>
          </dl>
          <p className={p.muted}>
            {average && `Do pedido ao fechamento: ${average} em média. `}
            Pedidos em aberto ou cancelados são apagados depois de {STORE.retentionDays} dias; os que viraram venda ficam 5 anos.
          </p>
          <div className={p.tableWrap}>
            <table className={p.table}>
              <caption className={s.srOnly}>Pedidos, {range}</caption>
              <thead>
                <tr><th scope="col">Pedido</th><th scope="col">Data</th><th scope="col">Situação</th><th scope="col">Cliente</th><th scope="col">Recebimento</th><th scope="col">Pagamento</th><th scope="col">Total</th><th scope="col" className={p.noPrint}><span className={s.srOnly}>PDF</span></th></tr>
              </thead>
              <tbody>
                {list.length === 0 && <tr><td colSpan={8}>Nenhum pedido com esses filtros.</td></tr>}
                {(all ? list : list.slice(0, SHOWN)).map((order) => (
                  <tr key={order.id}>
                    <th scope="row"><button type="button" className={s.linkButton} onClick={() => onOpen(order.code)}>{order.code}</button></th>
                    <td>{dateOf(order.createdAt)}</td>
                    <td><span className={p.status} data-status={order.status}>{statusLabel(order.status, order.mode)}</span></td>
                    <td>{order.customer.name}</td>
                    <td>{order.mode === "entrega" ? order.address?.district || "Entrega" : "Retirada"}</td>
                    <td>{order.payment ? paymentLabel[order.payment.method] : "—"}</td>
                    <td>{money(value(order))}</td>
                    <td className={p.noPrint}><a href={`/painel/pedido/${order.id}/pdf`} target="_blank" rel="noopener noreferrer">PDF<span className={s.srOnly}> de {order.code} (abre em nova aba)</span></a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!all && list.length > SHOWN && <p className={p.muted}>Mostrando {SHOWN} de {list.length}. <button type="button" className={s.linkButton} onClick={() => setAll(true)}>Mostrar todos</button></p>}
        </div>
      )}
    </section>
  );
}
