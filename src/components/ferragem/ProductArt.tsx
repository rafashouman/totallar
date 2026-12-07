import Image from "next/image";
import {
  BrickWall, Brush, Cable, Construction, Container, Drill, Droplets, Fan, Hammer, KeyRound, LampCeiling,
  Layers, Lightbulb, Lock, Nut, PaintBucket, Plug, Ruler, Scissors, Shovel, ShowerHead, SprayCan, Sprout,
  Toolbox, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import { NO_PHOTO, type IconKey, type Product } from "./catalog-data";
import s from "./ferragem.module.css";

export const ICONS: Record<IconKey, LucideIcon> = {
  hammer: Hammer, wrench: Wrench, ruler: Ruler, drill: Drill, zap: Zap, plug: Plug, cable: Cable,
  lightbulb: Lightbulb, shower: ShowerHead, droplets: Droplets, paint: PaintBucket, brush: Brush,
  spray: SprayCan, brick: BrickWall, shovel: Shovel, construction: Construction, bolt: Nut, lock: Lock,
  key: KeyRound, sprout: Sprout, scissors: Scissors, toolbox: Toolbox, fan: Fan, lamp: LampCeiling,
  container: Container, layers: Layers,
};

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
