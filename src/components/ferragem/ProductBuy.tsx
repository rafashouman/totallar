"use client";

import { useState, type ReactNode } from "react";
import { hasPriceRange, variationOf, withOption, type Product } from "./catalog-data";
import { AddToCart, initialOption } from "./AddToCart";
import { InstallmentsTable, PriceBlock } from "./ProductCard";

/**
 * Preço, parcelas e compra da página do produto. Com variação de preços diferentes, mostra "a partir de" até o cliente
 * escolher a opção; depois, o preço da opção escolhida.
 */
export function ProductBuy({ product, children }: { product: Product; children?: ReactNode }) {
  const [option, setOption] = useState(() => initialOption(product));
  const shown = withOption(product, option || undefined);
  const from = Boolean(variationOf(product)) && !option && hasPriceRange(product);
  return (
    <>
      <PriceBlock product={shown} from={from} />
      <InstallmentsTable product={shown} />
      {children}
      <AddToCart product={product} option={option} onOption={setOption} />
    </>
  );
}
