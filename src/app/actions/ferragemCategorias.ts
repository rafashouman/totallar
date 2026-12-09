"use server";

import { updateTag } from "next/cache";
import type { Category } from "@/components/ferragem/catalog-data";
import { fromCategoryInput, type CategoryErrors, type CategoryInput } from "@/components/ferragem/category-form";
import { hasSession } from "@/lib/ferragem-auth";
import { CATALOG_TAG } from "@/lib/ferragem-catalog";
import { CATEGORIES_TAG, deleteCategory, listAdminCategories, moveCategory, saveCategory } from "@/lib/ferragem-categories";

/** Menu, páginas de departamento e lista de produtos dependem das categorias: todos atualizam juntos. */
function refreshStore() {
  updateTag(CATEGORIES_TAG);
  updateTag(CATALOG_TAG);
}

export async function listFerragemCategories(): Promise<Category[] | null> {
  if (!(await hasSession())) return null;
  return listAdminCategories();
}

export type CategorySaveResponse = { ok: true } | { ok: false; reason: "expirou" | "erro"; errors?: CategoryErrors; message?: string };

export async function saveFerragemCategory(input: CategoryInput, isNew: boolean): Promise<CategorySaveResponse> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  if (!input || typeof input !== "object") return { ok: false, reason: "erro", message: "Formulário inválido." };
  const { category, errors } = fromCategoryInput(input, await listAdminCategories(), Boolean(isNew));
  if (!category) return { ok: false, reason: "erro", errors };
  const result = await saveCategory(category, Boolean(isNew));
  if (result === "slug-em-uso") return { ok: false, reason: "erro", errors: { name: "Já existe uma categoria com esse nome." } };
  if (result === "sumiu") return { ok: false, reason: "erro", message: "Essa categoria não existe mais. Atualize a lista." };
  refreshStore();
  return { ok: true };
}

export type CategoryDeleteResponse = "ok" | "expirou" | "sumiu" | { blocked: string };

export async function deleteFerragemCategory(slug: string): Promise<CategoryDeleteResponse> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string") return "sumiu";
  const result = await deleteCategory(slug);
  if (result === "ok") { refreshStore(); return "ok"; }
  if (result === "sumiu") return "sumiu";
  if ("produtos" in result) {
    return { blocked: `${result.produtos === 1 ? "1 produto tem" : `${result.produtos} produtos têm`} esta como categoria principal. Mude a categoria principal deles antes de apagar.` };
  }
  return { blocked: `Tem ${result.subcategorias} ${result.subcategorias === 1 ? "subcategoria" : "subcategorias"} aqui dentro. Apague ou mova antes.` };
}

export async function moveFerragemCategory(slug: string, direction: -1 | 1): Promise<"ok" | "expirou" | "sumiu"> {
  if (!(await hasSession())) return "expirou";
  if (typeof slug !== "string" || (direction !== -1 && direction !== 1)) return "sumiu";
  if (!(await moveCategory(slug, direction))) return "sumiu";
  refreshStore();
  return "ok";
}
