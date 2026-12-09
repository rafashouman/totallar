"use client";

/** Carrinho guardado no navegador do cliente. Sem armazenamento disponível, vale só enquanto a página está aberta. */
import { useSyncExternalStore } from "react";
import { ADDRESS_MAX, CASH_PLAN, MAX_QTY, NOTE_MAX, readPlan, type Delivery, type PayPlan } from "./catalog-data";

export { ADDRESS_MAX, MAX_QTY, NOTE_MAX };

/** `variant`: a opção escolhida de cada variação do produto, na ordem dele. Sem variações, não existe. */
export type CartItem = { slug: string; qty: number; variant?: string[] };

/** Identifica a linha do carrinho: o mesmo produto com outra opção é outra linha. */
export const lineKey = (item: Pick<CartItem, "slug" | "variant">) => [item.slug, ...(item.variant ?? [])].join("\u0001");

/**
 * Linhas que dividem o mesmo saldo. Sem filtro, todas as do produto; com estoque por opção, quem usa passa
 * `sameStock` para contar só as linhas com a mesma opção da variação que separa o estoque.
 */
export type SameStock = (item: CartItem) => boolean;

/** Unidades do produto no carrinho (que dividem o mesmo saldo). */
export const unitsOf = (items: readonly CartItem[], slug: string, sameStock?: SameStock) =>
  items.reduce((sum, item) => sum + (item.slug === slug && (!sameStock || sameStock(item)) ? item.qty : 0), 0);
type Cart = { items: CartItem[]; note: string; delivery: Delivery; pay: PayPlan };

const KEY = "total-lar-carrinho-v1";
const NO_DELIVERY: Delivery = { name: "", phone: "", mode: null, cep: "", street: "", number: "", district: "", city: "", reference: "", coords: null };
const EMPTY: Cart = { items: [], note: "", delivery: NO_DELIVERY, pay: CASH_PLAN };

const text = (value: unknown) => (typeof value === "string" ? value.slice(0, ADDRESS_MAX) : "");
const coord = (value: unknown, limit: number) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;

/** Endereço salvo: fica no aparelho para a próxima compra. */
function readDelivery(data: unknown): Delivery {
  const raw = (data ?? {}) as Partial<Record<keyof Delivery, unknown>>;
  const c = raw.coords as { lat?: unknown; lng?: unknown } | null | undefined;
  return {
    name: text(raw.name),
    phone: text(raw.phone).slice(0, 20),
    mode: raw.mode === "entrega" || raw.mode === "retirada" ? raw.mode : null,
    cep: text(raw.cep).replace(/\D/g, "").slice(0, 8),
    street: text(raw.street),
    number: text(raw.number).slice(0, 12),
    district: text(raw.district),
    city: text(raw.city),
    reference: text(raw.reference),
    coords: c && coord(c.lat, 90) && coord(c.lng, 180) ? { lat: c.lat as number, lng: c.lng as number } : null,
  };
}

let cache: Cart | null = null;
const listeners = new Set<() => void>();

const validQty = (qty: unknown): qty is number => typeof qty === "number" && Number.isInteger(qty) && qty >= 1 && qty <= MAX_QTY;
const readVariant = (value: unknown): string[] | null => {
  if (value === undefined) return [];
  return Array.isArray(value) && value.length <= 4 && value.every((option) => typeof option === "string" && option.length <= 30) ? value : null;
};

/** Descarta o que estiver inválido. Produto que saiu do catálogo some na tela do carrinho (que conhece o catálogo atual). */
function read(): Cart {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const found = new Map<string, CartItem>();
    for (const item of Array.isArray(data?.items) ? data.items : []) {
      const variant = readVariant(item?.variant);
      if (typeof item?.slug === "string" && /^[a-z0-9-]{1,80}$/.test(item.slug) && validQty(item.qty) && variant) {
        const line: CartItem = { slug: item.slug, qty: item.qty, ...(variant.length ? { variant } : {}) };
        found.set(lineKey(line), line);
      }
    }
    return {
      items: [...found.values()],
      note: typeof data?.note === "string" ? data.note.slice(0, NOTE_MAX) : "",
      delivery: readDelivery(data?.delivery),
      pay: readPlan(data?.pay),
    };
  } catch {
    return EMPTY;
  }
}

const snapshot = () => (cache ??= read());

function write(next: Cart) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Navegação privada ou armazenamento bloqueado: o carrinho segue na memória.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Mantém duas abas do catálogo com o mesmo carrinho.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Itens salvos agora, fora do ciclo do React (para conferir depois de buscar o catálogo). */
export const currentItems = () => snapshot().items;

/** Entrega salva agora, fora do ciclo do React (para completar com os dados da conta). */
export const currentDelivery = () => snapshot().delivery;

export const useCart = () => useSyncExternalStore(subscribe, snapshot, () => EMPTY);

const noop = () => () => {};
/** `false` no HTML do servidor: evita mostrar "carrinho vazio" antes de ler o carrinho salvo. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/**
 * Soma `qty` ao que já houver do produto (com a mesma opção). `limit` é o saldo que cabe no carrinho, somando as linhas
 * que dividem esse saldo (`sameStock`; sem ele, todas as do produto). Devolve quantas unidades entraram de fato.
 */
export function addToCart(slug: string, qty = 1, variant: readonly string[] = [], limit = MAX_QTY, sameStock?: SameStock) {
  const cart = snapshot();
  const line: CartItem = { slug, qty: 0, ...(variant.length ? { variant: [...variant] } : {}) };
  const key = lineKey(line);
  const room = Math.max(0, Math.min(MAX_QTY, limit) - unitsOf(cart.items, slug, sameStock));
  const added = Math.min(qty, room);
  if (added < 1) return 0;
  const items = cart.items.some((item) => lineKey(item) === key)
    ? cart.items.map((item) => (lineKey(item) === key ? { ...item, qty: Math.min(MAX_QTY, item.qty + added) } : item))
    : [...cart.items, { ...line, qty: added }];
  write({ ...cart, items });
  return added;
}

/** Troca a quantidade de uma linha (pela `lineKey`). Menos de 1 remove a linha. `limit` e `sameStock` como em `addToCart`. */
export function setQuantity(key: string, qty: number, limit = MAX_QTY, sameStock?: SameStock) {
  const cart = snapshot();
  const current = cart.items.find((item) => lineKey(item) === key);
  if (!current) return;
  const others = unitsOf(cart.items, current.slug, sameStock) - current.qty;
  const allowed = Math.min(qty, MAX_QTY, Math.max(0, limit - others));
  const items = cart.items.flatMap((item) => (lineKey(item) !== key ? [item] : allowed < 1 ? [] : [{ ...item, qty: allowed }]));
  write({ ...cart, items });
}

/**
 * Deixa o carrinho dentro do estoque de agora. `limitOf` diz de qual saldo a linha tira (`group`) e quanto ele tem;
 * `undefined` = sem controle. Corta das últimas linhas de cada saldo para as primeiras. Devolve os saldos que mudaram.
 */
export function fitToStock(limitOf: (item: CartItem) => { group: string; limit: number } | undefined) {
  const cart = snapshot();
  const left = new Map<string, number>();
  const changed = new Set<string>();
  const items = cart.items.flatMap((item) => {
    const stock = limitOf(item);
    if (!stock) return [item];
    const room = left.get(stock.group) ?? stock.limit;
    const qty = Math.min(item.qty, room);
    left.set(stock.group, room - qty);
    if (qty !== item.qty) changed.add(stock.group);
    return qty > 0 ? [{ ...item, qty }] : [];
  });
  if (changed.size) write({ ...cart, items });
  return [...changed];
}

/** Tira do carrinho linhas cuja opção escolhida não existe mais no produto. */
export function dropLines(keys: readonly string[]) {
  const cart = snapshot();
  write({ ...cart, items: cart.items.filter((item) => !keys.includes(lineKey(item))) });
}

export const setNote = (note: string) => write({ ...snapshot(), note: note.slice(0, NOTE_MAX) });
export const setPay = (pay: PayPlan) => write({ ...snapshot(), pay: readPlan(pay) });

/** Troca parte da entrega. Mexer no endereço apaga a localização do aparelho, que pode não bater mais. */
export function setDelivery(patch: Partial<Delivery>) {
  const cart = snapshot();
  const touchesAddress = ["cep", "street", "number", "district"].some((key) => key in patch);
  // CEP novo sem endereço junto: a rua salva era do CEP anterior.
  const otherPlace = patch.cep !== undefined && !("street" in patch) && cart.delivery.cep.length === 8 && patch.cep !== cart.delivery.cep;
  const delivery: Delivery = { ...cart.delivery, ...(otherPlace ? { street: "", number: "", district: "", city: "" } : {}), ...(touchesAddress && !("coords" in patch) ? { coords: null } : {}), ...patch };
  for (const key of ["name", "phone", "cep", "street", "number", "district", "city", "reference"] as const) delivery[key] = delivery[key].slice(0, ADDRESS_MAX);
  write({ ...cart, delivery });
}

/** Tira do carrinho o que saiu do catálogo. */
export function dropItems(slugs: readonly string[]) {
  const cart = snapshot();
  write({ ...cart, items: cart.items.filter((item) => !slugs.includes(item.slug)) });
}

/** Esvazia os produtos e a observação; o endereço fica salvo para a próxima compra. */
export const clearCart = () => write({ ...EMPTY, delivery: snapshot().delivery });
