"use server";

import { ObjectId } from "mongodb";
import { ACCOUNT_LIMITS, type Account } from "@/components/ferragem/account-hint";
import { EMAIL, type CustomerOrder } from "@/components/ferragem/order-model";
import {
  closeSession, consumeResetToken, consumeVerifyToken, createResetToken, createVerifyToken, currentCustomer, customers, deleteAccount, hashPassword, openSession, passwordMatches, refreshHint, replacePassword,
  requireCustomer, type CustomerDoc,
} from "@/lib/customer-auth";
import { clientIp, overLimit } from "@/lib/limits";
import { mailReady, sendPasswordEmail, sendVerifyEmail } from "@/lib/mail";
import { listCustomerOrders } from "@/lib/orders";

export type AccountErrors = Partial<Record<"name" | "email" | "phone" | "password" | "consent" | "current" | "cep", string>>;
export type AccountResult = { ok: true } | { ok: false; errors?: AccountErrors; message?: string };

const QUARTER = 15 * 60 * 1000;
const DOWN: AccountResult = { ok: false, message: "Não conseguimos concluir agora. Tente de novo em instantes." };

const text = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

function profile(raw: unknown) {
  const r = (raw ?? {}) as Record<string, unknown>;
  const a = (r.address ?? {}) as Record<string, unknown>;
  const errors: AccountErrors = {};
  const name = text(r.name, ACCOUNT_LIMITS.name);
  const phone = text(r.phone, ACCOUNT_LIMITS.phone);
  const digits = phone.replace(/\D/g, "");
  if (name.length < 2) errors.name = "Informe seu nome.";
  if (digits.length < 10 || digits.length > 13) errors.phone = "Informe o WhatsApp com DDD, como (61) 99999-0000.";
  const address = {
    cep: text(a.cep, 9).replace(/\D/g, "").slice(0, 8), street: text(a.street, 120), number: text(a.number, 12),
    district: text(a.district, 120), city: text(a.city, 120), reference: text(a.reference, 120),
  };
  return { name, phone, address, errors };
}

/** Gera o link e envia sem esperar: a resposta ao cliente não depende do servidor de e-mail. */
function sendVerification(customer: Pick<CustomerDoc, "_id" | "email" | "name">) {
  void createVerifyToken(customer)
    .then((token) => sendVerifyEmail(customer.email, customer.name, token))
    .catch((error) => console.error("Verify e-mail failed.", error instanceof Error ? error.name : ""));
}

const emailOf = (value: unknown) => {
  const email = text(value, ACCOUNT_LIMITS.email).toLowerCase();
  return EMAIL.test(email) ? email : null;
};
const passwordError = (value: unknown) =>
  typeof value !== "string" || value.length < ACCOUNT_LIMITS.passwordMin || value.length > ACCOUNT_LIMITS.passwordMax || !value.trim()
    ? `A senha precisa de ${ACCOUNT_LIMITS.passwordMin} a ${ACCOUNT_LIMITS.passwordMax} caracteres.`
    : "";

export async function cadastrarCliente(input: { name: string; email: string; phone: string; password: string; consent: boolean; address: unknown; website: string }): Promise<AccountResult> {
  if (!input || typeof input !== "object" || input.website) return DOWN; // campo oculto: robôs preenchem
  const { name, phone, address, errors } = profile(input);
  const email = emailOf(input.email);
  if (!email) errors.email = "Informe um e-mail válido.";
  if (address.cep.length !== 8) errors.cep = "Informe o CEP, com 8 números.";
  const weak = passwordError(input.password);
  if (weak) errors.password = weak;
  if (input.consent !== true) errors.consent = "Para criar a conta, é preciso aceitar a política de privacidade.";
  if (Object.keys(errors).length || !email) return { ok: false, errors };
  try {
    if (await overLimit(`cadastro:${await clientIp()}`, 10, 60 * 60 * 1000)) return { ok: false, message: "Muitos cadastros seguidos. Aguarde um pouco e tente de novo." };
    const now = new Date();
    // Sem e-mail configurado não há como confirmar: a conta nasce liberada para não travar o cliente.
    const verify = mailReady();
    const customer: CustomerDoc = {
      _id: new ObjectId(), email, name, phone, address, ...(await hashPassword(input.password)), authVersion: 0, consentAt: now, createdAt: now, updatedAt: now,
      ...(verify ? { emailVerify: { tokenHash: "", expiresAt: now, sentAt: now } } : {}),
    };
    try {
      await (await customers()).insertOne(customer);
    } catch (error) {
      if ((error as { code?: unknown }).code === 11000) return { ok: false, errors: { email: "Já existe uma conta com este e-mail. Entre ou recupere a senha." } };
      throw error;
    }
    await openSession(customer);
    if (verify) sendVerification(customer);
    return { ok: true };
  } catch (error) {
    console.error("Customer sign-up failed.", error instanceof Error ? error.name : "");
    return DOWN;
  }
}

export async function entrarCliente(rawEmail: string, password: string): Promise<AccountResult> {
  const email = emailOf(rawEmail);
  const wrong: AccountResult = { ok: false, message: "E-mail ou senha incorretos." };
  if (!email || typeof password !== "string" || !password || password.length > ACCOUNT_LIMITS.passwordMax) return wrong;
  try {
    const ip = await clientIp();
    if ((await overLimit(`login:${email}`, 10, QUARTER)) || (await overLimit(`login-ip:${ip}`, 60, QUARTER))) {
      return { ok: false, message: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };
    }
    const customer = await (await customers()).findOne({ email });
    if (!(await passwordMatches(password, customer)) || !customer) return wrong;
    await openSession(customer);
    return { ok: true };
  } catch (error) {
    console.error("Customer sign-in failed.", error instanceof Error ? error.name : "");
    return DOWN;
  }
}

export async function sairCliente() {
  await closeSession();
}

const toAccount = (customer: CustomerDoc): Account => ({
  name: customer.name, email: customer.email, phone: customer.phone,
  address: { ...{ cep: "", street: "", number: "", district: "", city: "", reference: "" }, ...customer.address },
  ...(customer.emailVerify ? { emailPending: true } : {}),
});

/** Reenvia o link de confirmação para o e-mail da conta. */
export async function reenviarConfirmacao(): Promise<AccountResult> {
  try {
    const customer = await requireCustomer();
    if (!customer) return { ok: false, message: "Sua sessão terminou. Entre de novo." };
    if (!customer.emailVerify) return { ok: true };
    if (!mailReady()) return { ok: false, message: "O envio de e-mail está fora do ar. Fale com a loja pelo WhatsApp." };
    if (await overLimit(`confirmar:${customer._id.toHexString()}`, 3, QUARTER)) {
      return { ok: false, message: "Já enviamos alguns links agora há pouco. Confira a caixa de spam ou tente daqui a 15 minutos." };
    }
    sendVerification(customer);
    return { ok: true };
  } catch {
    return DOWN;
  }
}

/** Confirma o e-mail pelo link recebido. */
export async function confirmarEmail(token: string): Promise<AccountResult> {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return { ok: false, message: "Link inválido. Peça outro em Minha conta." };
  try {
    if (await overLimit(`confirmar-ip:${await clientIp()}`, 30, QUARTER)) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
    const customer = await consumeVerifyToken(token);
    return customer ? { ok: true } : { ok: false, message: "Este link venceu ou já foi usado. Entre na sua conta e peça outro." };
  } catch {
    return DOWN;
  }
}

/** Dados de quem está logado, para preencher o carrinho. `null` sem sessão. */
export async function minhaConta(): Promise<Account | null> {
  try {
    const customer = await currentCustomer();
    return customer && toAccount(customer);
  } catch {
    return null;
  }
}

/** Conta e pedidos para a área do cliente. `null` sem sessão; lança erro se o banco não responder. */
export async function carregarConta(): Promise<{ account: Account; orders: CustomerOrder[] } | null> {
  const customer = await requireCustomer();
  return customer && { account: toAccount(customer), orders: await listCustomerOrders(customer._id) };
}

export async function salvarConta(input: unknown): Promise<AccountResult> {
  try {
    const customer = await requireCustomer();
    if (!customer) return { ok: false, message: "Sua sessão terminou. Entre de novo." };
    const { name, phone, address, errors } = profile(input);
    if (Object.keys(errors).length) return { ok: false, errors };
    await (await customers()).updateOne({ _id: customer._id }, { $set: { name, phone, address, updatedAt: new Date() } });
    await refreshHint(name);
    return { ok: true };
  } catch {
    return DOWN;
  }
}

export async function trocarSenha(current: string, next: string): Promise<AccountResult> {
  try {
    const customer = await requireCustomer();
    if (!customer) return { ok: false, message: "Sua sessão terminou. Entre de novo." };
    const weak = passwordError(next);
    if (weak) return { ok: false, errors: { password: weak } };
    if (await overLimit(`senha:${customer._id}`, 10, QUARTER)) return { ok: false, message: "Muitas tentativas. Aguarde 15 minutos." };
    if (typeof current !== "string" || current.length > ACCOUNT_LIMITS.passwordMax || !(await passwordMatches(current, customer))) return { ok: false, errors: { current: "A senha atual está incorreta." } };
    const updated = await replacePassword({ _id: customer._id, passwordHash: customer.passwordHash }, next);
    if (!updated) return { ok: false, message: "A senha já foi alterada em outro aparelho. Entre de novo." };
    await openSession(updated);
    return { ok: true };
  } catch {
    return DOWN;
  }
}

/** Sempre a mesma resposta, exista ou não a conta. Sem e-mail configurado, avisa que a recuperação é pela loja. */
export async function pedirNovaSenha(rawEmail: string): Promise<AccountResult> {
  if (!mailReady()) return { ok: false, message: "sem-email" };
  const email = emailOf(rawEmail);
  if (!email) return { ok: false, errors: { email: "Informe um e-mail válido." } };
  try {
    if ((await overLimit(`recuperar:${email}`, 3, QUARTER)) || (await overLimit(`recuperar-ip:${await clientIp()}`, 20, QUARTER))) {
      return { ok: false, message: "Muitas solicitações. Aguarde 15 minutos." };
    }
    const customer = await (await customers()).findOne({ email });
    if (customer) {
      const token = await createResetToken(customer);
      // Sem esperar o envio: o tempo de resposta não revela se a conta existe.
      void sendPasswordEmail(customer.email, customer.name, token).catch((error) => console.error("Password e-mail failed.", error instanceof Error ? error.name : ""));
    }
    return { ok: true };
  } catch {
    return DOWN;
  }
}

export async function definirNovaSenha(token: string, password: string): Promise<AccountResult> {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return { ok: false, message: "Link inválido ou vencido. Peça um novo." };
  const weak = passwordError(password);
  if (weak) return { ok: false, errors: { password: weak } };
  try {
    if (await overLimit(`redefinir:${await clientIp()}`, 20, QUARTER)) return { ok: false, message: "Muitas tentativas. Aguarde 15 minutos." };
    const customer = await consumeResetToken(token, password);
    if (!customer) return { ok: false, message: "Link inválido, vencido ou já usado. Peça um novo." };
    await openSession(customer);
    return { ok: true };
  } catch {
    return DOWN;
  }
}

export async function excluirConta(password: string): Promise<AccountResult> {
  try {
    const customer = await requireCustomer();
    if (!customer) return { ok: false, message: "Sua sessão terminou. Entre de novo." };
    if (await overLimit(`senha:${customer._id}`, 10, QUARTER)) return { ok: false, message: "Muitas tentativas. Aguarde 15 minutos." };
    if (typeof password !== "string" || password.length > ACCOUNT_LIMITS.passwordMax || !(await passwordMatches(password, customer))) return { ok: false, errors: { current: "A senha está incorreta." } };
    await deleteAccount(customer);
    return { ok: true };
  } catch {
    return DOWN;
  }
}
