import Link from "next/link";
import { ArrowDown, ArrowUpRight, BadgeCheck, CalendarCheck, Check, HandHeart, MessageCircle, ShieldCheck, ShoppingCart, Truck, Wrench } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { STORE, money, siteUrl, storeWhatsApp } from "@/components/ferragem/catalog-data";
import { ServiceIcon } from "@/components/ferragem/ServiceIcon";
import { ServicesTitle } from "@/components/ferragem/ServicesHero";
import { ServicesInfo } from "@/components/ferragem/ServicesInfo";
import { serviceAnchor, servicePath } from "@/components/ferragem/services-page-model";
import s from "@/components/ferragem/ferragem.module.css";
import v from "@/components/ferragem/servicos.module.css";
import { getPageServices } from "@/lib/ferragem-services";
import { getServicesPage } from "@/lib/services-page";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Serviços de instalação | ${STORE.name}`,
  description: `Você escolhe, a ${STORE.name} entrega e nossos parceiros de confiança instalam: troca de chuveiro, de torneira, de mecanismo de caixa acoplada e mais. Peça pelo WhatsApp.`,
  path: "/servicos",
});

const JOURNEY = [
  { icon: ShoppingCart, title: "Você escolhe", text: "o produto no catálogo ou na loja" },
  { icon: Truck, title: "A gente entrega", text: "grátis em até 10 km da loja" },
  { icon: Wrench, title: "O parceiro instala", text: "no dia combinado com você" },
];

const STEPS = [
  { icon: MessageCircle, title: "Chame no WhatsApp", text: "Diga à nossa equipe qual serviço precisa. Se puder, mande uma foto do local." },
  { icon: CalendarCheck, title: "Receba o contato", text: "A loja envia o contato de um profissional parceiro, e você combina com ele o dia e o pagamento." },
  { icon: Wrench, title: "Instalação feita", text: "O profissional faz o serviço no dia combinado com você." },
];

const WHY = [
  { icon: ShieldCheck, title: "Parceiros de confiança", text: "Profissionais que a loja conhece e indica." },
  { icon: BadgeCheck, title: "Produto certo", text: "A equipe ajuda a escolher a peça que serve na sua casa." },
  { icon: HandHeart, title: "Menos preocupação", text: "Você compra, recebe e instala sem procurar ninguém." },
];

export default async function Page() {
  const [page, items] = await Promise.all([getServicesPage(), getPageServices()]);
  const ask = (name?: string) =>
    storeWhatsApp(name ? `Olá! Vim pela página de serviços da ${STORE.name} e tenho interesse no serviço: ${name}.` : `Olá! Vim pela página de serviços da ${STORE.name} e quero saber sobre instalação.`);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `Serviços ${STORE.name}`,
          url: `${siteUrl}/servicos`,
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: {
              "@type": "Service", name: item.name, url: `${siteUrl}${servicePath(item.slug)}`, description: item.summary || undefined, provider: { "@type": "HardwareStore", name: STORE.name },
              offers: { "@type": "Offer", price: (item.price / 100).toFixed(2), priceCurrency: "BRL" },
            },
          })),
        }}
      />

      <section className={`${s.banner} ${v.hero}`} aria-labelledby="titulo-servicos">
        <div className={s.blueprint} aria-hidden="true" />
        <div className={v.heroGrid}>
          <div>
            <p className={s.kicker}><span aria-hidden="true">{"//"}</span> {[page.kicker, STORE.name].filter(Boolean).join(" · ")}</p>
            <ServicesTitle lines={page.title} as="h1" id="titulo-servicos" />
            {page.lead && <p className={s.lead}>{page.lead}</p>}
            <div className={s.ctaRow}>
              <a href="#lista-servicos" className={s.cta}>
                <span>Ver os serviços</span>
                <span className={s.ctaArrow} aria-hidden="true"><ArrowDown size={20} /></span>
              </a>
              <a className={s.ctaGhost} href={ask()} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={18} aria-hidden="true" />
                <span>Pedir pelo WhatsApp</span>
                <span className={s.srOnly}> (abre em nova aba)</span>
              </a>
            </div>
          </div>

          <ol className={v.journey} aria-label="Como a compra com instalação funciona">
            {JOURNEY.map(({ icon: Icon, title, text }, index) => (
              <li key={title} style={{ "--i": index } as React.CSSProperties}>
                <span className={v.journeyIcon}><Icon size={30} strokeWidth={1.6} aria-hidden="true" /></span>
                <span className={v.journeyNum} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className={v.journeyText}><b>{title}</b>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className={s.wrap}>
        <section id="lista-servicos" className={v.section} aria-labelledby="titulo-lista-servicos">
          <div className={s.sectionHead}>
            <p className={s.sectionIndex} aria-hidden="true">01</p>
            <h2 id="titulo-lista-servicos" className={s.sectionTitle}>Serviços</h2>
          </div>
          {items.length === 0 ? (
            <p className={v.empty}>
              Em breve, a lista de serviços. Enquanto isso,{" "}
              <a href={ask()} target="_blank" rel="noopener noreferrer">fale com a loja pelo WhatsApp<span className={s.srOnly}> (abre em nova aba)</span></a>.
            </p>
          ) : (
            <ul className={v.cards}>
              {items.map((item, index) => (
                <li key={item.slug} id={serviceAnchor(item.slug)} className={v.card} data-reveal data-spot style={{ "--i": index % 3 } as React.CSSProperties}>
                  <div className={v.cardTop}>
                    <span className={v.cardIcon}><ServiceIcon icon={item.icon} size={40} strokeWidth={1.5} /></span>
                    <span className={v.cardNum} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  </div>
                  <h3 className={v.cardTitle}><Link href={servicePath(item.slug)}>{item.name}</Link></h3>
                  <p className={v.cardPrice}><small>Mão de obra</small> <strong>{money(item.price)}</strong></p>
                  {item.summary && <p className={v.cardText}>{item.summary}</p>}
                  {item.includes.length > 0 && (
                    <ul className={v.cardList} aria-label="Está incluído">
                      {item.includes.map((include) => (
                        <li key={include}><Check size={16} strokeWidth={2.5} aria-hidden="true" />{include}</li>
                      ))}
                    </ul>
                  )}
                  {item.highlight && <p className={v.highlight}>{item.highlight}</p>}
                  <Link className={v.cardMore} href={servicePath(item.slug)}>Ver detalhes e condições<span className={s.srOnly}>: {item.name}</span></Link>
                  <a className={v.cardCta} href={ask(item.name)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={18} aria-hidden="true" />
                    <span>Pedir pelo WhatsApp</span>
                    <span className={s.srOnly}>: {item.name} (abre em nova aba)</span>
                    <ArrowUpRight size={18} aria-hidden="true" className={v.cardCtaArrow} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={v.section} aria-labelledby="titulo-como-funciona">
          <div className={s.sectionHead}>
            <p className={s.sectionIndex} aria-hidden="true">02</p>
            <h2 id="titulo-como-funciona" className={s.sectionTitle}>Como funciona</h2>
          </div>
          <ol className={v.steps}>
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} data-reveal style={{ "--i": index } as React.CSSProperties}>
                <span className={v.stepNum} aria-hidden="true">{index + 1}</span>
                <Icon size={28} strokeWidth={1.6} aria-hidden="true" className={v.stepIcon} />
                <b>{title}</b>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={v.section} aria-labelledby="titulo-por-que">
          <div className={s.sectionHead}>
            <p className={s.sectionIndex} aria-hidden="true">03</p>
            <h2 id="titulo-por-que" className={s.sectionTitle}>Por que com a {STORE.name}</h2>
          </div>
          <ul className={v.why}>
            {WHY.map(({ icon: Icon, title, text }, index) => (
              <li key={title} data-reveal style={{ "--i": index } as React.CSSProperties}>
                <span className={v.whyIcon}><Icon size={26} strokeWidth={1.7} aria-hidden="true" /></span>
                <span><b>{title}</b>{text}</span>
              </li>
            ))}
          </ul>
        </section>

        <ServicesInfo />
      </div>

      <section className={v.band} aria-labelledby="titulo-chamada-servicos">
        <div className={`${s.wrap} ${v.bandInner}`}>
          <div>
            <h2 id="titulo-chamada-servicos" className={v.bandTitle}>Não achou o serviço que precisa?</h2>
            <p>Conte para a gente o que precisa instalar ou trocar. A loja vê com os parceiros e responde pelo WhatsApp.</p>
          </div>
          <div className={v.bandActions}>
            <a className={s.cta} href={ask()} target="_blank" rel="noopener noreferrer">
              <span>Falar com a loja</span>
              <span className={s.ctaArrow} aria-hidden="true"><MessageCircle size={20} /></span>
              <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
            </a>
            <Link href={STORE.basePath || "/"} className={v.bandLink}>Ver produtos do catálogo</Link>
          </div>
        </div>
      </section>
    </>
  );
}
