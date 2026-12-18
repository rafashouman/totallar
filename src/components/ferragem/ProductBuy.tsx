import type { ReactNode } from "react";
import type { Product } from "./catalog-data";
import { AddToCart } from "./AddToCart";
import { InstallmentsTable, PriceBlock } from "./ProductCard";

/** Preço, parcelas e compra da página do produto. */
export function ProductBuy({ product, children }: { product: Product; children?: ReactNode }) {
  return (
    <>
      <PriceBlock product={product} />
      <InstallmentsTable product={product} />
      {children}
      <AddToCart product={product} />
    </>
  );
}
