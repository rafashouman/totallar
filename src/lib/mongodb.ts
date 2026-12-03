import "server-only";

import { MongoClient, type Db } from "mongodb";

type MongoGlobal = typeof globalThis & {
  __ferragemMongo?: Promise<Db>;
  __ferragemMongoFailedAt?: number;
};

const RETRY_MS = 3000;

async function connect(): Promise<Db> {
  const uri =
    process.env.MONGODB_URI ||
    (process.env.NODE_ENV === "development"
      ? "mongodb://127.0.0.1:27017"
      : undefined);

  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "ferragem_total");

  await Promise.all([
    // TTL: o Mongo apaga sozinho depois de `deleteAfter` / `expiresAt` (retenção LGPD).
    db.collection("ferragem_pedidos").createIndex({ deleteAfter: 1 }, { expireAfterSeconds: 0 }),
    db.collection("ferragem_pedidos").createIndex({ createdAt: -1 }),
    db.collection("ferragem_pedidos").createIndex({ requestId: 1 }, { unique: true }),
    db.collection("ferragem_pedidos").createIndex({ customerId: 1, createdAt: -1 }),
    db.collection("ferragem_pedidos").createIndex({ "share.token": 1 }, { sparse: true }),
    db.collection("ferragem_vendas").createIndex({ closedAt: -1 }),
    // Código (SKU) único: é a chave do estoque e da importação por CSV.
    db.collection("ferragem_produtos").createIndex({ sku: 1 }, { unique: true }),
    db.collection("ferragem_produtos").createIndex({ active: 1, position: 1 }),
    db.collection("ferragem_clientes").createIndex({ email: 1 }, { unique: true }),
    db.collection("ferragem_sessoes").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("ferragem_sessoes").createIndex({ customerId: 1 }),
    db.collection("ferragem_limites").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("ferragem_ceps").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);

  return db;
}

export function getDb(): Promise<Db> {
  const globalState = globalThis as MongoGlobal;
  // Banco fora do ar: não espera o tempo limite de novo a cada página nos próximos segundos.
  if (!globalState.__ferragemMongo && Date.now() - (globalState.__ferragemMongoFailedAt ?? 0) < RETRY_MS) {
    return Promise.reject(new Error("MongoDB is unavailable."));
  }
  if (!globalState.__ferragemMongo) {
    globalState.__ferragemMongo = connect().catch((error) => {
      globalState.__ferragemMongo = undefined;
      globalState.__ferragemMongoFailedAt = Date.now();
      throw error;
    });
  }
  return globalState.__ferragemMongo;
}
