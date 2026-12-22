/** Pedido e venda como o painel e a conta do cliente veem. Sem dependência de navegador nem de servidor. */
import { MAX_QTY, STORE, readPlan, stockKeyOf, type ComboPart, type PayPlan } from "./catalog-data";
import type { OrderMode, OrderStatus } from "./order-status";

export const PAYMENT_METHODS = ["pix", "dinheiro", "debito", "credito", "outro"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const paymentLabel: Record<PaymentMethod | "nao-informado", string> = {
  pix: "Pix", dinheiro: "Dinheiro", debito: "Cartão de débito", credito: "Cartão de crédito", outro: "Outro", "nao-informado": "Não informado",
};
/** Só o crédito usa o preço do cartão; a loja pode ajustar o valor recebido ao fechar. */
export const usesCardPrice = (method: PaymentMethod) => method === "credito";

/**
 * Item do pedido. `parts`: é um combo, e a baixa no estoque sai de cada item (quantidade por combo).
 * `service`: é um serviço (instalação…), sem estoque. `option`: a opção da variação do produto, e a baixa sai
 * do saldo dela ("código.opção"). Sem nenhum dos três, a baixa sai do próprio código.
 */
export type OrderItem = { slug: string; sku: string; name: string; qty: number; cashPrice: number; cardPrice: number; heavy: boolean; parts?: ComboPart[]; service?: true; option?: string };

/** O que o item tira do estoque, por unidade vendida (chaves do Estoque). Serviço não tira nada. */
export const stockOfItem = (item: Pick<OrderItem, "sku" | "parts" | "service" | "option">): ComboPart[] =>
  item.service ? [] : item.parts?.length ? item.parts : item.sku ? [{ sku: stockKeyOf(item.sku, item.option), qty: 1 }] : [];

/** Opção gravada no pedido (ou enviada pelo painel). Inválida vira vazio. */
export const readOption = (value: unknown) => (typeof value === "string" && value.trim() && value.length <= 30 ? value : undefined);

/** Lê os itens do combo gravados no pedido (ou enviados pelo painel). Inválido vira lista vazia. */
export function readParts(value: unknown): ComboPart[] {
  if (!Array.isArray(value) || value.length > 20) return [];
  const parts = value.map((part) => ({ sku: String(part?.sku ?? "").toUpperCase(), qty: Number(part?.qty) }));
  return parts.every((part) => /^[A-Z0-9]{1,11}$/.test(part.sku) && Number.isInteger(part.qty) && part.qty >= 1 && part.qty <= 99) ? parts : [];
}
export type OrderAddress = {
  cep: string; street: string; number: string; district: string; city: string; reference: string;
  coords: { lat: number; lng: number } | null; map: string | null;
};
export type OrderEvent = { status: OrderStatus; at: number; text?: string };
export type OrderOrigin = "site" | "balcao";

export type PanelOrder = {
  id: string;
  code: string;
  version: number;
  status: OrderStatus;
  origin: OrderOrigin;
  createdAt: number;
  updatedAt: number;
  customer: { name: string; phone: string; email: string };
  hasAccount: boolean;
  mode: OrderMode;
  address: OrderAddress | null;
  items: OrderItem[];
  note: string;
  panelNote: string;
  freight: number;
  discount: number;
  cashTotal: number;
  cardTotal: number;
  eta: string;
  /** Como o cliente disse que quer pagar; `null` em pedidos antigos. */
  pay: PayPlan | null;
  /** Último link de pagamento enviado pela loja. */
  payLink: { url: string; sentAt: number } | null;
  payment: { method: PaymentMethod | "nao-informado"; amount: number } | null;
  closedAt: number | null;
  history: OrderEvent[];
};

/** O que o cliente vê do próprio pedido: sem anotação interna da loja. */
export type CustomerOrder = Pick<PanelOrder, "code" | "status" | "createdAt" | "mode" | "items" | "freight" | "discount" | "cashTotal" | "cardTotal" | "eta" | "pay" | "payLink" | "payment">;

export function totalsOf(items: readonly Pick<OrderItem, "qty" | "cashPrice" | "cardPrice">[], freight: number, discount: number) {
  const sum = (key: "cashPrice" | "cardPrice") => items.reduce((total, item) => total + item[key] * item.qty, 0);
  const close = (subtotal: number) => Math.max(0, subtotal - discount) + freight;
  const cashItems = sum("cashPrice");
  const cardItems = sum("cardPrice");
  return { cashItems, cardItems, cashTotal: close(cashItems), cardTotal: close(cardItems) };
}

/** Frete sugerido: o da loja para produto pesado, só na entrega. */
export const suggestedFreight = (items: readonly { heavy: boolean }[], mode: OrderMode) =>
  mode === "entrega" && items.some((item) => item.heavy) ? STORE.heavyFreight : 0;

// ---------- edição no painel ----------

export type OrderDraft = {
  customer: { name: string; phone: string; email: string };
  mode: OrderMode;
  address: { cep: string; street: string; number: string; district: string; city: string; reference: string };
  items: OrderItem[];
  freight: number;
  discount: number;
  note: string;
  panelNote: string;
  pay: PayPlan;
};

export const MAX_LINES = 120;
export const MAX_CENTS = 99_999_99;

const text = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const cents = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_CENTS ? value : null);
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Valida o que o painel mandou gravar, no navegador e no servidor. */
export function parseDraft(raw: unknown): { draft: OrderDraft | null; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const fail = (error: string) => ({ draft: null, error });
  const c = (r.customer ?? {}) as Record<string, unknown>;
  const a = (r.address ?? {}) as Record<string, unknown>;
  const customer = { name: text(c.name, 120), phone: text(c.phone, 20), email: text(c.email, 180).toLowerCase() };
  if (customer.name.length < 2) return fail("Informe o nome do cliente.");
  if (customer.phone) {
    const digits = customer.phone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) return fail("Telefone do cliente inválido. Use o DDD.");
  }
  if (customer.email && !EMAIL.test(customer.email)) return fail("E-mail do cliente inválido.");
  const mode: OrderMode = r.mode === "entrega" ? "entrega" : "retirada";
  const address = {
    cep: text(a.cep, 9).replace(/\D/g, "").slice(0, 8), street: text(a.street, 120), number: text(a.number, 12),
    district: text(a.district, 120), city: text(a.city, 120), reference: text(a.reference, 120),
  };
  if (mode === "entrega" && (address.street.length < 3 || address.district.length < 2)) return fail("Informe a rua e o bairro da entrega.");
  if (!Array.isArray(r.items) || r.items.length === 0) return fail("O pedido precisa de pelo menos um produto.");
  if (r.items.length > MAX_LINES) return fail(`No máximo ${MAX_LINES} linhas por pedido.`);
  const items: OrderItem[] = [];
  for (const entry of r.items) {
    const i = (entry ?? {}) as Record<string, unknown>;
    const name = text(i.name, 160);
    const qty = Number(i.qty);
    const cashPrice = cents(i.cashPrice);
    const cardPrice = cents(i.cardPrice);
    if (!name || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return fail(`Confira a quantidade de ${name || "um dos produtos"}.`);
    if (cashPrice === null || cardPrice === null) return fail(`Confira o preço de ${name}.`);
    const parts = i.service ? [] : readParts(i.parts);
    const option = i.service || parts.length ? undefined : readOption(i.option);
    items.push({
      slug: text(i.slug, 80), sku: text(i.sku, 20), name, qty, cashPrice, cardPrice, heavy: Boolean(i.heavy),
      ...(parts.length ? { parts } : {}), ...(i.service ? { service: true as const } : {}), ...(option ? { option } : {}),
    });
  }
  const freight = cents(r.freight);
  const discount = cents(r.discount);
  if (freight === null) return fail("Frete inválido.");
  if (discount === null) return fail("Desconto inválido.");
  if (discount > totalsOf(items, 0, 0).cashItems) return fail("O desconto é maior que o valor dos produtos.");
  const pay = readPlan(r.pay, totalsOf(items, freight, discount).cardTotal);
  return { draft: { customer, mode, address, items, freight, discount, note: text(r.note, 300), panelNote: text(r.panelNote, 400), pay }, error: "" };
}

// ---------- vendas ----------

export type SaleItem = { sku: string; name: string; category: string; qty: number; total: number; cost: number | null };
export type Sale = {
  id: string;
  code: string;
  closedAt: number;
  orderedAt: number;
  amount: number;
  freight: number;
  discount: number;
  method: PaymentMethod | "nao-informado";
  mode: OrderMode;
  origin: OrderOrigin;
  customer: string;
  district: string;
  items: SaleItem[];
};
