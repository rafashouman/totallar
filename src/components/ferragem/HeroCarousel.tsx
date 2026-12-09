"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { HeroSlide } from "./banner-model";
import { hasPriceRange, discountPercent, money, productPath } from "./catalog-data";
import s from "./ferragem.module.css";

const SLIDE_MS = 5000;
const MOTION = "(prefers-reduced-motion: reduce)";

function watchMotion(notify: () => void) {
  const query = window.matchMedia(MOTION);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * Carrossel do topo com os produtos indicados no painel: foto grande e mini-banner com nome e preço.
 * Pausa com o mouse em cima, com o foco do teclado dentro, no botão ou quando o visitante pede menos movimento.
 */
export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [current, setIndex] = useState(0);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const calm = useSyncExternalStore(watchMotion, () => window.matchMedia(MOTION).matches, () => false);
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const total = slides.length;
  const index = current % total;
  const paused = choice ?? calm;
  const stopped = paused || hover || focus;
  const many = total > 1;

  const go = (step: number) => setIndex((index + step + total) % total);

  useEffect(() => {
    if (stopped || total < 2) return;
    const timer = window.setTimeout(() => setIndex((index + 1) % total), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [stopped, total, index]);

  function release(event: PointerEvent) {
    const from = start.current;
    start.current = null;
    if (from === null || !many || Math.abs(event.clientX - from) < 40) return;
    swiped.current = true;
    go(event.clientX < from ? 1 : -1);
  }

  const { product, image, label } = slides[index];
  const off = discountPercent(product);

  return (
    <div
      className={s.bannerMedia} data-parallax data-carousel
      role="group" aria-roledescription="carrossel" aria-label="Produtos em destaque"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(true); }}
      onPointerLeave={() => setHover(false)}
      onFocus={(event) => { if (event.target.matches(":focus-visible")) setFocus(true); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false); }}
    >
      <div
        className={s.bannerPhoto}
        onPointerDown={(event) => { start.current = event.clientX; swiped.current = false; }}
        onPointerUp={release}
        onPointerCancel={() => { start.current = null; }}
        onClickCapture={(event) => { if (swiped.current) { event.preventDefault(); swiped.current = false; } }}
      >
        {slides.map((slide, position) => (
          // O mini-banner já é o link para o teclado e leitores de tela; a foto é um atalho para o mouse e o dedo.
          <Link
            key={slide.product.slug} href={productPath(slide.product)} className={s.heroSlide}
            data-active={position === index || undefined} data-fill={slide.fill || undefined}
            inert={position !== index} tabIndex={-1} draggable={false}
          >
            <span className={s.heroShot}>
              <Image
                src={slide.image} alt={slide.product.name} fill sizes="(min-width: 900px) 46vw, 100vw" draggable={false}
                loading={position === 0 ? "eager" : "lazy"} fetchPriority={position === 0 ? "high" : "auto"}
              />
            </span>
          </Link>
        ))}
      </div>
      <span className={s.tape} aria-hidden="true" />
      <span className={s.ruler} aria-hidden="true" />

      <div className={s.deal}>
        <div className={s.dealHead}>
          <span className={s.dealLive} aria-hidden="true" />
          <span className={s.dealLabel}>{label}</span>
          {many && (
            <span className={s.dealControls}>
              <span className={s.dealCount} aria-hidden="true">{String(index + 1).padStart(2, "0")}/{String(total).padStart(2, "0")}</span>
              <button type="button" className={s.dealButton} onClick={() => go(-1)} aria-label="Produto anterior"><ChevronLeft size={16} aria-hidden="true" /></button>
              <button type="button" className={s.dealButton} onClick={() => setChoice(!paused)} aria-label={paused ? "Retomar o carrossel" : "Pausar o carrossel"}>
                {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
              </button>
              <button type="button" className={s.dealButton} onClick={() => go(1)} aria-label="Próximo produto"><ChevronRight size={16} aria-hidden="true" /></button>
            </span>
          )}
        </div>
        <Link href={productPath(product)} className={s.dealBody} key={product.slug}>
          <span className={s.dealThumb}>
            <Image src={image} alt="" fill sizes="88px" />
          </span>
          <span className={s.dealText}>
            <span className={s.dealName}>{product.name}</span>
            <span className={s.dealPrices}>
              {off > 0 && product.listPrice ? <s>{money(product.listPrice)}</s> : null}
              <strong>{hasPriceRange(product) ? <small>a partir de </small> : null}{money(product.cashPrice)}</strong>
            </span>
          </span>
          {off > 0 && <span className={s.dealOff}>-{off}%</span>}
        </Link>
        {many && (
          <div className={s.dealBar} aria-hidden="true">
            <span key={`${product.slug}-${stopped}`} data-run={stopped ? undefined : ""} />
          </div>
        )}
      </div>
    </div>
  );
}
