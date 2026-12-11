# Total Lar (Ferragem Total) — Catálogo Online Next.js

Projeto Next.js independente para o catálogo **Total Lar (`ferragem-total`)**, contendo:
- Catálogo (`/`), departamentos (`/categoria/[slug]`), produto (`/produto/[slug]`) e imagem OpenGraph (`/produto/[slug]/imagem`);
- Conta do cliente (`/cadastro`, `/entrar`, `/conta`): pedidos, PDF, comprar de novo, endereço e senha;
- CEP no produto, no cadastro e no carrinho: diz se entrega, o prazo estimado e o frete. O servidor confere de novo ao receber o pedido;
- Carrinho (`/carrinho`) com envio do pedido pelo WhatsApp e escolha do pagamento: à vista, parcelado por link ou na maquininha;
- Painel da loja (`/painel`): pedidos (editar, lançar, fechar, PDF por WhatsApp ou e-mail), vendas, relatórios, produtos (um a um com várias fotos, `.csv` e fotos em lote), banners do carrossel da home, estoque, entregas, pagamento e clientes.

## Regras importantes

- **O site não cobra.** Parcelado é por link que a loja envia pelo painel ou na maquininha. O link padrão fica em Painel > Pagamento; vazio, usa `/pagamento-demonstracao`.
- **Fechar o pedido cria a venda** (`ferragem_vendas`) e dá baixa no estoque. Reabrir ou cancelar estorna a venda e devolve o estoque.
- **Produtos ficam no MongoDB** (`ferragem_produtos`). A lista do código só serve para a primeira carga e quando o banco está fora.
- **Entrega**: regiões por faixa de CEP em `src/lib/delivery-settings.ts` são o ponto de partida; o que vale é o que for salvo em Painel > Entregas (raio ou só CEPs liberados).
- Pedido fechado fica 5 anos; em aberto ou cancelado, 90 dias.
- O `sharp` deve ficar na mesma versão do Next: duas versões no mesmo servidor quebram o envio de fotos.

## Como rodar

1. Copie esta pasta para o diretório do novo projeto.
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Crie `.env.local` a partir de `.env.example` e configure `MONGODB_URI`, `FERRAGEM_ADMIN_USER`, `FERRAGEM_ADMIN_PASSWORD` (sem ela ninguém entra no painel) e `APP_ORIGIN`. As `RESEND_*` (e-mail pela Resend) são opcionais.
4. Inicie em desenvolvimento:
   ```bash
   npm run dev
   ```
5. Para produção:
   ```bash
   npm run build
   npm run start
   ```
