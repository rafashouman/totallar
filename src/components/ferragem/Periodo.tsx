"use client";

import { useCallback, useEffect, useState } from "react";
import { loadFerragemReport, type ReportData } from "@/app/actions/ferragemPainel";
import { PRESETS, presetPeriod, type Period, type PresetId } from "./sales-report";
import p from "./painel.module.css";

/** Período escolhido e os dados dele. Os dados antigos ficam na tela até os novos chegarem. */
export function useReport(onExpired: () => void) {
  const [preset, setPreset] = useState<PresetId | "datas">("30");
  const [period, setPeriod] = useState<Period>(() => presetPeriod("30", Date.now()));
  const [data, setData] = useState<{ period: Period; report: ReportData } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (target: Period) => {
    try {
      const result = await loadFerragemReport(target.from, target.to);
      if (result === null) { onExpired(); return; }
      if (result === "periodo") { setError("Confira as datas: a inicial vem antes da final, com até 3 anos."); return; }
      setData({ period: target, report: result });
      setError("");
    } catch {
      setError("Não conseguimos buscar os dados. Confira a internet e tente de novo.");
    }
  }, [onExpired]);

  useEffect(() => {
    const timer = window.setTimeout(() => load(period), 0);
    return () => window.clearTimeout(timer);
  }, [load, period]);

  const pick = (id: PresetId) => { setPreset(id); setPeriod(presetPeriod(id, Date.now())); };
  const dates = (next: Period) => { if (next.from && next.to) { setPreset("datas"); setPeriod(next); } };
  return { preset, period, data, error, loading: !error && data?.period !== period, pick, dates };
}

export function PeriodBar({ preset, period, pick, dates }: Pick<ReturnType<typeof useReport>, "preset" | "period" | "pick" | "dates">) {
  return (
    <div className={p.periodBar}>
      <div className={p.filters} role="group" aria-label="Período">
        {PRESETS.map((option) => <button key={option.id} type="button" aria-pressed={preset === option.id} onClick={() => pick(option.id)}>{option.label}</button>)}
      </div>
      <div className={p.dates}>
        <label>De <input type="date" value={period.from} max={period.to} onChange={(event) => dates({ ...period, from: event.target.value })} /></label>
        <label>até <input type="date" value={period.to} min={period.from} onChange={(event) => dates({ ...period, to: event.target.value })} /></label>
      </div>
    </div>
  );
}
