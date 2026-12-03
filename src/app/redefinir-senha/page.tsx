import { RedefinirForm } from "@/components/ferragem/ContaAcesso";
import { STORE } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Nova senha | ${STORE.name}`,
  description: "Crie uma nova senha para a sua conta.",
  path: "/redefinir-senha",
  noindex: true,
});

export default function Page() {
  return <div className={s.wrap}><RedefinirForm /></div>;
}
