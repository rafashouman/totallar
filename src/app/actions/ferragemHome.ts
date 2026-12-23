"use server";

import { updateTag } from "next/cache";
import { parseHomeTexts, type HomeTexts } from "@/components/ferragem/home-model";
import { hasSession } from "@/lib/ferragem-auth";
import { HOME_TEXTS_TAG, readHomeTexts, saveHomeTexts } from "@/lib/home-texts";

/** `null` = sessão terminou; lança erro se o banco não responder. */
export async function loadFerragemHomeTexts(): Promise<HomeTexts | null> {
  if (!(await hasSession())) return null;
  return readHomeTexts();
}

/** Grava só o que veio em `patch` e devolve tudo como ficou. `null` = sessão terminou. */
export async function saveFerragemHomeTexts(patch: Partial<HomeTexts>): Promise<HomeTexts | null> {
  if (!(await hasSession())) return null;
  const texts = parseHomeTexts({ ...(await readHomeTexts()), ...patch });
  await saveHomeTexts(texts);
  updateTag(HOME_TEXTS_TAG);
  return texts;
}
