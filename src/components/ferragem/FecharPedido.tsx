"use client";

import { useState, type FormEvent } from "react";
import { money, planText } from "./catalog-data";
import { Dialogo } from "./Dialogo";
import { PAYMENT_METHODS, paymentLabel, usesCardPrice, type PanelOrder, type PaymentMethod } from "./order-model";
import { statusLabel } from "./order-status";
import { moneyInput, parseMoney } from "./product-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

/** Fecha o pedido e registra a venda: como o cliente pagou e quanto entrou. */
export function FecharPedido({ order, busy, onClose, onConfirm }: {
  order: PanelOrder;
  busy: boolean;
  onClose: () => void;
  onConfirm: (method: PaymentMethod, amount: number) => void;
}) {
  // Quem pediu parcelado (link ou maquininha) paga no crédito; a loja pode trocar.
  const [method, setMethod] = useState<PaymentMethod>(order.pay && order.pay.choice !== "avista" ? "credito" : "pix");
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState("");
  const expected = usesCardPrice(method) ? order.cardTotal : order.cashTotal;
  const text = typed ?? moneyInput(expected);

  function submit(event: FormEvent) {
    event.preventDefault();
    const amount = text.trim() === "0" ? 0 : parseMoney(text);
    if (amount === "erro" || amount === null) { setError("Informe o valor recebido, como 129,90."); return; }
    onConfirm(method, amount);
  }

  return (
    <Dialogo title={`Fechar ${order.code}`} onClose={onClose}>
      <form className={p.form} onSubmit={submit}>
        <p className={p.lead}>O pedido vira “{statusLabel("entregue", order.mode).toLowerCase()}”, entra nas vendas de hoje e dá baixa no estoque.</p>
        {order.pay && <p className={p.lead}>O cliente escolheu: <strong>{planText(order.pay, order, order.mode)}</strong>.</p>}
        <fieldset className={p.choices}>
          <legend>Como o cliente pagou?</legend>
          {PAYMENT_METHODS.map((option) => (
            <label key={option}>
              <input type="radio" name="forma" checked={method === option} onChange={() => { setMethod(option); setTyped(null); }} />
              <span>{paymentLabel[option]}</span>
            </label>
          ))}
        </fieldset>
        <div className={s.addressField}>
          <label htmlFor="fechar-valor">Valor recebido (R$)</label>
          <input id="fechar-valor" inputMode="decimal" value={text} onChange={(event) => { setTyped(event.target.value); setError(""); }} aria-invalid={Boolean(error)} aria-describedby="fechar-dica" />
          <p id="fechar-dica" className={s.checkoutNote}>Total do pedido {usesCardPrice(method) ? "no cartão" : "à vista"}: {money(expected)}. Mude se combinou outro valor.</p>
          {error && <p className={s.fieldError} role="alert">{error}</p>}
        </div>
        <div className={p.formActions}>
          <button type="submit" className={s.primary} disabled={busy}>{busy ? "Registrando…" : "Registrar venda"}</button>
          <button type="button" className={p.ghost} onClick={onClose}>Voltar</button>
        </div>
      </form>
    </Dialogo>
  );
}
