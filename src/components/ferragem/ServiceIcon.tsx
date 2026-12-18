import {
  Bath, Blinds, Drill, Droplets, Fan, Faucet, Hammer, House, LampCeiling, Lightbulb, Lock, PaintBucket, Plug,
  ShowerHead, Sparkles, Toilet, Tv, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import type { ServiceIconKey } from "./services-page-model";

const ICONS: Record<ServiceIconKey, LucideIcon> = {
  shower: ShowerHead, toilet: Toilet, faucet: Faucet, droplets: Droplets, bath: Bath, wrench: Wrench, zap: Zap,
  plug: Plug, lightbulb: Lightbulb, lamp: LampCeiling, fan: Fan, tv: Tv, curtain: Blinds, paint: PaintBucket, drill: Drill, hammer: Hammer,
  lock: Lock, house: House, sparkles: Sparkles,
};

/** Ícone de um serviço da página de serviços. Sempre decorativo. */
export function ServiceIcon({ icon, size, className, strokeWidth }: { icon: ServiceIconKey; size: number; className?: string; strokeWidth?: number }) {
  const Icon = ICONS[icon] ?? Wrench;
  return <Icon size={size} className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
