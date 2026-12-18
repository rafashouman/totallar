import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, MessageCircle } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { STORE, isUnavailable, money, siteUrl, storeWhatsApp } from "@/components/ferragem/catalog-data";
import { ProductRow } from "@/components/ferragem/ProductRow";
import { ServiceIcon } from "@/components/ferragem/ServiceIcon";
import { ServicesInfo } from "@/components/ferragem/ServicesInfo";
import { servicePath } from "@/components/ferragem/services-page-model";
import s from "@/components/ferragem/ferragem.module.css";
import v from "@/components/ferragem/servicos.module.css";
import { getCatalog } from "@/lib/ferragem-catalog";
import { getPageServices } from "@/lib/ferragem-services";
import { nexuSyncMetadata } from "@/lib/site-metadata";

type Props = { params: Promise<{ slug: string }> };

const RELATED_LIMIT = 8;

const findService = async (slug: string) => (await getPageServices()).find((service) => service.slug === slug);

export async function generateStaticParams() {
  return (await getPageServices()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = await findService((await params).slug);
  if (!service) return {};
  return nexuSyncMetadata({
    title: `${service.name} | ${STORE.name}`,
    description: `${money(service.price)} de mão de obra. ${service.summary ?? ""}`.trim(),
    path: servicePath(service.slug),
  });
}

export default async function ServicePage({ params }: Props) {
  const service = await findService((await params).slug);
  if (!service) notFound();
  const path = servicePath(service.slug);
  // Relacionados: os produtos que oferecem este serviço no cadastro.
  const related = (await getCatalog())
    .filter((product) => product.services?.includes(service.slug) && !isUnavailable(product))
    .slice(0, RELATED_LIMIT);
  const ask = storeWhatsApp(`Olá! Tenho interesse neste serviço:\n*${service.name}*\n${money(service.price)} (mão de obra)\n${siteUrl}${path}`);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: service.name,
          description: service.summary || undefined,
          url: `${siteUrl}${path}`,
          provider: { "@type": "HardwareStore", name: STORE.name },
          offers: { "@type": "Offer", price: (service.price / 100).toFixed(2), priceCurrency: "BRL" },
        }}
      />
      <div className={s.wrap}>
        <ol className={s.crumbs} aria-label="Você está em">
          <li><Link href={STORE.basePath || "/"}>Catálogo</Link></li>
          <li><Link href="/servicos">Serviços</Link></li>
          <li aria-current="page">{service.name}</li>
        </ol>

        <div className={v.detail}>
          <div>
            <span className={v.cardIcon}><ServiceIcon icon={service.icon} size={40} strokeWidth={1.5} /></span>
            <h1 className={v.detailTitle}>{service.name}</h1>
            {service.summary && <p className={s.productSummary}>{service.summary}</p>}
            {service.includes.length > 0 && (
              <section aria-labelledby="incluso">
                <h2 id="incluso" className={v.detailSub}>O que está incluso</h2>
                <ul className={v.cardList}>
                  {service.includes.map((item) => (
                    <li key={item}><Check size={16} strokeWidth={2.5} aria-hidden="true" />{item}</li>
                  ))}
                </ul>
              </section>
            )}
            {service.conditions && (
              <section aria-labelledby="condicoes">
                <h2 id="condicoes" className={v.detailSub}>Condições</h2>
                <p className={v.cardText}>{service.conditions}</p>
              </section>
            )}
          </div>

          <aside className={v.priceBox} aria-label="Preço e contato">
            <small>Mão de obra</small>
            <strong>{money(service.price)}</strong>
            {service.highlight && <p className={v.highlight}>{service.highlight}</p>}
            <a className={v.cardCta} href={ask} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} aria-hidden="true" />
              <span>Pedir pelo WhatsApp</span>
              <span className={s.srOnly}> (abre em nova aba)</span>
            </a>
            <p>Nossa equipe envia o contato de um profissional parceiro. Materiais são vendidos separadamente.</p>
          </aside>
        </div>

        <ProductRow id="produtos-relacionados" title="Produtos relacionados" products={related} />
        <ServicesInfo />
      </div>
    </>
  );
}
