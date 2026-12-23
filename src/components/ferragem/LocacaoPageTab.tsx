"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import { loadFerragemRentalPage, saveFerragemRentalPage } from "@/app/actions/ferragemLocacao";
import g from "@/components/gestao/gestao.module.css";
import { RENTAL_PAGE_LIMITS as L, type RentalPage } from "./rental-model";

/** No formulário, título e informações são texto livre, um item por linha. */
type Form = { kicker: string; title: string; lead: string; cta: string; info: string };
const toForm = (page: RentalPage): Form => ({ kicker: page.kicker, title: page.title.join("\n"), lead: page.lead, cta: page.cta, info: page.info.join("\n") });

/** Texto do topo de /locacao e das informações importantes. */
export function LocacaoPageTab({ onExpired }: { onExpired: () => void }) {
  const [saved, setSaved] = useState<Form | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    loadFerragemRentalPage()
      .then((page) => {
        if (!alive) return;
        if (!page) { onExpired(); return; }
        setSaved(toForm(page));
        setForm(toForm(page));
      })
      .catch(() => { if (alive) setNotice("Não conseguimos buscar o texto. Confira a internet e o banco de dados."); });
    return () => { alive = false; };
  }, [onExpired]);

  if (!form) return <p className={g.empty} role="status">{notice || "Carregando a página de locação…"}</p>;

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  function edit(patch: Partial<Form>) {
    setForm((current) => current && { ...current, ...patch });
    setNotice("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form!.title.trim()) { setNotice("Escreva o título (uma frase por linha)."); return; }
    setBusy(true);
    try {
      const page = await saveFerragemRentalPage(form);
      if (!page) { onExpired(); return; }
      setSaved(toForm(page));
      setForm(toForm(page));
      setNotice("Salvo. A página de locação já mostra o texto novo.");
    } catch {
      setNotice("Não foi possível salvar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={g.module} onSubmit={save} noValidate aria-labelledby="gestao-pagina-locacao">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-pagina-locacao" className={g.title}>Página de locação</h2>
          <p className={g.sub}>Texto do começo da página de locação e das informações importantes. O banner da página inicial é editado em Banners, na parte de texto.</p>
        </div>
        <a className={g.ghost} href="/locacao" target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" /> Ver a página<span className={g.srOnly}> (abre em nova aba)</span></a>
      </div>
      <div className={g.productForm}>
        <div className={g.formGrid}>
          <label className={g.wide}>Linha pequena de cima<input maxLength={L.kicker} value={form.kicker} onChange={(e) => edit({ kicker: e.target.value })} /></label>
          <label className={g.wide}>
            Título (uma frase por linha, até {L.titleLines})
            <textarea rows={3} value={form.title} onChange={(e) => edit({ title: e.target.value })} />
            <small>A 2ª linha fica em laranja e as seguintes em contorno. Até {L.titleLine} letras por linha.</small>
          </label>
          <label className={g.wide}>Texto<textarea rows={2} maxLength={L.lead} value={form.lead} onChange={(e) => edit({ lead: e.target.value })} /></label>
          <label>Texto do botão<input maxLength={L.cta} value={form.cta} onChange={(e) => edit({ cta: e.target.value })} /></label>
          <label className={g.wide}>Informações importantes (uma por linha, até {L.info})<textarea rows={9} value={form.info} onChange={(e) => edit({ info: e.target.value })} /></label>
        </div>
        <p className={g.notice} role="status">{notice}</p>
        <div className={g.formActions}>
          <button type="submit" className={g.primary} disabled={busy || !dirty}>{busy ? "Salvando…" : dirty ? "Salvar alterações" : "Tudo salvo"}</button>
          {dirty && <button type="button" className={g.ghost} onClick={() => { setForm(saved); setNotice(""); }}>Desfazer</button>}
        </div>
      </div>
    </form>
  );
}
