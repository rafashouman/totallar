import "server-only";

import nodemailer from "nodemailer";
import { STORE } from "@/components/ferragem/catalog-data";

/** Envio de e-mail por SMTP (base: Precifly). Sem as variáveis SMTP_*, os recursos de e-mail ficam desligados. */
export function mailReady() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  return Boolean(SMTP_HOST && SMTP_USER && SMTP_PASSWORD && SMTP_FROM && !/[\r\n]/.test(SMTP_FROM));
}

function transport() {
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

/** Endereço público do site. Nunca usa o cabeçalho Host, que quem chama pode inventar. */
export function siteOrigin() {
  const value = process.env.APP_ORIGIN || (process.env.NODE_ENV === "production" ? `https://${STORE.domain}` : "http://localhost:3000");
  return new URL(value).origin;
}

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!);

/** Página "Sobre a Total Lar": atendimento, entregas, pagamento, trocas e garantia. Vai no pedido e na ativação do cadastro. */
const aboutUrl = () => `${siteOrigin()}/sobre`;
const aboutText = () => `\n\nConheça nossas condições de atendimento, entrega, pagamento, trocas e garantia:\n${aboutUrl()}`;
const aboutHtml = () => `<p style="margin-top:24px;padding-top:16px;border-top:1px solid #e3e6ea">Conheça nossas condições de atendimento, entrega, pagamento, trocas e garantia em <a href="${aboutUrl()}" style="color:#c2410c;font-weight:700">Sobre a ${escape(STORE.name)}</a>.</p>`;

const page = (title: string, body: string) =>
  `<div style="font-family:Arial,sans-serif;color:#141b24;max-width:560px;margin:auto;padding:28px"><p style="font-weight:700;color:#c2410c;margin:0">${escape(STORE.name)}</p><h1 style="font-size:24px;margin:8px 0 16px">${escape(title)}</h1>${body}</div>`;

export async function sendPasswordEmail(email: string, name: string, token: string) {
  // O token vai depois do #: não aparece nos registros de acesso do servidor.
  const url = `${siteOrigin()}/redefinir-senha#token=${token}`;
  const title = "Crie uma nova senha";
  await transport().sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: `${title} | ${STORE.name}`,
    text: `Olá, ${name}!\n\nRecebemos um pedido para trocar a senha da sua conta na ${STORE.name}.\n\nAbra este link para criar a nova senha (vale 30 minutos e só uma vez):\n${url}\n\nSe não foi você, ignore este e-mail. Sua senha continua a mesma.`,
    html: page(title, `<p>Olá, ${escape(name)}! Recebemos um pedido para trocar a senha da sua conta.</p><p style="margin:24px 0"><a href="${url}" style="background:#f26a0f;color:#1c0c00;font-weight:700;padding:14px 22px;border-radius:6px;text-decoration:none;display:inline-block">Criar nova senha</a></p><p>O link vale 30 minutos e só uma vez. Se não foi você, ignore: sua senha continua a mesma.</p>`),
  });
}

export async function sendVerifyEmail(email: string, name: string, token: string) {
  const url = `${siteOrigin()}/confirmar-email#token=${token}`;
  const title = "Confirme seu e-mail";
  await transport().sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: `${title} | ${STORE.name}`,
    text: `Olá, ${name}! Boas-vindas à ${STORE.name}.\n\nFalta só confirmar o e-mail da sua conta para enviar pedidos.\n\nAbra este link (vale 48 horas):\n${url}\n\nSe você não criou esta conta, ignore este e-mail.${aboutText()}`,
    html: page(title, `<p>Olá, ${escape(name)}! Boas-vindas à ${escape(STORE.name)}. Falta só confirmar o e-mail da sua conta para enviar pedidos.</p><p style="margin:24px 0"><a href="${url}" style="background:#f26a0f;color:#1c0c00;font-weight:700;padding:14px 22px;border-radius:6px;text-decoration:none;display:inline-block">Confirmar e-mail</a></p><p>O link vale 48 horas. Se você não criou esta conta, ignore este e-mail.</p>${aboutHtml()}`),
  });
}

export async function sendOrderEmail(order: { email: string; name: string; code: string; pdf: Uint8Array }) {
  const title = `Pedido ${order.code}`;
  await transport().sendMail({
    from: process.env.SMTP_FROM,
    to: order.email,
    subject: `${title} | ${STORE.name}`,
    text: `Olá, ${order.name}!\n\nSegue em anexo o seu pedido ${order.code} na ${STORE.name}.\n\nDúvidas? Fale com a loja no WhatsApp ${STORE.whatsappLabel}.${aboutText()}`,
    html: page(title, `<p>Olá, ${escape(order.name)}! Segue em anexo o seu pedido <b>${escape(order.code)}</b>.</p><p>Dúvidas? Fale com a loja no WhatsApp ${escape(STORE.whatsappLabel)}.</p>${aboutHtml()}`),
    attachments: [{ filename: `pedido-${order.code}.pdf`, content: Buffer.from(order.pdf), contentType: "application/pdf" }],
  });
}
