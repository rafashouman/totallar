import "server-only";

import { MongoClient, type Db } from "mongodb";

type MongoGlobal = typeof globalThis & {
  __ferragemMongo?: Promise<Db>;
};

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
    db.collection("ferragem_pedidos").createIndex({ deleteAfter: 1 }, { expireAfterSeconds: 0 }),
    db.collection("ferragem_pedidos").createIndex({ createdAt: -1 }),
    db.collection("ferragem_pedidos").createIndex({ requestId: 1 }, { unique: true }),
  ]);

  return db;
}

export function getDb(): Promise<Db> {
  const globalState = globalThis as MongoGlobal;
  if (!globalState.__ferragemMongo) {
    globalState.__ferragemMongo = connect().catch((error) => {
      globalState.__ferragemMongo = undefined;
      throw error;
    });
  }
  return globalState.__ferragemMongo;
}
