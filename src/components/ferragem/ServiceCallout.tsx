import Link from "next/link";
import { ArrowRight, Wrench } from "lucide-react";
import { money, type Service } from "./catalog-data";
import { servicePath } from "./services-page-model";
import v from "./servicos.module.css";

/** Aviso na página do produto: os serviços de instalação ligados a ele, com link para a página de cada um. */
export function ServiceCallout({ services }: { services: readonly Service[] }) {
  if (services.length === 0) return null;
  return (
    <aside className={v.callout} aria-labelledby="precisa-instalar">
      <h2 id="precisa-instalar"><Wrench size={20} aria-hidden="true" />Precisa instalar?</h2>
      <ul>
        {services.map((service) => (
          <li key={service.slug}>
            <Link href={servicePath(service.slug)}>
              <span><b>{service.name}</b>{service.summary && <small>{service.summary}</small>}</span>
              <span className={v.calloutPrice}><small>Mão de obra</small><strong>{money(service.price)}</strong></span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
