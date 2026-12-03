import "server-only";

import { DEFAULT_DELIVERY, evaluate, findZone, parseSettings, validCep, cepDigits, type CepAddress, type DeliveryQuote, type DeliverySettings } from "@/components/ferragem/delivery";
import { getDb } from "@/lib/mongodb";

const CONFIG = "ferragem_config";
const CEPS = "ferragem_ceps";
const CEP_TTL_MS = 90 * 24 * 60 * 60 * 1000;

/** Área de entrega salva no painel. Sem cadastro ou sem banco, vale o padrão do código. */
export async function getDeliverySettings(): Promise<DeliverySettings> {
  try {
    const doc = await (await getDb()).collection<{ _id: string; value: unknown }>(CONFIG).findOne({ _id: "entrega" });
    return (doc && parseSettings(doc.value).settings) || DEFAULT_DELIVERY;
  } catch {
    return DEFAULT_DELIVERY;
  }
}

export async function saveDeliverySettings(value: DeliverySettings) {
  await (await getDb()).collection<{ _id: string; value: unknown; updatedAt: Date }>(CONFIG)
    .updateOne({ _id: "entrega" }, { $set: { value, updatedAt: new Date() } }, { upsert: true });
}

type CepDoc = { _id: string; address: CepAddress; expiresAt: Date };

/** Endereço do CEP no ViaCEP, com cache no banco. `null` = serviço fora do ar; "inexistente" = CEP não existe. */
export async function lookupCep(cep: string): Promise<CepAddress | "inexistente" | null> {
  try {
    const cached = await (await getDb()).collection<CepDoc>(CEPS).findOne({ _id: cep });
    if (cached) return cached.address;
  } catch { /* sem banco: consulta direto */ }
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const data = (await response.json()) as Record<string, unknown>;
    if (data.erro) return "inexistente";
    const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 120) : "");
    const address = { street: text(data.logradouro), district: text(data.bairro), city: text(data.localidade), uf: text(data.uf) };
    if (!address.city) return null;
    try {
      await (await getDb()).collection<CepDoc>(CEPS)
        .updateOne({ _id: cep }, { $set: { address, expiresAt: new Date(Date.now() + CEP_TTL_MS) } }, { upsert: true });
    } catch { /* cache é opcional */ }
    return address;
  } catch {
    return null;
  }
}

/**
 * Consulta completa. A decisão de entregar vem só das faixas cadastradas (o endereço do ViaCEP preenche o formulário):
 * coordenadas de APIs públicas de CEP erram a região no DF e por isso não são usadas.
 */
export async function quoteDelivery(rawCep: unknown): Promise<DeliveryQuote> {
  const cep = cepDigits(rawCep);
  if (!validCep(cep)) return { status: "invalido", cep };
  const [settings, found] = await Promise.all([getDeliverySettings(), lookupCep(cep)]);
  // CEP único liberado pela loja vale mesmo que o ViaCEP ainda não o conheça.
  const zone = findZone(settings, cep);
  const listed = zone?.rule === "sempre" && zone.from === zone.to;
  if (found === "inexistente" && !listed) return { status: "inexistente", cep };
  const address = found === "inexistente" ? null : found;
  const result = evaluate(settings, cep, Date.now());
  if (result.served) return { status: "ok", cep, address, zone: result.zone, km: result.km, eta: result.eta };
  return { status: "fora", cep, address, radiusKm: settings.radiusKm, byList: settings.mode === "lista", originLabel: settings.originLabel };
}
