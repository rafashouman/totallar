"use client";

/** Carrinho guardado no navegador do cliente. Sem armazenamento disponível, vale só enquanto a página está aberta. */
import { useSyncExternalStore } from "react";
import { ADDRESS_MAX, CASH_PLAN, MAX_QTY, NOTE_MAX, readPlan, type Delivery, type PayPlan } from "./catalog-data";

export { ADDRESS_MAX, MAX_QTY, NOTE_MAX };

/**
 * Linha do carrinho. Produto: só `slug` e `qty`. Serviço (instalação…): `service: true`, com o slug do serviço,
 * e `for` com o produto com que foi incluído (sai junto com ele).
 */
export type CartItem = { slug: string; qty: number; service?: true; for?: string };

/** Identifica a linha do carrinho: o mesmo serviço para outro produto é outra linha. */
export const lineKey = (item: Pick<CartItem, "slug" | "service" | "for">) => (item.service ? ["servico", item.slug, item.for ?? ""].join("\u0001") : item.slug);

/** Unidades do produto no carrinho. */
export const unitsOf = (items: readonly CartItem[], slug: string) =>
  items.reduce((sum, item) => sum + (!item.service && item.slug === slug ? item.qty : 0), 0);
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
const SLUG = /^[a-z0-9-]{1,80}$/;

/** Descarta o que estiver inválido. Produto que saiu do catálogo some na tela do carrinho (que conhece o catálogo atual). */
function read(): Cart {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const found = new Map<string, CartItem>();
    for (const item of Array.isArray(data?.items) ? data.items : []) {
      if (typeof item?.slug !== "string" || !SLUG.test(item.slug) || !validQty(item.qty)) continue;
      const line: CartItem = item.service === true
        ? { slug: item.slug, qty: item.qty, service: true, ...(typeof item.for === "string" && SLUG.test(item.for) ? { for: item.for } : {}) }
        : { slug: item.slug, qty: item.qty };
      // Carrinho da época das variações: o mesmo produto com opções diferentes vira uma linha só.
      const same = found.get(lineKey(line));
      found.set(lineKey(line), same ? { ...line, qty: Math.min(MAX_QTY, same.qty + line.qty) } : line);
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
 * Soma `qty` ao que já houver do produto. `limit` é o saldo que cabe no carrinho. Devolve quantas unidades entraram de fato.
 * `services`: serviços incluídos junto, com a mesma quantidade que entrou do produto.
 */
export function addToCart(slug: string, qty = 1, limit = MAX_QTY, services: readonly string[] = []) {
  const cart = snapshot();
  const room = Math.max(0, Math.min(MAX_QTY, limit) - unitsOf(cart.items, slug));
  const added = Math.min(qty, room);
  if (added < 1) return 0;
  let items = cart.items.some((item) => lineKey(item) === slug)
    ? cart.items.map((item) => (lineKey(item) === slug ? { ...item, qty: Math.min(MAX_QTY, item.qty + added) } : item))
    : [...cart.items, { slug, qty: added }];
  for (const service of services) items = plus(items, { slug: service, qty: added, service: true, for: slug });
  write({ ...cart, items });
  return added;
}

const plus = (items: CartItem[], line: CartItem) => {
  const key = lineKey(line);
  return items.some((item) => lineKey(item) === key)
    ? items.map((item) => (lineKey(item) === key ? { ...item, qty: Math.min(MAX_QTY, item.qty + line.qty) } : item))
    : [...items, line];
};

/** Inclui um serviço sozinho (já tendo o produto no carrinho). */
export const addService = (slug: string, forProduct: string, qty = 1) => write({ ...snapshot(), items: plus(snapshot().items, { slug, qty, service: true, for: forProduct }) });

/** Troca a quantidade de uma linha (pela `lineKey`). Menos de 1 remove a linha; produto removido leva os serviços dele. */
export function setQuantity(key: string, qty: number, limit = MAX_QTY) {
  const cart = snapshot();
  const current = cart.items.find((item) => lineKey(item) === key);
  if (!current) return;
  const allowed = Math.min(qty, MAX_QTY, current.service ? MAX_QTY : limit);
  const items = cart.items.flatMap((item) => {
    if (lineKey(item) === key) return allowed < 1 ? [] : [{ ...item, qty: allowed }];
    if (allowed < 1 && !current.service && item.service && item.for === current.slug) return [];
    return [item];
  });
  write({ ...cart, items });
}

/** Deixa o carrinho dentro do estoque de agora. `limitOf` diz o saldo do produto; `undefined` = sem controle. Devolve os produtos que mudaram. */
export function fitToStock(limitOf: (slug: string) => number | undefined) {
  const cart = snapshot();
  const changed = new Set<string>();
  const items = cart.items.flatMap((item) => {
    if (item.service) return [item];
    const limit = limitOf(item.slug);
    if (limit === undefined || item.qty <= limit) return [item];
    changed.add(item.slug);
    return limit > 0 ? [{ ...item, qty: limit }] : [];
  });
  // Serviço de um produto que saiu do carrinho sai junto.
  const kept = items.filter((item) => !item.service || !item.for || items.some((other) => !other.service && other.slug === item.for));
  if (changed.size || kept.length !== items.length) write({ ...cart, items: kept });
  return [...changed];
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

/** Tira do carrinho o que saiu do catálogo (produtos, e os serviços deles) e os serviços que a loja não oferece mais. */
export function dropItems(slugs: readonly string[], services: readonly string[] = []) {
  const cart = snapshot();
  write({
    ...cart,
    items: cart.items.filter((item) => (item.service ? !services.includes(item.slug) && !(item.for && slugs.includes(item.for)) : !slugs.includes(item.slug))),
  });
}

/** Esvazia os produtos e a observação; o endereço fica salvo para a próxima compra. */
export const clearCart = () => write({ ...EMPTY, delivery: snapshot().delivery });
