"use client";

import { useEffect, useState } from "react";
import { CircleAlert, MessageCircle, Truck } from "lucide-react";
import { consultarCep } from "@/app/actions/entrega";
import { STORE, money, storeWhatsApp } from "./catalog-data";
import { setDelivery, useCart, useHydrated } from "./cart-store";
import { formatCep, validCep, type DeliveryQuote } from "./delivery";
import s from "./ferragem.module.css";

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; quote: Promise<DeliveryQuote> }>();

/** Consulta com cache curto: a mesma visita não pergunta o mesmo CEP duas vezes. */
export function quoteFor(cep: string): Promise<DeliveryQuote> {
  const hit = cache.get(cep);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.quote;
  const quote = consultarCep(cep).catch((): DeliveryQuote => ({ status: "erro", cep }));
  cache.set(cep, { at: Date.now(), quote });
  quote.then((result) => { if (result.status === "erro" || result.status === "limite") cache.delete(cep); });
  return quote;
}

/** Consulta sozinha quando o CEP fica completo. `null` = CEP incompleto ou consulta em andamento. */
export function useQuote(cep: string): { quote: DeliveryQuote | null; loading: boolean } {
  const [state, setState] = useState<{ cep: string; quote: DeliveryQuote } | null>(null);
  const ready = validCep(cep);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    quoteFor(cep).then((quote) => { if (alive) setState({ cep, quote }); });
    return () => { alive = false; };
  }, [cep, ready]);
  const quote = ready && state?.cep === cep ? state.quote : null;
  return { quote, loading: ready && !quote };
}

const place = (quote: DeliveryQuote) => {
  if (quote.status !== "ok" && quote.status !== "fora") return "";
  const address = quote.address;
  return address ? [address.district, address.city].filter(Boolean).join(", ") : quote.status === "ok" ? quote.zone : "";
};

/** O resultado em palavras: entrega e prazo, fora da área ou CEP errado. */
export function QuoteResult({ quote, loading, heavy }: { quote: DeliveryQuote | null; loading: boolean; heavy?: boolean }) {
  if (loading) return <p className={s.quote} data-tone="wait">Consultando a entrega…</p>;
  if (!quote) return null;
  if (quote.status === "ok") {
    return (
      <p className={s.quote} data-tone="ok">
        <Truck size={20} aria-hidden="true" />
        <span>
          <strong>Chega {quote.eta.label}</strong>
          <small>
            Entregamos em {place(quote)}. {heavy === undefined ? "" : heavy ? `Frete de ${money(STORE.heavyFreight)} (produto pesado). ` : "Frete grátis. "}
            Prazo estimado para pedido confirmado agora.
          </small>
        </span>
      </p>
    );
  }
  if (quote.status === "fora") {
    return (
      <p className={s.quote} data-tone="out">
        <CircleAlert size={20} aria-hidden="true" />
        <span>
          <strong>Ainda não entregamos{place(quote) ? ` em ${place(quote)}` : " neste CEP"}</strong>
          <small>
            {quote.byList ? "Atendemos só os CEPs cadastrados pela loja." : `Atendemos até ${quote.radiusKm.toLocaleString("pt-BR")} km de ${quote.originLabel}.`} Você pode comprar e retirar na loja.{" "}
            <a href={storeWhatsApp(`Olá! Vocês conseguem entregar no CEP ${formatCep(quote.cep)}?`)} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={14} aria-hidden="true" /> Perguntar para a loja<span className={s.srOnly}> (abre em nova aba)</span>
            </a>
          </small>
        </span>
      </p>
    );
  }
  const text = {
    inexistente: "Não achamos esse CEP. Confira os números.",
    invalido: "Digite os 8 números do CEP.",
    limite: "Muitas consultas seguidas. Aguarde alguns minutos.",
    erro: "Não conseguimos consultar agora. Tente de novo em instantes.",
  }[quote.status];
  return <p className={s.quote} data-tone="out"><CircleAlert size={20} aria-hidden="true" /><span>{text}</span></p>;
}

/** Consulta de entrega na página do produto. O CEP fica salvo e segue para o carrinho. */
export function DeliveryCheck({ heavy }: { heavy: boolean }) {
  const hydrated = useHydrated();
  const saved = useCart().delivery.cep;
  const [typed, setTyped] = useState<string | null>(null);
  const cep = typed ?? (hydrated ? saved : "");
  const { quote, loading } = useQuote(cep);

  // Endereço completo só entra no carrinho; aqui basta lembrar o CEP consultado.
  function change(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 8);
    setTyped(digits);
    if (digits.length === 8 && digits !== saved) setDelivery({ cep: digits });
  }

  return (
    <section className={s.deliveryCheck} aria-labelledby="consulta-entrega">
      <h2 id="consulta-entrega">Entrega e prazo</h2>
      <div className={s.cepRow}>
        <label htmlFor="produto-cep">Seu CEP</label>
        <input
          id="produto-cep"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="72583-200"
          maxLength={9}
          value={formatCep(cep)}
          onChange={(event) => change(event.target.value)}
        />
        <a href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener noreferrer">
          Não sei meu CEP<span className={s.srOnly}> (abre em nova aba)</span>
        </a>
      </div>
      <div aria-live="polite"><QuoteResult quote={quote} loading={loading} heavy={heavy} /></div>
    </section>
  );
}
