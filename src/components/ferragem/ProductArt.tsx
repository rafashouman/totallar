import Image from "next/image";
import {
  BrickWall, Brush, Cable, Construction, Container, Drill, Droplets, Fan, Hammer, KeyRound, LampCeiling,
  Layers, Lightbulb, Lock, Nut, PaintBucket, Plug, Ruler, Scissors, Shovel, ShowerHead, SprayCan, Sprout,
  Toolbox, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import { NO_PHOTO, type Category, type IconKey, type Product } from "./catalog-data";
import s from "./ferragem.module.css";

export const ICONS: Record<IconKey, LucideIcon> = {
  hammer: Hammer, wrench: Wrench, ruler: Ruler, drill: Drill, zap: Zap, plug: Plug, cable: Cable,
  lightbulb: Lightbulb, shower: ShowerHead, droplets: Droplets, paint: PaintBucket, brush: Brush,
  spray: SprayCan, brick: BrickWall, shovel: Shovel, construction: Construction, bolt: Nut, lock: Lock,
  key: KeyRound, sprout: Sprout, scissors: Scissors, toolbox: Toolbox, fan: Fan, lamp: LampCeiling,
  container: Container, layers: Layers,
};

/** Ícone da categoria: o enviado pela loja ou, sem ele, o ícone escolhido da lista. Sempre decorativo. */
export function CategoryIcon({ category, size, className, strokeWidth }: { category: Pick<Category, "icon" | "iconImage">; size: number; className?: string; strokeWidth?: number }) {
  if (category.iconImage) {
    return <Image src={category.iconImage} alt="" width={size} height={size} className={className} style={{ objectFit: "contain" }} unoptimized aria-hidden="true" />;
  }
  const Icon = ICONS[category.icon];
  return Icon ? <Icon size={size} className={className} strokeWidth={strokeWidth} aria-hidden="true" /> : null;
}

/** Foto principal do produto ou, sem foto, a imagem padrão da loja. */
export function ProductArt({ product, size = "card", priority = false }: { product: Product; size?: "card" | "large"; priority?: boolean }) {
  return (
    <div className={`${s.art} ${size === "large" ? s.artLarge : ""}`}>
      <Image
        src={product.image || NO_PHOTO}
        alt={product.image ? product.name : `${product.name} (sem foto)`}
        fill
        sizes={size === "large" ? "(min-width: 900px) 520px, 100vw" : "(min-width: 900px) 260px, 50vw"}
        priority={priority}
      />
    </div>
  );
}
