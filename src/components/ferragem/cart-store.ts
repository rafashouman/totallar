"use client";

/** Carrinho guardado no navegador do cliente. Sem armazenamento disponível, vale só enquanto a página está aberta. */
import { useSyncExternalStore } from "react";
import { ADDRESS_MAX, CASH_PLAN, MAX_QTY, NOTE_MAX, readPlan, type Delivery, type PayPlan } from "./catalog-data";

export { ADDRESS_MAX, MAX_QTY, NOTE_MAX };

export type CartItem = { slug: string; qty: number };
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

/** Descarta o que estiver inválido. Produto que saiu do catálogo some na tela do carrinho (que conhece o catálogo atual). */
function read(): Cart {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const found = new Map<string, number>();
    for (const item of Array.isArray(data?.items) ? data.items : []) {
      if (typeof item?.slug === "string" && /^[a-z0-9-]{1,80}$/.test(item.slug) && validQty(item.qty)) found.set(item.slug, item.qty);
    }
    return {
      items: [...found].map(([slug, qty]) => ({ slug, qty })),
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

/** Entrega salva agora, fora do ciclo do React (para completar com os dados da conta). */
export const currentDelivery = () => snapshot().delivery;

export const useCart = () => useSyncExternalStore(subscribe, snapshot, () => EMPTY);

const noop = () => () => {};
/** `false` no HTML do servidor: evita mostrar "carrinho vazio" antes de ler o carrinho salvo. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/** Soma `qty` ao que já houver do produto. */
export function addToCart(slug: string, qty = 1) {
  const cart = snapshot();
  const items = cart.items.some((item) => item.slug === slug)
    ? cart.items.map((item) => (item.slug === slug ? { slug, qty: Math.min(MAX_QTY, item.qty + qty) } : item))
    : [...cart.items, { slug, qty: Math.min(MAX_QTY, qty) }];
  write({ ...cart, items });
}

/** Menos de 1 remove o produto. */
export function setQuantity(slug: string, qty: number) {
  const cart = snapshot();
  const items = cart.items.flatMap((item) =>
    item.slug !== slug ? [item] : qty < 1 ? [] : [{ slug, qty: Math.min(MAX_QTY, qty) }],
  );
  write({ ...cart, items });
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
