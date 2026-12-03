import { CadastroForm } from "@/components/ferragem/ContaAcesso";
import { STORE } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Criar conta | ${STORE.name}`,
  description: "Crie sua conta, confira se a loja entrega no seu CEP e acompanhe seus pedidos.",
  path: "/cadastro",
  noindex: true,
});

/** `volta`: só caminhos do próprio site, para o link não levar a outro endereço depois de entrar. */
const safePath = (value: unknown) => (typeof value === "string" && /^\/[a-z0-9][a-z0-9/-]*$/.test(value) ? value : "/conta");

export default async function Page({ searchParams }: { searchParams: Promise<{ volta?: string | string[] }> }) {
  return <div className={s.wrap}><CadastroForm back={safePath((await searchParams).volta)} /></div>;
}
