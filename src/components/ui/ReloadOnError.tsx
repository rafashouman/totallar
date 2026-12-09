"use client";

import { useEffect } from "react";

const KEY = "totallar-reload-on-error";

// Quase sempre o erro vem de uma aba aberta antes de um deploy: recarregar resolve.
// Só recarrega sozinho uma vez a cada 30 segundos, para não entrar em laço; depois fica a mensagem.
export function ReloadOnError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last > 30_000) {
      sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    }
  }, [error]);

  const button = { padding: "10px 16px", borderRadius: 8, border: "1px solid currentColor", font: "inherit", cursor: "pointer" } as const;
  return (
    <div style={{ maxWidth: 420, margin: "80px auto", padding: 24, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Não conseguimos abrir esta página</h2>
      <p style={{ marginBottom: 20, opacity: 0.8 }}>Tente de novo. Se continuar, volte para a página inicial.</p>
      <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={() => retry()} style={{ ...button, background: "transparent", color: "inherit" }}>Tentar de novo</button>
        <button type="button" onClick={() => window.location.assign("/")} style={{ ...button, background: "#111", color: "#fff", borderColor: "#111" }}>Página inicial</button>
      </div>
    </div>
  );
}
