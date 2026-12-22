import "server-only";

import { randomBytes, randomInt } from "node:crypto";
import { ObjectId, type Filter, type WithId } from "mongodb";
import { STORE, mapsLink, readPlan, type PayPlan } from "@/components/ferragem/catalog-data";
import {
  readOption, readParts, stockOfItem, totalsOf, usesCardPrice, type CustomerOrder, type OrderAddress, type OrderDraft, type OrderItem, type OrderOrigin, type PanelOrder, type PaymentMethod, type Sale, type SaleItem,
} from "@/components/ferragem/order-model";
import { ORDER_STATUSES, isOpen, type OrderMode, type OrderStatus } from "@/components/ferragem/order-status";
import { STOCK_BASE, refreshStoreStock, saleDetails } from "@/lib/ferragem-catalog";
import { applyOrderToStock } from "@/lib/gestao-stock";
import { getDb } from "@/lib/mongodb";

/**
 * Pedidos (`ferragem_pedidos`) e vendas (`ferragem_vendas`).
 * Pedido fechado (entregue/retirado) vira uma venda com a própria cópia dos valores. Reabrir estorna a venda e devolve o estoque.
 * Pedido em aberto ou cancelado é apagado pelo banco depois de STORE.retentionDays; o fechado fica SALE_RETENTION_DAYS.
 */
export { STOCK_BASE };
const DAY_MS = 86_400_000;
const SALE_RETENTION_DAYS = 5 * 365;
const SHARE_MS = 30 * DAY_MS;
// Sem 0/O e 1/I, para o código ser ditado sem confusão.
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const newCode = () => `TL-${Array.from({ length: 5 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("")}`;

export type OrderDoc = {
  requestId: string;
  code: string;
  version?: number;
  origin?: OrderOrigin;
  customerId?: ObjectId;
  /**
   * `option`: opção da variação, que dá baixa no saldo dela. `stockKey` só existe em pedidos da primeira época das
   * variações (antes de 11/12/2026), cujo saldo por opção voltou para o código: a baixa deles sai do código.
   */
  items: { slug: string; sku: string; name: string; qty: number; cashPrice: number; cardPrice?: number; heavy?: boolean; parts?: { sku: string; qty: number }[]; service?: boolean; option?: string; stockKey?: string }[];
  customer: { name: string; phone: string; email?: string };
  mode: OrderMode;
  address: (Partial<OrderAddress> & { street: string; district: string }) | null;
  note: string;
  panelNote: string;
  freight: number;
  discount?: number;
  cashTotal: number;
  cardTotal: number;
  eta?: string;
  pay?: PayPlan;
  payLink?: { url: string; sentAt: Date } | null;
  status: OrderStatus;
  payment?: { method: PaymentMethod | "nao-informado"; amount: number } | null;
  closedAt?: Date | null;
  stockApplied?: boolean;
  saleSynced?: boolean;
  share?: { token: string; expiresAt: Date };
  history: { status: OrderStatus; at: Date; text?: string }[];
  createdAt: Date;
  deleteAfter: Date;
};

type SaleDoc = {
  _id: ObjectId;
  code: string;
  state: "ativa" | "estornada";
  closedAt: Date;
  orderedAt: Date;
  amount: number;
  freight: number;
  discount: number;
  method: PaymentMethod | "nao-informado";
  mode: OrderMode;
  origin: OrderOrigin;
  customerId?: ObjectId;
  customer: string;
  district: string;
  items: SaleItem[];
};

export const orders = async () => (await getDb()).collection<OrderDoc>("ferragem_pedidos");
const sales = async () => (await getDb()).collection<SaleDoc>("ferragem_vendas");

export const objectId = (id: unknown) => (typeof id === "string" && /^[a-f0-9]{24}$/.test(id) ? new ObjectId(id) : null);
const asStatus = (value: unknown): OrderStatus => ORDER_STATUSES.find((status) => status === value) ?? "novo";

/** Pedidos antigos não guardavam o preço no cartão de cada item: reparte o total do cartão na proporção do à vista. */
function itemsOf(doc: OrderDoc): OrderItem[] {
  const list = doc.items ?? [];
  const cash = list.reduce((sum, item) => sum + item.cashPrice * item.qty, 0);
  const card = Math.max(cash, Number(doc.cardTotal ?? 0) - Number(doc.freight ?? 0));
  const ratio = cash > 0 ? card / cash : 1;
  return list.map((item) => {
    const parts = item.service ? [] : readParts(item.parts);
    const option = item.service || parts.length ? undefined : readOption(item.option);
    return {
      slug: String(item.slug ?? ""), sku: String(item.sku ?? ""), name: String(item.name), qty: Number(item.qty), cashPrice: Number(item.cashPrice),
      cardPrice: Number(item.cardPrice ?? Math.round(item.cashPrice * ratio)), heavy: Boolean(item.heavy),
      ...(parts.length ? { parts } : {}), ...(item.service ? { service: true as const } : {}), ...(option ? { option } : {}),
    };
  });
}

export function toPanelOrder(doc: WithId<OrderDoc>): PanelOrder {
  const history = (doc.history ?? []).map((entry) => ({ status: asStatus(entry.status), at: entry.at.getTime(), ...(entry.text ? { text: entry.text } : {}) }));
  const a = doc.address;
  return {
    id: doc._id.toString(),
    code: String(doc.code),
    version: Number(doc.version ?? 0),
    status: asStatus(doc.status),
    origin: doc.origin === "balcao" ? "balcao" : "site",
    createdAt: doc.createdAt.getTime(),
    updatedAt: history.at(-1)?.at ?? doc.createdAt.getTime(),
    customer: { name: String(doc.customer?.name ?? ""), phone: String(doc.customer?.phone ?? ""), email: String(doc.customer?.email ?? "") },
    hasAccount: Boolean(doc.customerId),
    mode: doc.mode === "entrega" ? "entrega" : "retirada",
    address: a ? {
      cep: a.cep ?? "", street: a.street, number: a.number ?? "", district: a.district, city: a.city ?? "", reference: a.reference ?? "",
      coords: a.coords ?? null, map: a.map ?? null,
    } : null,
    items: itemsOf(doc),
    note: String(doc.note ?? ""),
    panelNote: String(doc.panelNote ?? ""),
    freight: Number(doc.freight ?? 0),
    discount: Number(doc.discount ?? 0),
    cashTotal: Number(doc.cashTotal ?? 0),
    cardTotal: Number(doc.cardTotal ?? 0),
    eta: String(doc.eta ?? ""),
    pay: doc.pay ? readPlan(doc.pay, Number(doc.cardTotal ?? 0)) : null,
    payLink: doc.payLink ? { url: doc.payLink.url, sentAt: doc.payLink.sentAt.getTime() } : null,
    payment: doc.payment ?? null,
    closedAt: doc.closedAt?.getTime() ?? null,
    history,
  };
}

export async function findOrder(filter: Filter<OrderDoc>) {
  const doc = await (await orders()).findOne(filter);
  return doc ? toPanelOrder(doc) : null;
}

export const openRetention = (now: number) => new Date(now + STORE.retentionDays * DAY_MS);

// ---------- mudança de situação, venda e estoque ----------

export type ChangeResult = "ok" | "sumiu" | "pagamento" | "mudou";

/** Muda a situação. Fechar (entregue) exige a forma de pagamento: passa por `closeOrder`. */
export async function changeStatus(_id: ObjectId, status: OrderStatus): Promise<ChangeResult> {
  if (status === "entregue") return "pagamento";
  const now = new Date();
  const before = await (await orders()).findOneAndUpdate(
    { _id },
    {
      $set: { status, payment: null, closedAt: null, deleteAfter: openRetention(now.getTime()), ...(status === "cancelado" ? { payLink: null } : {}) },
      $inc: { version: 1 },
      $push: { history: { status, at: now } },
    },
  );
  if (!before) return "sumiu";
  await syncClosing(_id);
  return "ok";
}

/** Fecha o pedido: registra o pagamento, vira venda e dá baixa no estoque. */
export async function closeOrder(_id: ObjectId, method: PaymentMethod, amount: number): Promise<ChangeResult> {
  const now = new Date();
  const collection = await orders();
  const updated = await collection.findOneAndUpdate(
    { _id, status: { $ne: "entregue" } },
    {
      $set: {
        status: "entregue" as const, payment: { method, amount }, closedAt: now, saleSynced: false,
        deleteAfter: new Date(now.getTime() + SALE_RETENTION_DAYS * DAY_MS),
      },
      $inc: { version: 1 },
      $push: { history: { status: "entregue" as const, at: now, text: "Venda registrada" } },
    },
  );
  if (!updated) return (await collection.findOne({ _id }, { projection: { _id: 1 } })) ? "mudou" : "sumiu";
  await syncClosing(_id);
  return "ok";
}

/** Deixa estoque e venda de acordo com a situação gravada. Pode repetir sem efeito duplicado. */
async function syncClosing(_id: ObjectId) {
  const collection = await orders();
  const doc = await collection.findOne({ _id });
  if (!doc) return;
  const sold = doc.status === "entregue";

  const claimed = await collection.findOneAndUpdate({ _id, status: doc.status, stockApplied: sold ? { $ne: true } : true }, { $set: { stockApplied: sold } });
  if (claimed) {
    // Combo dá baixa em cada item; serviço não mexe no estoque.
    const moves = itemsOf(claimed).flatMap((item) => stockOfItem(item).map((part) => ({ key: part.sku, qty: part.qty * item.qty })));
    await applyOrderToStock(STOCK_BASE, moves, sold ? -1 : 1, `Pedido ${claimed.code}${sold ? "" : " (estorno)"}`);
    refreshStoreStock();
  }

  if (sold) {
    await writeSale(doc);
    await collection.updateOne({ _id, status: "entregue" }, { $set: { saleSynced: true } });
  } else {
    await (await sales()).updateOne({ _id, state: "ativa" }, { $set: { state: "estornada" as const } });
  }
}

async function writeSale(doc: WithId<OrderDoc>) {
  const items = itemsOf(doc);
  const detail = await saleDetails(items.map((item) => item.sku));
  const card = doc.payment && doc.payment.method !== "nao-informado" && usesCardPrice(doc.payment.method);
  const closedAt = doc.closedAt ?? doc.history?.filter((entry) => entry.status === "entregue").at(-1)?.at ?? doc.createdAt;
  const sale: Omit<SaleDoc, "_id"> = {
    code: doc.code,
    state: "ativa",
    closedAt,
    orderedAt: doc.createdAt,
    amount: doc.payment?.amount ?? doc.cashTotal,
    freight: doc.freight ?? 0,
    discount: doc.discount ?? 0,
    method: doc.payment?.method ?? "nao-informado",
    mode: doc.mode,
    origin: doc.origin ?? "site",
    ...(doc.customerId ? { customerId: doc.customerId } : {}),
    customer: doc.customer?.name ?? "",
    district: doc.address?.district ?? "",
    items: items.map((item) => ({
      sku: item.sku, name: item.name, ...(item.service ? { category: "servicos", cost: 0 } : detail(item.sku)), qty: item.qty, total: (card ? item.cardPrice : item.cashPrice) * item.qty,
    })),
  };
  await (await sales()).updateOne({ _id: doc._id }, { $set: sale }, { upsert: true });
}

let repairedAt = 0;

/** Inclui como venda os pedidos fechados antes deste recurso (ou que ficaram no meio do caminho numa queda). */
export async function repairSales() {
  if (Date.now() - repairedAt < 60_000) return;
  repairedAt = Date.now();
  const collection = await orders();
  const pending = await collection.find({ status: "entregue", saleSynced: { $ne: true } }).limit(500).toArray();
  for (const doc of pending) {
    if (!doc.payment || !doc.closedAt) {
      const closedAt = doc.closedAt ?? doc.history?.filter((entry) => entry.status === "entregue").at(-1)?.at ?? doc.createdAt;
      await collection.updateOne({ _id: doc._id, status: "entregue" }, {
        $set: {
          payment: doc.payment ?? { method: "nao-informado" as const, amount: doc.cashTotal }, closedAt,
          // Estoque de pedido antigo já foi conferido na prateleira: não dá baixa agora.
          stockApplied: true, deleteAfter: new Date(closedAt.getTime() + SALE_RETENTION_DAYS * DAY_MS),
        },
      });
    }
    await syncClosing(doc._id);
  }
}

// ---------- edição ----------

function addressOf(draft: OrderDraft, coords: OrderAddress["coords"] = null): OrderAddress | null {
  if (draft.mode !== "entrega") return null;
  const address = { ...draft.address, coords };
  return { ...address, map: mapsLink({ ...address, name: "", phone: "", mode: "entrega" }) };
}

/** Grava a edição se ninguém mexeu no pedido desde que ele foi aberto. Pedido fechado precisa ser reaberto antes. */
export async function editOrder(_id: ObjectId, version: number, draft: OrderDraft, eta: string): Promise<ChangeResult | "fechado"> {
  const collection = await orders();
  const current = await collection.findOne({ _id });
  if (!current) return "sumiu";
  if (current.status === "entregue" || current.status === "cancelado") return "fechado";
  // Endereço igual mantém o ponto exato que o cliente mandou.
  const old = current.address;
  const same = old && draft.mode === "entrega" && old.street === draft.address.street && (old.number ?? "") === draft.address.number && old.district === draft.address.district;
  const { cashTotal, cardTotal } = totalsOf(draft.items, draft.freight, draft.discount);
  const before = readPlan(current.pay, current.cardTotal);
  const newPlan = before.choice !== draft.pay.choice || before.installments !== draft.pay.installments;
  // Link enviado vale para o valor e a forma de antes: se um deles mudou, a loja manda outro.
  const staleLink = Boolean(current.payLink) && (newPlan || current.cardTotal !== cardTotal);
  const changed = [
    JSON.stringify(itemsOf(current)) !== JSON.stringify(draft.items) && "produtos",
    newPlan && "pagamento",
    staleLink && "link de pagamento anterior descartado",
    (current.discount ?? 0) !== draft.discount && "desconto",
    (current.freight ?? 0) !== draft.freight && "frete",
    (current.mode !== draft.mode || (draft.mode === "entrega" && !same)) && "entrega",
    (current.customer.name !== draft.customer.name || current.customer.phone !== draft.customer.phone || (current.customer.email ?? "") !== draft.customer.email) && "cliente",
    current.note !== draft.note && "observação",
  ].filter(Boolean);
  const result = await collection.updateOne(
    { _id, status: current.status, ...(version ? { version } : { $or: [{ version: 0 }, { version: { $exists: false } }] }) },
    {
      $set: {
        customer: draft.customer, mode: draft.mode, address: addressOf(draft, same ? old.coords ?? null : null), items: draft.items,
        freight: draft.freight, discount: draft.discount, note: draft.note, panelNote: draft.panelNote, cashTotal, cardTotal, eta, pay: draft.pay,
        ...(staleLink ? { payLink: null } : {}),
      },
      $inc: { version: 1 },
      ...(changed.length ? { $push: { history: { status: current.status, at: new Date(), text: `Pedido editado: ${changed.join(", ")}` } } } : {}),
    },
  );
  return result.modifiedCount ? "ok" : "mudou";
}

/** Pedido feito no balcão ou combinado pelo WhatsApp, lançado pela loja. */
export async function createOrder(draft: OrderDraft, eta: string) {
  const now = new Date();
  const { cashTotal, cardTotal } = totalsOf(draft.items, draft.freight, draft.discount);
  const code = newCode();
  await (await orders()).insertOne({
    requestId: `balcao-${randomBytes(12).toString("hex")}`, code, version: 0, origin: "balcao", customer: draft.customer, mode: draft.mode,
    address: addressOf(draft), items: draft.items, note: draft.note, panelNote: draft.panelNote, freight: draft.freight, discount: draft.discount,
    cashTotal, cardTotal, eta, pay: draft.pay, status: "andamento", history: [{ status: "andamento", at: now, text: "Lançado pela loja" }], createdAt: now,
    deleteAfter: openRetention(now.getTime()),
  });
  return code;
}

/** Guarda o link de pagamento mandado ao cliente e passa o pedido para cartão por link (sempre 1x). Só em pedido em aberto. */
export async function savePaymentLink(_id: ObjectId, url: string, installments: number): Promise<PanelOrder | "sumiu" | "fechado"> {
  const collection = await orders();
  const current = await collection.findOne({ _id });
  if (!current) return "sumiu";
  if (!isOpen(asStatus(current.status))) return "fechado";
  const now = new Date();
  const pay = readPlan({ choice: "link", installments }, current.cardTotal);
  const saved = await collection.findOneAndUpdate(
    { _id, status: current.status },
    {
      $set: { pay, payLink: { url, sentAt: now } },
      $inc: { version: 1 },
      $push: { history: { status: current.status, at: now, text: `Link de pagamento enviado (${pay.installments}x)` } },
    },
    { returnDocument: "after" },
  );
  return saved ? toPanelOrder(saved) : "fechado";
}

/** Registra no histórico que o pedido foi reenviado ao cliente. */
export async function logSend(_id: ObjectId, text: string) {
  const collection = await orders();
  const doc = await collection.findOne({ _id }, { projection: { status: 1 } });
  if (doc) await collection.updateOne({ _id }, { $push: { history: { status: doc.status, at: new Date(), text } } });
}

/** Link secreto do PDF para mandar ao cliente. Reaproveita o atual se ainda valer pelo menos uma semana. */
export async function shareToken(_id: ObjectId): Promise<string | null> {
  const collection = await orders();
  const doc = await collection.findOne({ _id }, { projection: { share: 1 } });
  if (!doc) return null;
  if (doc.share && doc.share.expiresAt.getTime() > Date.now() + 7 * DAY_MS) return doc.share.token;
  const token = randomBytes(24).toString("hex");
  await collection.updateOne({ _id }, { $set: { share: { token, expiresAt: new Date(Date.now() + SHARE_MS) } } });
  return token;
}

export const findShared = (token: string) =>
  /^[a-f0-9]{48}$/.test(token) ? findOrder({ "share.token": token, "share.expiresAt": { $gt: new Date() } } as Filter<OrderDoc>) : Promise.resolve(null);

// ---------- leitura ----------

export async function listCustomerOrders(customerId: ObjectId): Promise<CustomerOrder[]> {
  const docs = await (await orders()).find({ customerId }).sort({ createdAt: -1 }).limit(60).toArray();
  return docs.map(toPanelOrder).map(({ code, status, createdAt, mode, items, freight, discount, cashTotal, cardTotal, eta, pay, payLink, payment }) =>
    ({ code, status, createdAt, mode, items, freight, discount, cashTotal, cardTotal, eta, pay, payLink: isOpen(status) ? payLink : null, payment }));
}

export async function listSales(from: Date, to: Date): Promise<Sale[]> {
  await repairSales();
  const docs = await (await sales()).find({ state: "ativa", closedAt: { $gte: from, $lt: to } }).sort({ closedAt: -1 }).limit(20_000).toArray();
  return docs.map((doc) => ({
    id: doc._id.toString(), code: doc.code, closedAt: doc.closedAt.getTime(), orderedAt: doc.orderedAt.getTime(), amount: doc.amount, freight: doc.freight,
    discount: doc.discount, method: doc.method, mode: doc.mode, origin: doc.origin, customer: doc.customer, district: doc.district, items: doc.items,
  }));
}

export async function listOrdersBetween(from: Date, to: Date): Promise<PanelOrder[]> {
  const docs = await (await orders()).find({ createdAt: { $gte: from, $lt: to } }).sort({ createdAt: -1 }).limit(10_000).toArray();
  return docs.map(toPanelOrder);
}
