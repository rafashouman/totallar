import { EntrarForm } from "@/components/ferragem/ContaAcesso";
import { STORE } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Entrar | ${STORE.name}`,
  description: "Entre na sua conta para acompanhar pedidos e comprar mais rápido.",
  path: "/entrar",
  noindex: true,
});

/** `volta`: só caminhos do próprio site, para o link não levar a outro endereço depois de entrar. */
const safePath = (value: unknown) => (typeof value === "string" && /^\/[a-z0-9][a-z0-9/-]*$/.test(value) ? value : "/conta");

export default async function Page({ searchParams }: { searchParams: Promise<{ volta?: string | string[] }> }) {
  return <div className={s.wrap}><EntrarForm back={safePath((await searchParams).volta)} /></div>;
}
