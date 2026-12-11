"use client";

import { Banknote, CreditCard, Link2 } from "lucide-react";
import { installmentsAllowed, installmentsFor, machinePlace, money, splitText, type Delivery, type PayPlan } from "./catalog-data";
import s from "./ferragem.module.css";

/** Como o cliente quer pagar. Nada é cobrado aqui: a loja manda o link ou leva a maquininha. */
export function PaymentChoice({ plan, cashTotal, cardTotal, limit, mode, onChange }: {
  plan: PayPlan;
  cashTotal: number;
  cardTotal: number;
  /** Menor limite de parcelas entre os produtos do carrinho. */
  limit?: number;
  mode: Delivery["mode"];
  onChange: (plan: PayPlan) => void;
}) {
  const max = installmentsFor(cardTotal, limit).count;
  const installments = Math.min(plan.installments, max);
  const upTo = max > 1 ? `até ${max}x` : "só em 1x neste valor";
  const options = [
    { choice: "avista", icon: Banknote, title: "À vista", hint: `Pix, dinheiro ou débito · ${money(cashTotal)}` },
    { choice: "link", icon: Link2, title: "Cartão por link de pagamento", hint: `A loja envia o link no seu WhatsApp · só 1x de ${money(cardTotal)}` },
    { choice: "maquininha", icon: CreditCard, title: `Maquininha ${machinePlace(mode)}`, hint: mode === "retirada" ? `Você passa o cartão no balcão · ${upTo}` : `A maquininha vai com o pedido · ${upTo}` },
  ] as const;

  return (
    <fieldset className={s.receive}>
      <legend>Como você quer pagar?</legend>
      <div className={s.payOptions}>
        {options.map(({ choice, icon: Icon, title, hint }) => (
          <label key={choice} className={s.receiveOption}>
            <input type="radio" name="pagamento" checked={plan.choice === choice} onChange={() => onChange({ choice, installments: !installmentsAllowed(choice) ? 1 : plan.choice === "maquininha" ? installments : max })} />
            <Icon size={22} aria-hidden="true" />
            <span>{title}<small>{hint}</small></span>
          </label>
        ))}
      </div>
      {plan.choice !== "avista" && (
        <div className={s.payPlan}>
          {installmentsAllowed(plan.choice) && <div className={s.addressField}>
            <label htmlFor="pagamento-parcelas">Em quantas vezes</label>
            <select id="pagamento-parcelas" value={installments} onChange={(event) => onChange({ choice: plan.choice, installments: Number(event.target.value) })}>
              {Array.from({ length: max }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{splitText(cardTotal, count)}</option>)}
            </select>
          </div>}
          <p className={s.checkoutNote}>
            Total no cartão: <strong>{money(cardTotal)}</strong>.{" "}
            {plan.choice === "link" ? `Pelo link, o pagamento é em 1x no cartão; para parcelar, escolha a maquininha. O link chega depois que a loja confirmar o pedido.` : "Nada é pago agora."}
          </p>
        </div>
      )}
    </fieldset>
  );
}
