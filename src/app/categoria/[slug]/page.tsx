import { notFound } from "next/navigation";
import { CatalogPage } from "@/components/ferragem/CatalogPage";
import { STORE, departments, findCategory } from "@/components/ferragem/catalog-data";
import { getCategories } from "@/lib/ferragem-categories";
import { nexuSyncMetadata } from "@/lib/site-metadata";

type Props = { params: Promise<{ slug: string }> };

/**
 * Todas as páginas são pré-renderizadas. Com <Suspense> em volta de `params`, o conteúdo iria no HTML
 * dentro de um bloco oculto, exibido só via JavaScript; por isso a validação de navegação instantânea fica desligada.
 */

export async function generateStaticParams() {
  return departments(await getCategories()).map((category) => ({ slug: category.slug }));
}

/** Só departamentos têm página. Subcategoria é filtro dentro da página do departamento. */
async function department(slug: string) {
  const category = findCategory(await getCategories(), slug);
  return category && !category.parent ? category : undefined;
}

export async function generateMetadata({ params }: Props) {
  const category = await department((await params).slug);
  if (!category) return {};
  return nexuSyncMetadata({
    title: `${category.name} | ${STORE.name}`,
    description: `${category.name} no catálogo da ${STORE.name}, com preço à vista e parcelado e link de cada produto para enviar pelo WhatsApp.`,
    path: `${STORE.basePath}/categoria/${category.slug}`,
    noindex: true,
  });
}

export default async function Page({ params }: Props) {
  const category = await department((await params).slug);
  if (!category) notFound();
  return <CatalogPage category={category} />;
}
