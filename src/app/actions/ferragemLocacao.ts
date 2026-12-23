"use server";

import { updateTag } from "next/cache";
import {
  fromRentalInput, parseRentalPage, type AdminRental, type RentalErrors, type RentalInput, type RentalPage,
} from "@/components/ferragem/rental-model";
import { hasSession } from "@/lib/ferragem-auth";
import { HOME_TEXTS_TAG, detachBanners } from "@/lib/home-texts";
import { RENTALS_TAG, deleteRental, listAdminRentals, moveRental, readRentalPage, saveRental, saveRentalPage } from "@/lib/rentals";

/** `null` = sessão terminou. */
export async function listFerragemRentals(): Promise<AdminRental[] | null> {
  return (await hasSession()) ? listAdminRentals() : null;
}

export type RentalSaveResponse = { ok: true } | { ok: false; reason: "expirou" | "erro"; errors?: RentalErrors; message?: string };

export async function saveFerragemRental(input: RentalInput, isNew: boolean): Promise<RentalSaveResponse> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const { rental, errors } = fromRentalInput(input, Boolean(isNew));
  if (!rental) return { ok: false, reason: "erro", errors };
  const result = await saveRental(rental, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { name: "Já existe uma ferramenta com esse nome." } };
  if (result === "sumiu") return { ok: false, reason: "erro", message: "Essa ferramenta não existe mais. Atualize a lista." };
  updateTag(RENTALS_TAG);
  return { ok: true };
}

export async function deleteFerragemRental(slug: string): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || !(await deleteRental(slug))) return "sumiu";
  updateTag(RENTALS_TAG);
  return "ok";
}

export async function moveFerragemRental(slug: string, direction: -1 | 1): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || (direction !== -1 && direction !== 1) || !(await moveRental(slug, direction))) return "sumiu";
  updateTag(RENTALS_TAG);
  return "ok";
}

export async function loadFerragemRentalPage(): Promise<RentalPage | null> {
  return (await hasSession()) ? readRentalPage() : null;
}

/** `null` = sessão terminou. O texto volta como ficou depois de limpo. */
export async function saveFerragemRentalPage(input: unknown): Promise<RentalPage | null> {
  if (!(await hasSession())) return null;
  const page = parseRentalPage(input);
  await detachBanners();
  await saveRentalPage(page);
  updateTag(RENTALS_TAG);
  updateTag(HOME_TEXTS_TAG);
  return page;
}
