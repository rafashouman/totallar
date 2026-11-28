# Total Lar (Ferragem Total) — Catálogo Online Next.js

Projeto Next.js independente para o catálogo **Total Lar (`ferragem-total`)**, contendo:
- Catálogo principal (`/`), páginas por departamento (`/categoria/[slug]`), página individual de produto (`/produto/[slug]`) e imagem dinâmica OpenGraph (`/produto/[slug]/imagem`);
- Carrinho de compras (`/carrinho`) com cálculo de frete para itens pesados e envio de pedido para o WhatsApp com código gerado;
- Painel restrito da loja (`/painel`) com autenticação por cookie e gestão de pedidos no MongoDB (`ferragem_pedidos`).

## Como rodar

1. Copie esta pasta para o diretório do novo projeto.
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Crie `.env.local` a partir de `.env.example` e configure `MONGODB_URI`, `FERRAGEM_ADMIN_USER` e `FERRAGEM_ADMIN_PASSWORD`.
4. Inicie em desenvolvimento:
   ```bash
   npm run dev
   ```
5. Para produção:
   ```bash
   npm run build
   npm run start
   ```
