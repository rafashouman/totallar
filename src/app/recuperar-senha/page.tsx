import { RecuperarForm } from "@/components/ferragem/ContaAcesso";
import { STORE } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Recuperar senha | ${STORE.name}`,
  description: "Receba por e-mail um link para criar uma nova senha.",
  path: "/recuperar-senha",
  noindex: true,
});

export default function Page() {
  return <div className={s.wrap}><RecuperarForm /></div>;
}
