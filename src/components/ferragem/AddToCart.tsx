"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, SlidersHorizontal } from "lucide-react";
import { cartPath, optionSoldOut, productPath, sameStockAs, stockLimit, stockVariation, variantLabel, variantStock, variationsOf, type Product } from "./catalog-data";
import { addToCart, unitsOf, useCart, type SameStock } from "./cart-store";
import { QuantityStepper } from "./QuantityStepper";
import s from "./ferragem.module.css";

const useUnitsInCart = (slug: string, sameStock?: SameStock) => unitsOf(useCart().items, slug, sameStock);

/** Botão curto do card: soma uma unidade sem sair da lista. Produto com variações leva à página para escolher a opção. */
export function QuickAdd({ product }: { product: Product }) {
  const inCart = useUnitsInCart(product.slug);
  const limit = stockLimit(product);
  const count = inCart > 0 && (
    <span className={s.quickCount}>
      {inCart}
      <span className={s.srOnly}> no carrinho</span>
    </span>
  );
  if (variationsOf(product).length) {
    return (
      <Link href={productPath(product)} className={s.quickAdd}>
        <SlidersHorizontal size={16} aria-hidden="true" />
        <span>Escolher opção</span>
        <span className={s.srOnly}> de {product.name}</span>
        {count}
      </Link>
    );
  }
  const full = inCart >= limit;
  return (
    <button type="button" className={s.quickAdd} disabled={full} onClick={() => addToCart(product.slug, 1, [], limit)}>
      <ShoppingCart size={16} aria-hidden="true" />
      <span>{full ? "Limite do estoque" : "Adicionar"}</span>
      <span className={s.srOnly}> {product.name} ao carrinho</span>
      {count}
    </button>
  );
}

/**
 * Escolha inicial: variação com uma opção só já vem marcada. Na variação que separa o estoque, conta só o que tem saldo:
 * sobrando uma opção com saldo, ela já vem marcada.
 */
export const initialPicks = (product: Product) =>
  variationsOf(product).map((variation, index) => {
    const open = variation.options.filter((option) => !optionSoldOut(product, index, option));
    return open.length === 1 ? open[0] : "";
  });

/**
 * Variações, quantidade e botão da página do produto. Nunca passa do estoque, somando o que já está no carrinho.
 * A escolha fica com quem usa (ProductBuy), porque o preço mostrado acima muda com ela.
 */
export function AddToCart({ product, picks, onPicks }: { product: Product; picks: string[]; onPicks: (picks: string[]) => void }) {
  const variations = variationsOf(product);
  const split = stockVariation(product);
  // Estoque por opção: com a opção escolhida, vale o saldo dela e só as linhas do carrinho com essa opção.
  const byOption = Boolean(split && picks[split.index]);
  const inCart = useUnitsInCart(product.slug, byOption ? sameStockAs(product, picks) : undefined);
  const limit = stockLimit(product, picks);
  const room = Math.max(0, limit - inCart);
  const left = variantStock(product, picks);
  const [qty, setQty] = useState(1);
  const setPicks = onPicks;
  const [missing, setMissing] = useState(false);
  const [message, setMessage] = useState("");
  const ids = useId();
  const shownQty = Math.max(1, Math.min(qty, room || 1));

  function add() {
    if (picks.some((pick) => !pick)) {
      setMissing(true);
      document.getElementById(`${ids}-v${picks.findIndex((pick) => !pick)}`)?.focus();
      return;
    }
    const added = addToCart(product.slug, shownQty, picks, limit, sameStockAs(product, picks));
    setMessage(added < shownQty ? `Só ${added === 1 ? "coube 1 unidade" : `couberam ${added} unidades`}: é o que temos em estoque.` : `Adicionado${variations.length ? ` (${variantLabel(product, picks)})` : ""}.`);
    setQty(1);
  }

  return (
    <div className={s.buy}>
      {variations.map((variation, index) => (
        <fieldset key={variation.name} className={s.variant} aria-describedby={missing && !picks[index] ? `${ids}-e${index}` : undefined}>
          <legend>{variation.name}{picks[index] ? <>: <b>{picks[index]}</b></> : ""}</legend>
          <div className={s.variantOptions}>
            {variation.options.map((option, optionIndex) => {
              const soldOut = optionSoldOut(product, index, option);
              return (
                <label key={option} data-soldout={soldOut || undefined}>
                  <input
                    id={optionIndex === 0 ? `${ids}-v${index}` : undefined}
                    type="radio"
                    name={`${ids}-variacao-${index}`}
                    value={option}
                    disabled={soldOut}
                    checked={picks[index] === option}
                    onChange={() => { setPicks(picks.map((pick, at) => (at === index ? option : pick))); setMessage(""); }}
                  />
                  <span>{option}{soldOut && <small> · esgotado</small>}</span>
                </label>
              );
            })}
          </div>
          {missing && !picks[index] && <p id={`${ids}-e${index}`} className={s.fieldError}>Escolha {variation.name.toLowerCase()}.</p>}
        </fieldset>
      ))}
      {(!split || byOption) && left !== undefined && left > 0 && left <= 5 && (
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
              {message ? `${message} ` : ""}Você tem {inCart} no carrinho{room < 1 ? (byOption ? ", todo o estoque desta opção" : ", todo o estoque deste produto") : ""}. <Link href={cartPath}>Ver carrinho</Link>
            </span>
          </>
        )}
      </p>
    </div>
  );
}
