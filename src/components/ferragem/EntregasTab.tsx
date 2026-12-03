"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { loadFerragemDelivery, saveFerragemDelivery } from "@/app/actions/ferragemPainel";
import {
  MAX_ZONES, cepDigits, evaluate, formatCep, parseSettings, validCep, zoneKm, zoneServed, type DeliverySettings, type Zone, type ZoneRule,
} from "./delivery";
import { normalize } from "./panel-utils";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const RULES: Record<ZoneRule, string> = { raio: "Pelo raio", sempre: "Sempre entrega", nunca: "Nunca entrega" };

type ZoneDraft = { key: number; name: string; from: string; to: string; lat: string; lng: string; rule: ZoneRule; minDays: string; maxDays: string };
type Draft = Record<"originCep" | "originLabel" | "originLat" | "originLng" | "radiusKm" | "cutoffHour", string> & {
  mode: "raio" | "lista";
  workDays: number[];
  tiers: { upToKm: string; minDays: string; maxDays: string }[];
  zones: ZoneDraft[];
};

let nextKey = 1;
const number = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value).replace(".", ","));
const toZone = (zone: Zone): ZoneDraft => ({
  key: nextKey++, name: zone.name, from: zone.from, to: zone.to, lat: number(zone.lat), lng: number(zone.lng), rule: zone.rule, minDays: number(zone.minDays), maxDays: number(zone.maxDays),
});
const toDraft = (settings: DeliverySettings): Draft => ({
  originCep: settings.originCep, originLabel: settings.originLabel, originLat: number(settings.originLat), originLng: number(settings.originLng), radiusKm: number(settings.radiusKm),
  cutoffHour: number(settings.cutoffHour), mode: settings.mode, workDays: settings.workDays,
  tiers: settings.tiers.map((tier) => ({ upToKm: number(tier.upToKm), minDays: number(tier.minDays), maxDays: number(tier.maxDays) })),
  zones: settings.zones.map(toZone),
});

/** "72500-000;72599-999;Santa Maria" ou um CEP por linha, com nome opcional. */
function parsePasted(text: string): { zones: ZoneDraft[]; bad: number } {
  const zones: ZoneDraft[] = [];
  let bad = 0;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const ceps = raw.match(/\d{5}-?\d{3}/g) ?? [];
    const name = raw.replace(/\d{5}-?\d{3}/g, "").replace(/[;,|\t]+/g, " ").replace(/\s+(a|até|ate|-)\s+/gi, " ").replace(/\s+/g, " ").replace(/^[\s-]+|[\s-]+$/g, "");
    const [from, to = from] = ceps.map(cepDigits);
    if (!from || ceps.length > 2 || from > to) { bad += 1; continue; }
    zones.push({ key: nextKey++, name: (name || (from === to ? `CEP ${formatCep(from)}` : `${formatCep(from)} a ${formatCep(to)}`)).slice(0, 60), from, to, lat: "", lng: "", rule: "sempre", minDays: "", maxDays: "" });
  }
  return { zones, bad };
}

/** Onde a loja entrega e em quanto tempo. */
export function EntregasTab({ onExpired }: { onExpired: () => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState("");
  const [testedAt, setTestedAt] = useState(0);
  const [paste, setPaste] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let alive = true;
    loadFerragemDelivery()
      .then((settings) => {
        if (!alive) return;
        if (!settings) { onExpired(); return; }
        const next = toDraft(settings);
        setDraft(next);
        setSaved(JSON.stringify(next));
      })
      .catch(() => { if (alive) setError("Não conseguimos abrir as regras de entrega. Confira a internet e o banco de dados."); });
    return () => { alive = false; };
  }, [onExpired]);

  if (!draft) return <p className={p.empty} role={error ? "alert" : undefined}>{error || "Abrindo as regras de entrega…"}</p>;

  const check = parseSettings(draft);
  const dirty = JSON.stringify(draft) !== saved;
  const set = (patch: Partial<Draft>) => { setDraft({ ...draft, ...patch }); setError(""); setNotice(""); };
  const setZone = (key: number, patch: Partial<ZoneDraft>) => set({ zones: draft.zones.map((zone) => (zone.key === key ? { ...zone, ...patch } : zone)) });
  const setTier = (index: number, patch: Partial<Draft["tiers"][number]>) => set({ tiers: draft.tiers.map((tier, i) => (i === index ? { ...tier, ...patch } : tier)) });

  async function save() {
    if (!check.settings) { setError(check.error); return; }
    setBusy(true);
    try {
      const result = await saveFerragemDelivery(check.settings);
      if (result.ok) {
        const next = toDraft(result.settings);
        setDraft(next);
        setSaved(JSON.stringify(next));
        setNotice("Regras salvas. Já valem no site.");
      } else if (result.reason === "expirou") onExpired();
      else setError(result.message ?? "Não foi possível salvar.");
    } catch {
      setError("Sem conexão. Nada foi perdido: tente salvar de novo.");
    } finally {
      setBusy(false);
    }
  }

  function addPasted() {
    const { zones, bad } = parsePasted(paste);
    if (!zones.length) { setError("Não achei CEP nesse texto. Use uma linha por CEP ou faixa."); return; }
    if (draft!.zones.length + zones.length > MAX_ZONES) { setError(`O limite é de ${MAX_ZONES} regiões.`); return; }
    set({ zones: [...zones, ...draft!.zones] });
    setPaste("");
    setNotice(`${zones.length} ${zones.length === 1 ? "região incluída" : "regiões incluídas"}${bad ? `; ${bad} ${bad === 1 ? "linha ignorada" : "linhas ignoradas"}` : ""}. Falta salvar.`);
  }

  const result = check.settings && validCep(test) && testedAt ? evaluate(check.settings, cepDigits(test), testedAt) : null;
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const zones = draft.zones.filter((zone) => terms.every((term) => normalize(`${zone.name} ${zone.from} ${formatCep(zone.from)}`).includes(term)));
  const parsed = new Map<number, Zone>();
  if (check.settings) draft.zones.forEach((zone, index) => parsed.set(zone.key, check.settings!.zones[index]));
  const servedCount = check.settings ? check.settings.zones.filter((zone) => zoneServed(check.settings!, zone)).length : null;

  return (
    <section className={p.deliveryTab} aria-label="Entregas">
      <div className={p.deliveryTop}>
        <div className={p.box}>
          <h2>Área de entrega</h2>
          <div className={p.segmented} role="group" aria-label="Como a loja decide">
            <button type="button" aria-pressed={draft.mode === "raio"} onClick={() => set({ mode: "raio" })}>Por raio</button>
            <button type="button" aria-pressed={draft.mode === "lista"} onClick={() => set({ mode: "lista" })}>Só CEPs liberados</button>
          </div>
          <p className={p.muted}>
            {draft.mode === "raio"
              ? "Entrega nas regiões que cabem no raio e nas marcadas como “Sempre entrega”."
              : "Entrega só nas regiões marcadas como “Sempre entrega”. Use quando os CEPs definitivos estiverem cadastrados."}
          </p>
          <div className={p.fields}>
            <label>Raio (km)<input inputMode="decimal" value={draft.radiusKm} disabled={draft.mode === "lista"} onChange={(event) => set({ radiusKm: event.target.value })} /></label>
            <label>CEP da loja<input inputMode="numeric" maxLength={9} value={formatCep(draft.originCep)} onChange={(event) => set({ originCep: cepDigits(event.target.value) })} /></label>
            <label>Nome do ponto<input value={draft.originLabel} maxLength={60} onChange={(event) => set({ originLabel: event.target.value })} /></label>
            <label>Latitude<input inputMode="decimal" value={draft.originLat} onChange={(event) => set({ originLat: event.target.value })} /></label>
            <label>Longitude<input inputMode="decimal" value={draft.originLng} onChange={(event) => set({ originLng: event.target.value })} /></label>
          </div>
          <p className={p.muted}>A distância é em linha reta, do ponto da loja ao centro da região. No Google Maps, toque com o botão direito na loja para copiar a latitude e a longitude exatas.</p>
        </div>

        <div className={p.box}>
          <h2>Prazo estimado</h2>
          <ul className={p.tiers}>
            {draft.tiers.map((tier, index) => (
              <li key={index}>
                <label>Até (km)<input inputMode="decimal" value={tier.upToKm} onChange={(event) => setTier(index, { upToKm: event.target.value })} /></label>
                <label>De (dias úteis)<input inputMode="numeric" value={tier.minDays} onChange={(event) => setTier(index, { minDays: event.target.value })} /></label>
                <label>a<input inputMode="numeric" value={tier.maxDays} onChange={(event) => setTier(index, { maxDays: event.target.value })} /></label>
                <button type="button" aria-label={`Tirar o prazo até ${tier.upToKm} km`} disabled={draft.tiers.length === 1} onClick={() => set({ tiers: draft.tiers.filter((_, i) => i !== index) })}><Trash2 size={18} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          {draft.tiers.length < 10 && <button type="button" className={p.ghost} onClick={() => set({ tiers: [...draft.tiers, { upToKm: "", minDays: "", maxDays: "" }] })}><Plus size={16} aria-hidden="true" />Outra distância</button>}
          <div className={p.fields}>
            <label>Pedidos depois das (hora) contam no dia seguinte<input inputMode="numeric" value={draft.cutoffHour} onChange={(event) => set({ cutoffHour: event.target.value })} /></label>
          </div>
          <fieldset className={p.days}>
            <legend>Dias com entrega</legend>
            {WEEK.map((label, day) => (
              <label key={label}>
                <input type="checkbox" checked={draft.workDays.includes(day)} onChange={(event) => set({ workDays: event.target.checked ? [...draft.workDays, day].sort() : draft.workDays.filter((d) => d !== day) })} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        </div>

        <div className={p.box}>
          <h2>Testar um CEP</h2>
          <div className={s.cepRow}>
            <label htmlFor="teste-cep">Usa as regras desta tela, mesmo antes de salvar</label>
            <input id="teste-cep" inputMode="numeric" maxLength={9} placeholder="72583-200" value={formatCep(test)} onChange={(event) => { setTest(cepDigits(event.target.value)); setTestedAt(Date.now()); }} />
          </div>
          <div aria-live="polite">
            {result && (
              <p className={s.quote} data-tone={result.served ? "ok" : "out"}>
                <span>
                  <strong>{result.served ? `Chega ${result.eta.label}` : result.zone ? `Não entrega em ${result.zone}` : "CEP fora das regiões cadastradas"}</strong>
                  <small>{[result.zone, result.km !== null && `${number(result.km)} km`].filter(Boolean).join(" · ")}</small>
                </span>
              </p>
            )}
          </div>
          <h2>Incluir vários CEPs</h2>
          <label className={p.paste}>Uma linha por CEP ou faixa; o nome é opcional. Entram como “Sempre entrega”.
            <textarea rows={4} value={paste} onChange={(event) => setPaste(event.target.value)} placeholder={"72583-200; Santa Maria, minha rua\n72500-000; 72549-999; Santa Maria Sul"} />
          </label>
          <button type="button" className={p.ghost} disabled={!paste.trim()} onClick={addPasted}><Plus size={16} aria-hidden="true" />Incluir na lista</button>
        </div>
      </div>

      <div className={p.zonesHead}>
        <h2>Regiões por faixa de CEP <small>{servedCount === null ? "" : `${servedCount} de ${draft.zones.length} recebem entrega`}</small></h2>
        <div className={p.reportActions}>
          <div className={s.searchBox}>
            <label htmlFor="regioes-busca" className={s.srOnly}>Buscar região</label>
            <input id="regioes-busca" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Região ou CEP" />
          </div>
          <button type="button" className={p.ghost} disabled={draft.zones.length >= MAX_ZONES} onClick={() => { setQuery(""); set({ zones: [{ key: nextKey++, name: "", from: "", to: "", lat: "", lng: "", rule: "sempre", minDays: "", maxDays: "" }, ...draft.zones] }); }}><Plus size={16} aria-hidden="true" />Região</button>
        </div>
      </div>
      <div className={p.tableWrap}>
        <table className={`${p.table} ${p.zones}`}>
          <caption className={s.srOnly}>Regiões de entrega</caption>
          <thead><tr><th scope="col">Região</th><th scope="col">Do CEP</th><th scope="col">Ao CEP</th><th scope="col">Regra</th><th scope="col">Latitude</th><th scope="col">Longitude</th><th scope="col">Prazo próprio</th><th scope="col">Situação</th><th scope="col"><span className={s.srOnly}>Tirar</span></th></tr></thead>
          <tbody>
            {zones.map((zone) => {
              const real = parsed.get(zone.key);
              const km = real && check.settings ? zoneKm(check.settings, real) : null;
              const served = real && check.settings ? zoneServed(check.settings, real) : null;
              const label = zone.name || "região nova";
              return (
                <tr key={zone.key}>
                  <td><input aria-label={`Nome de ${label}`} value={zone.name} maxLength={60} onChange={(event) => setZone(zone.key, { name: event.target.value })} /></td>
                  <td><input aria-label={`CEP inicial de ${label}`} inputMode="numeric" maxLength={9} value={formatCep(zone.from)} onChange={(event) => setZone(zone.key, { from: cepDigits(event.target.value) })} /></td>
                  <td><input aria-label={`CEP final de ${label}`} inputMode="numeric" maxLength={9} value={formatCep(zone.to)} onChange={(event) => setZone(zone.key, { to: cepDigits(event.target.value) })} /></td>
                  <td><select aria-label={`Regra de ${label}`} value={zone.rule} onChange={(event) => setZone(zone.key, { rule: event.target.value as ZoneRule })}>{Object.entries(RULES).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></td>
                  <td><input aria-label={`Latitude de ${label}`} inputMode="decimal" value={zone.lat} onChange={(event) => setZone(zone.key, { lat: event.target.value })} /></td>
                  <td><input aria-label={`Longitude de ${label}`} inputMode="decimal" value={zone.lng} onChange={(event) => setZone(zone.key, { lng: event.target.value })} /></td>
                  <td>
                    <span className={p.pairInputs}>
                      <input aria-label={`Prazo mínimo de ${label}, em dias úteis`} inputMode="numeric" value={zone.minDays} placeholder="mín" onChange={(event) => setZone(zone.key, { minDays: event.target.value })} />
                      <input aria-label={`Prazo máximo de ${label}, em dias úteis`} inputMode="numeric" value={zone.maxDays} placeholder="máx" onChange={(event) => setZone(zone.key, { maxDays: event.target.value })} />
                    </span>
                  </td>
                  <td>{served === null ? "—" : <span className={p.served} data-on={served || undefined}>{served ? "Entrega" : "Não entrega"}{km !== null && <small>{number(km)} km</small>}</span>}</td>
                  <td><button type="button" className={p.iconButton} aria-label={`Tirar ${label}`} onClick={() => set({ zones: draft.zones.filter((other) => other.key !== zone.key) })}><Trash2 size={18} aria-hidden="true" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className={p.saveBar} data-dirty={dirty || undefined}>
        <p role="status">{error ? <span className={s.fieldError}>{error}</span> : notice || (dirty ? check.error || "Há mudanças que ainda não valem no site." : "Tudo salvo.")}</p>
        <button type="button" className={s.primary} disabled={busy || !dirty} onClick={save}>{busy ? "Salvando…" : "Salvar regras"}</button>
      </div>
    </section>
  );
}
