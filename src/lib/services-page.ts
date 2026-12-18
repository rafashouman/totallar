import "server-only";

import { unstable_cache } from "next/cache";
import { DEFAULT_SERVICES_PAGE, parseServicesPage, type ServicesPage } from "@/components/ferragem/services-page-model";
import { getDb } from "@/lib/mongodb";

/** Página de serviços com parceiros: um documento em `ferragem_config` (`_id: "servicos-pagina"`). */
export const SERVICES_PAGE_TAG = "ferragem-servicos-pagina";
const ID = "servicos-pagina";

const config = async () => (await getDb()).collection<{ _id: string; value: unknown; updatedAt: Date }>("ferragem_config");

/** Para o painel, sem cache. Nada gravado ainda: o modelo inicial. Lança erro se o banco não responder. */
export async function readServicesPage(): Promise<ServicesPage> {
  const doc = await (await config()).findOne({ _id: ID });
  return doc ? parseServicesPage(doc.value) : DEFAULT_SERVICES_PAGE;
}

export async function saveServicesPage(value: ServicesPage) {
  await (await config()).updateOne({ _id: ID }, { $set: { value, updatedAt: new Date() } }, { upsert: true });
}

const cached = unstable_cache(readServicesPage, ["ferragem-servicos-pagina"], { tags: [SERVICES_PAGE_TAG], revalidate: 60 });

/** Para a loja, com cache. Nunca falha: sem banco, o modelo inicial. */
export async function getServicesPage(): Promise<ServicesPage> {
  try {
    return await cached();
  } catch {
    return DEFAULT_SERVICES_PAGE;
  }
}
