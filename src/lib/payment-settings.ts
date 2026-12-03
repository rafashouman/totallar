import "server-only";

import { DEMO_PAYMENT_LINK, paymentLinkOf } from "@/components/ferragem/catalog-data";
import { getDb } from "@/lib/mongodb";

const config = async () => (await getDb()).collection<{ _id: string; value: unknown; updatedAt: Date }>("ferragem_config");

/** Link de pagamento padrão da loja. Sem cadastro ou sem banco, vale o demonstrativo. */
export async function getPaymentLink(): Promise<string> {
  try {
    return paymentLinkOf((await (await config()).findOne({ _id: "pagamento" }))?.value) ?? DEMO_PAYMENT_LINK;
  } catch {
    return DEMO_PAYMENT_LINK;
  }
}

export async function savePaymentLinkSetting(value: string) {
  await (await config()).updateOne({ _id: "pagamento" }, { $set: { value, updatedAt: new Date() } }, { upsert: true });
}
