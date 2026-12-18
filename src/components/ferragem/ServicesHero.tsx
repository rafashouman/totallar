import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ServiceIcon } from "./ServiceIcon";
import { servicePath, type PageService, type ServicesPage } from "./services-page-model";
import s from "./ferragem.module.css";
import v from "./servicos.module.css";

/** Título em linhas no padrão do banner: 1ª normal, 2ª em laranja com fita zebrada, as demais em contorno. */
export function ServicesTitle({ lines, as: Tag = "h2", id }: { lines: readonly string[]; as?: "h1" | "h2"; id?: string }) {
  return (
    <Tag id={id} className={`${s.title} ${v.title}`}>
      {lines.map((text, index) => (
        <span key={index} className={v.titleRow}>
          {index === 1 ? <span className={s.titleHot}>{text}</span> : <span className={index > 1 ? s.titleOutline : undefined}>{text}</span>}{" "}
        </span>
      ))}
    </Tag>
  );
}

/** Slide de serviços no topo da home: texto cadastrado no painel, botão e os primeiros serviços com ícone. */
export function ServicesHeroSlide({ page, services }: { page: ServicesPage; services: readonly PageService[] }) {
  const items = services.slice(0, 3);
  return (
    <>
      <p className={s.kicker}>
        <span aria-hidden="true">{"//"}</span> Serviços com parceiros
      </p>
      <ServicesTitle lines={page.title} />
      {page.lead && <p className={s.lead}>{page.lead}</p>}
      <div className={s.ctaRow}>
        <Link href="/servicos" className={s.cta}>
          <span>{page.cta}</span>
          <span className={s.ctaArrow} aria-hidden="true"><ArrowRight size={20} /></span>
        </Link>
      </div>
      {items.length > 0 && (
        <ul className={v.heroChips} aria-label="Alguns serviços">
          {items.map((item) => (
            <li key={item.slug}>
              <Link href={servicePath(item.slug)}>
                <span className={v.heroChipIcon}><ServiceIcon icon={item.icon} size={22} strokeWidth={1.7} /></span>
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
