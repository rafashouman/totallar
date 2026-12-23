"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Eye, EyeOff } from "lucide-react";
import { loadFerragemHomeTexts, saveFerragemHomeTexts } from "@/app/actions/ferragemHome";
import g from "@/components/gestao/gestao.module.css";
import { STORE } from "./catalog-data";
import { HOME_LIMITS as L, PRODUCTS_TOKEN, type HomeStat, type HomeTexts, type TextBanner, type TextBannerKey } from "./home-model";
import type { AdminService } from "./service-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const AUTOMATIC = ["total de produtos", "total de categorias", `parcelas (${STORE.maxInstallments}x)`];
/** No formulário, listas são texto livre, um item por linha. O servidor limpa e corta. */
const rows = (text: string) => text.split("\n");

/** Painel > Banners > Banners de texto: um cartão por banner, mais o aviso de entrega e a faixa rolante. Cada um salva sozinho. */
export function TextBannersTab({ services, onExpired }: { services: readonly AdminService[] | null; onExpired: () => void }) {
  const [texts, setTexts] = useState<HomeTexts | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadFerragemHomeTexts()
      .then((value) => {
        if (!alive) return;
        if (!value) { onExpired(); return; }
        setTexts(value);
      })
      .catch(() => { if (alive) setError("Não conseguimos buscar os textos. Confira a internet e o banco de dados."); });
    return () => { alive = false; };
  }, [onExpired]);

  if (!texts) {
    return error ? <p className={s.fieldError} role="alert">{error}</p> : <p className={g.empty}>Carregando os textos…</p>;
  }

  async function save(patch: Partial<HomeTexts>) {
    const result = await saveFerragemHomeTexts(patch);
    if (!result) { onExpired(); return false; }
    setTexts(result);
    return true;
  }

  /** Ordem e aparecer ou não: valem na hora, sem botão de salvar. */
  async function apply(patch: Partial<HomeTexts>, done: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (await save(patch)) setNotice(done);
    } catch {
      setError("Não foi possível mudar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const { order, showCatalog, services: servicesBanner, rentals, kicker, title, lead, cta, contact, stats, ticker } = texts;
  const noServices = services !== null && !services.some((service) => service.active);

  const banners: Record<TextBannerKey, { label: string; show: boolean; toggle: Partial<HomeTexts> }> = {
    catalog: { label: "Catálogo", show: showCatalog, toggle: { showCatalog: !showCatalog } },
    services: { label: "Serviços", show: servicesBanner.show, toggle: { services: { ...servicesBanner, show: !servicesBanner.show } } },
    rentals: { label: "Locação", show: rentals.show, toggle: { rentals: { ...rentals, show: !rentals.show } } },
  };
  const catalogCard = (name: string) => (
    <Card
      name={name} preview={title.join(" ")}
      value={{ kicker, title, lead, cta, contact, stats }} onSave={save}
      check={(form) => (form.title.some((row) => row.trim()) ? "" : "Escreva o título do banner.")}
    >
      {(form, edit) => (
        <>
          <BannerFields form={form} edit={edit} kickerHint={`Onde estiver escrito ${PRODUCTS_TOKEN} aparece o total de produtos da loja.`} />
          <label>
            Botão do WhatsApp
            <input value={form.contact} maxLength={L.contact} onChange={(e) => edit({ contact: e.target.value })} />
            <small>Vazio, o botão some.</small>
          </label>
          <p className={`${g.wide} ${g.sub}`}><b>Números embaixo dos botões.</b> Sem valor, o número é automático. Sem nome, ele não aparece. No celular ficam escondidos.</p>
          {form.stats.map((stat, index) => {
            const change = (patch: Partial<HomeStat>) => edit({ stats: form.stats.map((item, position) => (position === index ? { ...item, ...patch } : item)) });
            return (
              <div key={index} className={p.textStat}>
                <label>Nome do {index + 1}º número<input value={stat.label} maxLength={L.statLabel} onChange={(e) => change({ label: e.target.value })} /></label>
                <label>
                  Valor do {index + 1}º número
                  <input value={stat.value} maxLength={L.statValue} placeholder="Automático" onChange={(e) => change({ value: e.target.value })} />
                  <small>Automático: {AUTOMATIC[index]}</small>
                </label>
              </div>
            );
          })}
        </>
      )}
    </Card>
  );

  return (
    <section className={g.module} aria-labelledby="gestao-banners-texto">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-banners-texto" className={g.title}>Banners de texto</h2>
          <p className={g.sub}>Até três textos se alternam no topo da página inicial, nesta ordem. Toque em um para editar, use as setas para trocar a ordem e o olho para mostrar ou esconder.</p>
        </div>
        <a className={p.ghost} href={STORE.basePath || "/"} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />Ver a página inicial<span className={g.srOnly}> (abre em nova aba)</span></a>
      </div>

      <ol className={p.textList}>
        {order.map((key, index) => {
          const { label, show, toggle } = banners[key];
          const name = `${index + 1}. ${label}`;
          const next = (step: -1 | 1) => {
            const list = [...order];
            [list[index], list[index + step]] = [list[index + step], list[index]];
            return list;
          };
          return (
            <li key={key} data-off={!show || undefined}>
              {key === "catalog" && catalogCard(name)}
              {key === "services" && <TextBannerCard name={name} field="services" value={servicesBanner} onSave={save} hint={noServices ? "Nenhum serviço na loja: o banner só aparece quando houver um." : ""} />}
              {key === "rentals" && <TextBannerCard name={name} field="rentals" value={rentals} onSave={save} hint="Só aparece se houver ferramenta para locação na loja." />}
              <div className={p.textTools}>
                <button type="button" className={p.ghost} aria-pressed={show} disabled={busy} onClick={() => apply(toggle, `${label}: ${show ? "escondido" : "aparece"} na página inicial.`)}>
                  {show ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                  <span className={g.srOnly}>Banner {label}: </span>{show ? "Aparece" : "Escondido"}
                </button>
                <button type="button" className={p.ghost} disabled={busy || index === 0} aria-label={`Subir ${label}`} title="Subir" onClick={() => apply({ order: next(-1) }, "Ordem salva.")}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" className={p.ghost} disabled={busy || index === order.length - 1} aria-label={`Descer ${label}`} title="Descer" onClick={() => apply({ order: next(1) }, "Ordem salva.")}><ArrowDown size={16} aria-hidden="true" /></button>
              </div>
            </li>
          );
        })}
      </ol>
      {error && <p className={s.fieldError} role="alert">{error}</p>}
      <p className={g.notice} role="status">{notice || (order.some((key) => banners[key].show) ? "" : "Todos escondidos: o topo mostra só os banners de produto.")}</p>

      <h3 className={p.textSection}>Avisos do topo</h3>

      <Card
        name="Aviso de entrega" preview={texts.notice.title || "Sem texto"} on={texts.notice.show && Boolean(texts.notice.title)} status={texts.notice.show && texts.notice.title ? "Aparece" : "Escondido"}
        value={{ notice: texts.notice }} onSave={save}
      >
        {({ notice: form }, edit) => (
          <>
            <label className={g.check}><input type="checkbox" checked={form.show} onChange={(e) => edit({ notice: { ...form, show: e.target.checked } })} />Mostrar na página inicial</label>
            <label className={g.wide}>Aviso<input value={form.title} maxLength={L.noticeTitle} onChange={(e) => edit({ notice: { ...form, title: e.target.value } })} /></label>
            <label className={g.wide}>Complemento<input value={form.text} maxLength={L.noticeText} onChange={(e) => edit({ notice: { ...form, text: e.target.value } })} /></label>
          </>
        )}
      </Card>

      <Card name="Faixa laranja rolante" preview={ticker.join(" · ") || "Só os departamentos"} status="Sempre aparece" on value={{ ticker }} onSave={save}>
        {(form, edit) => (
          <label className={g.wide}>
            Frases (uma por linha, até {L.ticker})
            <textarea rows={4} value={form.ticker.join("\n")} onChange={(e) => edit({ ticker: rows(e.target.value) })} />
            <small>Depois delas entram os nomes dos departamentos.</small>
          </label>
        )}
      </Card>
    </section>
  );
}

type Save = (patch: Partial<HomeTexts>) => Promise<boolean>;

/** Cartão que abre e fecha, com rascunho e botão de salvar próprios. `value` são os campos que ele edita. */
function Card<T extends object>({ name, preview, status, on, value, check, onSave, children }: {
  name: string;
  preview: string;
  /** Etiqueta à direita. Sem ela, só aparece "Não salvo" quando há rascunho. */
  status?: string;
  on?: boolean;
  value: T;
  check?: (form: T) => string;
  onSave: (form: T) => Promise<boolean>;
  children: (form: T, edit: (patch: Partial<T>) => void) => ReactNode;
}) {
  const [draft, setDraft] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const form = draft ?? value;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(value);

  function edit(patch: Partial<T>) {
    setDraft({ ...form, ...patch });
    setNotice("");
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = check?.(form) ?? "";
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError("");
    try {
      if (!(await onSave(form))) return;
      setDraft(null);
      setNotice("Salvo. A página inicial já mostra a mudança.");
    } catch {
      setError("Não foi possível salvar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className={p.textCard}>
      <summary>
        <span className={p.textCardName}><b>{name}</b><small>{preview}</small></span>
        {(dirty || status) && <span className={p.textCardStatus} data-on={on || undefined}>{dirty ? "Não salvo" : status}</span>}
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <form onSubmit={submit} noValidate>
        <div className={g.formGrid}>{children(form, edit)}</div>
        {error && <p className={s.fieldError} role="alert">{error}</p>}
        <p className={g.notice} role="status">{notice}</p>
        <div className={g.formActions}>
          <button type="submit" className={g.primary} disabled={busy || !dirty}>{busy ? "Salvando…" : "Salvar"}</button>
          {dirty && <button type="button" className={g.ghost} disabled={busy} onClick={() => { setDraft(null); setError(""); }}>Desfazer</button>}
        </div>
      </form>
    </details>
  );
}

/** Serviços e Locação: os mesmos campos. Mostrar ou esconder fica fora do rascunho, no botão ao lado do cartão. */
function TextBannerCard({ name, field, value, onSave, hint }: {
  name: string; field: "services" | "rentals"; value: TextBanner; onSave: Save; hint?: string;
}) {
  const { show, ...fields } = value;
  return (
    <Card
      name={name} preview={value.title.join(" ")} value={fields} onSave={(form) => onSave({ [field]: { ...form, show } })}
      check={(form) => (form.title.some((row) => row.trim()) ? "" : "Escreva o título do banner.")}
    >
      {(form, edit) => (
        <>
          {hint && <p className={`${g.wide} ${g.sub}`}>{hint}</p>}
          <BannerFields form={form} edit={edit} />
        </>
      )}
    </Card>
  );
}

type Fields = Pick<TextBanner, "kicker" | "title" | "lead" | "cta">;

function BannerFields({ form, edit, kickerHint }: { form: Fields; edit: (patch: Partial<Fields>) => void; kickerHint?: string }) {
  return (
    <>
      <label className={g.wide}>
        Título (uma frase por linha, até {L.titleLines})
        <textarea rows={3} value={form.title.join("\n")} onChange={(e) => edit({ title: rows(e.target.value) })} />
        <small>A 2ª linha fica em laranja e as seguintes em contorno. Até {L.titleLine} letras por linha.</small>
      </label>
      <label className={g.wide}>Texto<textarea rows={2} value={form.lead} maxLength={L.lead} onChange={(e) => edit({ lead: e.target.value })} /></label>
      <label className={g.wide}>
        Linha pequena de cima
        <input value={form.kicker} maxLength={L.kicker} onChange={(e) => edit({ kicker: e.target.value })} />
        {kickerHint && <small>{kickerHint}</small>}
      </label>
      <label>Texto do botão<input value={form.cta} maxLength={L.cta} onChange={(e) => edit({ cta: e.target.value })} /></label>
    </>
  );
}
