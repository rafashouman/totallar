"use client";

import { useState, type FormEvent } from "react";
import { Banknote, CreditCard, Link2, MessageCircle } from "lucide-react";
import { sendFerragemPaymentLink } from "@/app/actions/ferragemPainel";
import { DEMO_PAYMENT_LINK, STORE, installmentsFor, machinePlace, money, paymentLinkOf, splitText } from "./catalog-data";
import { Dialogo } from "./Dialogo";
import type { PanelOrder } from "./order-model";
import { isOpen } from "./order-status";
import { whatsAppTo, whenOf } from "./panel-utils";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

/** Como o cliente quer pagar e o que a loja precisa fazer: mandar o link ou levar a maquininha. */
export function PagamentoPedido({ order, defaultLink, disabled, onNotice, onExpired, onSent }: {
  order: PanelOrder;
  defaultLink: string;
  disabled: boolean;
  onNotice: (text: string) => void;
  onExpired: () => void;
  onSent: () => void;
}) {
  const [sending, setSending] = useState(false);
  const open = isOpen(order.status);
  const choice = order.pay?.choice;
  const split = order.pay && splitText(order.cardTotal, order.pay.installments);
  const Icon = choice === "link" ? Link2 : choice === "maquininha" ? CreditCard : Banknote;
  const title = choice === "link" ? "Cartão por link de pagamento"
    : choice === "maquininha" ? (order.mode === "entrega" ? "Levar a maquininha na entrega" : `Passar na maquininha ${machinePlace(order.mode)}`)
    : choice === "avista" ? "À vista (Pix, dinheiro ou débito)"
    : "Forma de pagamento a combinar";
  if (!open && !order.pay) return null;

  return (
    <>
      <div className={p.payment} data-choice={choice}>
        <Icon size={20} aria-hidden="true" />
        <p>
          <strong>{title}</strong>
          {choice && choice !== "avista" && <span>{split} · total {money(order.cardTotal)}</span>}
          {open && choice === "link" && <span>{order.payLink ? `Link enviado em ${whenOf(order.payLink.sentAt)}` : "Falta enviar o link"}</span>}
        </p>
        {open && (
          <button type="button" className={choice === "link" && !order.payLink ? p.strong : p.ghost} disabled={disabled} onClick={() => setSending(true)}>
            <Link2 size={16} aria-hidden="true" />{order.payLink ? "Reenviar link" : "Enviar link"}<span className={s.srOnly}> de pagamento do pedido {order.code}</span>
          </button>
        )}
      </div>
      {sending && (
        <EnviarLink
          order={order} defaultLink={defaultLink} onClose={() => setSending(false)} onExpired={onExpired}
          onSent={(message) => { setSending(false); onNotice(message); onSent(); }}
        />
      )}
    </>
  );
}

function EnviarLink({ order, defaultLink, onClose, onSent, onExpired }: {
  order: PanelOrder;
  defaultLink: string;
  onClose: () => void;
  onSent: (message: string) => void;
  onExpired: () => void;
}) {
  const max = installmentsFor(order.cardTotal).count;
  // Link próprio deste pedido volta preenchido; se o anterior era o demonstrativo, vale o da loja de agora.
  const [link, setLink] = useState(order.payLink && order.payLink.url !== DEMO_PAYMENT_LINK ? order.payLink.url : defaultLink);
  const [installments, setInstallments] = useState(order.pay?.choice === "link" ? Math.min(order.pay.installments, max) : max);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const demo = paymentLinkOf(link) === DEMO_PAYMENT_LINK;
  const phone = Boolean(order.customer.phone);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!paymentLinkOf(link)) { setError("Cole o link completo, começando com https://"); return; }
    // A aba abre já no toque: aberta depois da espera, o navegador bloqueia.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    setBusy(true);
    try {
      const result = await sendFerragemPaymentLink(order.id, link, installments);
      if (!result.ok) {
        tab?.close();
        if (result.reason === "expirou") { onExpired(); return; }
        setError(result.message ?? (result.reason === "fechado" ? "Este pedido está fechado ou cancelado." : "Este pedido não existe mais."));
        return;
      }
      const url = whatsAppTo(order.customer.phone, [
        `Olá, ${order.customer.name.split(" ")[0]}! Segue o link para pagar o seu pedido ${order.code} na ${STORE.name}.`,
        `Valor no cartão: ${money(result.amount)}, em ${splitText(result.amount, result.installments)}.`,
        result.url,
        ...(result.demo ? ["(Link demonstrativo: não faz cobrança.)"] : []),
      ].join("\n"));
      if (tab) tab.location.href = url; else window.location.assign(url);
      onSent(`Link de pagamento do pedido ${order.code} pronto no WhatsApp.`);
    } catch {
      tab?.close();
      setError("Sem conexão. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialogo title={`Link de pagamento ${order.code}`} onClose={onClose}>
      <form className={p.form} onSubmit={submit} noValidate>
        <p className={p.lead}>Valor a cobrar no cartão: <strong>{money(order.cardTotal)}</strong>. Gere o link com este valor no seu meio de pagamento e cole abaixo.</p>
        <div className={s.addressField}>
          <label htmlFor="link-endereco">Link de pagamento</label>
          <input id="link-endereco" type="text" inputMode="url" value={link} maxLength={500} spellCheck={false} autoCapitalize="none" onChange={(event) => { setLink(event.target.value); setError(""); }} aria-invalid={Boolean(error)} aria-describedby="link-dica" />
          <p id="link-dica" className={s.checkoutNote}>{demo ? "Este é o link demonstrativo: abre uma página de exemplo e não cobra nada." : "Confira se o link é deste pedido e deste valor."}</p>
        </div>
        <div className={s.addressField}>
          <label htmlFor="link-parcelas">Parcelas</label>
          <select id="link-parcelas" value={installments} onChange={(event) => setInstallments(Number(event.target.value))}>
            {Array.from({ length: max }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{splitText(order.cardTotal, count)}</option>)}
          </select>
        </div>
        {!phone && <p className={s.fieldError} role="alert">O pedido está sem WhatsApp. Toque em Editar e informe o número.</p>}
        {error && <p className={s.fieldError} role="alert">{error}</p>}
        <div className={p.formActions}>
          <button type="submit" className={s.primary} disabled={busy || !phone}><MessageCircle size={18} aria-hidden="true" />{busy ? "Preparando…" : "Enviar no WhatsApp"}</button>
          <button type="button" className={p.ghost} onClick={onClose}>Voltar</button>
        </div>
      </form>
    </Dialogo>
  );
}
