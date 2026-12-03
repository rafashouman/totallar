import Link from "next/link";
import { Link2 } from "lucide-react";
import { STORE, storeWhatsApp } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Link de pagamento (demonstração) | ${STORE.name}`,
  description: "Exemplo do link de pagamento que a loja envia. Nenhum valor é cobrado.",
  path: "/pagamento-demonstracao",
  noindex: true,
});

/** Fica no lugar do link do meio de pagamento até a loja cadastrar o dela no painel. Não há campo de cartão. */
export default function Page() {
  return (
    <div className={s.wrap}>
      <div className={s.payDemo}>
        <Link2 size={44} aria-hidden="true" />
        <p className={s.kicker}>Demonstração</p>
        <h1 className={s.cartTitle}>Link de pagamento</h1>
        <p>Aqui vai abrir a página segura do meio de pagamento da {STORE.name}, com o valor e as parcelas do seu pedido.</p>
        <p><strong>Esta é só uma demonstração: nada é cobrado e nenhum dado de cartão é pedido.</strong></p>
        <a className={s.order} href={storeWhatsApp(`Olá! Abri o link de pagamento de demonstração da ${STORE.name}.`)} target="_blank" rel="noopener noreferrer">
          Falar com a loja<span className={s.srOnly}> no WhatsApp (abre em nova aba)</span>
        </a>
        <Link href={STORE.basePath || "/"} className={s.linkButton}>Voltar ao catálogo</Link>
      </div>
    </div>
  );
}
