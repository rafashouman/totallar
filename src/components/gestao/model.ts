/**
 * Módulos de gestão da Plataforma NexuSync: estoque e resultados.
 * Este arquivo não depende de navegador nem de servidor: os painéis (ferragem, lancheria, lojas) e o servidor usam as mesmas regras.
 */

export const GESTAO_TIME_ZONE = "America/Sao_Paulo";

// ---------- estoque ----------

/** Um item que pode ter estoque controlado. `key` é o identificador estável (SKU ou slug). */
export type StockProduct = { key: string; name: string; group: string };
export type StockLevel = { key: string; qty: number; min: number; updatedAt: number };
export type StockMove = { key: string; delta: number; reason: string; at: number };
export type StockSnapshot = { levels: StockLevel[]; moves: StockMove[] };
/** `insuficiente`: a saída deixaria o saldo negativo. */
export type StockResult = "ok" | "expirou" | "insuficiente" | "erro";

/** Onde o estoque mora: banco (painéis com login) ou navegador (demonstrações). */
export type StockAdapter = {
  /** `null` quando a sessão acabou. */
  load(): Promise<StockSnapshot | null>;
  move(key: string, delta: number, reason: string): Promise<StockResult>;
  setMin(key: string, min: number): Promise<StockResult>;
};

export const MAX_MOVE = 99_999;
export const MAX_MIN = 99_999;
export const REASON_MAX = 80;
export const MOVES_SHOWN = 40;

export const STOCK_REASONS = {
  entrada: ["Compra de fornecedor", "Produção do dia", "Devolução de cliente", "Ajuste de contagem"],
  saida: ["Venda no balcão", "Perda ou avaria", "Uso interno", "Ajuste de contagem"],
} as const;

export type StockState = "sem-controle" | "zerado" | "baixo" | "ok";

export function stockState(level: StockLevel | undefined): StockState {
  if (!level) return "sem-controle";
  if (level.qty <= 0) return "zerado";
  if (level.min > 0 && level.qty <= level.min) return "baixo";
  return "ok";
}

export const stockStateLabel: Record<StockState, string> = {
  "sem-controle": "Sem controle",
  zerado: "Zerado",
  baixo: "Abaixo do mínimo",
  ok: "Em dia",
};

/** Valida uma movimentação antes de gravar, no navegador e no servidor. */
export function validMove(key: unknown, delta: unknown, reason: unknown): { key: string; delta: number; reason: string } | null {
  if (typeof key !== "string" || !/^[\w.-]{1,80}$/.test(key)) return null;
  const amount = Number(delta);
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > MAX_MOVE) return null;
  const text = typeof reason === "string" ? reason.replace(/\s+/g, " ").trim().slice(0, REASON_MAX) : "";
  return { key, delta: amount, reason: text || (amount > 0 ? "Entrada" : "Saída") };
}

export function validMin(key: unknown, min: unknown): { key: string; min: number } | null {
  if (typeof key !== "string" || !/^[\w.-]{1,80}$/.test(key)) return null;
  const value = Number(min);
  if (!Number.isInteger(value) || value < 0 || value > MAX_MIN) return null;
  return { key, min: value };
}

// ---------- resultados ----------

/** Pedido reduzido ao que os resultados precisam. Valores em centavos. */
export type ResultOrder = {
  at: number;
  total: number;
  state: "concluido" | "aberto" | "cancelado";
  /** Entrega, retirada, mesa…: usado pelos Insights para comparar canais. */
  channel?: string;
  items: { key: string; name: string; qty: number; total: number }[];
};
