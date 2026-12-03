"use client";

import { useState } from "react";
import { Download, FileText, Mail, MessageCircle, Share2 } from "lucide-react";
import { emailFerragemOrder, shareFerragemOrder } from "@/app/actions/ferragemPainel";
import { STORE } from "./catalog-data";
import { useHydrated } from "./cart-store";
import type { PanelOrder } from "./order-model";
import { whatsAppTo } from "./panel-utils";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

/** Reenvio do pedido em PDF: ver, baixar, mandar o link no WhatsApp, por e-mail ou o próprio arquivo (celular). */
export function EnviarPedido({ order, mail, disabled, onNotice, onExpired, onSent }: {
  order: PanelOrder;
  mail: boolean;
  disabled: boolean;
  onNotice: (text: string) => void;
  onExpired: () => void;
  onSent: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const hydrated = useHydrated();
  const pdf = `/painel/pedido/${order.id}/pdf`;
  const canShareFile = hydrated && typeof navigator.canShare === "function" && window.matchMedia("(pointer: coarse)").matches;

  async function sendWhatsApp() {
    // A aba abre já no toque: aberta depois da espera, o navegador bloqueia.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    setBusy(true);
    try {
      const result = await shareFerragemOrder(order.id);
      if (!result.ok) {
        tab?.close();
        if (result.reason === "expirou") onExpired(); else onNotice(`O pedido ${order.code} não existe mais.`);
        return;
      }
      const url = whatsAppTo(order.customer.phone, `Olá, ${order.customer.name.split(" ")[0]}! Segue o seu pedido ${order.code} na ${STORE.name} em PDF:\n${result.url}`);
      if (tab) tab.location.href = url; else window.location.assign(url);
      onNotice(`PDF do pedido ${order.code} pronto no WhatsApp. O link vale 30 dias.`);
      onSent();
    } catch {
      tab?.close();
      onNotice("Não foi possível gerar o link. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function sendMail() {
    setBusy(true);
    try {
      const result = await emailFerragemOrder(order.id);
      if (result.reason === "expirou") { onExpired(); return; }
      onNotice(result.ok ? `PDF do pedido ${order.code} enviado para ${order.customer.email}.` : "O e-mail não saiu. Confira o endereço e a configuração de e-mail.");
      if (result.ok) onSent();
    } catch {
      onNotice("O e-mail não saiu. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function shareFile() {
    setBusy(true);
    try {
      const response = await fetch(`${pdf}?baixar=1`);
      if (!response.ok) throw new Error("pdf");
      const file = new File([await response.blob()], `pedido-${order.code}.pdf`, { type: "application/pdf" });
      if (!navigator.canShare({ files: [file] })) throw new Error("share");
      await navigator.share({ files: [file], title: `Pedido ${order.code}` });
    } catch (error) {
      if ((error as Error).name !== "AbortError") onNotice("Este aparelho não compartilhou o arquivo. Use Baixar.");
    } finally {
      setBusy(false);
    }
  }

  const off = disabled || busy;
  return (
    <div className={p.send}>
      <p><FileText size={16} aria-hidden="true" />Pedido em PDF</p>
      <div>
        <a href={pdf} target="_blank" rel="noopener noreferrer">Ver<span className={s.srOnly}> PDF do pedido {order.code} (abre em nova aba)</span></a>
        <a href={`${pdf}?baixar=1`}><Download size={16} aria-hidden="true" />Baixar</a>
        <button type="button" disabled={off} onClick={sendWhatsApp}><MessageCircle size={16} aria-hidden="true" />WhatsApp</button>
        {mail && order.customer.email && <button type="button" disabled={off} onClick={sendMail}><Mail size={16} aria-hidden="true" />E-mail</button>}
        {canShareFile && <button type="button" disabled={off} onClick={shareFile}><Share2 size={16} aria-hidden="true" />Arquivo</button>}
      </div>
    </div>
  );
}
