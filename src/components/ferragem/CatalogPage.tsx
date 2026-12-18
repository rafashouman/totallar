import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, MessageCircle } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { getHeroSlides } from "@/lib/banner-settings";
import { getCatalog } from "@/lib/ferragem-catalog";
import { getCategories } from "@/lib/ferragem-categories";
import { getPageServices } from "@/lib/ferragem-services";
import { getRentalPage, getRentals } from "@/lib/rentals";
import { getServicesPage } from "@/lib/services-page";
import { STORE, departments, isIn, quickDepartments, siteUrl, productPath, storeWhatsApp, subcategoriesOf, type Category } from "./catalog-data";
import { CatalogBrowser } from "./CatalogBrowser";
import { HeroCarousel } from "./HeroCarousel";
import { HeroTextCarousel } from "./HeroTextCarousel";
import { CategoryIcon } from "./ProductArt";
import { RentalHeroSlide } from "./RentalHero";
import { ServicesHeroSlide } from "./ServicesHero";
import s from "./ferragem.module.css";

const SITE = siteUrl;

const TICKER_BASE = ["À vista no Pix", `Até ${STORE.maxInstallments}x no cartão`, "Pedido pronto no WhatsApp"];

/** Página do catálogo: todas as categorias (sem `category`) ou uma delas. */
export async function CatalogPage({ category }: { category?: Category }) {
  const PRODUCTS = await getCatalog();
  const allCategories = await getCategories();
  const CATEGORIES = departments(allCategories);
  const QUICK = category ? [] : quickDepartments(allCategories, PRODUCTS);
  const TICKER = [...TICKER_BASE, ...CATEGORIES.map((item) => item.name)];
  const subcategories = category ? subcategoriesOf(allCategories, category.slug) : [];
  // Produto com várias categorias aparece em todas; a principal continua sendo a do link de navegação.
  const products = category ? PRODUCTS.filter((product) => isIn(product, category.slug, allCategories)) : PRODUCTS;
  const path = category ? `${STORE.basePath}/categoria/${category.slug}` : (STORE.basePath || "/");
  const slides = category ? [] : await getHeroSlides();
  const [servicesPage, pageServices] = category ? [null, []] : await Promise.all([getServicesPage(), getPageServices()]);
  const showServices = Boolean(servicesPage?.home && pageServices.length > 0);
  const [rentalPage, rentals] = category ? [null, []] : await Promise.all([getRentalPage(), getRentals()]);
  const showRentals = Boolean(rentalPage?.home && rentals.length > 0);
  const categoryIndex = category ? CATEGORIES.findIndex((item) => item.slug === category.slug) + 1 : 0;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: category ? `${category.name} | ${STORE.name}` : `Catálogo ${STORE.name}`,
          url: `${SITE}${path}`,
          numberOfItems: products.length,
          itemListElement: products.map((product, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${SITE}${productPath(product)}`,
            name: product.name,
          })),
        }}
      />
      {category ? (
        <section className={s.catHero} aria-labelledby="titulo-catalogo">
          <div className={s.wrap}>
            <ol className={s.crumbs} aria-label="Você está em">
              <li><Link href={STORE.basePath || "/"}>Catálogo</Link></li>
              <li aria-current="page">{category.name}</li>
            </ol>
            <div className={s.catHeroRow}>
              <p className={s.catHeroIndex} aria-hidden="true">{String(categoryIndex).padStart(2, "0")}</p>
              <div>
                <h1 id="titulo-catalogo" className={s.title}>{category.name}</h1>
                <p className={s.lead}>
                  {products.length} produtos com preço à vista no Pix e parcelado no cartão. Abra um item para enviar o
                  link a quem precisa.
                </p>
              </div>
              <CategoryIcon category={category} size={120} className={s.catHeroIcon} strokeWidth={1} />
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className={s.banner} aria-labelledby="titulo-catalogo">
            <div className={s.blueprint} aria-hidden="true" />
            <div className={s.bannerGrid}>
              <div className={s.bannerContent}>
                <HeroTextCarousel
                  labels={["Catálogo", ...(showServices ? ["Serviços"] : []), ...(showRentals ? ["Locação"] : [])]}
                  slides={[
                    <div key="catalogo">
                      <p className={s.kicker}>
                        <span aria-hidden="true">{"//"}</span> Catálogo {STORE.name} · {PRODUCTS.length} produtos
                      </p>
                      <h1 id="titulo-catalogo" className={s.title}>
                        <span className={s.titleLine}>Tudo pra</span>{" "}
                        <span className={s.titleHot}>obra</span>{" "}
                        <span className={s.titleOutline}>e pra casa.</span>
                      </h1>
                      <p className={s.lead}>
                        Ferramentas, material elétrico e hidráulico, tintas e construção. Veja o preço à vista e parcelado e
                        mande o produto para a loja ou para quem vai comprar com você.
                      </p>
                      <div className={s.ctaRow}>
                        <a href="#produtos" className={s.cta}>
                          <span>Ver produtos</span>
                          <span className={s.ctaArrow} aria-hidden="true"><ArrowDown size={20} /></span>
                        </a>
                        <a className={s.ctaGhost} href={storeWhatsApp(`Olá! Vim pelo catálogo da ${STORE.name} e quero tirar uma dúvida.`)} target="_blank" rel="noopener noreferrer">
                          <MessageCircle size={18} aria-hidden="true" />
                          <span>Falar com a loja</span>
                          <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
                        </a>
                      </div>
                      <dl className={s.stats}>
                        <div><dt>Produtos</dt><dd>{PRODUCTS.length}</dd></div>
                        <div><dt>Categorias</dt><dd>{CATEGORIES.length}</dd></div>
                        <div><dt>No cartão</dt><dd>{STORE.maxInstallments}x</dd></div>
                      </dl>
                    </div>,
                    ...(showServices && servicesPage ? [<ServicesHeroSlide key="servicos" page={servicesPage} services={pageServices} />] : []),
                    ...(showRentals && rentalPage ? [<RentalHeroSlide key="locacao" page={rentalPage} rentals={rentals} />] : []),
                  ]}
                />
              </div>
              {slides.length > 0 ? (
                <HeroCarousel slides={slides} />
              ) : (
                <div className={s.bannerMedia} data-parallax>
                  <div className={s.bannerPhoto}>
                    <Image src="/images/ferragem/hero-obra.webp" alt="" fill sizes="(min-width: 900px) 46vw, 100vw" loading="eager" fetchPriority="high" />
                  </div>
                  <span className={s.tape} aria-hidden="true" />
                  <span className={s.ruler} aria-hidden="true" />
                </div>
              )}
            </div>
          </section>

          <div className={s.ticker} aria-hidden="true">
            <div className={s.tickerTrack}>
              {[0, 1].map((copy) => (
                <span key={copy}>
                  {TICKER.map((word) => (
                    <span key={word} className={s.tickerItem}>{word}</span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        </>
      )}

      <div className={s.wrap}>
        {QUICK.length > 0 && (
          <section className={s.hero} aria-labelledby="titulo-departamentos">
            <div className={s.sectionHead}>
              <p className={s.sectionIndex} aria-hidden="true">01</p>
              <h2 id="titulo-departamentos" className={s.sectionTitle}>Departamentos</h2>
            </div>
            <ul className={s.catTiles}>
              {QUICK.map((item, index) => {
                const total = PRODUCTS.filter((product) => isIn(product, item.slug, allCategories)).length;
                return (
                  <li key={item.slug} data-reveal style={{ "--i": index % 4 } as React.CSSProperties}>
                    <Link href={`${STORE.basePath}/categoria/${item.slug}`} className={s.catTile} data-spot>
                      <span className={s.catTileNum} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                      <CategoryIcon category={item} className={s.catTileIcon} size={30} strokeWidth={1.5} />
                      <span className={s.catTileName}>{item.name}<small>{total} produtos</small></span>
                      <span className={s.catTileArrow} aria-hidden="true"><ArrowUpRight size={18} /></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <section id="produtos" className={s.products} aria-labelledby="titulo-produtos">
          <div className={s.sectionHead}>
            <p className={s.sectionIndex} aria-hidden="true">{category ? "↓" : "02"}</p>
            <h2 id="titulo-produtos" className={s.sectionTitle}>{category ? "Produtos" : "Todos os produtos"}</h2>
          </div>
          <CatalogBrowser products={products} scopeLabel={category ? category.name.toLowerCase() : "todo o catálogo"} searchable={!category} subcategories={subcategories} />
        </section>
      </div>
    </>
  );
}
