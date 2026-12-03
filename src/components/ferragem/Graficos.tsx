"use client";

import { useState, type ReactNode } from "react";
import type { Rank } from "./sales-report";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

export type Column = { key: string; label: string; detail: string; value: number; text: string };

/** Teto "redondo" para o eixo: 1, 2, 2,5 ou 5 vezes uma potência de 10. */
function niceMax(max: number) {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= max) ?? max;
}

/** Colunas de uma série só. Passar o mouse, tocar ou usar as setas mostra o valor. */
export function ColumnChart({ columns, format, label, whole }: { columns: Column[]; format: (value: number) => string; label: string; whole?: boolean }) {
  const [focus, setFocus] = useState<number | null>(null);
  const top = Math.max(whole ? 4 : 0, niceMax(Math.max(0, ...columns.map((column) => column.value))));
  const every = Math.max(1, Math.ceil(columns.length / 8));
  const shown = focus === null ? null : columns[focus];
  const peak = columns.reduce((best, column, index) => (column.value > columns[best].value ? index : best), 0);
  const edge = (index: number) => ((index + 0.5) / columns.length < 0.2 ? "start" : (index + 0.5) / columns.length > 0.8 ? "end" : undefined);

  return (
    <div className={p.plot}>
      <div className={p.ticks} aria-hidden="true">{[top, top / 2, 0].map((tick) => <span key={tick}>{format(tick)}</span>)}</div>
      <div
        className={p.columns}
        role="group"
        tabIndex={0}
        aria-label={`${label}. Use as setas para ler cada coluna.`}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const step = event.key === "ArrowRight" ? 1 : -1;
          const from = focus ?? (step > 0 ? -1 : columns.length);
          setFocus(Math.max(0, Math.min(columns.length - 1, from + step)));
        }}
        onBlur={() => setFocus(null)}
        onMouseLeave={() => setFocus(null)}
      >
        {columns.map((column, index) => (
          <div key={column.key} data-focus={focus === index || undefined} onMouseEnter={() => setFocus(index)} onClick={() => setFocus(index)}>
            <div>
              {index === peak && column.value > 0 && focus === null && (
                <b style={{ bottom: `calc(${(column.value / top) * 100}% + 4px)` }} data-edge={edge(index)}>{column.text}</b>
              )}
              <i style={{ height: `${(column.value / top) * 100}%`, "--i": index } as React.CSSProperties} data-zero={column.value === 0 || undefined} />
            </div>
            <span>{index % every === 0 ? column.label : ""}</span>
          </div>
        ))}
        {shown && focus !== null && (
          <p className={p.tip} style={{ left: `${((focus + 0.5) / columns.length) * 100}%` }} data-edge={edge(focus)}>
            <strong>{shown.text}</strong>{shown.detail}
          </p>
        )}
      </div>
      <p className={s.srOnly} role="status">{shown ? `${shown.detail}: ${shown.text}` : ""}</p>
    </div>
  );
}

/** Barras horizontais com nome e valor escritos: servem de gráfico e de tabela. */
export function RankChart({ rows, format, empty }: { rows: readonly Rank[]; format: (value: number) => string; empty: string }) {
  if (!rows.length) return <p className={p.muted}>{empty}</p>;
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ol className={p.rank}>
      {rows.map((row, index) => (
        <li key={row.key} title={`${row.name}: ${format(row.value)} (${row.note})`}>
          <span>{row.name}</span>
          <span><b>{format(row.value)}</b><small>{row.note}</small></span>
          <i aria-hidden="true"><i style={{ width: `${(row.value / max) * 100}%`, "--i": index } as React.CSSProperties} /></i>
        </li>
      ))}
    </ol>
  );
}

export function ChartCard({ title, note, wide, actions, children }: { title: string; note?: string; wide?: boolean; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className={p.chartCard} data-wide={wide || undefined}>
      <div className={p.chartHead}><div><h3>{title}</h3>{note && <p>{note}</p>}</div>{actions}</div>
      {children}
    </section>
  );
}
