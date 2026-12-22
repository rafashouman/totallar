import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CreditCard, Info, MessageCircle, Weight } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import {
  STORE, siteUrl, findCategory, hasPriceRange, installmentLabel, isUnavailable, money, optionSoldOut, productPath, productPhotos, storeWhatsApp, variationOf, type Product,
} from "@/components/ferragem/catalog-data";
import { getCatalog, getCatalogProduct } from "@/lib/ferragem-catalog";
import { getCategories } from "@/lib/ferragem-categories";
import { getServices } from "@/lib/ferragem-services";
import { DeliveryCheck } from "@/components/ferragem/DeliveryCheck";
import { AskAvailability } from "@/components/ferragem/ProductCard";
import { ProductBuy } from "@/components/ferragem/ProductBuy";
import { ProductArt } from "@/components/ferragem/ProductArt";
import { ProductGallery } from "@/components/ferragem/ProductGallery";
import { ProductRow } from "@/components/ferragem/ProductRow";
import { weightInput } from "@/components/ferragem/product-form";
import { ServiceCallout } from "@/components/ferragem/ServiceCallout";
import { SharePanel } from "@/components/ferragem/SharePanel";
import { goesWith, similarTo } from "@/components/ferragem/suggestions";
import s from "@/components/ferragem/ferragem.module.css";

const SITE = siteUrl;

type Props = { params: Promise<{ slug: string }> };

/**
 * Todas as páginas são pré-renderizadas. Com <Suspense> em volta de `params`, o conteúdo iria no HTML
 * dentro de um bloco oculto, exibido só via JavaScript; por isso a validação de navegação instantânea fica desligada.
 */
export async function generateStaticParams() {
  return (await getCatalog()).map((product) => ({ slug: product.slug }));
}

/** Sem estoque, o preço não aparece em lugar nenhum: nem na página, nem na prévia do link. */
function priceLine(product: Product) {
  if (isUnavailable(product)) return "Indisponível no momento: consulte a loja.";
  return `${hasPriceRange(product) ? "A partir de " : ""}${money(product.cashPrice)} à vista no Pix ou ${installmentLabel(product)}.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getCatalogProduct((await params).slug);
  if (!product) return {};
  const title = `${product.name} | ${STORE.name}`;
  const description = `${priceLine(product)} ${product.summary}`.trim();
  const path = productPath(product);
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: { index: false, follow: true },
    openGraph: {
      title, description, type: "website", locale: "pt_BR", siteName: STORE.name, url: path,
      images: [{ url: `${path}/imagem`, width: 1200, height: 630, alt: `${product.name}: ${priceLine(product)}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [`${path}/imagem`] },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await getCatalogProduct((await params).slug);
  if (!product) notFound();
  const categories = await getCategories();
  const category = findCategory(categories, product.category);
  const subcategory = findCategory(categories, product.subcategory);
  const photos = productPhotos(product);
  const path = productPath(product);
  const catalog = await getCatalog();
  const unavailable = isUnavailable(product);
  const together = goesWith(product, catalog);
  const similar = similarTo(product, catalog, categories, together);
  const askMessage = `Olá! Tenho interesse neste produto do catálogo:\n*${product.name}* (cód. ${product.sku})${unavailable ? "" : `\n${hasPriceRange(product) ? "a partir de " : ""}${money(product.cashPrice)} à vista`}\n${SITE}${path}`;
  // Serviços que a loja oferece com este produto, na ordem do cadastro dele.
  const offered = await getServices();
  const services = (product.services ?? []).flatMap((slug) => offered.find((service) => service.slug === slug) ?? []);
  // Combo: os itens, com link para a página de cada um (item fora da loja aparece sem link).
  const parts = (product.combo ?? []).map((part) => ({ ...part, product: catalog.find((item) => item.sku === part.sku) }));
  const separate = parts.every((part) => part.product) ? parts.reduce((sum, part) => sum + part.product!.cashPrice * part.qty, 0) : 0;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          sku: product.sku,
          description: product.summary || product.name,
          ...(category ? { category: category.name } : {}),
          brand: { "@type": "Brand", name: product.brand },
          image: `${SITE}${path}/imagem`,
          url: `${SITE}${path}`,
          // Sem estoque, não publica preço (a página também não mostra).
          // Com variação, uma oferta por opção com saldo (cada uma com o preço dela).
          ...(unavailable ? {} : variationOf(product) ? {
            offers: variationOf(product)!.options.filter((item) => !optionSoldOut(product, item.option)).map((item) => ({
              "@type": "Offer",
              name: item.option,
              price: (item.cashPrice / 100).toFixed(2),
              priceCurrency: "BRL",
              availability: "https://schema.org/InStock",
              url: `${SITE}${path}`,
              seller: { "@type": "Organization", name: STORE.name },
            })),
          } : {
            offers: {
              "@type": "Offer",
              price: (product.cashPrice / 100).toFixed(2),
              priceCurrency: "BRL",
              availability: "https://schema.org/InStock",
              url: `${SITE}${path}`,
              seller: { "@type": "Organization", name: STORE.name },
            },
          }),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Catálogo", item: `${SITE}${STORE.basePath || "/"}` },
            ...(category ? [{ "@type": "ListItem", position: 2, name: category.name, item: `${SITE}${STORE.basePath}/categoria/${category.slug}` }] : []),
            { "@type": "ListItem", position: category ? 3 : 2, name: product.name, item: `${SITE}${path}` },
          ],
        }}
      />

      <div className={s.wrap}>
        <ol className={s.crumbs} aria-label="Você está em">
          <li><Link href={STORE.basePath || "/"}>Catálogo</Link></li>
          {category && <li><Link href={`${STORE.basePath}/categoria/${category.slug}`}>{category.name}</Link></li>}
          {category && subcategory && <li><Link href={`${STORE.basePath}/categoria/${category.slug}?sub=${subcategory.slug}`}>{subcategory.name}</Link></li>}
          <li aria-current="page">{product.name}</li>
        </ol>

        <div className={s.product}>
          <div className={s.productMedia}>
            {photos.length > 0
              ? <ProductGallery key={product.slug} photos={photos} name={product.name} />
              : <ProductArt product={product} size="large" />}
          </div>

          <div>
            <p className={s.productMeta}>{product.brand} · Cód. {product.sku} · Vendido por {product.unit}</p>
            <h1 className={s.productTitle}>{product.name}</h1>
            {product.summary && <p className={s.productSummary}>{product.summary}</p>}

            {parts.length > 0 && (
              <section className={s.comboList} aria-labelledby="itens-combo">
                <h2 id="itens-combo">Este combo inclui</h2>
                <ul>
                  {parts.map((part) => (
                    <li key={part.sku}>
                      {part.qty}x {part.product ? <Link href={productPath(part.product)}>{part.product.name}</Link> : `produto cód. ${part.sku}`}
                    </li>
                  ))}
                </ul>
                {!unavailable && separate > product.cashPrice && (
                  <p>Separados, sairiam por {money(separate)} à vista. No combo você economiza {money(separate - product.cashPrice)}.</p>
                )}
              </section>
            )}

            {unavailable ? (
              <>
                <div className={s.unavailableBox}>
                  <strong>Indisponível no momento</strong>
                  <p>Este produto está sem estoque no site. A loja pode ter reposição ou um similar: fale com ela.</p>
                </div>
                <AskAvailability product={product} />
              </>
            ) : (
              <>
                <ProductBuy key={product.slug} product={product}>
                  <p className={s.payHint}><CreditCard size={16} aria-hidden="true" /><span>Parcelado na maquininha, na entrega ou na loja. Pelo link de pagamento que a loja envia, só em 1x no cartão.</span></p>
                  {product.heavy && (
                    <p className={s.heavyNote}>
                      <Weight size={18} aria-hidden="true" />
                      <span>Produto pesado: frete de {money(STORE.heavyFreight)} na entrega. Retirando na loja, não tem frete.</span>
                    </p>
                  )}
                </ProductBuy>
                <DeliveryCheck heavy={Boolean(product.heavy)} />
              </>
            )}

            <ServiceCallout services={services} />

            <a className={s.ask} href={storeWhatsApp(askMessage)} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} aria-hidden="true" />Tirar dúvida sobre este produto
              <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
            </a>

            <section className={s.specs} aria-labelledby="ficha-tecnica">
              <h2 id="ficha-tecnica">Ficha técnica</h2>
              <dl>
                <div><dt>Marca</dt><dd>{product.brand}</dd></div>
                {product.specs.map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
                {variationOf(product) && <div><dt>{variationOf(product)!.name}</dt><dd>{variationOf(product)!.options.map((item) => item.option).join(", ")}</dd></div>}
                {product.weight && !product.specs.some(([label]) => label.toLowerCase() === "peso") && (
                  <div><dt>Peso</dt><dd>{weightInput(product.weight)} kg</dd></div>
                )}
                {product.barcode && <div><dt>Código de barras</dt><dd>{product.barcode}</dd></div>}
              </dl>
            </section>

            {product.description && (
              <section className={s.specs} aria-labelledby="descricao">
                <h2 id="descricao">Descrição</h2>
                {product.description.split(/\n+/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              </section>
            )}

            <SharePanel product={product} imagePath={`${path}/imagem`} />
          </div>
        </div>

        <ProductRow id="leve-junto" title="Compre junto" products={together} />
        <ProductRow id="parecidos" title={category ? `Veja também em ${category.name.toLowerCase()}` : "Veja também"} products={similar} />

        <p className={s.notice}>
          <Info size={18} aria-hidden="true" />
          <span>Catálogo para consulta: monte o carrinho e combine o pedido com a loja pelo WhatsApp.</span>
        </p>
      </div>
    </>
  );
}
