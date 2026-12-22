import Link from "next/link";
import { ChevronDown, MessageCircle } from "lucide-react";
import { STORE, availabilityMessage, discountPercent, hasPriceRange, installmentLabel, installmentsFor, isCombo, isUnavailable, money, productPath, siteUrl, storeWhatsApp, type Product } from "./catalog-data";
import { QuickAdd } from "./AddToCart";
import { ProductArt } from "./ProductArt";
import s from "./ferragem.module.css";

/** Card do produto com os três preços. O cartão todo é o link para a página do produto. */
export function ProductCard({ product, headingLevel = 3 }: { product: Product; headingLevel?: 2 | 3 }) {
  const unavailable = isUnavailable(product);
  const off = unavailable ? 0 : discountPercent(product);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className={s.card} data-spot data-unavailable={unavailable || undefined}>
      <div className={s.cardArt}>
        <ProductArt product={product} />
        {unavailable ? (
          <span className={s.cardBadge} data-tone="muted">Indisponível</span>
        ) : (product.badge || off > 0 || isCombo(product)) && (
          <span className={s.cardBadge}>{off > 0 ? `${off}% off no Pix` : product.badge || "Combo"}</span>
        )}
      </div>
      <div className={s.cardBody}>
        <p className={s.cardBrand}>{product.brand}</p>
        <Heading className={s.cardName}>
          <Link href={productPath(product)} className={s.cardLink}>{product.name}</Link>
        </Heading>
        {unavailable ? (
          <>
            <p className={s.unavailable}>Indisponível no momento</p>
            <AskAvailability product={product} compact />
          </>
        ) : (
          <>
            <PriceBlock product={product} compact />
            <QuickAdd product={product} />
          </>
        )}
      </div>
    </article>
  );
}

/** No lugar do preço e do carrinho, quando o produto está sem estoque: abre o WhatsApp da loja com o produto. */
export function AskAvailability({ product, compact = false }: { product: Product; compact?: boolean }) {
  return (
    <a
      className={compact ? s.askAvailabilityCompact : s.askAvailability}
      href={storeWhatsApp(availabilityMessage(product, `${siteUrl}${productPath(product)}`))}
      target="_blank"
      rel="noopener noreferrer"
    >
      <MessageCircle size={compact ? 16 : 20} aria-hidden="true" />
      <span>Entre em contato com a loja para verificar disponibilidade</span>
      <span className={s.srOnly}> de {product.name} pelo WhatsApp (abre em nova aba)</span>
    </a>
  );
}

/** Preços do produto. `from`: o preço muda conforme a opção e este é o menor ("a partir de"). */
export function PriceBlock({ product, compact = false, from = hasPriceRange(product) }: { product: Product; compact?: boolean; from?: boolean }) {
  return (
    <dl className={compact ? s.pricesCompact : s.prices}>
      {product.listPrice && !from ? (
        <div className={s.priceFrom}>
          <dt>{compact ? "De" : "Preço de"}</dt>
          <dd><s>{money(product.listPrice)}</s></dd>
        </div>
      ) : null}
      <div className={s.priceCash}>
        <dt>{from ? "A partir de, à vista no Pix" : "À vista no Pix"}</dt>
        <dd>{money(product.cashPrice)}</dd>
      </div>
      <div className={s.priceCard}>
        <dt>{compact ? "ou" : "Parcelado no cartão"}</dt>
        <dd>{installmentLabel(product)}{!compact && installmentLabel(product).includes("x de") ? ` (total ${money(product.cardPrice)})` : ""}</dd>
      </div>
    </dl>
  );
}

/**
 * Tabela de parcelas da página do produto, de 1x até o máximo (STORE.maxInstallments ou o limite
 * do produto), sem parcela abaixo de STORE.minInstallment. Abre e fecha sem JavaScript.
 */
export function InstallmentsTable({ product }: { product: Product }) {
  const { count } = installmentsFor(product.cardPrice, product.installments);
  // Sem parcelamento (só 1x), o preço no cartão já aparece no bloco de preços.
  if (count < 2) return null;
  const options = Array.from({ length: count }, (_, index) => index + 1);
  return (
    <details className={s.installments}>
      <summary>
        <span>Ver parcelas: até {count}x sem juros</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <ul>
        {options.map((n) => (
          <li key={n}>
            <span>{n}x de {money(Math.round(product.cardPrice / n))}</span>
            <span>{n === 1 ? "no cartão" : "sem juros"}</span>
          </li>
        ))}
      </ul>
      <p>Total no cartão: {money(product.cardPrice)}. Parcela mínima de {money(STORE.minInstallment)}.</p>
    </details>
  );
}
