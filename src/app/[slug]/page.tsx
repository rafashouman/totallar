import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { STORE, siteUrl, storeWhatsApp } from "@/components/ferragem/catalog-data";
import { PageBody } from "@/components/ferragem/PageBody";
import { PAGE_SLUG } from "@/components/ferragem/page-model";
import s from "@/components/ferragem/ferragem.module.css";
import v from "@/components/ferragem/servicos.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";
import { getPages } from "@/lib/store-pages";

/** Páginas criadas em Painel > Páginas. As rotas fixas do site (/servicos, /sobre…) sempre vêm antes desta. */
type Props = { params: Promise<{ slug: string }> };

const findPage = async (slug: string) => (PAGE_SLUG.test(slug) ? (await getPages()).find((page) => page.slug === slug) : undefined);

export async function generateStaticParams() {
  return (await getPages()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await findPage((await params).slug);
  if (!page) return {};
  return nexuSyncMetadata({
    title: `${page.title} | ${STORE.name}`,
    description: page.lead ?? `${page.title} na ${STORE.name}.`,
    path: `/${page.slug}`,
    ...(page.image ? { image: page.image } : {}),
  });
}

export default async function CustomPage({ params }: Props) {
  const page = await findPage((await params).slug);
  if (!page) notFound();

  return (
    <div className={s.wrap}>
      <ol className={s.crumbs} aria-label="Você está em">
        <li><Link href={STORE.basePath || "/"}>Catálogo</Link></li>
        <li aria-current="page">{page.title}</li>
      </ol>
      <h1 className={v.detailTitle}>{page.title}</h1>
      {page.lead && <p className={s.lead}>{page.lead}</p>}
      {page.image && (
        <Image className={v.pagePhoto} src={page.image} alt="" width={1240} height={698} sizes="(min-width: 1240px) 1240px, 100vw" loading="eager" />
      )}
      <PageBody body={page.body} />
      {page.whatsapp && (
        <p className={v.pageCta}>
          <a
            className={s.cta} target="_blank" rel="noopener noreferrer"
            href={storeWhatsApp(`Olá! Vim pela página "${page.title}" e tenho uma dúvida.\n${siteUrl}/${page.slug}`)}
          >
            <span>Falar com a loja</span>
            <span className={s.ctaArrow} aria-hidden="true"><MessageCircle size={20} /></span>
            <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
          </a>
        </p>
      )}
    </div>
  );
}
