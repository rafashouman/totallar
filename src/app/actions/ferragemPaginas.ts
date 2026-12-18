"use server";

import { updateTag } from "next/cache";
import { fromPageInput, type AdminPage, type PageErrors, type PageInput } from "@/components/ferragem/page-model";
import { hasSession } from "@/lib/ferragem-auth";
import { PAGES_TAG, deletePage, listAdminPages, movePage, savePage } from "@/lib/store-pages";

/** `null` = sessão terminou. */
export async function listFerragemPages(): Promise<AdminPage[] | null> {
  return (await hasSession()) ? listAdminPages() : null;
}

export type PageSaveResponse = { ok: true } | { ok: false; reason: "expirou" | "erro"; errors?: PageErrors; message?: string };

export async function saveFerragemPage(input: PageInput, isNew: boolean): Promise<PageSaveResponse> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const { page, errors } = fromPageInput(input, Boolean(isNew));
  if (!page) return { ok: false, reason: "erro", errors };
  const result = await savePage(page, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { slug: "Já existe uma página com esse endereço." } };
  if (result === "sumiu") return { ok: false, reason: "erro", message: "Essa página não existe mais. Atualize a lista." };
  updateTag(PAGES_TAG);
  return { ok: true };
}

export async function deleteFerragemPage(slug: string): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || !(await deletePage(slug))) return "sumiu";
  updateTag(PAGES_TAG);
  return "ok";
}

export async function moveFerragemPage(slug: string, direction: -1 | 1): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || (direction !== -1 && direction !== 1) || !(await movePage(slug, direction))) return "sumiu";
  updateTag(PAGES_TAG);
  return "ok";
}
