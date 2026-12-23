import Image from "next/image";
import { ArrowDown, Check, Drill, MessageCircle } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { STORE, money, siteUrl, storeWhatsApp } from "@/components/ferragem/catalog-data";
import { rentalAnchor } from "@/components/ferragem/RentalHero";
import { ServicesTitle } from "@/components/ferragem/ServicesHero";
import s from "@/components/ferragem/ferragem.module.css";
import v from "@/components/ferragem/servicos.module.css";
import { getRentalPage, getRentals } from "@/lib/rentals";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Locação de ferramentas | ${STORE.name}`,
  description: `Precisou de uma ferramenta? Alugue na ${STORE.name}: veja as ferramentas e o valor da diária e consulte a disponibilidade pelo WhatsApp.`,
  path: "/locacao",
});

export default async function Page() {
  const [page, items] = await Promise.all([getRentalPage(), getRentals()]);
  const ask = storeWhatsApp(`Olá! Vim pela página de locação da ${STORE.name} e quero saber sobre aluguel de ferramentas.`);

  return (
    <>
      {items.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: `Locação de ferramentas ${STORE.name}`,
            url: `${siteUrl}/locacao`,
            itemListElement: items.map((item, index) => ({
              "@type": "ListItem", position: index + 1, name: item.name, url: `${siteUrl}/locacao#${rentalAnchor(item.slug)}`,
            })),
          }}
        />
      )}

      <section className={`${s.banner} ${v.hero}`} aria-labelledby="titulo-locacao">
        <div className={s.blueprint} aria-hidden="true" />
        <div className={v.heroSolo}>
          <p className={s.kicker}><span aria-hidden="true">{"//"}</span> {[page.kicker, STORE.name].filter(Boolean).join(" · ")}</p>
          <ServicesTitle lines={page.title} as="h1" id="titulo-locacao" />
          {page.lead && <p className={s.lead}>{page.lead}</p>}
          <div className={s.ctaRow}>
            <a href="#lista-locacao" className={s.cta}>
              <span>{page.cta}</span>
              <span className={s.ctaArrow} aria-hidden="true"><ArrowDown size={20} /></span>
            </a>
            <a className={s.ctaGhost} href={ask} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} aria-hidden="true" />
              <span>Falar com a loja</span>
              <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
            </a>
          </div>
        </div>
      </section>

      <div className={s.wrap}>
        <section id="lista-locacao" className={v.section} aria-labelledby="titulo-lista-locacao">
          <div className={s.sectionHead}>
            <h2 id="titulo-lista-locacao" className={s.sectionTitle}>Ferramentas para locação</h2>
          </div>
          {items.length === 0 ? (
            <p className={v.empty}>
              Em breve, a lista de ferramentas. Enquanto isso,{" "}
              <a href={ask} target="_blank" rel="noopener noreferrer">consulte a loja pelo WhatsApp<span className={s.srOnly}> (abre em nova aba)</span></a>.
            </p>
          ) : (
            <ul className={v.cards}>
              {items.map((item, index) => (
                <li key={item.slug} id={rentalAnchor(item.slug)} className={v.card} data-reveal data-spot style={{ "--i": index % 3 } as React.CSSProperties}>
                  {item.image ? (
                    <div className={v.cardPhoto}><Image src={item.image} alt={item.name} fill sizes="(min-width: 900px) 380px, (min-width: 700px) 45vw, 90vw" /></div>
                  ) : (
                    <div className={v.cardTop}><span className={v.cardIcon}><Drill size={40} strokeWidth={1.5} aria-hidden="true" /></span></div>
                  )}
                  <h3 className={v.cardTitle}>{item.name}</h3>
                  <p className={v.cardPrice}><small>Locação</small> <strong>{money(item.price)}</strong> <small>/ diária</small></p>
                  {item.summary && <p className={v.cardText}>{item.summary}</p>}
                  {item.uses && (
                    <div>
                      <b>Uso indicado:</b>
                      <ul className={v.cardList}>
                        {item.uses.map((use) => <li key={use}><Check size={16} strokeWidth={2.5} aria-hidden="true" />{use}</li>)}
                      </ul>
                    </div>
                  )}
                  <a
                    className={v.cardCta} target="_blank" rel="noopener noreferrer"
                    href={storeWhatsApp(`Olá! Quero alugar: ${item.name} (${money(item.price)} / diária). Está disponível?`)}
                  >
                    <MessageCircle size={18} aria-hidden="true" />
                    <span>Consultar disponibilidade</span>
                    <span className={s.srOnly}>: {item.name}, pelo WhatsApp (abre em nova aba)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        {page.info.length > 0 && (
          <section className={v.info} aria-labelledby="informacoes-locacao">
            <h2 id="informacoes-locacao" className={s.sectionTitle}>Informações importantes sobre a locação</h2>
            <ul>{page.info.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        )}
      </div>
    </>
  );
}
