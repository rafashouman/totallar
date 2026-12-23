import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, MessageCircle, Motorbike } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { getHeroSlides } from "@/lib/banner-settings";
import { getCatalog } from "@/lib/ferragem-catalog";
import { getCategories } from "@/lib/ferragem-categories";
import { getPageServices } from "@/lib/ferragem-services";
import { getHomeTexts } from "@/lib/home-texts";
import { getRentals } from "@/lib/rentals";
import { STORE, departments, isIn, quickDepartments, siteUrl, productPath, storeWhatsApp, subcategoriesOf, type Category } from "./catalog-data";
import { CatalogBrowser } from "./CatalogBrowser";
import { HeroCarousel } from "./HeroCarousel";
import { HeroTextCarousel } from "./HeroTextCarousel";
import { fillProducts, type TextBannerKey } from "./home-model";
import { CategoryIcon } from "./ProductArt";
import { RentalHeroSlide } from "./RentalHero";
import { ServicesHeroSlide, ServicesTitle } from "./ServicesHero";
import s from "./ferragem.module.css";

const SITE = siteUrl;

/** Página do catálogo: todas as categorias (sem `category`) ou uma delas. */
export async function CatalogPage({ category }: { category?: Category }) {
  const PRODUCTS = await getCatalog();
  const allCategories = await getCategories();
  const CATEGORIES = departments(allCategories);
  const home = await getHomeTexts();
  const automatic = [String(PRODUCTS.length), String(CATEGORIES.length), `${STORE.maxInstallments}x`];
  const stats = home.stats.map((stat, index) => ({ label: stat.label, value: stat.value || automatic[index] })).filter((stat) => stat.label);
  const QUICK = category ? [] : quickDepartments(allCategories, PRODUCTS);
  const TICKER = [...home.ticker, ...CATEGORIES.map((item) => item.name)];
  const subcategories = category ? subcategoriesOf(allCategories, category.slug) : [];
  // Produto com várias categorias aparece em todas; a principal continua sendo a do link de navegação.
  const products = category ? PRODUCTS.filter((product) => isIn(product, category.slug, allCategories)) : PRODUCTS;
  const path = category ? `${STORE.basePath}/categoria/${category.slug}` : (STORE.basePath || "/");
  const slides = category ? [] : await getHeroSlides();
  const [pageServices, rentals] = category ? [[], []] : await Promise.all([getPageServices(), getRentals()]);
  // Banners de texto na ordem do painel. Escondido, ou sem serviço ou ferramenta na loja, fica de fora.
  const textBanner: Record<TextBannerKey, { label: string; show: boolean; slide: ReactNode }> = {
    catalog: {
      label: "Catálogo", show: home.showCatalog, slide: (
        <div key="catalog">
          {home.kicker && <p className={s.kicker}><span aria-hidden="true">{"//"}</span> {fillProducts(home.kicker, PRODUCTS.length)}</p>}
          <ServicesTitle lines={home.title.map((text) => fillProducts(text, PRODUCTS.length))} as="h1" id="titulo-catalogo" />
          {home.lead && <p className={s.lead}>{fillProducts(home.lead, PRODUCTS.length)}</p>}
          <div className={s.ctaRow}>
            <a href="#produtos" className={s.cta}>
              <span>{home.cta}</span>
              <span className={s.ctaArrow} aria-hidden="true"><ArrowDown size={20} /></span>
            </a>
            {home.contact && (
              <a className={s.ctaGhost} href={storeWhatsApp(`Olá! Vim pelo catálogo da ${STORE.name} e quero tirar uma dúvida.`)} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={18} aria-hidden="true" />
                <span>{home.contact}</span>
                <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
              </a>
            )}
          </div>
          {stats.length > 0 && (
            <dl className={s.stats}>
              {stats.map(({ label, value }, index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </div>
      ),
    },
    services: { label: "Serviços", show: home.services.show && pageServices.length > 0, slide: <ServicesHeroSlide key="services" page={home.services} services={pageServices} /> },
    rentals: { label: "Locação", show: home.rentals.show && rentals.length > 0, slide: <RentalHeroSlide key="rentals" page={home.rentals} rentals={rentals} /> },
  };
  const textBanners = category ? [] : home.order.map((key) => textBanner[key]).filter((banner) => banner.show);
  const notice = home.notice.show && home.notice.title ? (
    <p className={s.heroNotice}>
      <span className={s.heroNoticeIcon} aria-hidden="true"><Motorbike size={24} strokeWidth={1.8} /></span>
      <span><b>{home.notice.title}</b>{home.notice.text && <small>{home.notice.text}</small>}</span>
    </p>
  ) : null;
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
            <div className={s.bannerGrid} data-solo={textBanners.length === 0 || undefined}>
              <div className={s.bannerContent}>
                {!home.showCatalog && <h1 id="titulo-catalogo" className={s.srOnly}>{STORE.name}: {STORE.tagline.toLowerCase()}</h1>}
                {textBanners.length > 0
                  ? <HeroTextCarousel notice={notice} labels={textBanners.map((banner) => banner.label)} slides={textBanners.map((banner) => banner.slide)} />
                  : notice}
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
