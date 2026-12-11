/** Contas do dashboard de vendas. Só vendas registradas; nada de previsão. Valores em centavos. */
import { GESTAO_TIME_ZONE } from "@/components/gestao/model";
import { paymentLabel, type Sale } from "./order-model";
import { dayKey } from "./panel-utils";

const DAY_MS = 86_400_000;
export type Period = { from: string; to: string };

/** Meio-dia UTC: somar dias não escorrega de data em nenhum fuso. */
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
export const addDays = (day: string, days: number) => new Date(noon(day).getTime() + days * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((noon(to).getTime() - noon(from).getTime()) / DAY_MS) + 1;
export const shortDay = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;
export const longDay = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

export const PRESETS = [
  { id: "hoje", label: "Hoje" },
  { id: "7", label: "7 dias" },
  { id: "30", label: "30 dias" },
  { id: "mes", label: "Este mês" },
  { id: "anterior", label: "Mês passado" },
] as const;
export type PresetId = (typeof PRESETS)[number]["id"];

export function presetPeriod(id: PresetId, now: number): Period {
  const today = dayKey(now);
  if (id === "hoje") return { from: today, to: today };
  if (id === "7" || id === "30") return { from: addDays(today, 1 - Number(id)), to: today };
  const first = `${today.slice(0, 7)}-01`;
  if (id === "mes") return { from: first, to: today };
  const last = addDays(first, -1);
  return { from: `${last.slice(0, 7)}-01`, to: last };
}

export type Bucket = { key: string; label: string; detail: string; amount: number; count: number };

/** Dias até 31, semanas até 26, meses daí em diante. Período sem venda aparece zerado. */
export function buckets(sales: readonly Sale[], { from, to }: Period): { unit: "dia" | "semana" | "mês"; list: Bucket[] } {
  const total = daysBetween(from, to);
  const list: Bucket[] = [];
  const index = new Map<string, Bucket>();
  const unit = total <= 31 ? ("dia" as const) : total <= 182 ? ("semana" as const) : ("mês" as const);
  if (unit === "mês") {
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const key = day.slice(0, 7);
      if (index.has(key)) continue;
      const bucket = { key, label: `${key.slice(5)}/${key.slice(2, 4)}`, detail: `${key.slice(5)}/${key.slice(0, 4)}`, amount: 0, count: 0 };
      index.set(key, bucket);
      list.push(bucket);
    }
  } else {
    const step = unit === "dia" ? 1 : 7;
    for (let start = from; start <= to; start = addDays(start, step)) {
      const end = addDays(start, step - 1) > to ? to : addDays(start, step - 1);
      const bucket: Bucket = { key: start, label: shortDay(start), detail: step === 1 ? longDay(start) : `${longDay(start)} a ${longDay(end)}`, amount: 0, count: 0 };
      list.push(bucket);
      for (let day = start; day <= end; day = addDays(day, 1)) index.set(day, bucket);
    }
  }
  for (const sale of sales) {
    const day = dayKey(sale.closedAt);
    const bucket = index.get(unit === "mês" ? day.slice(0, 7) : day);
    if (!bucket) continue;
    bucket.amount += sale.amount;
    bucket.count += 1;
  }
  return { unit, list };
}

export type Rank = { key: string; name: string; value: number; note: string };

const salesCount = (count: number) => `${count} ${count === 1 ? "venda" : "vendas"}`;

function group(sales: readonly Sale[], keyOf: (sale: Sale) => string): Rank[] {
  const map = new Map<string, { amount: number; count: number }>();
  for (const sale of sales) {
    const key = keyOf(sale);
    const row = map.get(key) ?? { amount: 0, count: 0 };
    row.amount += sale.amount;
    row.count += 1;
    map.set(key, row);
  }
  return [...map].map(([name, row]) => ({ key: name, name, value: row.amount, note: salesCount(row.count) })).sort((a, b) => b.value - a.value);
}

export type ProductRow = { sku: string; name: string; category: string; qty: number; total: number; cost: number | null };

/** Total por produto, com o desconto do pedido repartido na proporção de cada item. */
export function byProduct(sales: readonly Sale[]): ProductRow[] {
  const map = new Map<string, ProductRow>();
  for (const sale of sales) {
    const subtotal = sale.items.reduce((sum, item) => sum + item.total, 0);
    // O que entrou pelos produtos (valor recebido menos frete) manda: inclui desconto e acerto no fechamento.
    const factor = subtotal > 0 ? Math.max(0, sale.amount - sale.freight) / subtotal : 0;
    for (const item of sale.items) {
      const key = item.sku || item.name;
      const row = map.get(key) ?? { sku: item.sku, name: item.name, category: item.category, qty: 0, total: 0, cost: 0 };
      row.qty += item.qty;
      row.total += item.total * factor;
      row.cost = row.cost === null || item.cost === null ? null : row.cost + item.cost * item.qty;
      map.set(key, row);
    }
  }
  return [...map.values()].map((row) => ({ ...row, total: Math.round(row.total) })).sort((a, b) => b.total - a.total);
}

/** `names`: nome de cada categoria pelo slug gravado na venda. */
export function report(sales: readonly Sale[], names: ReadonlyMap<string, string>) {
  const amount = sales.reduce((sum, sale) => sum + sale.amount, 0);
  const products = byProduct(sales);
  // Margem só das vendas em que todo item tem custo cadastrado: o resto não dá para saber.
  const costed = sales.filter((sale) => sale.items.length > 0 && sale.items.every((item) => item.cost !== null));
  const costedNet = costed.reduce((sum, sale) => sum + sale.amount - sale.freight, 0);
  const cost = costed.reduce((sum, sale) => sum + sale.items.reduce((total, item) => total + item.cost! * item.qty, 0), 0);
  const categories = new Map<string, number>();
  for (const row of products) {
    const name = names.get(row.category) ?? (row.category === "servicos" ? "Serviços" : "Sem categoria");
    categories.set(name, (categories.get(name) ?? 0) + row.total);
  }
  const sold = products.reduce((sum, row) => sum + row.total, 0);
  return {
    amount,
    count: sales.length,
    ticket: sales.length ? Math.round(amount / sales.length) : 0,
    units: sales.reduce((sum, sale) => sum + sale.items.reduce((total, item) => total + item.qty, 0), 0),
    freight: sales.reduce((sum, sale) => sum + sale.freight, 0),
    discount: sales.reduce((sum, sale) => sum + sale.discount, 0),
    margin: costed.length ? { value: costedNet - cost, rate: costedNet > 0 ? (costedNet - cost) / costedNet : 0, sales: costed.length } : null,
    products,
    payments: group(sales, (sale) => paymentLabel[sale.method]),
    channels: group(sales, (sale) => `${sale.origin === "balcao" ? "Lançado pela loja" : "Site"}, ${sale.mode === "entrega" ? "entrega" : "retirada"}`),
    districts: group(sales.filter((sale) => sale.mode === "entrega" && sale.district), (sale) => sale.district).slice(0, 8),
    categories: [...categories].map(([name, value]): Rank => ({ key: name, name, value, note: sold ? `${Math.round((value / sold) * 100)}%` : "" })).sort((a, b) => b.value - a.value),
  };
}

export const changeText = (now: number, before: number | null) => {
  if (!before) return "sem vendas no período anterior";
  const value = Math.round(((now - before) / before) * 100);
  return value === 0 ? "igual ao período anterior" : `${value > 0 ? "+" : ""}${value}% sobre o período anterior`;
};

export const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}h`;
export const saleHour = (time: number) =>
  Number(new Date(time).toLocaleString("en-US", { timeZone: GESTAO_TIME_ZONE, hour: "2-digit", hour12: false })) % 24;
