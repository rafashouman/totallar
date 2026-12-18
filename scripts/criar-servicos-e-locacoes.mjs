// Cria os serviços (ligando cada um aos produtos dele, pelo nome) e as ferramentas para locação que ainda não existem.
// O que já existe não é alterado: depois de criado, quem manda é o painel.
//
// Uso (sem --confirmar só mostra o que seria feito):
//   node --env-file=.env.local scripts/criar-servicos-e-locacoes.mjs [--confirmar]

import { MongoClient } from "mongodb";

const confirm = process.argv.includes("--confirmar");
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "ferragem_total";
if (!uri) {
  console.error("Defina MONGODB_URI (ou rode com --env-file=.env.local).");
  process.exit(1);
}

const CURTAIN = /^(kit )?var[aã]o\b(?=.*cortina)/i;
const SERVICES = [
  {
    _id: "instalacao-ou-substituicao-de-chuveiro",
    name: "Instalação ou substituição de chuveiro",
    price: 8000,
    icon: "shower",
    summary: "Instale ou substitua seu chuveiro elétrico com praticidade e segurança, através de nossos profissionais parceiros.",
    includes: ["Retirada do chuveiro antigo, quando necessário.", "Instalação do novo chuveiro.", "Conexão elétrica e hidráulica.", "Teste de funcionamento e verificação de vazamentos."],
    conditions: "O local deverá possuir ponto elétrico e hidráulico adequado ao modelo do chuveiro. Não estão inclusas alterações na fiação, troca de disjuntores, adequações hidráulicas ou fornecimento de materiais.",
    match: /^(chuveiro|ducha)\b(?!.*(higi[eê]nica|manual))/i,
  },
  {
    _id: "instalacao-de-suporte-de-tv",
    name: "Instalação de suporte de TV",
    price: 12000,
    icon: "tv",
    summary: "Aproveite melhor o espaço da sua casa com a instalação do suporte de sua TV, proporcionando conforto, organização e segurança.",
    includes: ["Marcação e nivelamento do suporte.", "Perfuração da parede.", "Fixação do suporte.", "Colocação da televisão no suporte.", "Verificação da estabilidade da instalação."],
    conditions: "A parede deverá ser adequada para suportar o peso do equipamento. O suporte deverá ser compatível com o modelo da televisão. Não estão inclusas instalações elétricas, passagem de cabos embutidos ou reforços estruturais.",
    match: /^suporte\b.*\b(tv|televis[aã]o|televisor)\b/i,
  },
  {
    _id: "instalacao-de-varao-de-cortina-1-janela",
    name: "Instalação de varão de cortina – 1 janela",
    price: 8000,
    icon: "curtain",
    summary: "Deixe seu ambiente mais bonito, confortável e aconchegante com a instalação de varão de cortina realizada por nossos profissionais parceiros.",
    includes: ["Marcação e nivelamento.", "Perfuração da parede.", "Fixação dos suportes.", "Montagem e instalação do varão."],
    conditions: "Serviço válido para uma janela, em condições convencionais de instalação e com superfície adequada para fixação.",
    match: CURTAIN,
  },
  {
    _id: "instalacao-de-varao-de-cortina-ate-3-janelas",
    name: "Instalação de varão de cortina – até 3 janelas",
    price: 12000,
    icon: "curtain",
    summary: "Economize instalando os varões de até três janelas em uma única visita. Mais praticidade e economia para deixar sua casa pronta!",
    highlight: "Economia de até R$ 120,00",
    includes: ["Marcação e nivelamento.", "Perfuração das paredes.", "Fixação dos suportes.", "Montagem e instalação de até três varões."],
    conditions: "As instalações deverão ser realizadas no mesmo imóvel e em uma única visita, em condições convencionais de instalação.",
    match: CURTAIN,
  },
];

const RENTALS = [
  {
    _id: "parafusadeira-a-bateria",
    name: "Parafusadeira a bateria",
    price: 3000,
    summary: "Praticidade e mobilidade para realizar montagens, instalações e pequenos reparos. Por funcionar a bateria, permite trabalhar em locais sem tomadas próximas.",
    uses: ["Montagem de móveis", "Instalação de acessórios", "Fixação e retirada de parafusos", "Trabalhos em locais de difícil acesso"],
  },
  {
    _id: "martelete-perfurador-800-w",
    name: "Martelete perfurador 800 W",
    price: 5000,
    summary: "Equipamento indicado para perfurações em superfícies mais resistentes, oferecendo maior capacidade de perfuração em concreto e alvenaria quando comparado às furadeiras convencionais.",
    uses: ["Perfuração de concreto", "Perfuração de paredes de alvenaria", "Instalação de suportes e estruturas", "Obras e reformas que exigem maior capacidade de perfuração"],
  },
];

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
try {
  await client.connect();
  const db = client.db(dbName);
  const services = db.collection("ferragem_servicos");
  const products = db.collection("ferragem_produtos");
  console.log(`Banco: ${dbName}${confirm ? "" : "  (simulação: nada será gravado)"}\n`);

  const last = await services.find({}).sort({ position: -1 }).limit(1).next();
  let position = (last?.position ?? -1) + 1;
  for (const { _id, match, ...fields } of SERVICES) {
    if (await services.findOne({ _id })) {
      // Já criado: não religa produtos que a loja possa ter desmarcado no painel.
      console.log(`= ${fields.name}: já existe, nada muda`);
      continue;
    }
    const targets = await products.find({ name: match }).project({ name: 1 }).toArray();
    console.log(`+ ${fields.name}: ${targets.length} produto(s)`);
    for (const product of targets) console.log(`    ${product.name}`);
    if (!confirm) continue;
    await services.insertOne({ _id, ...fields, active: true, position: position++, updatedAt: new Date() });
    if (targets.length) await products.updateMany({ _id: { $in: targets.map((product) => product._id) } }, { $addToSet: { services: _id }, $set: { updatedAt: new Date() } });
  }
  const rentals = db.collection("ferragem_locacoes");
  const lastRental = await rentals.find({}).sort({ position: -1 }).limit(1).next();
  let rentalPosition = (lastRental?.position ?? -1) + 1;
  for (const { _id, ...fields } of RENTALS) {
    const exists = await rentals.findOne({ _id });
    console.log(exists ? `= Locação ${fields.name}: já existe, nada muda` : `+ Locação ${fields.name}`);
    if (!exists && confirm) await rentals.insertOne({ _id, ...fields, active: true, position: rentalPosition++, updatedAt: new Date() });
  }
  console.log(confirm ? "\nPronto. A loja atualiza em até 60 s (cache)." : "\nRode de novo com --confirmar para gravar.");
} catch (error) {
  console.error("Falhou:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.close();
}
