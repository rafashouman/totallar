import Link from "next/link";
import { STORE, storeWhatsApp } from "@/components/ferragem/catalog-data";
import s from "@/components/ferragem/ferragem.module.css";
import { nexuSyncMetadata } from "@/lib/site-metadata";

/** Texto de docs/sobre-a-total-lar.md: atendimento, entregas, pagamento, trocas e garantia. Mudou lá, mude aqui. */
export const metadata = nexuSyncMetadata({
  title: `Sobre a ${STORE.name} | Atendimento, entregas, pagamento e trocas`,
  description: `Como funciona a compra na ${STORE.name} Casa e Construção: atendimento pelo WhatsApp, entrega grátis em até 10 km, formas de pagamento, trocas e garantia.`,
  path: "/sobre",
});

export default function Page() {
  return (
    <div className={s.wrap}>
      <h1 className={s.cartTitle}>Conheça-nos</h1>
      <div className={s.prose}>
        <h2>Total Lar Casa e Construção</h2>
        <p>Na Total Lar Casa e Construção, trabalhamos para oferecer praticidade, qualidade e segurança na compra de materiais para construção, reforma e manutenção do seu imóvel.</p>
        <p>Nosso catálogo on-line foi desenvolvido para facilitar a escolha dos produtos, proporcionando um atendimento personalizado e humanizado.</p>
        <p>Conheça abaixo nossas condições de atendimento e políticas de compra.</p>

        <h2>1. Como funciona nosso atendimento</h2>
        <p>Comprar na Total Lar é simples e prático:</p>
        <ol>
          <li>Navegue pelo nosso <Link href={STORE.basePath || "/"}>catálogo</Link> e selecione os produtos desejados.</li>
          <li>Ao finalizar sua seleção, a lista de produtos será encaminhada à nossa equipe de vendas.</li>
          <li>Um de nossos vendedores entrará em contato com você pelo WhatsApp para confirmar a disponibilidade dos produtos, esclarecer dúvidas e definir as condições de pagamento e entrega.</li>
          <li>Após a confirmação do pedido, providenciaremos a entrega ou disponibilizaremos os produtos para retirada na loja, conforme combinado.</li>
        </ol>
        <p>Dessa forma, você conta com um atendimento personalizado durante todo o processo de compra.</p>

        <h2>2. Política de entregas</h2>
        <p>Realizamos entregas gratuitas no Residencial Total Ville, em Santa Maria/DF, e em localidades situadas em um raio de até 10 km da nossa loja.</p>
        <h3>Exceções à entrega gratuita</h3>
        <p>Materiais pesados de construção, como areia, brita, tijolos, cimento e outros produtos da mesma categoria, estão sujeitos à cobrança de frete.</p>
        <p>O valor será calculado considerando o peso, o volume, o andar e as condições de acesso ao local da entrega.</p>
        <p>Para entregas em condomínios, dependendo das características dos produtos e das condições de acesso, a entrega poderá ser realizada diretamente na unidade do cliente ou na portaria do condomínio.</p>
        <p>Todas as condições e eventuais custos serão informados previamente pelo vendedor.</p>

        <h2>3. Formas de pagamento</h2>
        <p>Disponibilizamos diferentes formas de pagamento para sua comodidade:</p>
        <ul>
          <li>Dinheiro em espécie;</li>
          <li>Link de pagamento;</li>
          <li>Cartão de débito;</li>
          <li>Cartão de crédito.</li>
        </ul>
        <h3>Condições de parcelamento</h3>
        <ul>
          <li>Pagamento por link: somente à vista, sem possibilidade de parcelamento.</li>
          <li>Pagamento pela máquina de cartão: parcelamento em até 10 vezes, com parcela mínima de R$ 30,00.</li>
        </ul>
        <p>As condições de pagamento serão confirmadas pelo vendedor durante o atendimento.</p>

        <h2>4. Política de trocas, cancelamentos e devoluções</h2>
        <h3>Conferência no ato da entrega</h3>
        <p>Nosso cliente tem a oportunidade de conferir os produtos no momento da entrega, antes de efetuar o pagamento.</p>
        <p>Caso a mercadoria não corresponda às suas expectativas, o cliente poderá recusar o recebimento e cancelar a compra antes de realizar o pagamento, sem qualquer custo.</p>
        <h3>Trocas por conveniência</h3>
        <p>Oferecemos o prazo de até 7 dias corridos, contados a partir do recebimento do produto, para solicitar trocas por conveniência, observadas as seguintes condições:</p>
        <ul>
          <li>O produto não deverá apresentar sinais de uso, instalação ou danos;</li>
          <li>A embalagem original deverá estar em boas condições;</li>
          <li>Todos os acessórios e componentes deverão acompanhar o produto;</li>
          <li>Deverá ser apresentado o comprovante de compra.</li>
        </ul>
        <p>Nas devoluções por conveniência que não envolvam obrigação legal de reembolso, poderá ser disponibilizado um crédito na loja para utilização em compras futuras.</p>
        <h3>Direito de arrependimento</h3>
        <p>Nas compras realizadas fora do estabelecimento comercial, incluindo aquelas concluídas pela internet ou pelo WhatsApp, o consumidor poderá exercer o direito de arrependimento no prazo de até 7 dias corridos, contados do recebimento do produto, conforme previsto no Código de Defesa do Consumidor.</p>
        <p>Nesses casos, será realizada a devolução integral dos valores pagos, sem custos para o consumidor.</p>
        <p>As condições comerciais de troca não restringem os direitos assegurados pela legislação vigente.</p>

        <h2>5. Política de garantia</h2>
        <p>Todos os produtos comercializados pela Total Lar possuem garantia legal, conforme estabelecido pelo Código de Defesa do Consumidor, além de eventual garantia contratual oferecida pelo fabricante.</p>
        <p>Para produtos que possuem rede de assistência técnica autorizada, nossa equipe poderá orientar o cliente sobre os procedimentos e canais de atendimento disponibilizados pelo fabricante.</p>
        <p>Para produtos que não possuem assistência técnica autorizada, nossa equipe prestará o suporte necessário para encaminhamento e solução do problema.</p>
        <p>Em qualquer situação, a Total Lar estará à disposição para auxiliar o cliente, respeitando os prazos, as responsabilidades e os direitos previstos na legislação vigente.</p>

        <hr />
        <p><strong>Total Lar Casa e Construção</strong></p>
        <p>Praticidade, qualidade e confiança para construir, reformar e cuidar do seu lar.</p>
        <p>
          Conte com nossa equipe!{" "}
          <a href={storeWhatsApp("Olá! Vim pela página Sobre a Total Lar e tenho uma dúvida.")} target="_blank" rel="noopener noreferrer">
            Fale com a gente no WhatsApp {STORE.whatsappLabel}<span className={s.srOnly}> (abre em nova aba)</span>
          </a>
          .
        </p>
      </div>
    </div>
  );
}
