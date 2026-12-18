"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart } from "lucide-react";
import { cartPath, stockLimit, type Product } from "./catalog-data";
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

/** Quantidade e botão da página do produto. Nunca passa do estoque, somando o que já está no carrinho. */
export function AddToCart({ product }: { product: Product }) {
  const inCart = useUnitsInCart(product.slug);
  const limit = stockLimit(product);
  const room = Math.max(0, limit - inCart);
  const left = product.stock;
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState("");
  const shownQty = Math.max(1, Math.min(qty, room || 1));

  function add() {
    const added = addToCart(product.slug, shownQty, limit);
    setMessage(added < shownQty ? `Só ${added === 1 ? "coube 1 unidade" : `couberam ${added} unidades`}: é o que temos em estoque.` : "Adicionado.");
    setQty(1);
  }

  return (
    <div className={s.buy}>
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
