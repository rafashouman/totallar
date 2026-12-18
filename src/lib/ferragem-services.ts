import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import type { Service } from "@/components/ferragem/catalog-data";
import type { AdminService } from "@/components/ferragem/service-form";
import type { PageService } from "@/components/ferragem/services-page-model";
import { getDb } from "@/lib/mongodb";

/**
 * Serviços da loja (`ferragem_servicos`, `_id` = slug). O produto guarda os slugs dos serviços que oferece;
 * a loja lê só os ativos, com cache.
 */
export const SERVICES_TAG = "ferragem-servicos";
const COLLECTION = "ferragem_servicos";

type ServiceDoc = Omit<AdminService, "slug"> & { _id: string; updatedAt: Date };

const collection = async () => (await getDb()).collection<ServiceDoc>(COLLECTION);

const toAdmin = ({ _id, updatedAt, ...rest }: ServiceDoc): AdminService => {
  void updatedAt;
  return { slug: _id, ...rest };
};

/** A loja volta a ler os serviços. */
export const refreshServices = () => revalidateTag(SERVICES_TAG, { expire: 0 });

/** Todos os serviços, ativos e inativos, para o painel. Sem cache. */
export async function listAdminServices(): Promise<AdminService[]> {
  const docs = await (await collection()).find({}).sort({ position: 1, _id: 1 }).toArray();
  return docs.map(toAdmin);
}

const readServices = unstable_cache(
  async (): Promise<Service[]> => {
    const docs = await (await collection()).find({ active: true }).sort({ position: 1, _id: 1 }).toArray();
    return docs.map(({ _id, name, price, summary }) => ({ slug: _id, name, price, ...(summary ? { summary } : {}) }));
  },
  ["ferragem-servicos"],
  { tags: [SERVICES_TAG], revalidate: 60 },
);

/** Serviços ativos, na ordem do painel. Nunca falha: sem banco, devolve lista vazia. */
export async function getServices(): Promise<Service[]> {
  try {
    return await readServices();
  } catch {
    return [];
  }
}

const readPageServices = unstable_cache(
  async (): Promise<PageService[]> => {
    const docs = await (await collection()).find({ active: true }).sort({ position: 1, _id: 1 }).toArray();
    return docs.map(({ _id, name, price, summary, icon, includes, highlight, conditions }) => ({
      slug: _id, name, price, ...(summary ? { summary } : {}), icon: icon ?? "wrench", includes: includes ?? [],
      ...(highlight ? { highlight } : {}), ...(conditions ? { conditions } : {}),
    }));
  },
  ["ferragem-servicos-pagina-lista-2"],
  { tags: [SERVICES_TAG], revalidate: 60 },
);

/** Serviços ativos com ícone e itens incluídos, para a página /servicos e o banner da home. Sem banco, lista vazia. */
export async function getPageServices(): Promise<PageService[]> {
  try {
    return await readPageServices();
  } catch {
    return [];
  }
}

export type ServiceSaveResult = "ok" | "slug-em-uso" | "sumiu";

export async function saveService(service: Omit<AdminService, "position">, isNew: boolean): Promise<ServiceSaveResult> {
  const services = await collection();
  const { slug, ...fields } = service;
  const now = new Date();
  if (isNew) {
    const last = await services.find({}).sort({ position: -1 }).limit(1).next();
    try {
      await services.insertOne({ _id: slug, ...fields, position: (last?.position ?? -1) + 1, updatedAt: now });
    } catch (error) {
      if ((error as { code?: unknown }).code === 11000) return "slug-em-uso";
      throw error;
    }
    return "ok";
  }
  // Campo opcional deixado em branco no painel sai do banco.
  const empty = (["summary", "includes", "highlight", "conditions"] as const).filter((key) => !fields[key]);
  const result = await services.updateOne(
    { _id: slug },
    { $set: { ...fields, updatedAt: now }, ...(empty.length ? { $unset: Object.fromEntries(empty.map((key) => [key, ""])) } : {}) },
  );
  return result.matchedCount ? "ok" : "sumiu";
}

/** Apaga o serviço e tira ele dos produtos que ofereciam. Devolve quantos produtos mudaram. */
export async function deleteService(slug: string): Promise<number | null> {
  const before = await (await collection()).findOneAndDelete({ _id: slug });
  if (!before) return null;
  const products = (await getDb()).collection<{ _id: string; services?: string[]; updatedAt: Date }>("ferragem_produtos");
  const result = await products.updateMany({ services: slug }, { $pull: { services: slug }, $set: { updatedAt: new Date() } });
  await products.updateMany({ services: { $size: 0 } }, { $unset: { services: "" } });
  return result.modifiedCount;
}

/** Sobe ou desce uma posição. */
export async function moveService(slug: string, direction: -1 | 1): Promise<boolean> {
  const services = await collection();
  const list = await services.find({}).sort({ position: 1, _id: 1 }).toArray();
  const index = list.findIndex((item) => item._id === slug);
  if (index < 0) return false;
  const target = index + direction;
  if (target < 0 || target >= list.length) return true;
  [list[index], list[target]] = [list[target], list[index]];
  await services.bulkWrite(list.map((item, position) => ({ updateOne: { filter: { _id: item._id }, update: { $set: { position } } } })));
  return true;
}
