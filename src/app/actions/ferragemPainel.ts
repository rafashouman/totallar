"use server";

import { headers } from "next/headers";
import { DEMO_PAYMENT_LINK, paymentLinkOf } from "@/components/ferragem/catalog-data";
import { parseSettings, type DeliverySettings } from "@/components/ferragem/delivery";
import { PAYMENT_METHODS, MAX_CENTS, parseDraft, type PanelOrder, type PaymentMethod, type Sale } from "@/components/ferragem/order-model";
import { NOTE_PANEL_MAX, ORDER_STATUSES, type OrderStatus } from "@/components/ferragem/order-status";
import type { StockResult, StockSnapshot } from "@/components/gestao/model";
import { checkCredentials, endSession, hasSession, panelConfigured, startSession } from "@/lib/ferragem-auth";
import { createResetToken, customers } from "@/lib/customer-auth";
import { adminStockKeys, refreshStoreStock } from "@/lib/ferragem-catalog";
import { getDeliverySettings, quoteDelivery, saveDeliverySettings } from "@/lib/delivery-settings";
import { moveStock, readStock, setStockMin } from "@/lib/gestao-stock";
import { mailReady, sendOrderEmail, siteOrigin } from "@/lib/mail";
import { orderPdf } from "@/lib/order-pdf";
import { getPaymentLink, savePaymentLinkSetting } from "@/lib/payment-settings";
import {
  STOCK_BASE, changeStatus, closeOrder, createOrder, editOrder, findOrder, listOrdersBetween, listSales, logSend, objectId, orders, savePaymentLink, shareToken, toPanelOrder,
} from "@/lib/orders";

const MAX_FAILURES = 5;
const FAILURE_WINDOW_MS = 5 * 60 * 1000;
const LIST_LIMIT = 300;

const failures = new Map<string, number[]>();

/** `expirou`: a sessão acabou. `sumiu`: o pedido não existe mais. `mudou`: outra pessoa alterou antes. */
export type PanelResult = "ok" | "expirou" | "sumiu" | "mudou" | "pagamento" | "venda";

export async function loginFerragem(user: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (!panelConfigured()) return { ok: false, error: "O acesso ao painel ainda não foi configurado no servidor (FERRAGEM_ADMIN_USER e FERRAGEM_ADMIN_PASSWORD)." };
  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || requestHeaders.get("x-real-ip") || "unknown";
  const now = Date.now();
  const recent = (failures.get(ip) ?? []).filter((t) => now - t < FAILURE_WINDOW_MS);
  if (recent.length >= MAX_FAILURES) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  if (typeof user !== "string" || typeof password !== "string" || !checkCredentials(user.trim(), password)) {
    if (failures.size > 5000) failures.clear();
    failures.set(ip, [...recent, now]);
    return { ok: false, error: "Login ou senha incorretos." };
  }
  failures.delete(ip);
  await startSession();
  return { ok: true };
}

export async function logoutFerragem() {
  await endSession();
}

// ---------- pedidos ----------

/** Devolve `null` sem sessão válida; lança erro se o banco não responder. */
export async function listFerragemOrders(): Promise<{ orders: PanelOrder[]; mail: boolean; paymentLink: string } | null> {
  if (!(await hasSession())) return null;
  const docs = await (await orders()).find({}).sort({ createdAt: -1 }).limit(LIST_LIMIT).toArray();
  return { orders: docs.map(toPanelOrder), mail: mailReady(), paymentLink: await getPaymentLink() };
}

export async function setFerragemOrderStatus(id: string, status: OrderStatus): Promise<PanelResult> {
  if (!(await hasSession())) return "expirou";
  const _id = objectId(id);
  if (!_id || !ORDER_STATUSES.includes(status)) return "sumiu";
  return changeStatus(_id, status);
}

/** Marca como entregue/retirado, registra o pagamento e inclui como venda. */
export async function closeFerragemOrder(id: string, method: PaymentMethod, amount: number): Promise<PanelResult> {
  if (!(await hasSession())) return "expirou";
  const _id = objectId(id);
  if (!_id) return "sumiu";
  if (!PAYMENT_METHODS.includes(method) || !Number.isInteger(amount) || amount < 0 || amount > MAX_CENTS) return "pagamento";
  return closeOrder(_id, method, amount);
}

export type SaveOrderResult = { ok: true; code?: string } | { ok: false; reason: "expirou" | "sumiu" | "mudou" | "fechado" | "erro"; message?: string };

/** Cria (sem `id`) ou edita um pedido. O prazo estimado é recalculado pelo CEP. */
export async function saveFerragemOrder(id: string | null, version: number, input: unknown): Promise<SaveOrderResult> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const { draft, error } = parseDraft(input);
  if (!draft) return { ok: false, reason: "erro", message: error };
  let eta = "";
  if (draft.mode === "entrega" && draft.address.cep) {
    const quote = await quoteDelivery(draft.address.cep);
    if (quote.status === "ok") eta = quote.eta.label;
  }
  if (id === null) return { ok: true, code: await createOrder(draft, eta) };
  const _id = objectId(id);
  if (!_id || !Number.isInteger(version)) return { ok: false, reason: "sumiu" };
  const result = await editOrder(_id, version, draft, eta);
  return result === "ok" ? { ok: true } : { ok: false, reason: result === "pagamento" ? "erro" : result };
}

/** Link do PDF para mandar ao cliente pelo WhatsApp. */
export async function shareFerragemOrder(id: string): Promise<{ ok: true; url: string } | { ok: false; reason: "expirou" | "sumiu" }> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const _id = objectId(id);
  const token = _id && (await shareToken(_id));
  if (!_id || !token) return { ok: false, reason: "sumiu" };
  await logSend(_id, "PDF reenviado pelo WhatsApp");
  return { ok: true, url: `${siteOrigin()}/pedido/${token}` };
}

export async function emailFerragemOrder(id: string): Promise<{ ok: boolean; reason?: "expirou" | "sumiu" | "sem-email" | "falhou" }> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const _id = objectId(id);
  const order = _id && (await findOrder({ _id }));
  if (!_id || !order) return { ok: false, reason: "sumiu" };
  if (!order.customer.email || !mailReady()) return { ok: false, reason: "sem-email" };
  try {
    await sendOrderEmail({ email: order.customer.email, name: order.customer.name, code: order.code, pdf: await orderPdf(order) });
  } catch (error) {
    console.error("Order e-mail failed.", error instanceof Error ? error.name : "");
    return { ok: false, reason: "falhou" };
  }
  await logSend(_id, "PDF reenviado por e-mail");
  return { ok: true };
}

/** Anotação interna da loja (o que está pendente, combinado com o cliente…). O cliente não vê. */
export async function setFerragemPanelNote(id: string, note: string): Promise<PanelResult> {
  if (!(await hasSession())) return "expirou";
  const _id = objectId(id);
  if (!_id || typeof note !== "string") return "sumiu";
  const result = await (await orders()).updateOne({ _id }, { $set: { panelNote: note.trim().slice(0, NOTE_PANEL_MAX) } });
  return result.matchedCount ? "ok" : "sumiu";
}

/** Só apaga o que não é venda: pedido fechado precisa ser reaberto (estorno) antes. */
export async function deleteFerragemOrder(id: string): Promise<PanelResult> {
  if (!(await hasSession())) return "expirou";
  const _id = objectId(id);
  if (!_id) return "sumiu";
  const collection = await orders();
  const result = await collection.deleteOne({ _id, status: { $ne: "entregue" } });
  if (result.deletedCount) return "ok";
  return (await collection.findOne({ _id }, { projection: { _id: 1 } })) ? "venda" : "sumiu";
}

// ---------- pagamento por link ----------

const BAD_LINK = "Cole o link completo, começando com https://";

export type SendLinkResult =
  | { ok: true; url: string; demo: boolean; installments: number; amount: number }
  | { ok: false; reason: "expirou" | "sumiu" | "fechado" | "link"; message?: string };

/** Guarda o link no pedido e devolve o endereço completo para a mensagem ao cliente. */
export async function sendFerragemPaymentLink(id: string, link: string, installments: number): Promise<SendLinkResult> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const _id = objectId(id);
  if (!_id) return { ok: false, reason: "sumiu" };
  const url = paymentLinkOf(link);
  if (!url) return { ok: false, reason: "link", message: BAD_LINK };
  const saved = await savePaymentLink(_id, url, installments);
  if (typeof saved === "string") return { ok: false, reason: saved };
  return {
    ok: true, url: url.startsWith("/") ? `${siteOrigin()}${url}` : url, demo: url === DEMO_PAYMENT_LINK,
    installments: saved.pay!.installments, amount: saved.cardTotal,
  };
}

export async function loadFerragemPayment(): Promise<string | null> {
  if (!(await hasSession())) return null;
  return getPaymentLink();
}

export async function saveFerragemPayment(link: string): Promise<{ ok: true; link: string } | { ok: false; reason: "expirou" | "link"; message?: string }> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const url = paymentLinkOf(link);
  if (!url) return { ok: false, reason: "link", message: BAD_LINK };
  await savePaymentLinkSetting(url);
  return { ok: true, link: url };
}

// ---------- vendas e relatórios ----------

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Dia da loja (Brasília, sem horário de verão desde 2019) para o instante em que ele começa. */
const dayStart = (day: string) => new Date(`${day}T00:00:00-03:00`);

function range(from: unknown, to: unknown) {
  if (typeof from !== "string" || typeof to !== "string" || !DATE.test(from) || !DATE.test(to) || from > to) return null;
  const start = dayStart(from);
  const end = new Date(dayStart(to).getTime() + 86_400_000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end.getTime() - start.getTime() > 1100 * 86_400_000) return null;
  return { start, end };
}

export type ReportData = { sales: Sale[]; previous: { amount: number; count: number } | null; orders: PanelOrder[] };

/** Vendas e pedidos de um período, com o total do período anterior de mesmo tamanho para comparar. */
export async function loadFerragemReport(from: string, to: string): Promise<ReportData | null | "periodo"> {
  if (!(await hasSession())) return null;
  const period = range(from, to);
  if (!period) return "periodo";
  const length = period.end.getTime() - period.start.getTime();
  const [sales, before, list] = await Promise.all([
    listSales(period.start, period.end),
    listSales(new Date(period.start.getTime() - length), period.start),
    listOrdersBetween(period.start, period.end),
  ]);
  return {
    sales,
    previous: before.length ? { amount: before.reduce((sum, sale) => sum + sale.amount, 0), count: before.length } : null,
    orders: list,
  };
}

// ---------- estoque ----------

export async function listFerragemStock(): Promise<StockSnapshot | null> {
  if (!(await hasSession())) return null;
  return readStock(STOCK_BASE);
}

export async function moveFerragemStock(key: string, delta: number, reason: string): Promise<StockResult> {
  if (!(await hasSession())) return "expirou";
  const result = await moveStock(STOCK_BASE, await adminStockKeys(), key, delta, reason);
  if (result === "ok") refreshStoreStock();
  return result;
}

export async function setFerragemStockMin(key: string, min: number): Promise<StockResult> {
  if (!(await hasSession())) return "expirou";
  return setStockMin(STOCK_BASE, await adminStockKeys(), key, min);
}

// ---------- entregas ----------

export async function loadFerragemDelivery(): Promise<DeliverySettings | null> {
  if (!(await hasSession())) return null;
  return getDeliverySettings();
}

export async function saveFerragemDelivery(input: unknown): Promise<{ ok: true; settings: DeliverySettings } | { ok: false; reason: "expirou" | "erro"; message?: string }> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const { settings, error } = parseSettings(input);
  if (!settings) return { ok: false, reason: "erro", message: error };
  await saveDeliverySettings(settings);
  return { ok: true, settings };
}

// ---------- clientes com conta ----------

export type PanelCustomer = { id: string; name: string; email: string; phone: string; city: string; createdAt: number; orders: number; bought: number; lastOrder: number | null };

export async function listFerragemCustomers(): Promise<PanelCustomer[] | null> {
  if (!(await hasSession())) return null;
  const [list, totals] = await Promise.all([
    (await customers()).find({}, { projection: { passwordHash: 0, salt: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
    (await orders()).aggregate<{ _id: unknown; orders: number; bought: number; last: Date }>([
      { $match: { customerId: { $exists: true } } },
      { $group: { _id: "$customerId", orders: { $sum: 1 }, bought: { $sum: { $cond: [{ $eq: ["$status", "entregue"] }, { $ifNull: ["$payment.amount", "$cashTotal"] }, 0] } }, last: { $max: "$createdAt" } } },
    ]).toArray(),
  ]);
  const byId = new Map(totals.map((row) => [String(row._id), row]));
  return list.map((customer) => {
    const row = byId.get(customer._id.toString());
    return {
      id: customer._id.toString(), name: customer.name, email: customer.email, phone: customer.phone,
      city: [customer.address?.district, customer.address?.city].filter(Boolean).join(", "), createdAt: customer.createdAt.getTime(),
      orders: row?.orders ?? 0, bought: row?.bought ?? 0, lastOrder: row?.last?.getTime() ?? null,
    };
  });
}

/** Link de nova senha para a loja mandar ao cliente (30 minutos, uma vez só). A loja nunca vê nem escolhe a senha. */
export async function customerResetLink(id: string): Promise<{ ok: true; url: string } | { ok: false; reason: "expirou" | "sumiu" }> {
  if (!(await hasSession())) return { ok: false, reason: "expirou" };
  const _id = objectId(id);
  const customer = _id && (await (await customers()).findOne({ _id }));
  if (!customer) return { ok: false, reason: "sumiu" };
  return { ok: true, url: `${siteOrigin()}/redefinir-senha#token=${await createResetToken(customer)}` };
}
