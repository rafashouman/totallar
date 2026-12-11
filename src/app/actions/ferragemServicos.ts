"use server";

import { updateTag } from "next/cache";
import { fromServiceInput, type AdminService, type ServiceErrors, type ServiceInput } from "@/components/ferragem/service-form";
import { hasSession } from "@/lib/ferragem-auth";
import { CATALOG_TAG } from "@/lib/ferragem-catalog";
import { SERVICES_TAG, deleteService, listAdminServices, moveService, saveService } from "@/lib/ferragem-services";

export async function listFerragemServices(): Promise<AdminService[] | null> {
  if (!(await hasSession())) return null;
  return listAdminServices();
}

export type ServiceSaveResponse = { ok: true } | { ok: false; reason: "expirou" | "erro"; errors?: ServiceErrors; message?: string };

export async function saveFerragemService(input: ServiceInput, isNew: boolean): Promise<ServiceSaveResponse> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const { service, errors } = fromServiceInput(input, await listAdminServices(), Boolean(isNew));
  if (!service) return { ok: false, reason: "erro", errors };
  const result = await saveService(service, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { name: "Já existe um serviço com esse nome." } };
  if (result === "sumiu") return { ok: false, reason: "erro", message: "Esse serviço não existe mais. Atualize a lista." };
  updateTag(SERVICES_TAG);
  return { ok: true };
}

export async function deleteFerragemService(slug: string): Promise<{ ok: true; products: number } | { ok: false; reason: "expirou" | "sumiu" }> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (typeof slug !== "string") return { ok: false, reason: "sumiu" };
  const changed = await deleteService(slug);
  if (changed === null) return { ok: false, reason: "sumiu" };
  updateTag(SERVICES_TAG);
  if (changed) updateTag(CATALOG_TAG);
  return { ok: true, products: changed };
}

export async function moveFerragemService(slug: string, direction: -1 | 1): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || (direction !== -1 && direction !== 1)) return "sumiu";
  const moved = await moveService(slug, direction);
  if (moved) updateTag(SERVICES_TAG);
  return moved ? "ok" : "sumiu";
}
