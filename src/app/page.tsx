import { CatalogPage } from "@/components/ferragem/CatalogPage";
import { STORE } from "@/components/ferragem/catalog-data";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `${STORE.name} | ${STORE.tagline}`,
  description:
    "Ferramentas, material elétrico e hidráulico, tintas e construção com preço à vista e parcelado. Monte o pedido e envie pelo WhatsApp.",
  path: "/",
  noindex: false,
});

export default function Page() {
  return <CatalogPage />;
}
