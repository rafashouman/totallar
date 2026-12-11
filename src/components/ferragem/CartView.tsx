"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CircleCheckBig, LocateFixed, MapPin, MessageCircle, Store, Truck, UserRound, Weight, Wrench } from "lucide-react";
import { minhaConta } from "@/app/actions/conta";
import { loadCart, sendFerragemOrder } from "@/app/actions/ferragemPedidos";
import { AddressFields } from "./AddressFields";
import { accountHint } from "./account-hint";
import {
  MAX_QTY, STORE, cartInstallmentLimit, deliveryErrors, freightFor, installmentText, mapsLink, money, orderMessage, productPath, readPlan, serviceAsProduct, stockLimit, storeWhatsApp,
  type Product, type Service,
} from "./catalog-data";
import {
  ADDRESS_MAX, NOTE_MAX, clearCart, currentDelivery, currentItems, dropItems, fitToStock, lineKey, setDelivery, setNote, setPay, setQuantity, useCart, useHydrated,
} from "./cart-store";
import type { DeliveryQuote } from "./delivery";
import { PaymentChoice } from "./PaymentChoice";
import { ProductArt } from "./ProductArt";
import { ProductRow } from "./ProductRow";
import { QuantityStepper } from "./QuantityStepper";
import s from "./ferragem.module.css";

type Locating = "idle" | "busy" | "denied" | "unavailable";

export function CartView() {
  const { items, note, delivery, pay } = useCart();
  const hydrated = useHydrated();
  const [showErrors, setShowErrors] = useState(false);
  const [locating, setLocating] = useState<Locating>("idle");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");
  const [website, setWebsite] = useState("");
  const [done, setDone] = useState<{ code?: string; url: string; error?: string; opened: boolean } | null>(null);
  const attempt = useRef<{ id: string; key: string } | null>(null);
  const [catalog, setCatalog] = useState<Map<string, Product> | null>(null);
  const [services, setServices] = useState<Map<string, Service>>(new Map());
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [changes, setChanges] = useState<string[]>([]);
  const slugs = [...new Set(items.filter((item) => !item.service).map((item) => item.slug))].join(",");
  // Serviço vira uma linha com o mesmo formato de produto (preço único, sem frete), dizendo para qual produto é.
  const lines = items.flatMap((item) => {
    if (item.service) {
      const service = services.get(item.slug);
      const forProduct = item.for ? catalog?.get(item.for) : undefined;
      return service && catalog ? [{ product: serviceAsProduct(service), qty: item.qty, key: lineKey(item), service: true, detail: forProduct ? `para ${forProduct.name}` : "" }] : [];
    }
    const product = catalog?.get(item.slug);
    return product ? [{ product, qty: item.qty, key: lineKey(item), service: false, detail: "" }] : [];
  });

  // Preço e disponibilidade de agora. Roda de novo quando entra ou sai um produto.
  useEffect(() => {
    if (!hydrated) return;
    let alive = true;
    const wanted = slugs ? slugs.split(",") : [];
    loadCart(wanted)
      .then((result) => {
        if (!alive) return;
        const found = new Map(result.products.map((product) => [product.slug, product]));
        const offered = new Map(result.services.map((service) => [service.slug, service]));
        setCatalog(found);
        setServices(offered);
        setSuggestions(result.suggestions);
        setFailed(false);
        const notes: string[] = [];
        const gone = wanted.filter((slug) => !found.has(slug));
        if (gone.length) notes.push(gone.length === 1 ? "Um produto saiu do catálogo e foi tirado do seu carrinho." : `${gone.length} produtos saíram do catálogo e foram tirados do seu carrinho.`);
        // Serviço que a loja deixou de oferecer sai do carrinho.
        const ended = [...new Set(currentItems().filter((item) => item.service && !offered.has(item.slug)).map((item) => item.slug))];
        if (ended.length) notes.push(ended.length === 1 ? "Um serviço não está mais disponível e foi tirado do seu carrinho." : `${ended.length} serviços não estão mais disponíveis e foram tirados do seu carrinho.`);
        if (gone.length || ended.length) dropItems(gone, ended);
        // Estoque de agora: tira o que ficou indisponível e corta o que passa do saldo.
        const changed = fitToStock((slug) => {
          const product = found.get(slug);
          return product && product.stock !== undefined ? stockLimit(product) : undefined;
        });
        for (const slug of changed) {
          const product = found.get(slug)!;
          const limit = stockLimit(product);
          notes.push(limit < 1 ? `${product.name} ficou indisponível e saiu do carrinho.` : `${product.name}: ajustamos a quantidade ao estoque (${limit}).`);
        }
        if (notes.length) setChanges((before) => [...new Set([...before, ...notes])]);
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [hydrated, slugs, retry]);

  /** E-mail da conta ainda sem confirmação: o pedido só sai depois de confirmar. */
  const [pendingEmail, setPendingEmail] = useState("");

  // Quem está logado não digita de novo: completa só o que estiver vazio.
  useEffect(() => {
    if (!hydrated || !accountHint()) return;
    let alive = true;
    minhaConta().then((account) => {
      if (!alive || !account) return;
      setPendingEmail(account.emailPending ? account.email : "");
      const now = currentDelivery();
      const a = account.address;
      setDelivery({
        ...(now.name ? {} : { name: account.name }),
        ...(now.phone ? {} : { phone: account.phone }),
        ...(now.street || (now.cep && now.cep !== a.cep) || !a.cep ? {} : a),
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, [hydrated]);

  if (hydrated && failed && !catalog && items.length > 0) {
    return (
      <div className={s.cartEmpty}>
        <h1 className={s.cartTitle}>Seu carrinho</h1>
        <p role="alert">Não conseguimos abrir os produtos agora. Seu carrinho está salvo neste aparelho.</p>
        <button type="button" className={s.primary} onClick={() => setRetry(retry + 1)}>Tentar de novo</button>
      </div>
    );
  }

  if (!hydrated || (!done && items.length > 0 && !lines.length)) {
    return (
      <div className={s.cartEmpty}>
        <h1 className={s.cartTitle}>Seu carrinho</h1>
        <p>Abrindo o carrinho…</p>
      </div>
    );
  }

  if (done) {
    return (
      <div className={s.placed} role="status">
        <CircleCheckBig size={48} aria-hidden="true" className={s.placedIcon} />
        <h1 className={s.cartTitle}>{done.code ? <>Pedido <span className={s.placedCode}>{done.code}</span> registrado</> : "Pedido pronto para enviar"}</h1>
        {done.error && <p className={s.placedWarn}>{done.error}</p>}
        <p>
          {done.opened
            ? "O WhatsApp abriu em outra aba com o pedido escrito. Se não apareceu, toque no botão abaixo."
            : "Toque no botão para abrir o WhatsApp com o pedido escrito e enviar para a loja."}
        </p>
        <a className={s.order} href={done.url} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={22} aria-hidden="true" />Abrir o WhatsApp com o pedido
          <span className={s.srOnly}> (abre em nova aba)</span>
        </a>
        <p className={s.checkoutNote}>A loja confirma estoque, valores e {done.code ? `entrega pelo código ${done.code}` : "entrega"} no WhatsApp {STORE.whatsappLabel}.</p>
        <Link href={STORE.basePath || "/"} className={s.linkButton}>Voltar ao catálogo</Link>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <>
        <div className={s.cartEmpty}>
          <h1 className={s.cartTitle}>Seu carrinho está vazio</h1>
          <p>Adicione produtos do catálogo e envie tudo de uma vez para a loja.</p>
          <Link href={STORE.basePath || "/"} className={s.primary}>Ver o catálogo</Link>
        </div>
        <ProductRow id="destaques" title="Destaques do catálogo" products={suggestions} />
      </>
    );
  }

  const heavy = lines.filter((line) => line.product.heavy);
  const freight = freightFor(lines, delivery.mode);
  const cashItems = lines.reduce((sum, line) => sum + line.product.cashPrice * line.qty, 0);
  const serviceTotal = lines.reduce((sum, line) => sum + (line.service ? line.product.cashPrice * line.qty : 0), 0);
  const cashTotal = cashItems + freight;
  const cardTotal = lines.reduce((sum, line) => sum + line.product.cardPrice * line.qty, 0) + freight;
  const units = lines.reduce((sum, line) => sum + (line.service ? 0 : line.qty), 0);
  const installmentLimit = cartInstallmentLimit(lines);
  const plan = readPlan(pay, cardTotal, installmentLimit);
  const errors = deliveryErrors(delivery);
  const address = { cep: delivery.cep, street: delivery.street, number: delivery.number, district: delivery.district, city: delivery.city, reference: delivery.reference };
  const outside = delivery.mode === "entrega" && !errors.cep && (quote?.status === "fora" || quote?.status === "inexistente") && quote.cep === delivery.cep;
  const eta = delivery.mode === "entrega" && quote?.status === "ok" && quote.cep === delivery.cep ? quote.eta.label : "";
  const blocked = Object.keys(errors).length > 0 || outside;
  const map = delivery.mode === "entrega" ? mapsLink(delivery) : null;
  const show = (key: keyof typeof errors) => (showErrors ? errors[key] : undefined);

  async function send() {
    if (sending) return;
    setFormError("");
    if (blocked) {
      setShowErrors(true);
      const first = errors.name ? "cliente-nome"
        : errors.phone ? "cliente-whatsapp"
        : errors.mode ? "entrega-modo-entrega"
        : `entrega-${outside ? "cep" : (["cep", "street", "number", "district"] as const).find((key) => errors[key]) ?? "cep"}`;
      document.getElementById(first)?.focus();
      return;
    }
    // Mesmo pedido (toque repetido) usa o mesmo id e não grava duas vezes; se o carrinho mudou, é pedido novo.
    const key = JSON.stringify({ items, note, delivery, plan });
    if (!attempt.current || attempt.current.key !== key) attempt.current = { id: crypto.randomUUID(), key };
    // A aba abre já no toque: aberta depois da espera, o navegador do celular bloqueia.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    const go = (url: string) => {
      if (tab) tab.location.href = url;
      return Boolean(tab);
    };
    setSending(true);
    try {
      const result = await sendFerragemOrder({ requestId: attempt.current.id, items, note, delivery, pay: plan, website });
      if (result.ok) {
        setDone({ code: result.code, url: result.url, opened: go(result.url) });
        attempt.current = null;
        clearCart();
      } else if (result.url) {
        setDone({ url: result.url, error: result.error, opened: go(result.url) });
      } else {
        tab?.close();
        setFormError(result.error);
      }
    } catch {
      const url = storeWhatsApp(orderMessage(lines, note, delivery, undefined, eta, plan));
      setDone({ url, error: "Sem conexão com a loja agora: o pedido não ficou registrado, mas você pode enviá-lo pelo WhatsApp.", opened: go(url) });
    } finally {
      setSending(false);
    }
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setLocating("unavailable");
      return;
    }
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDelivery({ coords: { lat: coords.latitude, lng: coords.longitude } });
        setLocating("idle");
      },
      (error) => setLocating(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  return (
    <>
      <h1 className={s.cartTitle}>Seu carrinho</h1>
      {changes.map((text) => <p key={text} className={s.placedWarn} role="status">{text}</p>)}

      <div className={s.cart}>
        <ul className={s.cartList}>
          {lines.map(({ product, qty, key, service, detail }) => (
            <li key={key} className={s.cartItem}>
              <div className={s.cartThumb} aria-hidden="true">
                {service ? <Wrench size={32} /> : <ProductArt product={product} />}
              </div>
              <div className={s.cartInfo}>
                <h2>{service ? product.name : <Link href={productPath(product)}>{product.name}</Link>}</h2>
                {detail && <p className={s.cartDetail}>{detail}</p>}
                <p>{service ? `Serviço · ${money(product.cashPrice)} cada` : `Cód. ${product.sku} · ${money(product.cashPrice)} à vista por ${product.unit}`}</p>
                {product.heavy && (
                  <p className={s.heavyTag}><Weight size={14} aria-hidden="true" />Produto pesado: tem frete na entrega</p>
                )}
                <div className={s.cartRow}>
                  <QuantityStepper
                    qty={qty}
                    name={detail ? `${product.name} (${detail})` : product.name}
                    removable
                    max={service ? MAX_QTY : stockLimit(product)}
                    onChange={(next) => setQuantity(key, next, service ? MAX_QTY : stockLimit(product))}
                  />
                  <strong>{money(product.cashPrice * qty)}</strong>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <section className={s.checkout} aria-labelledby="resumo-pedido">
          <h2 id="resumo-pedido">Resumo do pedido</h2>
          {accountHint() ? (
            <p className={s.accountLine}><UserRound size={16} aria-hidden="true" /><span>Comprando como {accountHint()}. <Link href="/conta">Ver minha conta</Link></span></p>
          ) : (
            <p className={s.accountLine}>
              <UserRound size={16} aria-hidden="true" />
              <span><Link href="/entrar?volta=/carrinho">Entre</Link> ou <Link href="/cadastro?volta=/carrinho">crie sua conta</Link> para acompanhar o pedido. Dá para comprar sem conta.</span>
            </p>
          )}
          {pendingEmail && (
            <p className={s.fieldError} role="status">
              Confirme seu e-mail para enviar o pedido: abra o link que mandamos para {pendingEmail}. <Link href="/conta">Pedir outro link</Link>
            </p>
          )}

          <div className={s.shipTo}>
            <div className={s.addressField}>
              <label htmlFor="cliente-nome">Seu nome</label>
              <input
                id="cliente-nome"
                value={delivery.name}
                maxLength={ADDRESS_MAX}
                autoComplete="name"
                onChange={(event) => setDelivery({ name: event.target.value })}
                aria-invalid={Boolean(show("name"))}
                aria-describedby={show("name") ? "erro-nome" : undefined}
              />
              {show("name") && <p id="erro-nome" className={s.fieldError}>{errors.name}</p>}
            </div>
            <div className={s.addressField}>
              <label htmlFor="cliente-whatsapp">Seu WhatsApp</label>
              <input
                id="cliente-whatsapp"
                type="tel"
                inputMode="tel"
                value={delivery.phone}
                maxLength={20}
                autoComplete="tel-national"
                placeholder="(61) 99999-0000"
                onChange={(event) => setDelivery({ phone: event.target.value })}
                aria-invalid={Boolean(show("phone"))}
                aria-describedby={show("phone") ? "erro-whatsapp" : undefined}
              />
              {show("phone") && <p id="erro-whatsapp" className={s.fieldError}>{errors.phone}</p>}
            </div>
          </div>

          <fieldset className={s.receive} aria-describedby={show("mode") ? "erro-modo" : undefined}>
            <legend>Como você quer receber?</legend>
            <div className={s.receiveOptions}>
              <label className={s.receiveOption}>
                <input
                  id="entrega-modo-entrega"
                  type="radio"
                  name="entrega-modo"
                  checked={delivery.mode === "entrega"}
                  onChange={() => setDelivery({ mode: "entrega" })}
                />
                <Truck size={22} aria-hidden="true" />
                <span>Entrega<small>{heavy.length ? `Frete ${money(STORE.heavyFreight)}` : "Sem frete"}</small></span>
              </label>
              <label className={s.receiveOption}>
                <input type="radio" name="entrega-modo" checked={delivery.mode === "retirada"} onChange={() => setDelivery({ mode: "retirada" })} />
                <Store size={22} aria-hidden="true" />
                <span>Retirar na loja<small>Sem custo</small></span>
              </label>
            </div>
            {show("mode") && <p id="erro-modo" className={s.fieldError}>{errors.mode}</p>}
          </fieldset>

          {delivery.mode === "entrega" && (
            <div className={s.shipTo}>
              <AddressFields
                prefix="entrega"
                value={address}
                onChange={setDelivery}
                onQuote={setQuote}
                heavy={heavy.length > 0}
                errors={showErrors ? errors : {}}
              />
              {outside && (
                <button type="button" className={s.linkButton} onClick={() => setDelivery({ mode: "retirada" })}>Prefiro retirar na loja</button>
              )}
              <div className={s.locate}>
                <button type="button" onClick={locate} disabled={locating === "busy"}>
                  {delivery.coords ? <Check size={18} aria-hidden="true" /> : <LocateFixed size={18} aria-hidden="true" />}
                  {locating === "busy" ? "Buscando localização…" : delivery.coords ? "Localização enviada junto" : "Usar minha localização"}
                </button>
                <p role="status">
                  {locating === "denied" && "Sem permissão de localização. O mapa vai pelo endereço digitado."}
                  {locating === "unavailable" && "Não deu para achar a localização. O mapa vai pelo endereço digitado."}
                  {locating === "idle" && !delivery.coords && "Opcional: manda o ponto exato no mapa para o entregador."}
                  {locating === "idle" && delivery.coords && (
                    <>
                      Ponto exato no pedido.{" "}
                      <button type="button" className={s.linkButton} onClick={() => setDelivery({ coords: null })}>Tirar</button>
                    </>
                  )}
                </p>
                {map && (
                  <a href={map} target="_blank" rel="noopener noreferrer" className={s.mapPreview}>
                    <MapPin size={16} aria-hidden="true" />Conferir no Google Maps<span className={s.srOnly}> (abre em nova aba)</span>
                  </a>
                )}
              </div>
            </div>
          )}

          <dl aria-live="polite">
            <div>
              <dt>{units === 1 ? "1 unidade" : `${units} unidades`}, à vista no Pix</dt>
              <dd>{money(cashItems - serviceTotal)}</dd>
            </div>
            {serviceTotal > 0 && (
              <div>
                <dt>Serviços</dt>
                <dd>{money(serviceTotal)}</dd>
              </div>
            )}
            {delivery.mode === "entrega" && (
              <div>
                <dt>Frete{heavy.length ? ` (${heavy.map((line) => line.product.name).join(", ")})` : ""}</dt>
                <dd>{freight ? money(freight) : "Grátis"}</dd>
              </div>
            )}
            <div>
              <dt>Total à vista no Pix</dt>
              <dd className={s.cashTotal}>{money(cashTotal)}</dd>
            </div>
            <div>
              <dt>No cartão</dt>
              <dd>
                {installmentText(cardTotal, installmentLimit)}
                <small>total {money(cardTotal)}</small>
              </dd>
            </div>
          </dl>
          {eta && <p className={s.checkoutNote}>Prazo estimado: <strong>{eta}</strong>.</p>}
          {heavy.length > 0 && delivery.mode !== "entrega" && (
            <p className={s.checkoutNote}>
              Frete de {money(STORE.heavyFreight)} só na entrega, por causa de produto pesado. Na retirada não há frete.
            </p>
          )}

          <PaymentChoice plan={plan} cashTotal={cashTotal} cardTotal={cardTotal} limit={installmentLimit} mode={delivery.mode} onChange={setPay} />

          <label htmlFor="observacao-pedido">Observação (opcional)</label>
          <textarea
            id="observacao-pedido"
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ex.: furadeira em 220 V; entregar depois das 14 h"
          />

          <div className={s.trap} aria-hidden="true">
            <label htmlFor="pedido-site">Deixe em branco</label>
            <input id="pedido-site" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
          </div>
          {formError && <p className={s.fieldError} role="alert">{formError}</p>}
          <button type="button" className={s.order} onClick={send} aria-disabled={blocked || undefined} disabled={sending}>
            <MessageCircle size={22} aria-hidden="true" />{sending ? "Registrando pedido…" : "Fazer pedido"}
            <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
          </button>
          <p className={s.checkoutNote}>
            O pedido abre pronto no WhatsApp {STORE.whatsappLabel}
            {delivery.mode === "entrega" ? ", com o endereço e o link do mapa" : ""}; é só tocar em enviar. A loja confirma
            estoque, valores e {delivery.mode === "retirada" ? "quando retirar" : "o prazo de entrega"}.
          </p>

          <div className={s.checkoutLinks}>
            <Link href={STORE.basePath || "/"}>Continuar comprando</Link>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Esvaziar o carrinho?")) clearCart();
              }}
            >
              Esvaziar carrinho
            </button>
          </div>
        </section>
      </div>

      <ProductRow id="complete" title="Complete o seu pedido" products={suggestions} />
    </>
  );
}
