"use client";

import { useState, type ReactNode } from "react";
import { hasPriceRange, pricedVariation, withVariantPrice, type Product } from "./catalog-data";
import { AddToCart, initialPicks } from "./AddToCart";
import { InstallmentsTable, PriceBlock } from "./ProductCard";

/**
 * Preço, parcelas e compra da página do produto. Quando o preço muda conforme a opção, mostra "a partir de"
 * até o cliente escolher; depois, o preço da opção escolhida.
 */
export function ProductBuy({ product, children }: { product: Product; children?: ReactNode }) {
  const [picks, setPicks] = useState<string[]>(() => initialPicks(product));
  const priced = pricedVariation(product);
  const chosen = !priced || Boolean(picks[priced.index]);
  const shown = withVariantPrice(product, picks);
  return (
    <>
      <PriceBlock product={shown} from={!chosen && hasPriceRange(product)} />
      <InstallmentsTable product={shown} />
      {children}
      <AddToCart product={product} picks={picks} onPicks={setPicks} />
    </>
  );
}
