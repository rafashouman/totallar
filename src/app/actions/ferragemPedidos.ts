"use server";

import { headers } from "next/headers";
import { currentStock, getCatalog } from "@/lib/ferragem-catalog";
import { currentCustomer } from "@/lib/customer-auth";
import { quoteDelivery } from "@/lib/delivery-settings";
import { newCode, openRetention, orders } from "@/lib/orders";
import {
  ADDRESS_MAX, MAX_QTY, NOTE_MAX, cartInstallmentLimit, deliveryErrors, findOption, freightFor, mapsLink, nameWithOption, optionLabel, orderMessage, readPlan,
  stockPartsOf, storeWhatsApp, variationOf, withOption, type Delivery, type Product,
} from "@/components/ferragem/catalog-data";
import { forCart } from "@/components/ferragem/suggestions";

const MAX_LINES = 80;
const RATE_LIMIT = 8;
const RATE_WINDOW_MS = 10 * 60 * 1000;

const attempts = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  attempts.set(ip, recent);
  if (attempts.size > 5000) attempts.clear();
  return recent.length > RATE_LIMIT;
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

function parseDelivery(value: unknown): Delivery {
  const raw = (value ?? {}) as Record<string, unknown>;
  const c = raw.coords as { lat?: unknown; lng?: unknown } | null;
  const lat = Number(c?.lat);
  const lng = Number(c?.lng);
  return {
    name: text(raw.name, ADDRESS_MAX),
    phone: text(raw.phone, 20),
    mode: raw.mode === "entrega" || raw.mode === "retirada" ? raw.mode : null,
    cep: text(raw.cep, 9).replace(/\D/g, "").slice(0, 8),
    street: text(raw.street, ADDRESS_MAX),
    number: text(raw.number, 12),
    district: text(raw.district, ADDRESS_MAX),
    city: text(raw.city, ADDRESS_MAX),
    reference: text(raw.reference, ADDRESS_MAX),
    coords: c && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null,
  };
}

export type FerragemOrderResult =
  | { ok: true; code: string; url: string }
  /** `url` vem quando o pedido é válido mas não pôde ser gravado: ainda dá para enviar pelo WhatsApp. */
  | { ok: false; error: string; url?: string };

/** Grava o pedido do carrinho e devolve o link do WhatsApp já com o código. Preços sempre do catálogo, nunca do navegador. */
export async function sendFerragemOrder(input: {
  requestId: string;
  items: unknown;
  note: unknown;
  delivery: unknown;
  pay: unknown;
  website: string;
}): Promise<FerragemOrderResult> {
  const invalid = { ok: false as const, error: "Não conseguimos ler o pedido. Atualize a página e tente de novo." };
  if (!input || typeof input !== "object") return invalid;
  // Campo oculto: robôs preenchem, pessoas não.
  if (typeof input.website === "string" && input.website.length > 0) return invalid;
  if (typeof input.requestId !== "string" || !/^[a-z0-9-]{10,64}$/.test(input.requestId)) return invalid;
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > MAX_LINES) return invalid;

  // Preço e disponibilidade vêm do catálogo, nunca do navegador.
  const catalog = await getCatalog();
  const bySku = new Map(catalog.map((product) => [product.sku, product]));
  // `product` já com o preço e o saldo da opção escolhida; `base` é o produto do catálogo.
  const lines: { product: Product; base: Product; option?: string; qty: number; detail: string }[] = [];
  for (const item of input.items as { slug?: unknown; qty?: unknown; service?: unknown; option?: unknown }[]) {
    const qty = Number(item?.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { ok: false, error: "Confira as quantidades do carrinho e tente de novo." };
    // Página aberta antes da mudança: serviço não entra mais no pedido do site.
    if (item?.service === true) return { ok: false, error: "Serviços agora são pedidos pela página de serviços. Atualize esta página e envie o pedido de novo." };
    const product = typeof item?.slug === "string" ? catalog.find((entry) => entry.slug === item.slug) : undefined;
    if (!product) return { ok: false, error: "Um produto do carrinho mudou no catálogo. Remova e adicione de novo." };
    // Com variação, a opção precisa existir no produto de agora; sem variação, não vem opção.
    const option = typeof item.option === "string" ? item.option : undefined;
    if (variationOf(product) ? !findOption(product, option) : item.option !== undefined) {
      return { ok: false, error: `As opções de ${product.name} mudaram. Tire do carrinho e escolha de novo na página do produto.` };
    }
    lines.push({ product: withOption(product, option), base: product, option, qty, detail: optionLabel(product, option) });
  }

  // Estoque de agora, sem cache: o carrinho nunca passa do saldo. O combo tira de cada item, somando com o mesmo item
  // comprado avulso. Sem resposta do banco, vale o da loja (cache curto).
  // Com variação, a chave é a da opção ("código.opção") e o saldo é o dela.
  const units = new Map<string, { name: string; cached: number | undefined; qty: number }>();
  for (const { product, base, option, qty } of lines) {
    for (const part of stockPartsOf(base, option)) {
      const item = bySku.get(part.sku);
      const own = !base.combo?.length;
      const name = own ? nameWithOption(base, option) : item?.name ?? `um item do ${product.name}`;
      // Item de combo fora da loja não está no catálogo: só o estoque de agora confere.
      units.set(part.sku, { name, cached: own ? product.stock : item?.stock, qty: (units.get(part.sku)?.qty ?? 0) + part.qty * qty });
    }
  }
  const fresh = await currentStock([...units.keys()]).catch(() => null);
  for (const [key, { name, cached, qty }] of units) {
    // Todo produto é controlado: sem saldo lançado vale 0. Só sem resposta do estoque (nem agora nem no cache) o pedido segue.
    const stock = fresh ? (fresh[key] ?? 0) : cached;
    if (stock === undefined) continue;
    if (stock <= 0) {
      return { ok: false, error: `${name} ficou indisponível. Tire do carrinho ou fale com a loja pelo WhatsApp.` };
    }
    if (qty > stock) {
      return { ok: false, error: `Temos só ${stock} ${stock === 1 ? "unidade" : "unidades"} de ${name} em estoque (somando combos e avulsos). Ajuste a quantidade no carrinho.` };
    }
  }

  const delivery = parseDelivery(input.delivery);
  if (Object.keys(deliveryErrors(delivery)).length) return { ok: false, error: "Confira seus dados e a forma de receber." };
  const note = text(input.note, NOTE_MAX);
  // A área de entrega vale no servidor: o navegador só antecipa o aviso.
  let eta = "";
  if (delivery.mode === "entrega") {
    const quote = await quoteDelivery(delivery.cep);
    if (quote.status === "fora") return { ok: false, error: "Ainda não entregamos neste CEP. Escolha retirar na loja ou fale com a gente pelo WhatsApp." };
    if (quote.status !== "ok") return { ok: false, error: "Não achamos esse CEP. Confira os números da entrega." };
    eta = quote.eta.label;
  }
  const freight = freightFor(lines, delivery.mode);
  const cashTotal = lines.reduce((sum, line) => sum + line.product.cashPrice * line.qty, 0) + freight;
  const cardTotal = lines.reduce((sum, line) => sum + line.product.cardPrice * line.qty, 0) + freight;
  const pay = readPlan(input.pay, cardTotal, cartInstallmentLimit(lines));
  const fallback = storeWhatsApp(orderMessage(lines, note, delivery, undefined, eta, pay));

  // Quem entrou na conta precisa ter confirmado o e-mail. Sem conta, o pedido segue como antes.
  const customer = await currentCustomer().catch(() => null);
  if (customer?.emailVerify) {
    return { ok: false, error: `Confirme seu e-mail para enviar o pedido: abra o link que enviamos para ${customer.email}. Em Minha conta dá para pedir outro link.` };
  }

  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || requestHeaders.get("x-real-ip") || "unknown";
  if (rateLimited(ip)) {
    return { ok: false, error: "Muitos pedidos em pouco tempo. Envie direto pelo WhatsApp.", url: fallback };
  }

  try {
    const now = Date.now();
    // O mesmo `requestId` (toque repetido, rede que caiu na volta) não cria um segundo pedido.
    const saved = await (await orders()).findOneAndUpdate(
      { requestId: input.requestId },
      {
        $setOnInsert: {
          requestId: input.requestId,
          code: newCode(),
          version: 0,
          origin: "site",
          ...(customer ? { customerId: customer._id } : {}),
          items: lines.map(({ product, base, option, qty }) => ({
            slug: product.slug,
            sku: product.sku,
            name: nameWithOption(base, option).slice(0, 160),
            // A opção dá baixa no estoque dela ("código.opção").
            ...(option ? { option } : {}),
            qty,
            cashPrice: product.cashPrice,
            cardPrice: product.cardPrice,
            heavy: Boolean(product.heavy),
            // Combo dá baixa em cada item.
            ...(product.combo?.length ? { parts: product.combo } : {}),
          })),
          customer: { name: delivery.name, phone: delivery.phone, email: customer?.email ?? "" },
          mode: delivery.mode as "entrega" | "retirada",
          address:
            delivery.mode === "entrega"
              ? {
                  cep: delivery.cep, street: delivery.street, number: delivery.number, district: delivery.district, city: delivery.city,
                  reference: delivery.reference, coords: delivery.coords, map: mapsLink(delivery),
                }
              : null,
          note,
          eta,
          pay,
          freight,
          discount: 0,
          cashTotal,
          cardTotal,
          status: "novo",
          panelNote: "",
          history: [{ status: "novo", at: new Date(now) }],
          createdAt: new Date(now),
          deleteAfter: openRetention(now),
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (!saved) throw new Error("Order was not returned after upsert.");
    const code = String(saved.code);
    return { ok: true, code, url: storeWhatsApp(orderMessage(lines, note, delivery, code, eta, pay)) };
  } catch (error) {
    console.error("Could not save the hardware store order.", error);
    return { ok: false, error: "Não conseguimos registrar o pedido agora, mas você ainda pode enviá-lo pelo WhatsApp.", url: fallback };
  }
}

/**
 * Produtos do carrinho com o preço de agora e o que combina com os produtos.
 * Produto que saiu da loja não volta na lista. Combo e item avulso que dividem o mesmo saldo são conferidos ao enviar o pedido.
 */
export async function loadCart(slugs: unknown): Promise<{ products: Product[]; suggestions: Product[] }> {
  const wanted = (Array.isArray(slugs) ? slugs : []).filter((slug): slug is string => typeof slug === "string").slice(0, MAX_LINES);
  const catalog = await getCatalog();
  const bySlug = new Map(catalog.map((product) => [product.slug, product]));
  const products = [...new Set(wanted)].flatMap((slug) => bySlug.get(slug) ?? []);
  return { products, suggestions: wanted.length ? forCart(wanted, catalog) : catalog.filter((product) => product.badge).slice(0, 4) };
}
