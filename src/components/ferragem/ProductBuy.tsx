import type { ReactNode } from "react";
import type { Product, Service } from "./catalog-data";
import { AddToCart } from "./AddToCart";
import { InstallmentsTable, PriceBlock } from "./ProductCard";

/** Preço, parcelas e compra da página do produto, com os serviços que a loja oferece junto. */
export function ProductBuy({ product, services, children }: { product: Product; services?: readonly Service[]; children?: ReactNode }) {
  return (
    <>
      <PriceBlock product={product} />
      <InstallmentsTable product={product} />
      {children}
      <AddToCart product={product} services={services} />
    </>
  );
}
