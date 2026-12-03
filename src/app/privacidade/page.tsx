import Link from "next/link";
import { STORE, storeWhatsApp } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

export const metadata = nexuSyncMetadata({
  title: `Privacidade | ${STORE.name}`,
  description: `Quais dados a ${STORE.name} guarda, para quê e como pedir a exclusão.`,
  path: "/privacidade",
  noindex: true,
});

export default function Page() {
  return (
    <div className={s.wrap}>
      <h1 className={s.cartTitle}>Seus dados</h1>
      <div className={s.prose}>
        <h2>O que guardamos</h2>
        <p>Nome, WhatsApp, e-mail (se você criar conta), endereço de entrega e os pedidos que você faz. A senha é guardada embaralhada: ninguém consegue ler, nem a loja.</p>
        <p>Guardamos também a forma de pagamento que você escolheu. O site não pede nem guarda dados de cartão: o pagamento é feito no link do meio de pagamento ou na maquininha.</p>
        <h2>Para quê</h2>
        <p>Para separar, entregar e cobrar o seu pedido, falar com você sobre ele e mostrar seu histórico na sua conta. Não vendemos seus dados.</p>
        <h2>Com quem compartilhamos</h2>
        <p>O número do CEP é consultado no ViaCEP para completar o endereço. O pedido é enviado por você à loja pelo WhatsApp. Se você tocar em “Usar minha localização”, o ponto no mapa vai junto no pedido; antes disso, nada é lido.</p>
        <h2>Por quanto tempo</h2>
        <p>Pedidos que não viraram venda são apagados em {STORE.retentionDays} dias. Pedidos entregues ficam por até 5 anos, como registro da venda. A conta fica até você excluir.</p>
        <h2>Cookies</h2>
        <p>Usamos só os necessários: um para manter você conectado e outro com o seu primeiro nome, para o topo da página. O carrinho fica no seu aparelho.</p>
        <h2>Seus direitos</h2>
        <p>
          Você corrige seus dados e exclui a conta em <Link href="/conta">Minha conta</Link>. Para pedir uma cópia ou a exclusão de um pedido, fale com a loja pelo{" "}
          <a href={storeWhatsApp("Olá! Quero falar sobre os meus dados pessoais.")} target="_blank" rel="noopener noreferrer">WhatsApp {STORE.whatsappLabel}<span className={s.srOnly}> (abre em nova aba)</span></a>.
        </p>
      </div>
    </div>
  );
}
