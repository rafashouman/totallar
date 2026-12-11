"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CreditCard, ExternalLink, Link2 } from "lucide-react";
import { loadFerragemPayment, saveFerragemPayment } from "@/app/actions/ferragemPainel";
import { DEMO_PAYMENT_LINK, STORE } from "./catalog-data";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

/** Link de pagamento padrão da loja: vem preenchido na hora de mandar para o cliente. */
export function PagamentoTab({ onChange, onExpired }: { onChange: (link: string) => void; onExpired: () => void }) {
  const [saved, setSaved] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    loadFerragemPayment()
      .then((value) => {
        if (!alive) return;
        if (value === null) { onExpired(); return; }
        setSaved(value);
        setLink(value === DEMO_PAYMENT_LINK ? "" : value);
      })
      .catch(() => { if (alive) setError("Não conseguimos buscar o link. Confira a internet e o banco de dados."); });
    return () => { alive = false; };
  }, [onExpired]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveFerragemPayment(link);
      if (!result.ok) {
        if (result.reason === "expirou") onExpired(); else setError(result.message ?? "Link inválido.");
        return;
      }
      setSaved(result.link);
      onChange(result.link);
      setLink(result.link === DEMO_PAYMENT_LINK ? "" : result.link);
      setNotice(result.link === DEMO_PAYMENT_LINK ? "Voltou o link demonstrativo." : "Link salvo. Já vale para os próximos envios.");
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const demo = saved === DEMO_PAYMENT_LINK;
  return (
    <section className={p.payPanel} aria-label="Pagamento">
      <form className={p.payCard} onSubmit={save} noValidate>
        <h2><Link2 size={20} aria-hidden="true" />Link de pagamento da loja</h2>
        {saved !== null && <p className={p.payState} data-demo={demo || undefined}>{demo ? "Usando o link demonstrativo (não cobra nada)" : "Usando o link da loja"}</p>}
        <div className={s.addressField}>
          <label htmlFor="pagamento-link">Seu link (https://…)</label>
          <input id="pagamento-link" type="url" value={link} maxLength={500} spellCheck={false} autoCapitalize="none" placeholder="Deixe vazio para usar o demonstrativo" onChange={(event) => { setLink(event.target.value); setError(""); setNotice(""); }} aria-invalid={Boolean(error)} />
        </div>
        {error && <p className={s.fieldError} role="alert">{error}</p>}
        <p role="status" className={s.savedNote}>{notice}</p>
        <div className={p.formActions}>
          <button type="submit" className={s.primary} disabled={busy || saved === null}>{busy ? "Salvando…" : "Salvar link"}</button>
          {saved && <a className={p.ghost} href={saved} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />Abrir o link atual<span className={s.srOnly}> (abre em nova aba)</span></a>}
        </div>
      </form>
      <div className={p.payCard}>
        <h2><CreditCard size={20} aria-hidden="true" />Como funciona</h2>
        <ol>
          <li>No carrinho, o cliente escolhe à vista, link de pagamento (sempre 1x no cartão) ou maquininha (parcelada até {STORE.maxInstallments}x).</li>
          <li>Link: confirme o pedido, toque em <strong>Enviar link</strong> no cartão do pedido. Se o seu meio de pagamento gera um link por venda, cole ali.</li>
          <li>Maquininha: o pedido avisa para levar na entrega ou passar no balcão.</li>
          <li>Recebeu? Feche o pedido para virar venda. O site não confirma pagamento sozinho.</li>
        </ol>
      </div>
    </section>
  );
}
