import { ConfirmarEmail } from "@/components/ferragem/ContaAcesso";
import { STORE } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Confirmar e-mail | ${STORE.name}`,
  description: "Confirme o e-mail da sua conta.",
  path: "/confirmar-email",
  noindex: true,
});

export default function Page() {
  return <div className={s.wrap}><ConfirmarEmail /></div>;
}
