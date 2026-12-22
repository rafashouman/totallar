"use client";

import { useState } from "react";
import { Download, FileUp, ImageUp } from "lucide-react";
import { importFerragemProducts } from "@/app/actions/ferragemProdutos";
import g from "@/components/gestao/gestao.module.css";
import { money, type Category } from "./catalog-data";
import { download } from "./panel-utils";
import { CSV_CHUNK, CSV_MAX_ROWS, buildRows, decodeCsv, readCsv, templateCsv, toCsv, type CsvItem, type CsvRow } from "./product-csv";
import type { AdminProduct } from "./product-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const MAX_FILE = 5 * 1024 * 1024;
const SHOWN = 60;

type Loaded = { name: string; rows: CsvRow[]; items: CsvItem[]; unknown: string[] };
type Failure = { line: number; sku: string; text: string };

/** Cadastro por arquivo: lê, confere, mostra o que vai mudar e só então grava. */
export function ProductImport({ products, categories, reload, onExpired, onExport }: {
  products: readonly AdminProduct[];
  categories: readonly Category[];
  reload: () => Promise<void>;
  onExpired: () => void;
  onExport: () => void;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ created: number; updated: number; failed: Failure[]; stopped: boolean } | null>(null);
  const [photos, setPhotos] = useState<{ done: number; total: number; ok: number; failed: string[] } | null>(null);
  const [over, setOver] = useState(false);

  async function open(file: File | undefined) {
    if (!file) return;
    setError("");
    setResult(null);
    setLoaded(null);
    if (file.size > MAX_FILE) { setError("O arquivo passa de 5 MB. Divida em partes menores."); return; }
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) { setError("Esse é um arquivo de planilha. No Excel ou no Google Planilhas, salve como CSV e envie de novo."); return; }
    try {
      const { rows, unknown, error: problem } = readCsv(decodeCsv(await file.arrayBuffer()));
      if (problem) { setError(problem); return; }
      setLoaded({ name: file.name, rows, unknown, items: buildRows(rows, products, categories) });
    } catch {
      setError("Não conseguimos ler esse arquivo. Confira se ele está em CSV.");
    }
  }

  const good = loaded?.items.filter((item) => item.product) ?? [];
  const bad = loaded?.items.filter((item) => !item.product) ?? [];
  const fresh = good.filter((item) => item.isNew).length;

  async function save() {
    if (!loaded || !good.length) return;
    const lines = new Set(good.map((item) => item.line));
    const rows = loaded.rows.filter((row) => lines.has(row.line));
    const total = { created: 0, updated: 0, failed: [] as Failure[], stopped: false };
    setResult(null);
    setError("");
    setProgress({ done: 0, total: rows.length });
    try {
      for (let start = 0; start < rows.length; start += CSV_CHUNK) {
        const part = await importFerragemProducts(rows.slice(start, start + CSV_CHUNK));
        if (part === "expirou") { onExpired(); return; }
        if (part === "erro") throw new Error("chunk");
        total.created += part.created;
        total.updated += part.updated;
        total.failed.push(...part.failed);
        setProgress({ done: Math.min(rows.length, start + CSV_CHUNK), total: rows.length });
      }
    } catch {
      total.stopped = true;
    }
    total.failed.push(...bad.map((item) => ({ line: item.line, sku: item.sku, text: item.errors.join("; ") })));
    setProgress(null);
    setResult(total);
    setLoaded(null);
    await reload();
  }

  /** Fotos em lote: o nome do arquivo é o código do produto. */
  async function sendPhotos(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].slice(0, 300);
    const state = { done: 0, total: list.length, ok: 0, failed: [] as string[] };
    setPhotos({ ...state });
    for (const file of list) {
      const sku = file.name.replace(/\.[^.]+$/, "").trim().toUpperCase();
      const body = new FormData();
      body.set("foto", file);
      body.set("sku", sku);
      try {
        const response = await fetch("/painel/foto", { method: "POST", body });
        const answer = (await response.json().catch(() => ({}))) as { error?: string };
        if (response.status === 401) { onExpired(); return; }
        if (response.ok) state.ok += 1; else state.failed.push(`${file.name}: ${answer.error ?? "não enviada"}`);
      } catch {
        state.failed.push(`${file.name}: sem conexão`);
      }
      state.done += 1;
      setPhotos({ ...state, failed: [...state.failed] });
    }
    await reload();
  }

  return (
    <div className={p.import}>
      <div className={p.importIntro}>
        <p>Uma linha por produto. Código que já existe é <strong>atualizado</strong>; código novo é <strong>criado</strong>. Célula vazia mantém o que está cadastrado e “-” apaga um campo opcional. Coluna que faltar no arquivo não é mexida.</p>
        <div className={p.rowActions}>
          <button type="button" onClick={() => download("modelo-produtos.csv", templateCsv())}><Download size={16} aria-hidden="true" />Baixar modelo</button>
          <button type="button" onClick={onExport}><Download size={16} aria-hidden="true" />Exportar meus produtos</button>
        </div>
      </div>

      <div className={p.drops}>
        <label
          className={p.drop} data-over={over || undefined}
          onDragOver={(event) => { event.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => { event.preventDefault(); setOver(false); open(event.dataTransfer.files[0]); }}
        >
          <FileUp size={26} aria-hidden="true" />
          <span><strong>Escolher arquivo .csv</strong>ou arraste até aqui · até {CSV_MAX_ROWS.toLocaleString("pt-BR")} produtos</span>
          <input type="file" accept=".csv,text/csv,text/plain" onChange={(event) => { open(event.target.files?.[0]); event.target.value = ""; }} />
        </label>
        <label className={p.drop}>
          <ImageUp size={26} aria-hidden="true" />
          <span><strong>Enviar fotos em lote</strong>o nome de cada foto é o código do produto, como FM1010.jpg</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(event) => { sendPhotos(event.target.files); event.target.value = ""; }} />
        </label>
      </div>

      {error && <p className={s.fieldError} role="alert">{error}</p>}

      {photos && (
        <div className={p.importResult} role="status">
          <p><strong>{photos.done < photos.total ? `Enviando foto ${photos.done + 1} de ${photos.total}…` : `${photos.ok} de ${photos.total} fotos no lugar.`}</strong></p>
          {photos.failed.length > 0 && <ul>{photos.failed.slice(0, 20).map((text) => <li key={text}>{text}</li>)}</ul>}
        </div>
      )}

      {loaded && (
        <div className={p.importResult}>
          <p>
            <strong>{loaded.name}</strong>: {fresh} {fresh === 1 ? "produto novo" : "produtos novos"}, {good.length - fresh} para atualizar{bad.length > 0 && `, ${bad.length} com erro (não entram)`}.
          </p>
          {loaded.unknown.length > 0 && <p className={p.muted}>Colunas ignoradas: {loaded.unknown.join(", ")}.</p>}
          <div className={g.tableWrap}>
            <table className={g.table}>
              <caption className={g.srOnly}>Prévia da importação</caption>
              <thead><tr><th scope="col">Linha</th><th scope="col">Produto</th><th scope="col">À vista</th><th scope="col">Estoque</th><th scope="col">O que acontece</th></tr></thead>
              <tbody>
                {[...bad, ...good].slice(0, SHOWN).map((item) => (
                  <tr key={item.line} data-state={item.product ? undefined : "zerado"}>
                    <td>{item.line}</td>
                    <th scope="row"><b>{item.name || "sem nome"}</b><small>{item.sku || "sem código"}</small></th>
                    <td>{item.product ? `${item.product.variation ? "a partir de " : ""}${money(item.product.cashPrice)}` : "—"}</td>
                    <td>{item.optionStock ? Object.values(item.optionStock).reduce((sum, qty) => sum + qty, 0) : item.stock ?? "—"}</td>
                    <td>{item.product ? (item.isNew ? "Cria" : "Atualiza") : <span className={g.fieldError}>{item.errors.join("; ")}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {loaded.items.length > SHOWN && <p className={p.muted}>Mostrando {SHOWN} de {loaded.items.length} linhas, com os erros primeiro.</p>}
          {progress && <progress className={p.progress} value={progress.done} max={progress.total} aria-label="Importação" />}
          <div className={p.formActions}>
            <button type="button" className={s.primary} disabled={!good.length || Boolean(progress)} onClick={save}>{progress ? `Gravando ${progress.done} de ${progress.total}…` : `Importar ${good.length} ${good.length === 1 ? "produto" : "produtos"}`}</button>
            <button type="button" className={p.ghost} disabled={Boolean(progress)} onClick={() => setLoaded(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {result && (
        <div className={p.importResult} role="status">
          <p>
            <strong>{result.created} {result.created === 1 ? "criado" : "criados"} e {result.updated} {result.updated === 1 ? "atualizado" : "atualizados"}.</strong>
            {result.stopped && " A conexão caiu no meio: envie o mesmo arquivo de novo, o que já entrou só será atualizado."}
          </p>
          {result.failed.length > 0 && (
            <>
              <ul>{result.failed.slice(0, 10).map((item) => <li key={item.line}>Linha {item.line} ({item.sku || "sem código"}): {item.text}</li>)}</ul>
              <button type="button" className={p.ghost} onClick={() => download("erros-importacao.csv", toCsv([["Linha", "Código", "Problema"], ...result.failed.map((item) => [item.line, item.sku, item.text])]))}>
                <Download size={16} aria-hidden="true" />Baixar os {result.failed.length} erros
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
