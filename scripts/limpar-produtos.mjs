// Apaga todos os produtos do catálogo e as fotos enviadas pelo painel.
// Pedidos e vendas não mudam: cada um guarda a própria cópia do nome e do preço.
//
// Uso (sem --confirmar só mostra o que seria apagado):
//   Local:   node --env-file=.env.local scripts/limpar-produtos.mjs [--confirmar] [--com-estoque]
//   Online:  $env:MONGODB_URI="mongodb+srv://..."; $env:MONGODB_DB="totallar"; node scripts/limpar-produtos.mjs [--confirmar]
//
// --com-estoque  também zera o estoque e o histórico de movimentações (são chaveados pelo código do produto).

import { MongoClient } from "mongodb";

const args = new Set(process.argv.slice(2));
const confirm = args.has("--confirmar");
const withStock = args.has("--com-estoque");

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "ferragem_total";
if (!uri) {
  console.error("Defina MONGODB_URI (ou rode com --env-file=.env.local).");
  process.exit(1);
}

const collections = ["ferragem_produtos", "ferragem_fotos", ...(withStock ? ["ferragem_estoque", "ferragem_estoque_mov"] : [])];
const host = uri.replace(/\/\/[^@]*@/, "//***@").replace(/\?.*$/, "");

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
try {
  await client.connect();
  const db = client.db(dbName);
  console.log(`Banco: ${host} · ${dbName}${confirm ? "" : "  (simulação: nada será apagado)"}\n`);

  for (const name of collections) {
    const coll = db.collection(name);
    const count = await coll.countDocuments();
    if (!confirm) {
      console.log(`  ${name}: ${count} documento(s) seriam apagados`);
      continue;
    }
    const { deletedCount } = await coll.deleteMany({});
    console.log(`  ${name}: ${deletedCount} documento(s) apagados`);
  }

  console.log(confirm ? "\nPronto. A loja atualiza em até 60 s (cache)." : "\nRode de novo com --confirmar para apagar.");
} catch (error) {
  console.error("Falhou:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.close();
}
