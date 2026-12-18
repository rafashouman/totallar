"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageUp, Trash2 } from "lucide-react";
import g from "@/components/gestao/gestao.module.css";
import p from "./painel.module.css";

/** Uma foto só (ferramenta de locação, página): envia na hora, mas só vale depois de salvar o formulário. */
export function PhotoField({ value, onChange, onExpired, error, hint }: {
  value: string;
  onChange: (path: string) => void;
  onExpired: () => void;
  error?: string;
  hint: string;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setProblem("");
    try {
      const body = new FormData();
      body.set("foto", file);
      const response = await fetch("/painel/foto", { method: "POST", body });
      if (response.status === 401) { onExpired(); return; }
      const answer = (await response.json().catch(() => ({}))) as { path?: string; error?: string };
      if (answer.path) onChange(answer.path);
      else setProblem(answer.error ?? "Foto não enviada. Tente de novo.");
    } catch {
      setProblem("Sem conexão. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${p.photoField} ${g.wide}`}>
      <p className={p.photoLegend}>Foto (opcional)</p>
      {value && (
        <ul className={p.photoGrid}>
          <li className={p.photoItem}>
            <div className={p.photoPreview}><Image src={value} alt="Foto enviada" fill sizes="160px" /></div>
            <div className={p.photoTools}>
              <button type="button" aria-label="Tirar a foto" title="Tirar a foto" onClick={() => onChange("")}><Trash2 size={16} aria-hidden="true" /></button>
            </div>
          </li>
        </ul>
      )}
      <label className={p.photoButton}>
        <ImageUp size={18} aria-hidden="true" />{busy ? "Enviando…" : value ? "Trocar a foto" : "Enviar foto"}
        <input
          type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy}
          onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ""; }}
        />
      </label>
      <small>{hint}</small>
      {(problem || error) && <span className={g.fieldError} role="alert">{problem || error}</span>}
    </div>
  );
}
