import "server-only";

import { MOVES_SHOWN, validMin, validMove, type StockResult, type StockSnapshot } from "@/components/gestao/model";
import { getDb } from "@/lib/mongodb";

/**
 * Estoque no MongoDB, compartilhado pelos painéis com login. Cada loja tem a própria coleção
 * (`<base>_estoque`, um documento por item) e o histórico (`<base>_estoque_mov`).
 * Quem chama confere a sessão antes: estas funções não fazem autenticação.
 */
type LevelDoc = { _id: string; qty: number; min: number; updatedAt: Date };
type MoveDoc = { key: string; delta: number; reason: string; at: Date };

const levels = async (base: string) => (await getDb()).collection<LevelDoc>(`${base}_estoque`);
const moves = async (base: string) => (await getDb()).collection<MoveDoc>(`${base}_estoque_mov`);

export async function readStock(base: string): Promise<StockSnapshot> {
  const [levelDocs, moveDocs] = await Promise.all([
    (await levels(base)).find({}).toArray(),
    (await moves(base)).find({}).sort({ at: -1 }).limit(MOVES_SHOWN).toArray(),
  ]);
  return {
    levels: levelDocs.map((doc) => ({ key: doc._id, qty: doc.qty, min: doc.min ?? 0, updatedAt: doc.updatedAt.getTime() })),
    moves: moveDocs.map((doc) => ({ key: doc.key, delta: doc.delta, reason: doc.reason, at: doc.at.getTime() })),
  };
}

/** Entrada cria o controle do item; saída nunca deixa o saldo negativo. `allowed` limita às chaves do catálogo. */
export async function moveStock(base: string, allowed: ReadonlySet<string>, key: unknown, delta: unknown, reason: unknown): Promise<StockResult> {
  const move = validMove(key, delta, reason);
  if (!move || !allowed.has(move.key)) return "erro";
  const at = new Date();
  const collection = await levels(base);
  if (move.delta > 0) {
    await collection.updateOne({ _id: move.key }, { $inc: { qty: move.delta }, $set: { updatedAt: at }, $setOnInsert: { min: 0 } }, { upsert: true });
  } else {
    const result = await collection.updateOne({ _id: move.key, qty: { $gte: -move.delta } }, { $inc: { qty: move.delta }, $set: { updatedAt: at } });
    if (!result.matchedCount) return "insuficiente";
  }
  await (await moves(base)).insertOne({ key: move.key, delta: move.delta, reason: move.reason, at });
  return "ok";
}

export async function setStockMin(base: string, allowed: ReadonlySet<string>, key: unknown, min: unknown): Promise<StockResult> {
  const valid = validMin(key, min);
  if (!valid || !allowed.has(valid.key)) return "erro";
  const result = await (await levels(base)).updateOne({ _id: valid.key }, { $set: { min: valid.min, updatedAt: new Date() } });
  return result.matchedCount ? "ok" : "erro";
}

/**
 * Baixa (sign = -1) ou devolução (sign = 1) dos itens de um pedido. Só mexe em itens que já têm controle de estoque;
 * se o saldo não bastar, zera em vez de ficar negativo. O pedido guarda `stockApplied` para nunca baixar duas vezes.
 */
export async function applyOrderToStock(base: string, items: readonly { key: string; qty: number }[], sign: 1 | -1, reason: string) {
  const collection = await levels(base);
  const at = new Date();
  const totals = new Map<string, number>();
  items.forEach((item) => { if (item.key && item.qty > 0) totals.set(item.key, (totals.get(item.key) ?? 0) + item.qty); });
  const tracked = new Set((await collection.find({ _id: { $in: [...totals.keys()] } }, { projection: { _id: 1 } }).toArray()).map((doc) => doc._id));
  const entries = [...totals].filter(([key]) => tracked.has(key));
  if (!entries.length) return;
  await collection.bulkWrite(entries.map(([key, qty]) => ({ updateOne: { filter: { _id: key }, update: { $inc: { qty: sign * qty }, $set: { updatedAt: at } } } })));
  if (sign < 0) await collection.updateMany({ _id: { $in: entries.map(([key]) => key) }, qty: { $lt: 0 } }, { $set: { qty: 0 } });
  await (await moves(base)).insertMany(entries.map(([key, qty]) => ({ key, delta: sign * qty, reason, at })));
}

/** Define o saldo e/ou o mínimo (cadastro e importação). Só registra movimento se o saldo mudou. */
export async function setStockLevel(base: string, key: string, qty: number | undefined, min: number | undefined, reason: string) {
  if (qty === undefined && min === undefined) return;
  const at = new Date();
  const before = await (await levels(base)).findOneAndUpdate(
    { _id: key },
    {
      $set: { ...(qty === undefined ? {} : { qty }), ...(min === undefined ? {} : { min }), updatedAt: at },
      $setOnInsert: { ...(qty === undefined ? { qty: 0 } : {}), ...(min === undefined ? { min: 0 } : {}) },
    },
    { upsert: true },
  );
  const delta = qty === undefined ? 0 : qty - (before?.qty ?? 0);
  if (delta) await (await moves(base)).insertOne({ key, delta, reason, at });
}

/** Leva todo o saldo de `from` para `to` (troca de chave do mesmo produto), registrando os movimentos. */
export async function transferStock(base: string, from: readonly string[], to: string, reason: string) {
  if (!from.length) return;
  const collection = await levels(base);
  const at = new Date();
  const docs = await collection.find({ _id: { $in: [...from] }, qty: { $gt: 0 } }).toArray();
  const taken: { key: string; qty: number }[] = [];
  for (const doc of docs) {
    // Só zera se o saldo não mudou no meio: senão a diferença se perderia.
    const result = await collection.updateOne({ _id: doc._id, qty: doc.qty }, { $set: { qty: 0, updatedAt: at } });
    if (result.modifiedCount) taken.push({ key: doc._id, qty: doc.qty });
  }
  const total = taken.reduce((sum, item) => sum + item.qty, 0);
  if (!total) return;
  await collection.updateOne({ _id: to }, { $inc: { qty: total }, $set: { updatedAt: at }, $setOnInsert: { min: 0 } }, { upsert: true });
  await (await moves(base)).insertMany([...taken.map((item) => ({ key: item.key, delta: -item.qty, reason, at })), { key: to, delta: total, reason, at }]);
}
