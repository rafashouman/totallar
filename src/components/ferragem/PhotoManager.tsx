"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, ImageUp, Star, Trash2 } from "lucide-react";
import { LIMITS, type ProductInput } from "./product-form";
import p from "./painel.module.css";

type Photos = Pick<ProductInput, "image" | "images">;

/** Fotos do produto no painel: enviar várias, escolher a principal, mudar a ordem e tirar. */
export function PhotoManager({ input, uploading, onUpload, onChange }: {
  input: ProductInput;
  /** Texto do envio em andamento; vazio quando não há envio. */
  uploading: string;
  onUpload: (files: File[]) => void;
  onChange: (change: (current: Photos) => Photos) => void;
}) {
  const { image, images } = input;

  function move(index: number, step: -1 | 1) {
    onChange((current) => {
      const next = [...current.images];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return { image: current.image, images: next };
    });
  }

  function remove(path: string) {
    onChange((current) => {
      const next = current.images.filter((item) => item !== path);
      return { image: current.image === path ? next[0] ?? "" : current.image, images: next };
    });
  }

  return (
    <div className={p.photoField}>
      <p className={p.photoLegend}>Fotos ({images.length} de {LIMITS.images})</p>
      {images.length > 0 && (
        <ul className={p.photoGrid}>
          {images.map((path, index) => {
            const main = path === image;
            const name = `foto ${index + 1}`;
            return (
              <li key={path} className={p.photoItem} data-main={main || undefined}>
                <div className={p.photoPreview}>
                  <Image src={path} alt={`Foto ${index + 1} do produto`} fill sizes="160px" />
                  {main && <span className={p.photoTag}>Principal</span>}
                </div>
                <div className={p.photoTools}>
                  <button type="button" aria-pressed={main} title="Usar como principal" aria-label={`Usar a ${name} como principal`} onClick={() => onChange((current) => ({ image: path, images: current.images }))}><Star size={16} aria-hidden="true" /></button>
                  <button type="button" disabled={index === 0} title="Mover para antes" aria-label={`Mover a ${name} para antes`} onClick={() => move(index, -1)}><ArrowLeft size={16} aria-hidden="true" /></button>
                  <button type="button" disabled={index === images.length - 1} title="Mover para depois" aria-label={`Mover a ${name} para depois`} onClick={() => move(index, 1)}><ArrowRight size={16} aria-hidden="true" /></button>
                  <button type="button" title="Tirar foto" aria-label={`Tirar a ${name}`} onClick={() => remove(path)}><Trash2 size={16} aria-hidden="true" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {images.length < LIMITS.images && (
        <label className={p.photoButton}>
          <ImageUp size={18} aria-hidden="true" />{uploading || (images.length ? "Adicionar fotos" : "Enviar fotos")}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={Boolean(uploading)} onChange={(event) => { onUpload([...(event.target.files ?? [])]); event.target.value = ""; }} />
        </label>
      )}
      <small>JPG, PNG ou WebP, até 12 MB cada. A foto marcada com a estrela é a principal: aparece na vitrine e abre primeiro na página do produto. Sem foto, aparece o ícone.</small>
    </div>
  );
}
