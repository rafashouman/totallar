"use server";

import type { DeliveryQuote } from "@/components/ferragem/delivery";
import { quoteDelivery } from "@/lib/delivery-settings";
import { clientIp } from "@/lib/limits";

const MAX = 40;
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

/** Entrega e prazo para um CEP. */
export async function consultarCep(cep: string): Promise<DeliveryQuote> {
  const ip = await clientIp();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX) return { status: "limite", cep: "" };
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [...recent, now]);
  return quoteDelivery(cep);
}
