"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, Wrench } from "lucide-react";
import { cartPath, money, stockLimit, type Product, type Service } from "./catalog-data";
import { addToCart, unitsOf, useCart } from "./cart-store";
import { QuantityStepper } from "./QuantityStepper";
import s from "./ferragem.module.css";

const useUnitsInCart = (slug: string) => unitsOf(useCart().items, slug);

/** Botão curto do card: soma uma unidade sem sair da lista. */
export function QuickAdd({ product }: { product: Product }) {
  const inCart = useUnitsInCart(product.slug);
  const limit = stockLimit(product);
  const full = inCart >= limit;
  return (
    <button type="button" className={s.quickAdd} disabled={full} onClick={() => addToCart(product.slug, 1, limit)}>
      <ShoppingCart size={16} aria-hidden="true" />
      <span>{full ? "Limite do estoque" : "Adicionar"}</span>
      <span className={s.srOnly}> {product.name} ao carrinho</span>
      {inCart > 0 && (
        <span className={s.quickCount}>
          {inCart}
          <span className={s.srOnly}> no carrinho</span>
        </span>
      )}
    </button>
  );
}

/**
 * Serviços oferecidos, quantidade e botão da página do produto. Nunca passa do estoque, somando o que já está no carrinho.
 * O serviço marcado entra junto, com uma unidade para cada unidade do produto.
 */
export function AddToCart({ product, services = [] }: { product: Product; services?: readonly Service[] }) {
  const inCart = useUnitsInCart(product.slug);
  const limit = stockLimit(product);
  const room = Math.max(0, limit - inCart);
  const left = product.stock;
  const [qty, setQty] = useState(1);
  const [chosen, setChosen] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const ids = useId();
  const shownQty = Math.max(1, Math.min(qty, room || 1));
  const extra = services.filter((service) => chosen.includes(service.slug)).reduce((sum, service) => sum + service.price, 0);

  function add() {
    const added = addToCart(product.slug, shownQty, limit, chosen);
    const withServices = chosen.length ? ` com ${services.filter((service) => chosen.includes(service.slug)).map((service) => service.name.toLowerCase()).join(" e ")}` : "";
    setMessage(added < shownQty ? `Só ${added === 1 ? "coube 1 unidade" : `couberam ${added} unidades`}: é o que temos em estoque.` : `Adicionado${withServices}.`);
    setQty(1);
    setChosen([]);
  }

  return (
    <div className={s.buy}>
      {services.length > 0 && (
        <fieldset className={s.services}>
          <legend><Wrench size={16} aria-hidden="true" />Serviços da loja (opcional)</legend>
          {services.map((service) => (
            <label key={service.slug} className={s.serviceOption}>
              <input
                type="checkbox"
                checked={chosen.includes(service.slug)}
                aria-describedby={service.summary ? `${ids}-${service.slug}` : undefined}
                onChange={(event) => { setChosen(event.target.checked ? [...chosen, service.slug] : chosen.filter((slug) => slug !== service.slug)); setMessage(""); }}
              />
              <span>
                {service.name} <b>+ {money(service.price)}</b>
                {service.summary && <small id={`${ids}-${service.slug}`}>{service.summary}</small>}
              </span>
            </label>
          ))}
          {extra > 0 && <p className={s.serviceTotal}>Serviços: + {money(extra * shownQty)}{shownQty > 1 ? ` (${shownQty} unidades)` : ""}</p>}
        </fieldset>
      )}
      {left !== undefined && left > 0 && left <= 5 && (
        <p className={s.stockHint}>{left === 1 ? "Última unidade em estoque." : `Últimas ${left} unidades em estoque.`}</p>
      )}
      <div className={s.buyRow}>
        <QuantityStepper qty={shownQty} name={product.name} max={Math.max(1, room)} onChange={setQty} />
        <button type="button" className={s.primary} disabled={room < 1} onClick={add}>
          <ShoppingCart size={20} aria-hidden="true" />Adicionar ao carrinho
        </button>
      </div>
      <p className={s.buyStatus} role="status">
        {inCart > 0 && (
          <>
            <Check size={18} aria-hidden="true" />
            <span>
              {message ? `${message} ` : ""}Você tem {inCart} no carrinho{room < 1 ? ", todo o estoque deste produto" : ""}. <Link href={cartPath}>Ver carrinho</Link>
            </span>
          </>
        )}
      </p>
    </div>
  );
}
