import "server-only";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getDb } from "@/lib/mongodb";

/** Endereço de quem chamou, informado pelo proxy do servidor. */
export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** Limite de tentativas no banco: vale entre processos e sobrevive a reinício. `true` = passou do limite. */
export async function overLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const now = Date.now();
  // Guarda só o resumo: nem IP nem e-mail ficam legíveis no banco.
  const _id = createHash("sha256").update(`${key}:${Math.floor(now / windowMs)}`).digest("hex");
  const doc = await (await getDb()).collection<{ _id: string; count: number; expiresAt: Date }>("ferragem_limites").findOneAndUpdate(
    { _id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now + windowMs * 2) } },
    { upsert: true, returnDocument: "after" },
  );
  return (doc?.count ?? 0) > max;
}
