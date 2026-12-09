"use server";

import { updateTag } from "next/cache";
import { fromVariationInput, type VariationErrors, type VariationInput, type VariationType } from "@/components/ferragem/variation-form";
import { hasSession } from "@/lib/ferragem-auth";
import { CATALOG_TAG } from "@/lib/ferragem-catalog";
import { deleteVariationType, listVariationTypes, moveVariationType, saveVariationType } from "@/lib/ferragem-variations";

export async function listFerragemVariations(): Promise<VariationType[] | null> {
  if (!(await hasSession())) return null;
  return listVariationTypes();
}

export type VariationSaveResponse = { ok: true } | { ok: false; reason: "expirou" | "erro"; errors?: VariationErrors; message?: string };

export async function saveFerragemVariation(input: VariationInput, isNew: boolean): Promise<VariationSaveResponse> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const { type, errors } = fromVariationInput(input, await listVariationTypes(), Boolean(isNew));
  if (!type) return { ok: false, reason: "erro", errors };
  const result = await saveVariationType(type, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { name: "Já existe uma variação com esse nome." } };
  if (result === "sumiu") return { ok: false, reason: "erro", message: "Essa variação não existe mais. Atualize a lista." };
  // Produtos podem ter mudado junto (nome ou opção tirada).
  if (!isNew) updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function deleteFerragemVariation(slug: string): Promise<{ ok: true; products: number } | { ok: false; reason: "expirou" | "sumiu" }> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (typeof slug !== "string") return { ok: false, reason: "sumiu" };
  const changed = await deleteVariationType(slug);
  if (changed === null) return { ok: false, reason: "sumiu" };
  if (changed) updateTag(CATALOG_TAG);
  return { ok: true, products: changed };
}

export async function moveFerragemVariation(slug: string, direction: -1 | 1): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || (direction !== -1 && direction !== 1)) return "sumiu";
  return (await moveVariationType(slug, direction)) ? "ok" : "sumiu";
}
