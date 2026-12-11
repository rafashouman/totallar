"use client";

import { useState } from "react";
import { BadgeCheck, MapPin, MessageCircle, Pencil, Plus, Search, Store, Truck, Weight } from "lucide-react";
import { closeFerragemOrder, deleteFerragemOrder, setFerragemOrderStatus, setFerragemPanelNote, type PanelResult } from "@/app/actions/ferragemPainel";
import { STORE, installmentText, money, streetLine } from "./catalog-data";
import { formatCep } from "./delivery";
import { EnviarPedido } from "./EnviarPedido";
import { FecharPedido } from "./FecharPedido";
import { OrderEditor } from "./OrderEditor";
import { PagamentoPedido } from "./PagamentoPedido";
import { paymentLabel, type PanelOrder, type PaymentMethod } from "./order-model";
import { NOTE_PANEL_MAX, ORDER_STATUSES, isOpen, nextStep, statusHint, statusLabel, type OrderStatus } from "./order-status";
import { dayKey, normalize, whatsAppTo, whenOf } from "./panel-utils";
import type { AdminProduct } from "./product-form";
import type { AdminService } from "./service-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const FILTERS = [
  { id: "abertos", label: "Em aberto", match: (status: OrderStatus) => isOpen(status), empty: "Nenhum pedido em aberto." },
  { id: "novo", label: "Novos", match: (status: OrderStatus) => status === "novo", empty: "Nenhum pedido novo." },
  { id: "pendencia", label: "Com pendência", match: (status: OrderStatus) => status === "pendencia", empty: "Nenhum pedido com pendência." },
  { id: "entregue", label: "Fechados", match: (status: OrderStatus) => status === "entregue", empty: "Nenhum pedido fechado ainda." },
  { id: "cancelado", label: "Cancelados", match: (status: OrderStatus) => status === "cancelado", empty: "Nenhum pedido cancelado." },
  { id: "todos", label: "Todos", match: () => true, empty: "Nenhum pedido registrado." },
] as const;

export type FilterId = (typeof FILTERS)[number]["id"];

/** Fila de pedidos: situação, edição, fechamento como venda e reenvio do PDF. */
export function PedidosTab({ orders, updatedAt, mail, paymentLink, query, setQuery, filter, setFilter, notice, setNotice, products, services, reload, onExpired }: {
  orders: readonly PanelOrder[];
  updatedAt: number;
  mail: boolean;
  paymentLink: string;
  query: string;
  setQuery: (value: string) => void;
  filter: FilterId;
  setFilter: (value: FilterId) => void;
  notice: string;
  setNotice: (value: string) => void;
  products: readonly AdminProduct[] | null;
  services: readonly AdminService[] | null;
  reload: () => Promise<void>;
  onExpired: () => void;
}) {
  const [busy, setBusy] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [closing, setClosing] = useState<PanelOrder | null>(null);
  const [editing, setEditing] = useState<PanelOrder | "novo" | null>(null);

  async function act(order: PanelOrder, action: () => Promise<PanelResult>, done: string) {
    setBusy(order.id);
    setNotice("");
    try {
      const result = await action();
      if (result === "expirou") { onExpired(); return; }
      setNotice({
        ok: done,
        sumiu: `O pedido ${order.code} não existe mais.`,
        mudou: `O pedido ${order.code} já tinha sido fechado.`,
        pagamento: "Confira a forma de pagamento e o valor.",
        venda: `O pedido ${order.code} é uma venda. Cancele a venda antes de apagar.`,
      }[result]);
      await reload();
    } catch {
      setNotice(`Não foi possível alterar o pedido ${order.code}. Tente de novo.`);
    } finally {
      setBusy("");
    }
  }

  const move = (order: PanelOrder, to: OrderStatus) =>
    act(order, () => setFerragemOrderStatus(order.id, to), `Pedido ${order.code}: ${statusLabel(to, order.mode)}.`);

  async function close(order: PanelOrder, method: PaymentMethod, amount: number) {
    await act(order, () => closeFerragemOrder(order.id, method, amount), `Venda de ${money(amount)} registrada (${order.code}).`);
    setClosing(null);
  }

  async function saveNote(order: PanelOrder) {
    const note = drafts[order.id];
    if (note === undefined || note === order.panelNote) return;
    await act(order, () => setFerragemPanelNote(order.id, note), `Anotação do pedido ${order.code} salva.`);
    setDrafts((current) => {
      const next = { ...current };
      delete next[order.id];
      return next;
    });
  }

  const active = FILTERS.find((option) => option.id === filter)!;
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const shown = orders.filter((order) => {
    if (!active.match(order.status)) return false;
    if (!terms.length) return true;
    const haystack = normalize(`${order.code} ${order.customer.name} ${order.customer.phone} ${order.address?.district ?? ""} ${order.items.map((item) => item.name).join(" ")}`);
    return terms.every((term) => haystack.includes(term));
  });
  // Em aberto é uma fila: quem pediu primeiro aparece primeiro.
  if (filter === "abertos" || filter === "novo" || filter === "pendencia") shown.reverse();
  const today = dayKey(updatedAt);
  const arrived = orders.filter((order) => order.status !== "cancelado" && dayKey(order.createdAt) === today);
  const sold = orders.filter((order) => order.closedAt && dayKey(order.closedAt) === today);
  const count = (status: OrderStatus) => orders.filter((order) => order.status === status).length;

  return (
    <section aria-label="Pedidos">
      <dl className={p.stats}>
        <div><dt>Vendas hoje</dt><dd>{money(sold.reduce((sum, order) => sum + (order.payment?.amount ?? 0), 0))}</dd><span>{sold.length === 1 ? "1 pedido fechado" : `${sold.length} pedidos fechados`}</span></div>
        <div data-tone="novo"><dt>Novos</dt><dd>{count("novo")}</dd><span>{arrived.length} {arrived.length === 1 ? "chegou" : "chegaram"} hoje</span></div>
        <div data-tone="andamento"><dt>Em andamento</dt><dd>{count("andamento") + count("pronto")}</dd><span>separando ou a caminho</span></div>
        <div data-tone="pendencia"><dt>Com pendência</dt><dd>{count("pendencia")}</dd><span>precisam de atenção</span></div>
      </dl>

      <div className={p.toolbar}>
        <div className={p.filters} role="group" aria-label="Filtrar pedidos">
          {FILTERS.map((option) => (
            <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => setFilter(option.id)}>
              {option.label} <span>{orders.filter((order) => option.match(order.status)).length}</span>
            </button>
          ))}
        </div>
        <div className={p.toolbarEnd}>
          <div className={s.searchBox}>
            <Search size={18} aria-hidden="true" />
            <label htmlFor="painel-busca" className={s.srOnly}>Buscar pedido</label>
            <input id="painel-busca" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Código, cliente, bairro ou produto" autoComplete="off" />
          </div>
          <button type="button" className={p.strong} onClick={() => setEditing("novo")}><Plus size={18} aria-hidden="true" />Novo pedido</button>
        </div>
      </div>

      <p className={p.notice} role="status">{notice}</p>
      {shown.length === 0 && <p className={p.empty}>{terms.length ? "Nenhum pedido com essa busca." : active.empty}</p>}

      <ul className={p.grid}>
        {shown.map((order) => {
          const step = nextStep(order.status, order.mode);
          const working = busy === order.id;
          const draft = drafts[order.id] ?? order.panelNote;
          return (
            <li key={order.id} className={p.card} data-status={order.status} aria-busy={working}>
              <div className={p.cardHead}>
                <h2>{order.code}</h2>
                <span className={p.status} data-status={order.status}>{statusLabel(order.status, order.mode)}</span>
                <time dateTime={new Date(order.createdAt).toISOString()}>{whenOf(order.createdAt)}</time>
              </div>

              <div className={p.customer}>
                <p className={p.mode}>
                  {order.mode === "entrega" ? <Truck size={18} aria-hidden="true" /> : <Store size={18} aria-hidden="true" />}
                  {order.mode === "entrega" ? "Entrega" : "Retirada na loja"}
                </p>
                <p>
                  <strong>{order.customer.name}</strong>{order.customer.phone && ` · ${order.customer.phone}`}
                  {order.hasAccount && <span className={p.tag}>com conta</span>}
                  {order.origin === "balcao" && <span className={p.tag}>lançado pela loja</span>}
                </p>
                {order.address && (
                  <>
                    <p>{streetLine(order.address)} – {[order.address.district, order.address.city].filter(Boolean).join(", ")}{order.address.cep && ` · CEP ${formatCep(order.address.cep)}`}</p>
                    {order.address.reference && <p>Referência: {order.address.reference}</p>}
                    {order.eta && isOpen(order.status) && <p>Prazo informado: <strong>{order.eta}</strong></p>}
                    {order.address.map && (
                      <a href={order.address.map} target="_blank" rel="noopener noreferrer" className={s.mapPreview}>
                        <MapPin size={16} aria-hidden="true" />
                        {order.address.coords ? "Ver localização exata no mapa" : "Ver endereço no mapa"}
                        <span className={s.srOnly}> (abre em nova aba)</span>
                      </a>
                    )}
                  </>
                )}
              </div>

              <ul className={p.items}>
                {order.items.map((item, index) => (
                  <li key={index}>
                    <span>
                      {item.qty}x {item.name}
                      {item.heavy && <Weight size={14} aria-label="produto pesado" className={p.heavy} />}
                      <small>cód. {item.sku}</small>
                    </span>
                    <span>{money(item.cashPrice * item.qty)}</span>
                  </li>
                ))}
                {order.discount > 0 && <li><span>Desconto</span><span>- {money(order.discount)}</span></li>}
                {order.mode === "entrega" && (
                  <li>
                    <span>Frete{order.freight ? " (produto pesado)" : ""}</span>
                    <span>{order.freight ? money(order.freight) : "Grátis"}</span>
                  </li>
                )}
              </ul>

              <div className={p.total}>
                <span>
                  À vista no Pix<small>ou {installmentText(order.cardTotal)} (total {money(order.cardTotal)})</small>
                </span>
                <strong>{money(order.cashTotal)}</strong>
              </div>

              <PagamentoPedido order={order} defaultLink={paymentLink} disabled={working} onNotice={setNotice} onExpired={onExpired} onSent={reload} />

              {order.payment && (
                <p className={p.paid}><BadgeCheck size={18} aria-hidden="true" />Venda: {money(order.payment.amount)} · {paymentLabel[order.payment.method]}{order.closedAt && ` · ${whenOf(order.closedAt)}`}</p>
              )}

              {order.note && <p className={p.customerNote}>Observação do cliente: {order.note}</p>}

              <div className={p.statusField}>
                <label htmlFor={`status-${order.id}`}>Situação</label>
                <select
                  id={`status-${order.id}`}
                  value={order.status}
                  disabled={working}
                  onChange={(event) => { const to = event.target.value as OrderStatus; if (to === "entregue") setClosing(order); else move(order, to); }}
                >
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>{statusLabel(status, order.mode)}</option>
                  ))}
                </select>
                <p>{statusHint(order.status, order.mode)}</p>
              </div>

              <div className={p.noteField}>
                <label htmlFor={`anotacao-${order.id}`}>Anotação da loja <small>(o cliente não vê)</small></label>
                <textarea
                  id={`anotacao-${order.id}`}
                  rows={2}
                  maxLength={NOTE_PANEL_MAX}
                  value={draft}
                  placeholder={order.status === "pendencia" ? "O que está pendente? Ex.: sem cimento CP II, cliente vai trocar por CP III" : "Ex.: entregar depois das 14 h"}
                  onChange={(event) => setDrafts({ ...drafts, [order.id]: event.target.value })}
                />
                {draft !== order.panelNote && (
                  <button type="button" className={p.ghost} disabled={working} onClick={() => saveNote(order)}>Salvar anotação</button>
                )}
              </div>

              <div className={p.actions}>
                {step ? (
                  <button type="button" className={s.primary} disabled={working} onClick={() => (step.to === "entregue" ? setClosing(order) : move(order, step.to))}>{step.label}</button>
                ) : (
                  <button type="button" className={p.ghost} disabled={working} onClick={() => {
                    if (order.status !== "entregue" || window.confirm(`Reabrir o pedido ${order.code}? A venda é estornada e o estoque volta.`)) move(order, "andamento");
                  }}>Reabrir pedido</button>
                )}
                {isOpen(order.status) && order.status !== "pendencia" && (
                  <button type="button" className={p.warn} disabled={working} onClick={() => move(order, "pendencia")}>Marcar pendência</button>
                )}
                {isOpen(order.status) && (
                  <button type="button" className={p.ghost} disabled={working} onClick={() => setEditing(order)}><Pencil size={18} aria-hidden="true" />Editar<span className={s.srOnly}> {order.code}</span></button>
                )}
                {order.customer.phone && (
                  <a className={p.ghost} href={whatsAppTo(order.customer.phone, `Olá, ${order.customer.name.split(" ")[0]}! Aqui é da ${STORE.name}, sobre o seu pedido ${order.code}:`)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={18} aria-hidden="true" />Chamar cliente
                    <span className={s.srOnly}> {order.customer.name} no WhatsApp (abre em nova aba)</span>
                  </a>
                )}
                <button
                  type="button"
                  className={p.danger}
                  disabled={working}
                  onClick={() => {
                    if (isOpen(order.status)) {
                      if (window.confirm(`Cancelar o pedido ${order.code}?`)) move(order, "cancelado");
                    } else if (order.status === "entregue") {
                      if (window.confirm(`Cancelar a venda do pedido ${order.code}? O valor sai das vendas e o estoque volta.`)) move(order, "cancelado");
                    } else if (window.confirm(`Apagar o pedido ${order.code}? Não dá para desfazer.`)) {
                      act(order, () => deleteFerragemOrder(order.id), `Pedido ${order.code} apagado.`);
                    }
                  }}
                >
                  {isOpen(order.status) ? "Cancelar" : order.status === "entregue" ? "Cancelar venda" : "Apagar"}
                </button>
              </div>

              <EnviarPedido order={order} mail={mail} disabled={working} onNotice={setNotice} onExpired={onExpired} onSent={reload} />

              {order.history.length > 1 && (
                <details className={p.history}>
                  <summary>Histórico</summary>
                  <ol>
                    {order.history.map((entry, index) => (
                      <li key={index}><time dateTime={new Date(entry.at).toISOString()}>{whenOf(entry.at)}</time> {entry.text ?? statusLabel(entry.status, order.mode)}</li>
                    ))}
                  </ol>
                </details>
              )}
            </li>
          );
        })}
      </ul>

      {closing && <FecharPedido order={closing} busy={busy === closing.id} onClose={() => setClosing(null)} onConfirm={(method, amount) => close(closing, method, amount)} />}
      {editing && (
        <OrderEditor
          order={editing === "novo" ? null : editing}
          products={products}
          services={services}
          onClose={() => setEditing(null)}
          onExpired={onExpired}
          onSaved={(message) => { setEditing(null); setNotice(message); reload(); }}
        />
      )}
    </section>
  );
}
