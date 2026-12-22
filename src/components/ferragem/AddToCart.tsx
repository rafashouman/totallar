"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, SlidersHorizontal } from "lucide-react";
import { cartPath, optionSoldOut, productPath, stockLimit, variationOf, withOption, type Product } from "./catalog-data";
import { addToCart, unitsOf, useCart } from "./cart-store";
import { QuantityStepper } from "./QuantityStepper";
import s from "./ferragem.module.css";

/** Unidades no carrinho que tiram do mesmo saldo (o produto, ou a opção escolhida). */
const useUnitsInCart = (slug: string, option?: string) => unitsOf(useCart().items, slug, option);

/** Todas as unidades do produto no carrinho, de qualquer opção. */
const useAllUnits = (slug: string) => useCart().items.reduce((sum, item) => sum + (item.slug === slug ? item.qty : 0), 0);

/** Botão curto do card: soma uma unidade sem sair da lista. Produto com variação leva à página para escolher a opção. */
export function QuickAdd({ product }: { product: Product }) {
  const all = useAllUnits(product.slug);
  const inCart = useUnitsInCart(product.slug);
  const limit = stockLimit(product);
  const count = all > 0 && (
    <span className={s.quickCount}>
      {all}
      <span className={s.srOnly}> no carrinho</span>
    </span>
  );
  if (variationOf(product)) {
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
    <button type="button" className={s.quickAdd} disabled={full} onClick={() => addToCart(product.slug, 1, limit)}>
      <ShoppingCart size={16} aria-hidden="true" />
      <span>{full ? "Limite do estoque" : "Adicionar"}</span>
      <span className={s.srOnly}> {product.name} ao carrinho</span>
      {count}
    </button>
  );
}

/** Escolha inicial: sobrando uma só opção com saldo (ou a variação tendo uma opção só), ela já vem marcada. */
export function initialOption(product: Product) {
  const open = (variationOf(product)?.options ?? []).filter((item) => !optionSoldOut(product, item.option));
  return open.length === 1 ? open[0].option : "";
}

/**
 * Opção, quantidade e botão da página do produto. Nunca passa do estoque (do produto ou da opção), somando o que já está
 * no carrinho. A escolha fica com quem usa (ProductBuy), porque o preço mostrado acima muda com ela.
 */
export function AddToCart({ product, option, onOption }: { product: Product; option: string; onOption: (option: string) => void }) {
  const variation = variationOf(product);
  const chosen = withOption(product, option || undefined);
  const inCart = useUnitsInCart(product.slug, option || undefined);
  const all = useAllUnits(product.slug);
  const picked = !variation || Boolean(option);
  const limit = stockLimit(chosen);
  const room = Math.max(0, limit - inCart);
  const left = picked ? chosen.stock : undefined;
  const [qty, setQty] = useState(1);
  const [missing, setMissing] = useState(false);
  const [message, setMessage] = useState("");
  const ids = useId();
  const shownQty = Math.max(1, Math.min(qty, room || 1));

  function add() {
    if (!picked) {
      setMissing(true);
      document.getElementById(`${ids}-opcao`)?.focus();
      return;
    }
    const added = addToCart(product.slug, shownQty, limit, option || undefined);
    setMessage(added < shownQty ? `Só ${added === 1 ? "coube 1 unidade" : `couberam ${added} unidades`}: é o que temos em estoque.` : `Adicionado${option ? ` (${option})` : ""}.`);
    setQty(1);
  }

  return (
    <div className={s.buy}>
      {variation && (
        <fieldset className={s.variant} aria-describedby={missing && !option ? `${ids}-erro` : undefined}>
          <legend>{variation.name}{option ? <>: <b>{option}</b></> : ""}</legend>
          <div className={s.variantOptions}>
            {variation.options.map((item, index) => {
              const soldOut = optionSoldOut(product, item.option);
              return (
                <label key={item.option} data-soldout={soldOut || undefined}>
                  <input
                    id={index === 0 ? `${ids}-opcao` : undefined}
                    type="radio"
                    name={`${ids}-variacao`}
                    value={item.option}
                    disabled={soldOut}
                    checked={option === item.option}
                    onChange={() => { onOption(item.option); setMissing(false); setMessage(""); }}
                  />
                  <span>{item.option}{soldOut && <small> · esgotado</small>}</span>
                </label>
              );
            })}
          </div>
          {missing && !option && <p id={`${ids}-erro`} className={s.fieldError}>Escolha {variation.name.toLowerCase()}.</p>}
        </fieldset>
      )}
      {left !== undefined && left > 0 && left <= 5 && (
        <p className={s.stockHint}>{left === 1 ? "Última unidade em estoque." : `Últimas ${left} unidades em estoque.`}</p>
      )}
      <div className={s.buyRow}>
        <QuantityStepper qty={shownQty} name={product.name} max={Math.max(1, room)} onChange={setQty} />
        <button type="button" className={s.primary} disabled={picked && room < 1} onClick={add}>
          <ShoppingCart size={20} aria-hidden="true" />Adicionar ao carrinho
        </button>
      </div>
      <p className={s.buyStatus} role="status">
        {all > 0 && (
          <>
            <Check size={18} aria-hidden="true" />
            <span>
              {message ? `${message} ` : ""}Você tem {all} no carrinho{picked && room < 1 ? (variation ? ", todo o estoque desta opção" : ", todo o estoque deste produto") : ""}. <Link href={cartPath}>Ver carrinho</Link>
            </span>
          </>
        )}
      </p>
    </div>
  );
}
