import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { STORE, installmentText, money, planText, streetLine } from "@/components/ferragem/catalog-data";
import { formatCep } from "@/components/ferragem/delivery";
import { paymentLabel, totalsOf, type PanelOrder } from "@/components/ferragem/order-model";
import { statusLabel } from "@/components/ferragem/order-status";

/** Pedido em PDF A4, na identidade da loja. Anotação interna nunca entra: o documento vai para o cliente. */
const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 42;
const RIGHT = A4.width - MARGIN;
const INK = rgb(0.078, 0.106, 0.141);
const MUTED = rgb(0.3, 0.34, 0.4);
const LINE = rgb(0.84, 0.82, 0.78);
const PAPER = rgb(0.957, 0.949, 0.929);
const ORANGE = rgb(0.949, 0.416, 0.059);
const ORANGE_TEXT = rgb(0.761, 0.255, 0.047);

/** As fontes padrão do PDF só têm o alfabeto ocidental: troca sinais comuns e tira o que sobrar (emoji, por exemplo). */
const clean = (text: string) =>
  text.replace(/[   ]/g, " ").replace(/[–—−]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, "...").replace(/•/g, "-")
    .replace(/[^\x20-\x7E¡-ÿ]/g, "");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of clean(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) { line = next; continue; }
    if (line) lines.push(line);
    // Palavra maior que a coluna: quebra no meio.
    while (font.widthOfTextAtSize(word, size) > width) {
      let cut = word.length - 1;
      while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > width) cut -= 1;
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

const dateTime = (time: number) =>
  new Date(time).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export async function orderPdf(order: PanelOrder): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Pedido ${order.code} - ${STORE.name}`);
  doc.setAuthor(STORE.name);
  doc.setLanguage("pt-BR");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let logo: PDFImage | null = null;
  try {
    if (STORE.logo?.src.endsWith(".png")) logo = await doc.embedPng(await readFile(path.join(process.cwd(), "public", STORE.logo.src)));
  } catch { /* sem logo: usa o nome */ }

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const write = (text: string, x: number, at: number, { size = 10, font = regular, color = INK, right = false } = {}) => {
    const value = clean(text);
    page.drawText(value, { x: right ? x - font.widthOfTextAtSize(value, size) : x, y: at, size, font, color });
  };
  const rule = (at: number) => page.drawLine({ start: { x: MARGIN, y: at }, end: { x: RIGHT, y: at }, thickness: 0.75, color: LINE });

  function newPage() {
    page = doc.addPage([A4.width, A4.height]);
    pages.push(page);
    page.drawRectangle({ x: 0, y: A4.height - 8, width: A4.width, height: 8, color: ORANGE });
    y = A4.height - 46;
  }
  const need = (height: number, after?: () => void) => {
    if (y - height >= 64) return;
    newPage();
    write(`Pedido ${order.code} (continuação)`, MARGIN, y, { size: 11, font: bold });
    y -= 24;
    after?.();
  };

  // Cabeçalho
  newPage();
  if (logo) {
    const scale = Math.min(120 / logo.width, 52 / logo.height);
    page.drawImage(logo, { x: MARGIN, y: y - logo.height * scale + 12, width: logo.width * scale, height: logo.height * scale });
  } else {
    write(STORE.name, MARGIN, y - 8, { size: 20, font: bold });
  }
  write(`Pedido ${order.code}`, RIGHT, y - 8, { size: 20, font: bold, right: true });
  write(`Feito em ${dateTime(order.createdAt)}`, RIGHT, y - 24, { size: 9, color: MUTED, right: true });
  write(`Situação: ${statusLabel(order.status, order.mode)}`, RIGHT, y - 37, { size: 9, font: bold, color: ORANGE_TEXT, right: true });
  y -= 62;

  // Cliente e entrega, lado a lado
  const column = (RIGHT - MARGIN - 16) / 2;
  const a = order.address;
  const blocks: [string, string[]][] = [
    ["Cliente", [order.customer.name, order.customer.phone, order.customer.email].filter(Boolean)],
    order.mode === "entrega" && a
      ? ["Entrega", [streetLine(a), [a.district, a.city].filter(Boolean).join(", "), a.cep ? `CEP ${formatCep(a.cep)}` : "", a.reference ? `Referência: ${a.reference}` : "", order.eta ? `Prazo estimado: ${order.eta}` : ""].filter(Boolean)]
      : ["Retirada na loja", [STORE.address, STORE.city, "Combine o horário pelo WhatsApp da loja."].filter((text): text is string => Boolean(text))],
  ];
  const wrapped = blocks.map(([title, lines]) => [title, lines.flatMap((line) => wrap(line, regular, 10, column - 24))] as const);
  const height = 34 + Math.max(...wrapped.map(([, lines]) => lines.length)) * 14;
  wrapped.forEach(([title, lines], index) => {
    const x = MARGIN + index * (column + 16);
    page.drawRectangle({ x, y: y - height, width: column, height, color: PAPER });
    page.drawRectangle({ x, y: y - height, width: 3, height, color: ORANGE });
    write(title.toUpperCase(), x + 14, y - 18, { size: 8, font: bold, color: MUTED });
    lines.forEach((line, i) => write(line, x + 14, y - 34 - i * 14, { font: i === 0 ? bold : regular }));
  });
  y -= height + 26;

  // Produtos
  const col = { qty: MARGIN, name: MARGIN + 40, unit: RIGHT - 92, total: RIGHT };
  const tableHead = () => {
    write("QTD", col.qty, y, { size: 8, font: bold, color: MUTED });
    write("PRODUTO", col.name, y, { size: 8, font: bold, color: MUTED });
    write("À VISTA", col.unit, y, { size: 8, font: bold, color: MUTED, right: true });
    write("TOTAL", col.total, y, { size: 8, font: bold, color: MUTED, right: true });
    rule(y - 7);
    y -= 22;
  };
  tableHead();
  for (const item of order.items) {
    const lines = wrap(item.name, bold, 10, col.unit - 70 - col.name);
    need(lines.length * 13 + 22, tableHead);
    write(String(item.qty), col.qty, y, { font: bold });
    lines.forEach((line, index) => write(line, col.name, y - index * 13, { font: bold }));
    write(money(item.cashPrice), col.unit, y, { right: true });
    write(money(item.cashPrice * item.qty), col.total, y, { right: true });
    y -= lines.length * 13;
    write([item.sku && `Cód. ${item.sku}`, item.heavy && "produto pesado"].filter(Boolean).join(" · "), col.name, y, { size: 8, color: MUTED });
    rule(y - 8);
    y -= 24;
  }

  // Totais
  const totals = totalsOf(order.items, order.freight, order.discount);
  const rows: [string, string][] = [
    ["Produtos à vista", money(totals.cashItems)],
    ...(order.discount ? [["Desconto", `- ${money(order.discount)}`] as [string, string]] : []),
    ...(order.mode === "entrega" ? [["Frete", order.freight ? money(order.freight) : "Grátis"] as [string, string]] : []),
  ];
  need(rows.length * 16 + 96);
  for (const [label, value] of rows) {
    write(label, RIGHT - 110, y, { color: MUTED, right: true });
    write(value, RIGHT, y, { right: true });
    y -= 16;
  }
  y -= 8;
  page.drawRectangle({ x: RIGHT - 270, y: y - 44, width: 270, height: 54, color: INK });
  write("Total à vista no Pix", RIGHT - 256, y - 13, { size: 10, font: bold, color: rgb(1, 1, 1) });
  write(money(order.cashTotal), RIGHT - 14, y - 16, { size: 18, font: bold, color: rgb(1, 1, 1), right: true });
  write(`No cartão: ${installmentText(order.cardTotal)} (total ${money(order.cardTotal)})`, RIGHT - 14, y - 34, { size: 8, color: rgb(0.85, 0.87, 0.9), right: true });
  y -= 66;
  if (order.payment) {
    need(20);
    write(`Pago: ${money(order.payment.amount)} · ${paymentLabel[order.payment.method]}${order.closedAt ? ` · ${dateTime(order.closedAt)}` : ""}`, RIGHT, y, { size: 10, font: bold, color: ORANGE_TEXT, right: true });
    y -= 22;
  }

  if (order.pay && !order.payment) {
    const lines = wrap(planText(order.pay, order, order.mode), regular, 10, RIGHT - MARGIN);
    need(lines.length * 14 + 30);
    write("FORMA DE PAGAMENTO ESCOLHIDA", MARGIN, y, { size: 8, font: bold, color: MUTED });
    lines.forEach((line, index) => write(line, MARGIN, y - 15 - index * 14));
    y -= lines.length * 14 + 28;
  }

  if (order.note) {
    const lines = wrap(order.note, regular, 10, RIGHT - MARGIN);
    need(lines.length * 14 + 30);
    write("OBSERVAÇÃO DO CLIENTE", MARGIN, y, { size: 8, font: bold, color: MUTED });
    lines.forEach((line, index) => write(line, MARGIN, y - 15 - index * 14));
  }

  // Rodapé em todas as páginas
  pages.forEach((item, index) => {
    page = item;
    rule(48);
    write(`${STORE.name} · WhatsApp ${STORE.whatsappLabel} · Este documento não é nota fiscal. Valores sujeitos à confirmação de estoque.`, MARGIN, 34, { size: 8, color: MUTED });
    write(`${index + 1}/${pages.length}`, RIGHT, 34, { size: 8, color: MUTED, right: true });
  });
  return doc.save();
}

export function pdfResponse(order: Pick<PanelOrder, "code">, bytes: Uint8Array, download = false) {
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="pedido-${order.code}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
