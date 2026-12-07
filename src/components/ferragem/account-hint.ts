/** Cookie legível com o primeiro nome de quem está logado. Não dá acesso a nada: só muda o texto do cabeçalho. */
export const ACCOUNT_HINT = "totallar_nome";

export const ACCOUNT_LIMITS = { name: 80, email: 180, phone: 20, passwordMin: 8, passwordMax: 128 } as const;

export function accountHint(): string {
  if (typeof document === "undefined") return "";
  const value = document.cookie.split("; ").find((part) => part.startsWith(`${ACCOUNT_HINT}=`))?.slice(ACCOUNT_HINT.length + 1);
  try {
    return value ? decodeURIComponent(value) : "";
  } catch {
    return "";
  }
}

export type AccountAddress = { cep: string; street: string; number: string; district: string; city: string; reference: string };
export type Account = { name: string; email: string; phone: string; address: AccountAddress; /** E-mail ainda não confirmado. */ emailPending?: boolean };
