"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import { loadFerragemServicesPage, saveFerragemServicesPage } from "@/app/actions/ferragemServicosPagina";
import g from "@/components/gestao/gestao.module.css";
import { ServiceIcon } from "./ServiceIcon";
import type { AdminService } from "./service-form";
import { SERVICES_PAGE_LIMITS as L, parseServicesPage, type ServicesPage } from "./services-page-model";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

/** No formulário o título é texto livre, uma frase por linha. */
type Form = { title: string; lead: string; cta: string; home: boolean };

const toForm = (page: ServicesPage): Form => ({ title: page.title.join("\n"), lead: page.lead, cta: page.cta, home: page.home });

/** Texto do banner da home e do topo da página /servicos. Os serviços listados vêm da aba Serviços. */
export function ServicesPageTab({ services, onServices, onExpired }: {
  services: readonly AdminService[] | null;
  onServices: () => void;
  onExpired: () => void;
}) {
  const [saved, setSaved] = useState<Form | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    loadFerragemServicesPage()
      .then((value) => {
        if (!alive) return;
        if (value === null) { onExpired(); return; }
        setSaved(toForm(value));
        setForm(toForm(value));
      })
      .catch(() => { if (alive) setError("Não conseguimos buscar a página de serviços. Confira a internet e o banco de dados."); });
    return () => { alive = false; };
  }, [onExpired]);

  if (!form || !saved) {
    return error ? <p className={s.fieldError} role="alert">{error}</p> : <p className={g.empty}>Carregando a página de serviços…</p>;
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const shown = (services ?? []).filter((service) => service.active);

  function edit(patch: Partial<Form>) {
    setForm((current) => current && { ...current, ...patch });
    setNotice("");
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form!.title.trim()) { setError("Escreva o título do banner (uma frase por linha)."); return; }
    setBusy(true);
    setError("");
    try {
      const result = await saveFerragemServicesPage(parseServicesPage(form));
      if (!result.ok) {
        if (result.reason === "expirou") onExpired(); else setError(result.message ?? "Não foi possível salvar.");
        return;
      }
      setSaved(toForm(result.page));
      setForm(toForm(result.page));
      setNotice("Salvo. A home e a página de serviços já mostram o texto novo.");
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={g.module} onSubmit={save} noValidate aria-labelledby="gestao-pagina-servicos">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-pagina-servicos" className={g.title}>Página de serviços</h2>
          <p className={g.sub}>
            Este texto aparece como banner no topo da página inicial, com o botão para a página de serviços, e no começo dessa página.
            Os serviços listados são os da aba Serviços que estão na loja.
          </p>
        </div>
        <div className={g.formActions}>
          <a className={p.ghost} href="/servicos" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Ver a página<span className={g.srOnly}> (abre em nova aba)</span></a>
        </div>
      </div>

      <div className={g.productForm}>
        <h3>Banner e topo da página</h3>
        <div className={g.formGrid}>
          <label className={g.wide}>
            Título (uma frase por linha, até {L.titleLines})
            <textarea rows={3} value={form.title} onChange={(e) => edit({ title: e.target.value })} placeholder={"Você escolhe.\nA gente entrega.\nNossos parceiros instalam."} />
            <small>A 2ª linha fica em laranja e as seguintes em contorno, como no banner da loja. Até {L.titleLine} letras por linha.</small>
          </label>
          <label className={g.wide}>
            Texto
            <textarea rows={2} value={form.lead} maxLength={L.lead} onChange={(e) => edit({ lead: e.target.value })} />
          </label>
          <label>
            Texto do botão
            <input value={form.cta} maxLength={L.cta} onChange={(e) => edit({ cta: e.target.value })} placeholder="Conheça nossos serviços" />
          </label>
          <label className={g.check}>
            <input type="checkbox" checked={form.home} onChange={(e) => edit({ home: e.target.checked })} />
            Mostrar como banner na página inicial (alterna com o banner do catálogo)
          </label>
        </div>
        {error && <p className={s.fieldError} role="alert">{error}</p>}
        <p className={g.notice} role="status">{notice}</p>
        <div className={g.formActions}>
          <button type="submit" className={g.primary} disabled={busy || !dirty}>{busy ? "Salvando…" : dirty ? "Salvar alterações" : "Tudo salvo"}</button>
          {dirty && <button type="button" className={g.ghost} onClick={() => { setForm(saved); setError(""); }}>Desfazer</button>}
        </div>
      </div>

      <div className={g.moduleHead}>
        <div>
          <h3 className={g.title}>Serviços na página ({shown.length})</h3>
          <p className={g.sub}>
            {shown.length
              ? "Na ordem da aba Serviços. Para mudar nome, ícone, preço ou o que está incluído, edite lá."
              : "Nenhum serviço na loja ainda: sem serviço, o banner não aparece na home e a página fica com um aviso. Cadastre na aba Serviços."}
          </p>
        </div>
        <button type="button" className={p.ghost} onClick={onServices}>Editar os serviços</button>
      </div>
      {shown.length > 0 && (
        <ul className={g.chips}>
          {shown.map((service) => (
            <li key={service.slug} className={g.chip} style={{ paddingRight: 12 }}>
              <ServiceIcon icon={service.icon ?? "wrench"} size={16} />{service.name}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
