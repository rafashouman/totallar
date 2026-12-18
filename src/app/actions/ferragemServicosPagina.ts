"use server";

import { updateTag } from "next/cache";
import { parseServicesPage, type ServicesPage } from "@/components/ferragem/services-page-model";
import { hasSession } from "@/lib/ferragem-auth";
import { SERVICES_PAGE_TAG, readServicesPage, saveServicesPage } from "@/lib/services-page";

/** `null` = sessão terminou; lança erro se o banco não responder. */
export async function loadFerragemServicesPage(): Promise<ServicesPage | null> {
  if (!(await hasSession())) return null;
  return readServicesPage();
}

export type ServicesPageSaveResponse = { ok: true; page: ServicesPage } | { ok: false; reason: "expirou" | "erro"; message?: string };

export async function saveFerragemServicesPage(input: ServicesPage): Promise<ServicesPageSaveResponse> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const page = parseServicesPage(input);
  await saveServicesPage(page);
  updateTag(SERVICES_PAGE_TAG);
  return { ok: true, page };
}
