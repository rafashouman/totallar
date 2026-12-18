import { STORE, storeWhatsApp } from "./catalog-data";
import s from "./ferragem.module.css";
import v from "./servicos.module.css";

/** Textos da loja sobre os serviços e os profissionais parceiros: em /servicos e na página de cada serviço. */
export function ServicesInfo() {
  return (
    <>
      <section className={v.info} aria-labelledby="informacoes-servicos">
        <h2 id="informacoes-servicos" className={s.sectionTitle}>Informações importantes sobre nossos serviços</h2>
        <ul>
          <li>Os serviços são realizados por profissionais parceiros da Total Lar Casa e Construção.</li>
          <li>Os valores anunciados referem-se exclusivamente à mão de obra.</li>
          <li>Produtos, acessórios e materiais necessários à instalação são vendidos separadamente.</li>
          <li>Os serviços são realizados mediante agendamento prévio e disponibilidade do profissional.</li>
          <li>Caso sejam necessárias adaptações ou serviços adicionais, os valores serão informados previamente ao cliente, para sua aprovação.</li>
          <li>Consulte nossa área de atendimento.</li>
          <li>
            Em caso de dúvidas, entre em contato com nossa equipe pelo{" "}
            <a href={storeWhatsApp(`Olá! Tenho uma dúvida sobre os serviços da ${STORE.name}.`)} target="_blank" rel="noopener noreferrer">WhatsApp<span className={s.srOnly}> (abre em nova aba)</span></a>.
          </li>
        </ul>
      </section>

      <section className={v.info} aria-labelledby="profissionais-parceiros">
        <h2 id="profissionais-parceiros" className={s.sectionTitle}>Sobre nossos profissionais parceiros</h2>
        <p>Para oferecer mais praticidade e comodidade aos nossos clientes, a Total Lar disponibiliza em seu site opções de serviços de instalação e manutenção, realizados por profissionais parceiros conhecidos da loja.</p>
        <p>São profissionais com os quais mantemos uma relação de confiança há bastante tempo e que, ao longo desse relacionamento, têm demonstrado comprometimento, responsabilidade e profissionalismo.</p>
        <p>Esses profissionais são autônomos, não fazem parte do quadro de funcionários da Total Lar e atuam de forma independente, sem vínculo empregatício com a loja.</p>
        <h3>Como funciona a contratação?</h3>
        <p>O primeiro contato é realizado com nossa equipe. Após a manifestação de interesse pelo serviço, a Total Lar encaminhará ao cliente, via WhatsApp, o contato de um profissional parceiro.</p>
        <p>A contratação, o agendamento, o pagamento, a execução e a garantia dos serviços serão tratados diretamente entre o cliente e o profissional responsável.</p>
        <h3>Sobre os valores anunciados</h3>
        <p>Os valores divulgados em nosso site foram definidos com base em um levantamento de preços realizado junto aos nossos profissionais parceiros, considerando a média dos valores praticados por eles.</p>
        <p>Esses valores correspondem aos serviços nas condições descritas em nosso site. Caso sejam necessárias adaptações ou serviços adicionais, eventuais custos deverão ser informados pelo profissional e previamente aprovados pelo cliente.</p>
        <h3>Nosso compromisso com você</h3>
        <p>Nosso objetivo é facilitar o seu dia a dia, ajudando você a encontrar não apenas os produtos de que precisa, mas também profissionais de confiança para instalá-los, proporcionando mais praticidade, comodidade e tranquilidade para você e sua família.</p>
      </section>
    </>
  );
}
