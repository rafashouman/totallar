"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import p from "./painel.module.css";

/** Janela sobre o painel, com foco preso e Esc para fechar (elemento <dialog> do navegador). */
export function Dialogo({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const cancel = (event: Event) => { event.preventDefault(); close.current(); };
    dialog.addEventListener("cancel", cancel);
    return () => dialog.removeEventListener("cancel", cancel);
  }, []);

  return (
    <dialog ref={ref} className={p.dialog} data-wide={wide || undefined} aria-labelledby="dialogo-titulo">
      <div className={p.dialogHead}>
        <h2 id="dialogo-titulo">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Fechar"><X size={22} aria-hidden="true" /></button>
      </div>
      <div className={p.dialogBody}>{children}</div>
    </dialog>
  );
}
