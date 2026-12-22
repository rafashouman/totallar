"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { saveFerragemOrder } from "@/app/actions/ferragemPainel";
import type { AccountAddress } from "./account-hint";
import { AddressFields } from "./AddressFields";
import { CASH_PLAN, MAX_QTY, installmentsAllowed, installmentsFor, machinePlace, money, nameWithOption, readPlan, serviceSku, splitText, stockKeyOf, variationOf, type PayChoice } from "./catalog-data";
import { Dialogo } from "./Dialogo";
import { parseDraft, suggestedFreight, totalsOf, type OrderItem, type PanelOrder } from "./order-model";
import { NOTE_PANEL_MAX, type OrderMode } from "./order-status";
import { normalize } from "./panel-utils";
import { moneyInput, parseMoney, type AdminProduct } from "./product-form";
import type { AdminService } from "./service-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

type Line = { key: number; item: Omit<OrderItem, "cashPrice" | "cardPrice" | "qty">; qty: string; cash: string; card: string };

const NO_ADDRESS: AccountAddress = { cep: "", street: "", number: "", district: "", city: "", reference: "" };
let nextKey = 1;

const toLine = (item: OrderItem): Line => ({
  key: nextKey++,
  item: {
    slug: item.slug, sku: item.sku, name: item.name, heavy: item.heavy,
    ...(item.parts?.length ? { parts: item.parts } : {}), ...(item.service ? { service: true as const } : {}), ...(item.option ? { option: item.option } : {}),
  },
  qty: String(item.qty), cash: moneyInput(item.cashPrice) || "0", card: moneyInput(item.cardPrice) || "0",
});

/**
 * Uma escolha da busca: produto (o combo leva os itens dele, para a baixa no estoque) ou serviço.
 * Produto com variação aparece uma vez por opção, com o preço dela; a baixa sai do saldo da opção.
 */
type Found = { key: string; sub: string; active: boolean; item: Omit<OrderItem, "qty"> };

const productChoices = (product: AdminProduct): Found[] => {
  const base = { slug: product.slug, sku: product.sku, heavy: Boolean(product.heavy) };
  const variation = variationOf(product);
  if (variation) {
    return variation.options.map((item) => ({
      key: stockKeyOf(product.sku, item.option), sub: product.sku, active: product.active,
      item: { ...base, name: nameWithOption(product, item.option), cashPrice: item.cashPrice, cardPrice: item.cardPrice, option: item.option },
    }));
  }
  return [{
    key: product.sku, sub: `${product.sku}${product.combo?.length ? " · combo" : ""}`, active: product.active,
    item: { ...base, name: product.name, cashPrice: product.cashPrice, cardPrice: product.cardPrice, ...(product.combo?.length ? { parts: product.combo } : {}) },
  }];
};

const serviceChoice = (service: AdminService): Found => ({
  key: serviceSku(service.slug), sub: "serviço", active: service.active,
  item: { slug: service.slug, sku: serviceSku(service.slug), name: service.name, cashPrice: service.price, cardPrice: service.price, heavy: false, service: true },
});

/** Texto do campo em centavos; vazio vale zero e texto inválido vira NaN (a validação recusa). */
const cents = (text: string) => {
  const value = parseMoney(text);
  return value === "erro" ? (Number(text.replace(",", ".")) === 0 ? 0 : NaN) : value ?? 0;
};

/** Edição completa de um pedido ou lançamento de um novo (balcão e WhatsApp). */
export function OrderEditor({ order, products, services, onClose, onSaved, onExpired }: {
  order: PanelOrder | null;
  products: readonly AdminProduct[] | null;
  services: readonly AdminService[] | null;
  onClose: () => void;
  onSaved: (message: string) => void;
  onExpired: () => void;
}) {
  const [lines, setLines] = useState<Line[]>(() => (order?.items ?? []).map(toLine));
  const [customer, setCustomer] = useState(order?.customer ?? { name: "", phone: "", email: "" });
  const [mode, setMode] = useState<OrderMode>(order?.mode ?? "retirada");
  const [address, setAddress] = useState<AccountAddress>(() => {
    const a = order?.address;
    return a ? { cep: a.cep, street: a.street, number: a.number, district: a.district, city: a.city, reference: a.reference } : NO_ADDRESS;
  });
  const [freight, setFreight] = useState(order ? moneyInput(order.freight) || "0" : "0");
  const [discount, setDiscount] = useState(order ? moneyInput(order.discount) || "0" : "0");
  const [note, setNote] = useState(order?.note ?? "");
  const [pay, setPay] = useState(order?.pay ?? CASH_PLAN);
  const [panelNote, setPanelNote] = useState(order?.panelNote ?? "");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const touch = <T,>(set: (value: T) => void) => (value: T) => { setDirty(true); setError(""); set(value); };

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const close = () => { if (!dirty || window.confirm("Sair sem salvar as mudanças?")) onClose(); };

  const items: OrderItem[] = lines.map((line) => ({ ...line.item, qty: Number(line.qty), cashPrice: cents(line.cash), cardPrice: cents(line.card) }));
  const totals = totalsOf(items, cents(freight), cents(discount));
  const card = Number.isNaN(totals.cardTotal) ? 0 : totals.cardTotal;
  const plan = readPlan(pay, card);
  const suggested = suggestedFreight(items, mode);
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (text: string) => terms.every((term) => normalize(text).includes(term));
  const found: Found[] = terms.length
    ? [
      ...(products ?? []).filter((product) => matches(`${product.name} ${product.sku} ${product.brand} ${product.barcode ?? ""}`)).flatMap(productChoices),
      ...(services ?? []).filter((service) => matches(`${service.name} serviço servico instalação instalacao`)).map(serviceChoice),
    ].slice(0, 8)
    : [];

  function add({ item }: Found) {
    setDirty(true);
    setQuery("");
    setLines((current) => {
      const same = current.find((line) => line.item.sku === item.sku && Boolean(line.item.service) === Boolean(item.service) && line.item.option === item.option);
      if (same) return current.map((line) => (line === same ? { ...line, qty: String(Math.min(MAX_QTY, (Number(line.qty) || 0) + 1)) } : line));
      return [...current, toLine({ ...item, qty: 1 })];
    });
  }

  const change = (key: number, patch: Partial<Line>) => { setDirty(true); setError(""); setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line))); };

  async function save(event: FormEvent) {
    event.preventDefault();
    const draft = { customer, mode, address, items, freight: cents(freight), discount: cents(discount), note, panelNote, pay: plan };
    const check = parseDraft(draft);
    if (!check.draft) { setError(check.error); return; }
    setBusy(true);
    setError("");
    try {
      const result = await saveFerragemOrder(order?.id ?? null, order?.version ?? 0, check.draft);
      if (result.ok) { onSaved(order ? `Pedido ${order.code} atualizado.` : `Pedido ${result.code} lançado.`); return; }
      if (result.reason === "expirou") { onExpired(); return; }
      setError({
        sumiu: "Este pedido não existe mais.",
        mudou: "Este pedido mudou enquanto você editava. Feche, confira e edite de novo.",
        fechado: "Este pedido está fechado ou cancelado. Reabra antes de editar.",
        erro: result.message || "Confira os campos e tente de novo.",
      }[result.reason]);
    } catch {
      setError("Sem conexão. Nada foi perdido: tente salvar de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialogo title={order ? `Editar ${order.code}` : "Novo pedido"} wide onClose={close}>
      <form className={p.editor} onSubmit={save} noValidate>
        <section className={p.editorItems} aria-labelledby="editor-produtos">
          <h3 id="editor-produtos">Produtos</h3>
          <div className={p.finder}>
            <div className={s.searchBox}>
              <Search size={18} aria-hidden="true" />
              <label htmlFor="editor-busca" className={s.srOnly}>Adicionar produto</label>
              <input
                id="editor-busca" type="search" value={query} autoComplete="off" placeholder="Adicionar produto ou serviço por nome, código ou código de barras"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (found[0]) add(found[0]); } }}
              />
            </div>
            {terms.length > 0 && (
              <ul className={p.found}>
                {found.length === 0 && <li><p>{products ? "Nenhum produto ou serviço com essa busca." : "Carregando produtos…"}</p></li>}
                {found.map((choice) => (
                  <li key={choice.key}>
                    <button type="button" onClick={() => add(choice)}>
                      <Plus size={16} aria-hidden="true" />
                      <span>{choice.item.name}<small>{choice.sub}{choice.active ? "" : " · fora da loja"}</small></span>
                      <b>{money(choice.item.cashPrice)}</b>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {lines.length === 0 && <p className={p.empty}>Busque acima para incluir o primeiro produto.</p>}
          <ul className={p.lines}>
            {lines.map((line) => (
              <li key={line.key}>
                <div className={p.lineName}><strong>{line.item.name}</strong><small>{line.item.service ? "Serviço" : line.item.sku}{line.item.parts?.length ? ` · combo (${line.item.parts.map((part) => `${part.qty}x ${part.sku}`).join(", ")})` : ""}{line.item.heavy ? " · produto pesado" : ""}</small></div>
                <label>Qtd<input type="number" min={1} max={MAX_QTY} inputMode="numeric" value={line.qty} onChange={(event) => change(line.key, { qty: event.target.value })} /></label>
                <label>À vista<input inputMode="decimal" value={line.cash} onChange={(event) => change(line.key, { cash: event.target.value })} /></label>
                <label>Cartão<input inputMode="decimal" value={line.card} onChange={(event) => change(line.key, { card: event.target.value })} /></label>
                <button type="button" onClick={() => { setDirty(true); setLines(lines.filter((other) => other !== line)); }} aria-label={`Tirar ${line.item.name}`}><Trash2 size={18} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <div className={s.fieldPair} data-even="">
            <div className={s.addressField}><label htmlFor="editor-desconto">Desconto (R$)</label><input id="editor-desconto" inputMode="decimal" value={discount} onChange={(event) => touch(setDiscount)(event.target.value)} /></div>
            <div className={s.addressField}>
              <label htmlFor="editor-frete">Frete (R$)</label>
              <input id="editor-frete" inputMode="decimal" value={freight} onChange={(event) => touch(setFreight)(event.target.value)} />
              {cents(freight) !== suggested && <button type="button" className={s.linkButton} onClick={() => touch(setFreight)(moneyInput(suggested) || "0")}>Usar {suggested ? money(suggested) : "sem frete"}</button>}
            </div>
          </div>
          <dl className={p.editorTotals} aria-live="polite">
            <div><dt>À vista no Pix</dt><dd>{Number.isNaN(totals.cashTotal) ? "—" : money(totals.cashTotal)}</dd></div>
            <div><dt>No cartão</dt><dd>{Number.isNaN(totals.cardTotal) ? "—" : money(totals.cardTotal)}</dd></div>
          </dl>
        </section>

        <section className={p.editorSide} aria-labelledby="editor-cliente">
          <h3 id="editor-cliente">Cliente e entrega</h3>
          <div className={s.addressField}><label htmlFor="editor-nome">Nome</label><input id="editor-nome" value={customer.name} maxLength={120} onChange={(event) => touch(setCustomer)({ ...customer, name: event.target.value })} /></div>
          <div className={s.fieldPair} data-even="">
            <div className={s.addressField}><label htmlFor="editor-fone">WhatsApp</label><input id="editor-fone" type="tel" value={customer.phone} maxLength={20} onChange={(event) => touch(setCustomer)({ ...customer, phone: event.target.value })} /></div>
            <div className={s.addressField}><label htmlFor="editor-email">E-mail (opcional)</label><input id="editor-email" type="email" value={customer.email} maxLength={180} onChange={(event) => touch(setCustomer)({ ...customer, email: event.target.value })} /></div>
          </div>
          <div className={p.segmented} role="group" aria-label="Forma de receber">
            <button type="button" aria-pressed={mode === "entrega"} onClick={() => touch(setMode)("entrega")}>Entrega</button>
            <button type="button" aria-pressed={mode === "retirada"} onClick={() => touch(setMode)("retirada")}>Retirada</button>
          </div>
          {mode === "entrega" && <AddressFields prefix="editor" value={address} onChange={touch(setAddress)} heavy={items.some((item) => item.heavy)} />}
          <div className={s.fieldPair} data-even="">
            <div className={s.addressField}>
              <label htmlFor="editor-pagamento">Pagamento</label>
              <select id="editor-pagamento" value={plan.choice} onChange={(event) => touch(setPay)(readPlan({ choice: event.target.value as PayChoice }, card))}>
                <option value="avista">À vista</option>
                <option value="link">Link de pagamento (1x)</option>
                <option value="maquininha">Maquininha {machinePlace(mode)}</option>
              </select>
            </div>
            {installmentsAllowed(plan.choice) && (
              <div className={s.addressField}>
                <label htmlFor="editor-parcelas">Parcelas</label>
                <select id="editor-parcelas" value={plan.installments} onChange={(event) => touch(setPay)({ choice: plan.choice, installments: Number(event.target.value) })}>
                  {Array.from({ length: installmentsFor(card).count }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{splitText(card, count)}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className={p.noteField}><label htmlFor="editor-obs">Observação do cliente</label><textarea id="editor-obs" rows={2} maxLength={300} value={note} onChange={(event) => touch(setNote)(event.target.value)} /></div>
          <div className={p.noteField}><label htmlFor="editor-interna">Anotação da loja <small>(o cliente não vê)</small></label><textarea id="editor-interna" rows={2} maxLength={NOTE_PANEL_MAX} value={panelNote} onChange={(event) => touch(setPanelNote)(event.target.value)} /></div>
        </section>

        <div className={p.editorFoot}>
          {error && <p className={s.fieldError} role="alert">{error}</p>}
          <div className={p.formActions}>
            <button type="submit" className={s.primary} disabled={busy}>{busy ? "Salvando…" : order ? "Salvar pedido" : "Lançar pedido"}</button>
            <button type="button" className={p.ghost} onClick={close}>Cancelar</button>
          </div>
        </div>
      </form>
    </Dialogo>
  );
}
