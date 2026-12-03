import { ContaView } from "@/components/ferragem/ContaView";
import { STORE } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Minha conta | ${STORE.name}`,
  description: "Seus pedidos, seu endereço e seus dados.",
  path: "/conta",
  noindex: true,
});

export default function Page() {
  return <div className={s.wrap}><ContaView /></div>;
}
