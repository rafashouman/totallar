"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  GESTAO_TIME_ZONE, MAX_MOVE, MOVES_SHOWN, STOCK_REASONS, stockState, stockStateLabel,
  type StockAdapter, type StockLevel, type StockProduct, type StockSnapshot, type StockState,
} from "./model";
import g from "./gestao.module.css";

const FILTERS: { id: "todos" | StockState | "alerta"; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "alerta", label: "Precisam de atenção" },
  { id: "ok", label: "Em dia" },
  { id: "sem-controle", label: "Sem controle" },
];

const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const whenOf = (time: number) =>
  new Date(time).toLocaleString("pt-BR", { timeZone: GESTAO_TIME_ZONE, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

type Draft = { kind: "entrada" | "saida"; qty: string; reason: string };

/** Estoque por item: saldo, mínimo, entradas e saídas com motivo. O armazenamento vem do `adapter`. */
export function EstoqueView({ products, adapter, onExpired, unitLabel = "un.", syncsOrders = true }: {
  products: readonly StockProduct[];
  /** Painéis com pedidos gravados dão baixa automática; a demonstração não. */
  syncsOrders?: boolean;
  adapter: StockAdapter;
  onExpired?: () => void;
  unitLabel?: string;
}) {
  const [snapshot, setSnapshot] = useState<StockSnapshot | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("todos");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ kind: "entrada", qty: "", reason: STOCK_REASONS.entrada[0] });
  const [busy, setBusy] = useState(false);
  // O painel costuma passar uma função nova a cada render: guardada em ref, ela não recarrega o estoque à toa.
  const expired = useRef(onExpired);
  useEffect(() => { expired.current = onExpired; });

  const load = useCallback(async () => {
    try {
      const next = await adapter.load();
      if (next === null) { expired.current?.(); return; }
      setSnapshot(next);
      setError("");
    } catch {
      setError("Não conseguimos buscar o estoque. Confira a internet e tente de novo.");
    }
  }, [adapter]);

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    return () => window.clearTimeout(first);
  }, [load]);

  const levels = useMemo(() => new Map((snapshot?.levels ?? []).map((level) => [level.key, level])), [snapshot]);
  const names = useMemo(() => new Map(products.map((product) => [product.key, product.name])), [products]);
  const counts = useMemo(() => {
    const c = { zerado: 0, baixo: 0, ok: 0, "sem-controle": 0 } as Record<StockState, number>;
    products.forEach((product) => { c[stockState(levels.get(product.key))] += 1; });
    return c;
  }, [products, levels]);

  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const shown = products.filter((product) => {
    const state = stockState(levels.get(product.key));
    if (filter === "alerta" && state !== "zerado" && state !== "baixo") return false;
    if (filter !== "todos" && filter !== "alerta" && state !== filter) return false;
    const haystack = normalize(`${product.name} ${product.key} ${product.group}`);
    return terms.every((term) => haystack.includes(term));
  });

  function openRow(key: string, kind: Draft["kind"]) {
    setOpen(key);
    setDraft({ kind, qty: "", reason: STOCK_REASONS[kind][0] });
    setNotice("");
  }

  async function submit(event: FormEvent, product: StockProduct) {
    event.preventDefault();
    const qty = Number(draft.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_MOVE) { setNotice("Informe uma quantidade inteira maior que zero."); return; }
    setBusy(true);
    try {
      const result = await adapter.move(product.key, draft.kind === "entrada" ? qty : -qty, draft.reason);
      if (result === "expirou") { expired.current?.(); return; }
      if (result === "insuficiente") { setNotice(`Saldo insuficiente de ${product.name} para essa saída.`); return; }
      if (result === "erro") { setNotice("Não foi possível registrar. Tente de novo."); return; }
      setNotice(`${draft.kind === "entrada" ? "Entrada" : "Saída"} de ${qty} ${unitLabel} em ${product.name} registrada.`);
      setOpen(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function saveMin(product: StockProduct, level: StockLevel | undefined, value: string) {
    const min = Number(value);
    if (!Number.isInteger(min) || min < 0 || min === (level?.min ?? 0)) return;
    const result = await adapter.setMin(product.key, min);
    if (result === "expirou") { expired.current?.(); return; }
    if (result !== "ok") { setNotice("Não foi possível salvar o mínimo."); return; }
    setNotice(`Mínimo de ${product.name}: ${min} ${unitLabel}.`);
    await load();
  }

  return (
    <section className={g.module} aria-labelledby="gestao-estoque">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-estoque" className={g.title}>Seu estoque</h2>
          <p className={g.sub}>Registre entradas e saídas com o motivo.{syncsOrders && " Pedidos entregues ou concluídos dão baixa sozinhos nos itens com controle."}</p>
        </div>
        <button type="button" className={g.ghost} onClick={load}>Atualizar</button>
      </div>

      <dl className={g.kpis}>
        <div data-tone="alerta"><dt>Zerados</dt><dd>{counts.zerado}</dd><span>sem saldo para vender</span></div>
        <div data-tone="aviso"><dt>Abaixo do mínimo</dt><dd>{counts.baixo}</dd><span>hora de repor</span></div>
        <div><dt>Em dia</dt><dd>{counts.ok}</dd><span>com saldo</span></div>
        <div><dt>Sem controle</dt><dd>{counts["sem-controle"]}</dd><span>faça a primeira entrada</span></div>
      </dl>

      <div className={g.toolbar}>
        <div className={g.segmented} role="group" aria-label="Filtrar estoque">
          {FILTERS.map((option) => (
            <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => setFilter(option.id)}>{option.label}</button>
          ))}
        </div>
        <label className={g.search}>
          <span className={g.srOnly}>Buscar item no estoque</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, código ou categoria" autoComplete="off" />
        </label>
      </div>

      <p className={g.notice} role="status">{notice}</p>
      {error && <p className={g.error} role="alert">{error}</p>}
      {!snapshot && !error && <p className={g.empty}>Carregando o estoque…</p>}

      {snapshot && (
        <div className={g.tableWrap}>
          <table className={g.table}>
            <caption className={g.srOnly}>Saldo de estoque por item</caption>
            <thead><tr><th scope="col">Item</th><th scope="col">Saldo</th><th scope="col">Mínimo</th><th scope="col">Situação</th><th scope="col"><span className={g.srOnly}>Ações</span></th></tr></thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={5} className={g.empty}>Nenhum item com esse filtro.</td></tr>}
              {shown.map((product) => {
                const level = levels.get(product.key);
                const state = stockState(level);
                return (
                  <FragmentRow key={product.key}>
                    <tr data-state={state}>
                      <th scope="row"><b>{product.name}</b><small>{product.group} · {product.key}</small></th>
                      <td className={g.num}>{level ? level.qty : "—"}</td>
                      <td>
                        <label className={g.minField}>
                          <span className={g.srOnly}>Estoque mínimo de {product.name}</span>
                          <input type="number" min={0} max={99999} inputMode="numeric" defaultValue={level?.min ?? 0} key={`${product.key}-${level?.min ?? 0}`}
                            disabled={!level} onBlur={(event) => saveMin(product, level, event.target.value)} />
                        </label>
                      </td>
                      <td><span className={g.badge} data-state={state}>{stockStateLabel[state]}</span></td>
                      <td className={g.actions}>
                        <button type="button" onClick={() => openRow(product.key, "entrada")} aria-expanded={open === product.key && draft.kind === "entrada"}>+ Entrada</button>
                        <button type="button" onClick={() => openRow(product.key, "saida")} disabled={!level || level.qty <= 0} aria-expanded={open === product.key && draft.kind === "saida"}>− Saída</button>
                      </td>
                    </tr>
                    {open === product.key && (
                      <tr className={g.formRow}>
                        <td colSpan={5}>
                          <form className={g.moveForm} onSubmit={(event) => submit(event, product)}>
                            <b>{draft.kind === "entrada" ? "Entrada" : "Saída"} · {product.name}</b>
                            <label>Quantidade
                              <input type="number" min={1} max={MAX_MOVE} inputMode="numeric" required autoFocus value={draft.qty}
                                onChange={(event) => setDraft({ ...draft, qty: event.target.value })} />
                            </label>
                            <label>Motivo
                              <select value={draft.reason} onChange={(event) => setDraft({ ...draft, reason: event.target.value })}>
                                {STOCK_REASONS[draft.kind].map((reason) => <option key={reason}>{reason}</option>)}
                              </select>
                            </label>
                            <button type="submit" className={g.primary} disabled={busy}>{busy ? "Registrando…" : "Registrar"}</button>
                            <button type="button" className={g.ghost} onClick={() => setOpen(null)}>Cancelar</button>
                          </form>
                        </td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {snapshot && snapshot.moves.length > 0 && (
        <details className={g.history}>
          <summary>Últimas movimentações ({Math.min(snapshot.moves.length, MOVES_SHOWN)})</summary>
          <ol>
            {snapshot.moves.slice(0, MOVES_SHOWN).map((move, i) => (
              <li key={`${move.at}-${move.key}-${i}`}>
                <span className={g.num} data-sign={move.delta > 0 ? "mais" : "menos"}>{move.delta > 0 ? "+" : ""}{move.delta}</span>
                <span>{names.get(move.key) ?? move.key}</span>
                <small>{move.reason} · {whenOf(move.at)}</small>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
