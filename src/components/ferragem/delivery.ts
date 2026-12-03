/**
 * Regras de entrega por CEP, valendo no navegador e no servidor.
 *
 * Uma região é uma faixa de CEP com um ponto no mapa. A distância é em linha reta entre a loja e esse ponto.
 * - rule "raio": entrega se a distância couber no raio da loja;
 * - rule "sempre" / "nunca": decisão da loja, vale mais que a distância.
 * Com `mode: "lista"`, só as regiões "sempre" recebem entrega (use quando os CEPs definitivos estiverem cadastrados).
 * CEP fora de todas as faixas não recebe entrega. Se duas faixas cobrem o CEP, vale a mais estreita.
 */

export type ZoneRule = "raio" | "sempre" | "nunca";
export type Zone = {
  name: string;
  /** Primeiro e último CEP da faixa, só números. */
  from: string;
  to: string;
  lat: number | null;
  lng: number | null;
  rule: ZoneRule;
  /** Prazo próprio da região, em dias úteis. Sem ele, vale o prazo por distância. */
  minDays?: number;
  maxDays?: number;
};
export type Tier = { upToKm: number; minDays: number; maxDays: number };
export type DeliverySettings = {
  originCep: string;
  originLabel: string;
  originLat: number;
  originLng: number;
  radiusKm: number;
  mode: "raio" | "lista";
  tiers: Tier[];
  /** Pedido depois desta hora conta a partir do próximo dia de entrega. */
  cutoffHour: number;
  /** Dias da semana com entrega: 0 = domingo … 6 = sábado. */
  workDays: number[];
  zones: Zone[];
};

export const MAX_ZONES = 400;

const z = (name: string, from: string, to: string, lat: number, lng: number): Zone => ({ name, from, to, lat, lng, rule: "raio" });

/**
 * Ponto de partida: 15 km em volta do CEP 72583-200 (Santa Maria, DF). Coordenadas do OpenStreetMap, aproximadas.
 * Prazos são provisórios até a loja confirmar; tudo se edita no painel, em Entregas.
 */
export const DEFAULT_DELIVERY: DeliverySettings = {
  originCep: "72583200",
  originLabel: "Santa Maria, DF",
  originLat: -16.0377,
  originLng: -48.0197,
  radiusKm: 15,
  mode: "raio",
  tiers: [
    { upToKm: 5, minDays: 1, maxDays: 2 },
    { upToKm: 10, minDays: 1, maxDays: 3 },
    { upToKm: 15, minDays: 2, maxDays: 4 },
  ],
  cutoffHour: 14,
  workDays: [1, 2, 3, 4, 5, 6],
  zones: [
    z("Santa Maria", "72500000", "72599999", -16.0171, -48.0131),
    z("Gama", "72400000", "72499999", -16.0171, -48.0653),
    z("Recanto das Emas", "72600000", "72669999", -15.9025, -48.0608),
    z("Samambaia", "72300000", "72349999", -15.877, -48.0881),
    z("Ceilândia", "72200000", "72299999", -15.8173, -48.1046),
    z("Taguatinga e Vicente Pires", "72000000", "72199999", -15.8335, -48.0566),
    z("Águas Claras, Areal e Arniqueira", "71900000", "71999999", -15.842, -48.0281),
    z("Riacho Fundo I", "71800000", "71859999", -15.8833, -48.0175),
    z("Riacho Fundo II", "71860000", "71899999", -15.9071, -48.0488),
    z("Park Way", "71730000", "71759999", -15.9027, -47.9633),
    z("Núcleo Bandeirante e Candangolândia", "71700000", "71729999", -15.8712, -47.968),
    z("São Sebastião", "71690000", "71699999", -15.9034, -47.7718),
    z("Lago Sul e Jardim Botânico", "71600000", "71689999", -15.8392, -47.8755),
    z("Guará e SIA", "71000000", "71299999", -15.8236, -47.9768),
    z("Plano Piloto e Cruzeiro", "70000000", "70999999", -15.7908, -47.9),
    z("Novo Gama", "72860000", "72860999", -16.055, -48.0359),
    z("Novo Gama: Lago Azul e região", "72861000", "72869999", -16.0928, -48.0737),
    z("Valparaíso de Goiás", "72870000", "72879999", -16.0686, -47.9765),
    z("Cidade Ocidental", "72880000", "72894999", -16.1001, -47.9445),
    z("Cidade Ocidental: Jardim ABC e Alphaville", "72895000", "72899999", -16.03, -47.82),
    z("Luziânia: Jardim Ingá", "72850000", "72859999", -16.1368, -47.9567),
    z("Luziânia", "72800000", "72849999", -16.2535, -47.95),
  ],
};

export const cepDigits = (value: unknown) => (typeof value === "string" ? value.replace(/\D/g, "").slice(0, 8) : "");
export const validCep = (value: unknown) => /^\d{8}$/.test(cepDigits(value)) && cepDigits(value) !== "00000000";
export function formatCep(value: string) {
  const digits = cepDigits(value);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

/** Distância em linha reta, em km. */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function findZone(settings: DeliverySettings, cep: string): Zone | null {
  let best: Zone | null = null;
  for (const zone of settings.zones) {
    if (cep < zone.from || cep > zone.to) continue;
    if (!best || Number(zone.to) - Number(zone.from) < Number(best.to) - Number(best.from)) best = zone;
  }
  return best;
}

export function zoneKm(settings: DeliverySettings, zone: Zone) {
  if (zone.lat === null || zone.lng === null) return null;
  return Math.round(distanceKm(settings.originLat, settings.originLng, zone.lat, zone.lng) * 10) / 10;
}

/** A região recebe entrega hoje, com as regras atuais? */
export function zoneServed(settings: DeliverySettings, zone: Zone) {
  if (zone.rule === "nunca") return false;
  if (zone.rule === "sempre") return true;
  if (settings.mode === "lista") return false;
  const km = zoneKm(settings, zone);
  return km !== null && km <= settings.radiusKm;
}

export type Eta = { minDays: number; maxDays: number; from: string; to: string; label: string };

const TIME_ZONE = "America/Sao_Paulo";
const DAY_MS = 86_400_000;

function storeNow(now: number) {
  const part = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(now)).map((p) => [p.type, p.value]),
  );
  return { day: Date.UTC(Number(part.year), Number(part.month) - 1, Number(part.day)), hour: Number(part.hour) };
}

const shortDay = (time: number) =>
  new Date(time).toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");

/** Janela de chegada em dias de entrega da loja. Feriados não são descontados: o prazo é estimado. */
export function estimate(settings: DeliverySettings, minDays: number, maxDays: number, now: number): Eta {
  const works = (time: number) => settings.workDays.includes(new Date(time).getUTCDay());
  const { day, hour } = storeNow(now);
  // Dia em que a contagem começa: hoje, se ainda dá tempo e há entrega hoje.
  let start = day;
  if (hour >= settings.cutoffHour || !works(start)) {
    do start += DAY_MS; while (!works(start));
  }
  const add = (count: number) => {
    let time = start;
    for (let left = count; left > 0; ) {
      time += DAY_MS;
      if (works(time)) left -= 1;
    }
    return time;
  };
  const from = add(minDays);
  const to = add(maxDays);
  const label = from === to
    ? (from === day ? "hoje" : shortDay(from))
    : `entre ${shortDay(from)} e ${shortDay(to)}`;
  return { minDays, maxDays, from: new Date(from).toISOString().slice(0, 10), to: new Date(to).toISOString().slice(0, 10), label };
}

export type Evaluation =
  | { served: true; zone: string; km: number | null; eta: Eta }
  | { served: false; zone: string | null; km: number | null };

/** Decide se a loja entrega no CEP e em quanto tempo. */
export function evaluate(settings: DeliverySettings, cep: string, now: number): Evaluation {
  const zone = findZone(settings, cep);
  if (!zone) return { served: false, zone: null, km: null };
  const km = zoneKm(settings, zone);
  if (!zoneServed(settings, zone)) return { served: false, zone: zone.name, km };
  const tiers = [...settings.tiers].sort((a, b) => a.upToKm - b.upToKm);
  const tier = (km === null ? undefined : tiers.find((item) => km <= item.upToKm)) ?? tiers[tiers.length - 1];
  const minDays = zone.minDays ?? tier.minDays;
  const maxDays = Math.max(minDays, zone.maxDays ?? tier.maxDays);
  return { served: true, zone: zone.name, km, eta: estimate(settings, minDays, maxDays, now) };
}

/** Resposta da consulta de CEP para a página do produto, o cadastro e o carrinho. */
export type CepAddress = { street: string; district: string; city: string; uf: string };
export type DeliveryQuote =
  | { status: "ok"; cep: string; address: CepAddress | null; zone: string; km: number | null; eta: Eta }
  | { status: "fora"; cep: string; address: CepAddress | null; radiusKm: number; byList: boolean; originLabel: string }
  | { status: "inexistente" | "invalido" | "limite" | "erro"; cep: string };

// ---------- painel ----------

const num = (value: unknown, min: number, max: number) => {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const int = (value: unknown, min: number, max: number) => {
  const n = num(value, min, max);
  return n !== null && Number.isInteger(n) ? n : null;
};
const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function parseZone(raw: unknown): { zone: Zone | null; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const name = line(r.name, 60);
  const from = cepDigits(r.from);
  const to = cepDigits(r.to) || from;
  if (!name) return { zone: null, error: "Informe o nome da região." };
  if (!/^\d{8}$/.test(from) || !/^\d{8}$/.test(to) || from > to) return { zone: null, error: `${name}: confira o CEP inicial e o final.` };
  const rule: ZoneRule = r.rule === "sempre" || r.rule === "nunca" ? r.rule : "raio";
  const lat = num(r.lat, -90, 90);
  const lng = num(r.lng, -180, 180);
  const hasPoint = lat !== null && lng !== null;
  if (rule === "raio" && !hasPoint) return { zone: null, error: `${name}: para usar o raio, informe latitude e longitude (ou escolha "Sempre entrega").` };
  const minDays = int(r.minDays, 0, 60);
  const maxDays = int(r.maxDays, 0, 60);
  if (minDays !== null && maxDays !== null && maxDays < minDays) return { zone: null, error: `${name}: o prazo máximo é menor que o mínimo.` };
  return {
    zone: { name, from, to, lat: hasPoint ? lat : null, lng: hasPoint ? lng : null, rule, ...(minDays !== null ? { minDays } : {}), ...(maxDays !== null ? { maxDays } : {}) },
    error: "",
  };
}

export function parseSettings(raw: unknown): { settings: DeliverySettings | null; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const fail = (error: string) => ({ settings: null, error });
  const originCep = cepDigits(r.originCep);
  const originLat = num(r.originLat, -90, 90);
  const originLng = num(r.originLng, -180, 180);
  const radiusKm = num(r.radiusKm, 0.5, 500);
  const cutoffHour = int(r.cutoffHour, 0, 24);
  if (!/^\d{8}$/.test(originCep)) return fail("CEP da loja inválido.");
  if (originLat === null || originLng === null) return fail("Latitude ou longitude da loja inválida.");
  if (radiusKm === null) return fail("Raio inválido.");
  if (cutoffHour === null) return fail("Hora de corte inválida.");
  const workDays = [...new Set(Array.isArray(r.workDays) ? r.workDays.map(Number) : [])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (!workDays.length) return fail("Escolha pelo menos um dia de entrega.");
  const tiers: Tier[] = [];
  for (const item of Array.isArray(r.tiers) ? r.tiers.slice(0, 10) : []) {
    const t = (item ?? {}) as Record<string, unknown>;
    const upToKm = num(t.upToKm, 0.1, 500);
    const minDays = int(t.minDays, 0, 60);
    const maxDays = int(t.maxDays, 0, 60);
    if (upToKm === null || minDays === null || maxDays === null || maxDays < minDays) return fail("Confira os prazos por distância.");
    tiers.push({ upToKm, minDays, maxDays });
  }
  if (!tiers.length) return fail("Cadastre pelo menos um prazo por distância.");
  if (!Array.isArray(r.zones) || r.zones.length > MAX_ZONES) return fail(`Cadastre no máximo ${MAX_ZONES} regiões.`);
  const zones: Zone[] = [];
  for (const item of r.zones) {
    const { zone, error } = parseZone(item);
    if (!zone) return fail(error);
    zones.push(zone);
  }
  return {
    settings: {
      originCep, originLabel: line(r.originLabel, 60) || formatCep(originCep), originLat, originLng, radiusKm,
      mode: r.mode === "lista" ? "lista" : "raio", tiers: tiers.sort((a, b) => a.upToKm - b.upToKm), cutoffHour, workDays, zones,
    },
    error: "",
  };
}
