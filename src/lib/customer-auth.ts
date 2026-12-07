import "server-only";

import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { ACCOUNT_HINT } from "@/components/ferragem/account-hint";
import { getDb } from "@/lib/mongodb";

/**
 * Conta do cliente da loja (base: login do Precifly). Senha com scrypt e sal próprio, sessão no banco
 * com só o resumo do token, e `authVersion` para derrubar sessões antigas quando a senha muda.
 */
const derive = promisify(scrypt);
const COOKIE = "totallar_cliente";
const SESSION_SECONDS = 60 * 60 * 24 * 30;
const RESET_MS = 30 * 60 * 1000;
const VERIFY_MS = 48 * 60 * 60 * 1000;

export type CustomerDoc = {
  _id: ObjectId;
  email: string;
  name: string;
  phone: string;
  address: { cep: string; street: string; number: string; district: string; city: string; reference: string };
  salt: string;
  passwordHash: string;
  authVersion: number;
  passwordReset?: { tokenHash: string; expiresAt: Date };
  /** E-mail ainda não confirmado. Sem este campo, o e-mail está confirmado (ou a conta é de antes da confirmação). */
  emailVerify?: { tokenHash: string; expiresAt: Date; sentAt: Date };
  emailVerifiedAt?: Date;
  consentAt: Date;
  createdAt: Date;
  updatedAt: Date;
};
type SessionDoc = { tokenHash: string; customerId: ObjectId; authVersion: number; expiresAt: Date };

export const customers = async () => (await getDb()).collection<CustomerDoc>("ferragem_clientes");
const sessions = async () => (await getDb()).collection<SessionDoc>("ferragem_sessoes");
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string) {
  const salt = randomBytes(24).toString("hex");
  return { salt, passwordHash: ((await derive(password, salt, 64)) as Buffer).toString("hex") };
}

/** Sem conta, calcula do mesmo jeito: o tempo de resposta não revela se o e-mail existe. */
export async function passwordMatches(password: string, customer: Pick<CustomerDoc, "salt" | "passwordHash"> | null) {
  const actual = (await derive(password, customer?.salt ?? "totallar-sem-conta", 64)) as Buffer;
  const expected = Buffer.from(customer?.passwordHash ?? "00".repeat(64), "hex");
  return timingSafeEqual(actual, expected.length === actual.length ? expected : Buffer.alloc(actual.length)) && Boolean(customer);
}

const cookieOptions = () => ({ sameSite: "lax" as const, secure: process.env.COOKIE_SECURE === "true", path: "/" });

/** Primeiro nome num cookie legível, só para o cabeçalho saber que há login sem tirar as páginas do cache. */
async function setHint(name: string) {
  (await cookies()).set(ACCOUNT_HINT, name.trim().split(/\s+/)[0].slice(0, 20) || "Conta", { ...cookieOptions(), maxAge: SESSION_SECONDS });
}

export async function openSession(customer: Pick<CustomerDoc, "_id" | "authVersion" | "name">) {
  const token = randomBytes(32).toString("hex");
  await (await sessions()).insertOne({
    tokenHash: digest(token), customerId: customer._id, authVersion: customer.authVersion, expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
  });
  (await cookies()).set(COOKIE, token, { ...cookieOptions(), httpOnly: true, maxAge: SESSION_SECONDS });
  await setHint(customer.name);
}

async function clearCookies() {
  const jar = await cookies();
  jar.set(COOKIE, "", { ...cookieOptions(), httpOnly: true, maxAge: 0 });
  jar.set(ACCOUNT_HINT, "", { ...cookieOptions(), maxAge: 0 });
}

export async function closeSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await (await sessions()).deleteOne({ tokenHash: digest(token) });
  await clearCookies();
}

/** Cliente logado ou `null`. */
export async function currentCustomer(): Promise<CustomerDoc | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await (await sessions()).findOne({ tokenHash: digest(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const customer = await (await customers()).findOne({ _id: session.customerId });
  return customer && customer.authVersion === session.authVersion ? customer : null;
}

/** Para ações do próprio cliente: sessão vencida apaga o nome do cabeçalho. */
export async function requireCustomer() {
  const customer = await currentCustomer();
  if (!customer) await clearCookies();
  return customer;
}

export async function refreshHint(name: string) {
  await setHint(name);
}

/** Troca a senha, derruba as outras sessões e invalida link de redefinição pendente. */
export async function replacePassword(filter: { _id: ObjectId; passwordHash: string }, password: string) {
  const credentials = await hashPassword(password);
  const customer = await (await customers()).findOneAndUpdate(
    filter,
    { $set: { ...credentials, updatedAt: new Date() }, $inc: { authVersion: 1 }, $unset: { passwordReset: "" } },
    { returnDocument: "after" },
  );
  if (customer) await (await sessions()).deleteMany({ customerId: customer._id });
  return customer;
}

export async function createResetToken(customer: CustomerDoc) {
  const token = randomBytes(32).toString("hex");
  await (await customers()).updateOne({ _id: customer._id }, { $set: { passwordReset: { tokenHash: digest(token), expiresAt: new Date(Date.now() + RESET_MS) } } });
  return token;
}

/** O token vale uma vez: é consumido junto com a gravação da senha nova. */
export async function consumeResetToken(token: string, password: string) {
  const credentials = await hashPassword(password);
  const customer = await (await customers()).findOneAndUpdate(
    { "passwordReset.tokenHash": digest(token), "passwordReset.expiresAt": { $gt: new Date() } },
    { $set: { ...credentials, updatedAt: new Date() }, $inc: { authVersion: 1 }, $unset: { passwordReset: "" } },
    { returnDocument: "after" },
  );
  if (customer) await (await sessions()).deleteMany({ customerId: customer._id });
  return customer;
}

/** Novo link de confirmação do e-mail. O anterior deixa de valer. */
export async function createVerifyToken(customer: Pick<CustomerDoc, "_id">) {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  await (await customers()).updateOne(
    { _id: customer._id, emailVerify: { $exists: true } },
    { $set: { emailVerify: { tokenHash: digest(token), expiresAt: new Date(now + VERIFY_MS), sentAt: new Date(now) } } },
  );
  return token;
}

/** Marca o e-mail como confirmado. O link vale uma vez. */
export async function consumeVerifyToken(token: string) {
  return (await customers()).findOneAndUpdate(
    { "emailVerify.tokenHash": digest(token), "emailVerify.expiresAt": { $gt: new Date() } },
    { $set: { emailVerifiedAt: new Date(), updatedAt: new Date() }, $unset: { emailVerify: "" } },
    { returnDocument: "after" },
  );
}

/** Exclui a conta. Os pedidos ficam com a loja, sem vínculo com a conta. */
export async function deleteAccount(customer: CustomerDoc) {
  const db = await getDb();
  await db.collection("ferragem_pedidos").updateMany({ customerId: customer._id }, { $unset: { customerId: "" } });
  await db.collection("ferragem_vendas").updateMany({ customerId: customer._id }, { $unset: { customerId: "" } });
  await (await sessions()).deleteMany({ customerId: customer._id });
  await (await customers()).deleteOne({ _id: customer._id });
  await clearCookies();
}
