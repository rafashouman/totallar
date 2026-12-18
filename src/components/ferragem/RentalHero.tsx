import Link from "next/link";
import { ArrowRight, Drill } from "lucide-react";
import { money } from "./catalog-data";
import type { Rental, RentalPage } from "./rental-model";
import { ServicesTitle } from "./ServicesHero";
import s from "./ferragem.module.css";
import v from "./servicos.module.css";

export const rentalAnchor = (slug: string) => `locacao-${slug}`;

/** Slide de locação no topo da home: texto do painel, botão e as primeiras ferramentas com a diária. */
export function RentalHeroSlide({ page, rentals }: { page: RentalPage; rentals: readonly Rental[] }) {
  return (
    <>
      <p className={s.kicker}><span aria-hidden="true">{"//"}</span> Locação de ferramentas</p>
      <ServicesTitle lines={page.title} />
      {page.lead && <p className={s.lead}>{page.lead}</p>}
      <div className={s.ctaRow}>
        <Link href="/locacao" className={s.cta}>
          <span>{page.cta}</span>
          <span className={s.ctaArrow} aria-hidden="true"><ArrowRight size={20} /></span>
        </Link>
      </div>
      <ul className={v.heroChips} aria-label="Algumas ferramentas">
        {rentals.slice(0, 3).map((item) => (
          <li key={item.slug}>
            <Link href={`/locacao#${rentalAnchor(item.slug)}`}>
              <span className={v.heroChipIcon}><Drill size={22} strokeWidth={1.7} aria-hidden="true" /></span>
              {item.name} · {money(item.price)}/diária
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
