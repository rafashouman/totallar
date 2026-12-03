/** Pequenos utilitários do painel da loja. */
import { GESTAO_TIME_ZONE } from "@/components/gestao/model";
import { toCsv } from "./product-csv";

export const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const whenOf = (time: number) =>
  new Date(time).toLocaleString("pt-BR", { timeZone: GESTAO_TIME_ZONE, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const dateOf = (time: number) => new Date(time).toLocaleDateString("pt-BR", { timeZone: GESTAO_TIME_ZONE });
/** "2026-01-31" no calendário de Brasília. */
export const dayKey = (time: number) => new Date(time).toLocaleDateString("en-CA", { timeZone: GESTAO_TIME_ZONE });

export function download(name: string, content: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const downloadCsv = (name: string, rows: readonly (readonly (string | number)[])[]) => download(name, toCsv(rows));
/** Valor em reais para planilha brasileira: 1234,50. */
export const csvMoney = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** Conversa no WhatsApp do cliente; telefone sem o 55 ganha o código do país. */
export function whatsAppTo(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const number = !digits ? "" : digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
