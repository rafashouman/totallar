"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import s from "./ferragem.module.css";

const ZOOMS = [1, 1.75, 2.5, 3.5] as const;
const scrollStyle = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** Fotos da página do produto: carrossel com miniaturas, lupa ao passar o mouse e tela cheia com zoom. */
export function ProductGallery({ photos, name }: { photos: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const track = useRef<HTMLUListElement>(null);
  const many = photos.length > 1;

  function go(next: number, behavior: ScrollBehavior = scrollStyle()) {
    const list = track.current;
    const target = (next + photos.length) % photos.length;
    setIndex(target);
    list?.scrollTo({ left: target * list.clientWidth, behavior });
  }

  function onScroll() {
    const list = track.current;
    if (!list?.clientWidth) return;
    // Só atualiza quando a rolagem (arrastar no celular) parou numa foto.
    const position = list.scrollLeft / list.clientWidth;
    if (Math.abs(position - Math.round(position)) < 0.05) setIndex(Math.round(position));
  }

  function magnify(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--zx", `${((event.clientX - box.left) / box.width) * 100}%`);
    event.currentTarget.style.setProperty("--zy", `${((event.clientY - box.top) / box.height) * 100}%`);
    event.currentTarget.dataset.lens = "";
  }

  function keys(event: KeyboardEvent) {
    if (!many || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    go(index + (event.key === "ArrowLeft" ? -1 : 1));
  }

  return (
    <div className={s.gallery} role="group" aria-roledescription="carrossel" aria-label={`Fotos de ${name}`}>
      <div className={s.galleryStage} onKeyDown={keys}>
        <ul ref={track} className={s.galleryTrack} onScroll={onScroll}>
          {photos.map((path, position) => (
            <li key={path} inert={position !== index}>
              <button
                type="button" className={s.gallerySlide} aria-label={`Ampliar a foto ${position + 1} de ${photos.length}`}
                onClick={() => setOpen(true)} onPointerMove={magnify}
                onPointerLeave={(event) => { delete event.currentTarget.dataset.lens; }}
              >
                <Image
                  src={path} alt={many ? `${name}, foto ${position + 1}` : name} fill sizes="(min-width: 900px) 1200px, 100vw"
                  loading={position === 0 ? "eager" : "lazy"} fetchPriority={position === 0 ? "high" : "auto"}
                />
              </button>
            </li>
          ))}
        </ul>
        <span className={s.galleryHint} aria-hidden="true"><ZoomIn size={16} />Ampliar</span>
        {many && (
          <>
            <button type="button" className={s.galleryArrow} data-side="prev" onClick={() => go(index - 1)} aria-label="Foto anterior"><ChevronLeft size={22} aria-hidden="true" /></button>
            <button type="button" className={s.galleryArrow} data-side="next" onClick={() => go(index + 1)} aria-label="Próxima foto"><ChevronRight size={22} aria-hidden="true" /></button>
            <p className={s.galleryCount} aria-live="polite">{index + 1}/{photos.length}</p>
          </>
        )}
      </div>

      {many && (
        <ul className={s.galleryThumbs}>
          {photos.map((path, position) => (
            <li key={path}>
              <button type="button" aria-current={position === index || undefined} aria-label={`Ver a foto ${position + 1}`} onClick={() => go(position)}>
                <Image src={path} alt="" fill sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && <Lightbox photos={photos} name={name} index={index} onIndex={(next) => go(next, "auto")} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Tela cheia. Clique alterna o zoom; com zoom, arraste (mouse ou dedo) para andar pela foto. */
function Lightbox({ photos, name, index, onIndex, onClose }: {
  photos: string[]; name: string; index: number; onIndex: (next: number) => void; onClose: () => void;
}) {
  const [level, setLevel] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLDivElement>(null);
  /** Ponto da foto (0 a 1) que deve ficar no meio depois de mudar o zoom. */
  const focus = useRef({ x: 0.5, y: 0.5 });
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const moved = useRef(false);
  const zoom = ZOOMS[level];
  const many = photos.length > 1;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = before; };
  }, []);

  useEffect(() => {
    const box = view.current;
    if (!box) return;
    box.scrollLeft = focus.current.x * box.scrollWidth - box.clientWidth / 2;
    box.scrollTop = focus.current.y * box.scrollHeight - box.clientHeight / 2;
  }, [level]);

  function change(next: number, at?: { x: number; y: number }) {
    const box = view.current;
    focus.current = at ?? (box ? { x: (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth, y: (box.scrollTop + box.clientHeight / 2) / box.scrollHeight } : { x: 0.5, y: 0.5 });
    setLevel(Math.min(ZOOMS.length - 1, Math.max(0, next)));
  }

  function turn(step: number) {
    focus.current = { x: 0.5, y: 0.5 };
    setLevel(0);
    onIndex((index + step + photos.length) % photos.length);
  }

  function click(event: MouseEvent<HTMLDivElement>) {
    if (moved.current) { moved.current = false; return; }
    const box = event.currentTarget.firstElementChild!.getBoundingClientRect();
    change(level ? 0 : 2, { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    moved.current = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop, moved: false };
  }

  function pan(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 5) return;
    if (!start.moved) { start.moved = true; moved.current = true; event.currentTarget.setPointerCapture(event.pointerId); }
    event.currentTarget.scrollLeft = start.left - dx;
    event.currentTarget.scrollTop = start.top - dy;
  }

  const release = () => { drag.current = null; };

  function keys(event: KeyboardEvent) {
    // As teclas ficam na tela cheia; o carrossel de trás não deve reagir junto.
    event.stopPropagation();
    if (event.key === "+" || event.key === "=") change(level + 1);
    else if (event.key === "-") change(level - 1);
    else if (many && !level && event.key === "ArrowLeft") turn(-1);
    else if (many && !level && event.key === "ArrowRight") turn(1);
  }

  return (
    <dialog ref={dialog} className={s.lightbox} aria-label={`Foto ampliada de ${name}`} onClose={onClose} onKeyDown={keys}>
      <div className={s.lightboxBar}>
        <p aria-live="polite">{many ? `${index + 1}/${photos.length} · ` : ""}{Math.round(zoom * 100)}%</p>
        <button type="button" onClick={() => change(level - 1)} disabled={level === 0} aria-label="Diminuir o zoom"><ZoomOut size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => change(level + 1)} disabled={level === ZOOMS.length - 1} aria-label="Aumentar o zoom"><ZoomIn size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Fechar"><X size={22} aria-hidden="true" /></button>
      </div>
      <div className={s.lightboxStage}>
        <div
          ref={view} className={s.lightboxView} data-zoomed={level > 0 || undefined} tabIndex={0}
          onClick={click} onPointerDown={down} onPointerMove={pan} onPointerUp={release} onPointerCancel={release}
        >
          <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
            <Image key={photos[index]} src={photos[index]} alt={name} fill unoptimized draggable={false} />
          </div>
        </div>
        {many && (
          <>
            <button type="button" className={s.galleryArrow} data-side="prev" onClick={() => turn(-1)} aria-label="Foto anterior"><ChevronLeft size={22} aria-hidden="true" /></button>
            <button type="button" className={s.galleryArrow} data-side="next" onClick={() => turn(1)} aria-label="Próxima foto"><ChevronRight size={22} aria-hidden="true" /></button>
          </>
        )}
      </div>
      <p className={s.lightboxHelp}>Clique ou use os botões para ampliar. Com zoom, arraste para ver os detalhes.</p>
    </dialog>
  );
}
