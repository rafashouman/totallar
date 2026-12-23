"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import v from "./servicos.module.css";

const SLIDE_MS = 8000;
const MOTION = "(prefers-reduced-motion: reduce)";

function watchMotion(notify: () => void) {
  const query = window.matchMedia(MOTION);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * Banners de texto do topo da home (catálogo, serviços…). Os slides ficam empilhados no mesmo lugar,
 * então a altura é a do maior e a página não pula ao trocar. Pausa com o mouse em cima, com o foco
 * do teclado dentro, no botão ou quando o visitante pede menos movimento. `notice` fica fixo embaixo de todos.
 */
export function HeroTextCarousel({ slides, labels, notice }: { slides: ReactNode[]; labels: string[]; notice?: ReactNode }) {
  const [current, setIndex] = useState(0);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const calm = useSyncExternalStore(watchMotion, () => window.matchMedia(MOTION).matches, () => false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const total = slides.length;
  const index = current % total;
  const paused = choice ?? calm;
  const stopped = paused || hover || focus;

  useEffect(() => {
    if (stopped || total < 2) return;
    const timer = window.setTimeout(() => setIndex((index + 1) % total), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [stopped, total, index]);

  function release(event: PointerEvent) {
    const from = start.current;
    start.current = null;
    if (!from || event.pointerType === "mouse") return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(event.clientY - from.y)) return;
    setIndex((index + (dx < 0 ? 1 : -1) + total) % total);
  }

  if (total < 2) return <div className={v.textCarousel}><div className={v.textSlides}><div className={v.textSlide} data-active="">{slides[0]}</div></div>{notice}</div>;

  return (
    <div
      className={v.textCarousel}
      role="group" aria-roledescription="carrossel" aria-label="Destaques da loja"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(true); }}
      onPointerLeave={() => setHover(false)}
      onFocus={(event) => { if (event.target.matches(":focus-visible")) setFocus(true); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false); }}
    >
      <div
        className={v.textSlides}
        onPointerDown={(event) => { start.current = { x: event.clientX, y: event.clientY }; }}
        onPointerUp={release}
        onPointerCancel={() => { start.current = null; }}
      >
        {slides.map((slide, position) => (
          <div
            key={labels[position]} className={v.textSlide} data-active={position === index || undefined} inert={position !== index}
            role="group" aria-roledescription="slide" aria-label={`${position + 1} de ${total}: ${labels[position]}`}
          >
            {slide}
          </div>
        ))}
      </div>

      {notice}

      <div className={v.textNav}>
        {labels.map((label, position) => (
          <button
            key={label} type="button" className={v.textDot} aria-current={position === index ? "true" : undefined}
            onClick={() => setIndex(position)} aria-label={`Mostrar ${label}`}
          >
            <span className={v.textDotLabel} aria-hidden="true">{String(position + 1).padStart(2, "0")} {label}</span>
            <span className={v.textDotBar} aria-hidden="true">
              {position === index && <span key={`${index}-${stopped}`} data-run={stopped ? undefined : ""} />}
            </span>
          </button>
        ))}
        <button type="button" className={v.textPause} onClick={() => setChoice(!paused)} aria-label={paused ? "Retomar os destaques" : "Pausar os destaques"}>
          {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
