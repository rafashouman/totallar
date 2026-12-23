"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { loadFerragemBanners, saveFerragemBanners } from "@/app/actions/ferragemBanners";
import g from "@/components/gestao/gestao.module.css";
import { BANNER_LABEL_MAX, BANNER_MAX, defaultLabel, type Banner } from "./banner-model";
import { STORE, discountPercent, money, productPhotos } from "./catalog-data";
import { normalize } from "./panel-utils";
import type { AdminProduct } from "./product-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const RESULTS = 8;

/** Gerenciador de banners: escolhe quais produtos aparecem no carrossel do topo da home. */
export function BannersTab({ products, onExpired }: { products: readonly AdminProduct[] | null; onExpired: () => void }) {
  const [saved, setSaved] = useState<Banner[] | null>(null);
  const [list, setList] = useState<Banner[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    loadFerragemBanners()
      .then((value) => {
        if (!alive) return;
        if (value === null) { onExpired(); return; }
        setSaved(value);
        setList(value);
      })
      .catch(() => { if (alive) setError("Não conseguimos buscar os banners. Confira a internet e o banco de dados."); });
    return () => { alive = false; };
  }, [onExpired]);

  if (!saved || !products) {
    return error ? <p className={s.fieldError} role="alert">{error}</p> : <p className={g.empty}>Carregando os banners…</p>;
  }

  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const chosen = new Set(list.map((banner) => banner.slug));
  const dirty = JSON.stringify(list) !== JSON.stringify(saved);
  const full = list.length >= BANNER_MAX;
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const found = terms.length
    ? products.filter((product) => !chosen.has(product.slug) && terms.every((term) => normalize(`${product.name} ${product.sku} ${product.brand}`).includes(term)))
    : [];

  function edit(next: Banner[]) {
    setList(next);
    setNotice("");
    setError("");
  }
  const patch = (slug: string, change: Partial<Banner>) => edit(list.map((banner) => (banner.slug === slug ? { ...banner, ...change } : banner)));
  function move(index: number, step: -1 | 1) {
    const next = [...list];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    edit(next);
  }

  async function save() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveFerragemBanners(list);
      if (!result) { onExpired(); return; }
      setSaved(result);
      setList(result);
      setNotice(result.length ? "Banners salvos. A home já mostra o novo carrossel." : "Banners salvos. Sem produtos indicados, a home mostra a foto padrão.");
    } catch {
      setError("Não foi possível salvar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={g.module} aria-labelledby="gestao-banners">
      <div className={g.moduleHead}>
        <div>
          <h2 id="gestao-banners" className={g.title}>Banners de produto</h2>
          <p className={g.sub}>Produtos que passam ao lado dos textos, no topo da página inicial, na ordem abaixo. Até {BANNER_MAX}. Com a lista vazia, aparece a foto padrão, sem mini-banner.</p>
        </div>
        <a className={p.ghost} href={STORE.basePath || "/"} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />Ver a home<span className={s.srOnly}> (abre em nova aba)</span></a>
      </div>

      <div className={p.bannerAdd}>
        <label className={g.search}>
          <span className={g.srOnly}>Buscar produto para o carrossel</span>
          <input type="search" value={query} disabled={full} onChange={(event) => setQuery(event.target.value)} placeholder={full ? `Limite de ${BANNER_MAX} banners. Tire um para incluir outro.` : "Incluir produto: nome, código ou marca"} autoComplete="off" />
        </label>
        {!full && terms.length > 0 && (
          <ul className={p.bannerFound}>
            {found.length === 0 && <li className={p.muted}>Nenhum produto fora da lista com essa busca.</li>}
            {found.slice(0, RESULTS).map((product) => {
              const blocked = !product.active ? "fora da loja" : !product.image ? "sem foto" : "";
              return (
                <li key={product.slug}>
                  <button type="button" disabled={Boolean(blocked)} onClick={() => { edit([...list, { slug: product.slug }]); setQuery(""); }}>
                    <Plus size={16} aria-hidden="true" />
                    <span><b>{product.name}</b><small>{product.sku} · {money(product.cashPrice)}{blocked && ` · ${blocked}`}</small></span>
                  </button>
                </li>
              );
            })}
            {found.length > RESULTS && <li className={p.muted}>Mais {found.length - RESULTS}. Refine a busca.</li>}
          </ul>
        )}
      </div>

      {list.length === 0 && <p className={g.empty}>Nenhum produto indicado. Busque acima para montar o carrossel.</p>}

      <ol className={p.bannerList}>
        {list.map((banner, index) => {
          const product = bySlug.get(banner.slug);
          const photos = product ? productPhotos(product) : [];
          const image = banner.image && photos.includes(banner.image) ? banner.image : photos[0];
          const name = product?.name ?? banner.slug;
          const hidden = !product ? "Produto apagado: sai da lista ao salvar." : !product.active ? "Fora da loja: não aparece na home." : !image ? "Sem foto: não aparece na home." : "";
          return (
            <li key={banner.slug} className={p.bannerCard}>
              <div className={p.bannerShot} data-fill={banner.fill || undefined}>{image && <Image src={image} alt="" fill sizes="120px" />}</div>
              <div className={p.bannerFields}>
                <p className={p.bannerName}>{index + 1}. {name}</p>
                {product && <p className={p.muted}>{money(product.cashPrice)} à vista{discountPercent(product) > 0 && ` · ${discountPercent(product)}% off`}</p>}
                {hidden && <p className={s.fieldError}>{hidden}</p>}
                {photos.length > 1 && (
                  <div className={p.bannerPhotos} role="group" aria-label={`Foto de ${name} no banner`}>
                    {photos.map((path, position) => (
                      // A primeira é a principal: sem foto fixada, o banner acompanha se ela mudar.
                      <button key={path} type="button" aria-pressed={path === image} aria-label={`Usar a foto ${position + 1}`} onClick={() => patch(banner.slug, { image: position === 0 ? undefined : path })}>
                        <Image src={path} alt="" fill sizes="52px" />
                      </button>
                    ))}
                  </div>
                )}
                {product && (
                  <>
                    <label className={p.bannerLabel}>Chamada do mini-banner
                      <input value={banner.label ?? ""} maxLength={BANNER_LABEL_MAX} placeholder={defaultLabel(discountPercent(product))} onChange={(event) => patch(banner.slug, { label: event.target.value || undefined })} />
                    </label>
                    <label className={p.bannerFill}><input type="checkbox" checked={Boolean(banner.fill)} onChange={(event) => patch(banner.slug, { fill: event.target.checked || undefined })} />Foto preenche o quadro (corta as bordas)</label>
                  </>
                )}
              </div>
              <div className={p.bannerTools}>
                <button type="button" className={p.ghost} disabled={index === 0} aria-label={`Subir ${name}`} onClick={() => move(index, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" className={p.ghost} disabled={index === list.length - 1} aria-label={`Descer ${name}`} onClick={() => move(index, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
                <button type="button" className={p.ghost} aria-label={`Tirar ${name} do carrossel`} onClick={() => edit(list.filter((item) => item.slug !== banner.slug))}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            </li>
          );
        })}
      </ol>

      {error && <p className={s.fieldError} role="alert">{error}</p>}
      <p className={g.notice} role="status">{notice || (dirty ? "Há alterações não salvas." : "")}</p>
      <div className={g.formActions}>
        <button type="button" className={g.primary} disabled={!dirty || busy} onClick={save}>{busy ? "Salvando…" : "Salvar banners"}</button>
        {dirty && <button type="button" className={g.ghost} disabled={busy} onClick={() => edit(saved)}>Descartar alterações</button>}
      </div>
    </section>
  );
}
