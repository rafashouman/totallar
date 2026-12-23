# Total Lar — Documentação técnica

**Data da análise:** 03/12/2026  
**Projeto:** `C:\@sites\totallar`  
**Referência do código:** commit `5f431e2`, sem alterações locais no início da análise.  
**Público:** desenvolvimento, manutenção e operação técnica.

Este documento descreve a implementação encontrada no repositório. A análise foi feita pela leitura do código, das dependências, das configurações e do workflow de publicação. Não foram acessados o banco de produção, a VPS, credenciais reais ou o site publicado. Recursos implementados não equivalem a serviços externos configurados ou homologados.

Para a operação da loja, consulte o [Guia de uso](GUIA_DE_USO.md).

## Sumário

1. [Visão geral e escopo](#1-visão-geral-e-escopo)
2. [Tecnologias e organização](#2-tecnologias-e-organização)
3. [Rotas e interfaces](#3-rotas-e-interfaces)
4. [Configuração e execução](#4-configuração-e-execução)
5. [Dados e persistência](#5-dados-e-persistência)
6. [Catálogo, importação e imagens](#6-catálogo-importação-e-imagens)
7. [Pedidos, pagamentos e estoque](#7-pedidos-pagamentos-e-estoque)
8. [Entrega e CEP](#8-entrega-e-cep)
9. [Contas e controle de acesso](#9-contas-e-controle-de-acesso)
10. [PDF, WhatsApp e e-mail](#10-pdf-whatsapp-e-e-mail)
11. [Vendas e relatórios](#11-vendas-e-relatórios)
12. [Publicação, continuidade e diagnóstico](#12-publicação-continuidade-e-diagnóstico)
13. [Limitações e pontos para produção](#13-limitações-e-pontos-para-produção)
14. [Roteiro de validação e manutenção](#14-roteiro-de-validação-e-manutenção)

## 1. Visão geral e escopo

A aplicação é um catálogo de casa e construção com carrinho, atendimento pelo WhatsApp, área do cliente e painel administrativo. Os nomes internos `ferragem` e `ferragem-total` são usados no código e nas coleções, mesmo com a marca pública Total Lar.

| Área | Implementação encontrada |
| --- | --- |
| Vitrine | Início, oito departamentos, busca, ofertas, ordenação e páginas de produto |
| Carrinho | Quantidades, endereço, entrega ou retirada, observação e preferência de pagamento |
| Pedidos | Registro no MongoDB, código `TL-XXXXX` e abertura de mensagem no WhatsApp |
| Cliente | Cadastro, login, pedidos vinculados, PDF, recompra, edição de dados e senha |
| Painel | Pedidos, Vendas, Relatórios, Produtos, Estoque, Entregas, Pagamento e Clientes |
| Produtos | Cadastro individual, duplicação, ativação, exclusão, CSV e fotos em lote; várias fotos por produto, com escolha da principal |
| Banners | Seleção, ordem, foto e chamada dos produtos do carrossel da home |
| Banners de texto | Catálogo, serviços e locação, aviso de entrega e faixa rolante |
| Comercial | Edição e lançamento de pedidos pela loja, descontos, fechamento e estorno |
| Integrações | Links do WhatsApp, ViaCEP, Google Maps e e-mail opcional pela Resend |

O site registra a intenção de compra e organiza o atendimento. Não há integração de cobrança automática, conciliação de pagamentos, emissão fiscal ou cotação de transportadora implementada no código analisado.

## 2. Tecnologias e organização

| Tecnologia | Referência encontrada | Uso |
| --- | --- | --- |
| Next.js | `^16.4.6` no manifesto; `16.4.6` instalado | App Router, Server Actions, Route Handlers, cache e imagens sociais |
| React / React DOM | `^19.3.1` | Componentes e estado de interface |
| TypeScript | `^5`, modo estrito | Tipagem; alias `@/*` para `src/*` |
| MongoDB Node Driver | `^7.8.0`; `7.9.1` instalado | Conexão e persistência |
| Tailwind CSS | `^4` | Estilos globais, em conjunto com CSS Modules |
| Sharp | `^0.35.6`; `0.35.6` instalado | Tratamento e conversão de imagens |
| pdf-lib | `^1.17.1` | PDF dos pedidos |
| Lucide React | `^1.52.0` | Ícones |

As versões efetivas devem ser conferidas no `package-lock.json` e na instalação do ambiente. O Next instalado exige Node.js `>=20.9.0`, e o driver MongoDB instalado exige `>=20.19.0`; não se deve adotar apenas o mínimo do Next para este conjunto. O repositório não fixa a versão do Node por `engines` no manifesto.

```text
src/
  app/                       Páginas, ações do servidor e respostas HTTP
    actions/                 Conta, CEP, pedidos, painel e produtos
  components/
    ferragem/                Vitrine, carrinho, conta e módulos do painel
    gestao/                  Estoque e cálculos de gestão
    rua/                     Fontes
    templates/               Efeitos visuais
    ui/                      Estrutura e aviso de demonstração
  lib/                       Banco, autenticação e regras persistentes
public/                      Imagens e outros arquivos estáticos
.github/workflows/deploy.yml Publicação por SSH
docs/                        Documentação do projeto
```

### Responsabilidades principais

| Arquivo ou grupo | Responsabilidade |
| --- | --- |
| `src/app/layout.tsx` | Layout raiz, idioma, metadados base, cabeçalho e rodapé |
| `src/components/ferragem/catalog-data.ts` | Marca, WhatsApp, categorias, produtos iniciais, preços e mensagens |
| `src/lib/ferragem-catalog.ts` | Catálogo persistente, cache, carga inicial e fotos |
| `src/lib/orders.ts` | Pedidos, vendas, histórico, fechamento, estorno e compartilhamento |
| `src/lib/gestao-stock.ts` | Saldos e movimentações de estoque |
| `src/components/ferragem/order-model.ts` | Modelos, totais e validação de edição de pedidos |
| `src/components/ferragem/product-form.ts` | Campos e validação de produtos |
| `src/components/ferragem/product-csv.ts` | Leitura, validação e exportação CSV |
| `src/components/ferragem/delivery.ts` | Regras de cobertura e prazo de entrega |
| `src/lib/customer-auth.ts` / `ferragem-auth.ts` | Autenticação de clientes / administração |
| `src/lib/order-pdf.ts` / `mail.ts` | Documentos e envio por e-mail |
| `src/components/ferragem/sales-report.ts` | Indicadores e agregações de vendas |

Páginas e bibliotecas de servidor fazem as leituras persistentes; componentes com `use client` cuidam da interação e chamam Server Actions. As ações revalidam dados e, nas operações administrativas, conferem a sessão. O painel não depende de uma API REST pública com endpoints CRUD convencionais.

Antes de alterar código Next.js, consultar os guias da versão instalada em `node_modules/next/dist/docs/`, conforme o `AGENTS.md` do projeto. Esse diretório não faz parte da documentação de negócio.

## 3. Rotas e interfaces

Os segmentos entre colchetes são variáveis. `STORE.basePath` está vazio, portanto a aplicação opera na raiz do domínio.

| Rota | Tipo | Finalidade / acesso |
| --- | --- | --- |
| `/` | Página | Catálogo público |
| `/categoria/[slug]` | Página | Departamento válido de `CATEGORIES` |
| `/produto/[slug]` | Página | Produto ativo; inexistente ou inativo retorna página não encontrada |
| `/produto/[slug]/imagem` | GET | Imagem de compartilhamento de 1200 × 630 px |
| `/carrinho` | Página | Carrinho; permite comprar sem conta |
| `/cadastro` / `/entrar` | Páginas | Acesso do cliente; parâmetro `volta` aceita caminhos internos validados |
| `/conta` | Página | Dados e pedidos; carregamento exige sessão do cliente |
| `/recuperar-senha` | Página | Solicitar recuperação por e-mail ou atendimento da loja |
| `/redefinir-senha#token=...` | Página | Consumir token de recuperação |
| `/privacidade` | Página | Texto de privacidade e orientação sobre os dados |
| `/sobre` | Página | "Sobre a Total Lar" (texto de `docs/sobre-a-total-lar.md`); link no rodapé, no e-mail do pedido e no de confirmação do cadastro |
| `/painel` | Página | Interface de login e administração; ações exigem sessão administrativa |
| `/painel/foto` | POST | Upload de imagem; sessão administrativa obrigatória |
| `/painel/pedido/[id]/pdf` | GET | PDF administrativo; `?baixar=1` força download |
| `/conta/pedido/[code]/pdf` | GET | PDF de pedido vinculado ao cliente autenticado |
| `/pedido/[token]` | GET | PDF compartilhado por token válido, sem login |
| `/fotos/[arquivo]` | GET | WebP armazenado no banco; acesso público |
| `/pagamento-demonstracao` | Página | Exemplo sem cobrança |

`next.config.ts` redireciona `/templates/ferragem-total` e seus subcaminhos para a raiz correspondente, sem redirecionamento permanente.

## 4. Configuração e execução

### Variáveis de ambiente

Usar `.env.example` como referência de nomes e preencher `.env.local` com valores próprios. Os valores de conexão do exemplo são ilustrativos. Não publicar esse arquivo nem copiar senhas para a documentação.

| Variável | Comportamento no código |
| --- | --- |
| `MONGODB_URI` | Necessária em produção. Em desenvolvimento, sem valor, usa `mongodb://127.0.0.1:27017` |
| `MONGODB_DB` | Nome selecionado explicitamente pelo driver; padrão `ferragem_total` |
| `FERRAGEM_ADMIN_USER` | Usuário do painel; padrão interno `totallar` |
| `FERRAGEM_ADMIN_PASSWORD` | Necessária para habilitar o login; não existe senha padrão de acesso |
| `COOKIE_SECURE` | Somente o texto `true` ativa cookies restritos a HTTPS |
| `APP_ORIGIN` | Origem pública usada nos links de PDF e nova senha |
| `RESEND_API_KEY` | Chave da API da Resend |
| `RESEND_FROM` | Remetente do domínio verificado na Resend; junto à chave habilita os recursos de e-mail |
| `RESEND_REPLY_TO` | Opcional: endereço que recebe as respostas dos clientes |

**Banco:** `client.db(process.env.MONGODB_DB || "ferragem_total")` seleciona o banco. Não assumir que somente o nome no final da URI definirá a base usada.

**Origem:** sem `APP_ORIGIN`, produção usa `https://www.totallar.com`, obtido de `STORE.demoDomain`; desenvolvimento usa `http://localhost:3000`. Essa variável não corrige todas as referências de domínio em metadados e textos do template.

### Comandos locais

Executar na raiz do projeto:

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Copiar o exemplo somente na primeira configuração, se `.env.local` ainda não existir. Editar os valores antes de usar os recursos persistentes. Em desenvolvimento por HTTP, definir `COOKIE_SECURE=false`; em produção HTTPS, usar `true`.

| Comando | Uso |
| --- | --- |
| `npm run dev` | Desenvolvimento com `next dev` |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Verificação de tipos usando o TypeScript instalado |
| `npm run build` | Build de produção com Webpack, padrão do projeto |
| `npm run build:turbopack` | Alternativa de build com Turbopack |
| `npm run start` | Servidor de produção após build |

O `output` do Next está como `standalone`. O bundle correspondente inclui `.next/standalone/server.js`; se a implantação executar esse bundle diretamente, deve disponibilizar também `public` e `.next/static`. O modo efetivo de inicialização na VPS não pode ser confirmado somente pelo workflow local.

O projeto usa `@tailwindcss/turbopack` como loader de `globals.css` tanto na configuração Webpack quanto na Turbopack. A regra deve permanecer limitada a `globals.css`; o próprio arquivo alerta que ampliar para `*.css` interfere nos CSS Modules. As fontes Archivo, Inter e JetBrains Mono são declaradas por `next/font/google`; considerar o acesso necessário a essas fontes ao diagnosticar o build.

## 5. Dados e persistência

### Coleções

| Coleção | Identificação e conteúdo |
| --- | --- |
| `ferragem_produtos` | `_id` = slug; SKU, preços, categoria, textos, imagem, custo, ativo e posição; `combo` (itens por SKU e quantidade) e `services` (slugs) opcionais |
| `ferragem_servicos` | `_id` = slug; nome, preço único em centavos, resumo, ativo e posição |
| `ferragem_fotos` | `_id` aleatório; imagem WebP como `Binary` e data de criação |
| `ferragem_pedidos` | `_id` ObjectId; `requestId`, código, itens, cliente, endereço, situação, histórico e vencimento |
| `ferragem_vendas` | `_id` igual ao do pedido; cópia comercial, valor recebido, itens, custos e estado ativa/estornada |
| `ferragem_estoque` | `_id` = SKU; quantidade, mínimo e atualização |
| `ferragem_estoque_mov` | SKU, quantidade, motivo e data |
| `ferragem_clientes` | E-mail, perfil, endereço, credenciais derivadas, consentimento e recuperação |
| `ferragem_sessoes` | Resumo do token, cliente, versão de autenticação e expiração |
| `ferragem_config` | `_id` `entrega`, `pagamento`, `banners` ou `home-textos`, valor e atualização |
| `ferragem_ceps` | `_id` = CEP; endereço consultado e expiração |
| `ferragem_limites` | Chave derivada, contador de tentativas e expiração |

Valores monetários de domínio são inteiros em **centavos**. Peso é persistido em **gramas**, mas preenchido em kg no painel e no CSV. Datas persistentes usam `Date`; objetos enviados à interface normalmente usam milissegundos desde a época Unix. A referência de dia comercial é `America/Sao_Paulo`; consultas de relatório delimitam o dia com deslocamento `-03:00`.

### Conexão e índices

`src/lib/mongodb.ts` compartilha a promessa de conexão por processo, usa timeout de seleção de servidor de 8 segundos e aplica intervalo de 3 segundos para novas tentativas após falha de conexão. A inicialização cria:

- Pedidos: TTL em `deleteAfter`, índices em `createdAt`, `customerId + createdAt`, `share.token` esparso e `requestId` único.
- Vendas: índice em `closedAt`.
- Produtos: SKU único e índice em `active + position`.
- Clientes: e-mail único.
- Sessões: TTL em `expiresAt` e índice em `customerId`.
- Limites e cache de CEP: TTL em `expiresAt`.

O usuário do banco precisa das permissões necessárias para as operações e a criação desses índices. Falha na criação de índices também pode impedir a inicialização da conexão. O código não declara índice único para o código legível `TL-XXXXX`.

### Retenção efetivamente implementada

| Dado | Regra |
| --- | --- |
| Pedido novo ou lançado pela loja | `deleteAfter` = criação + 90 dias |
| Mudança para situação diferente de entregue | `deleteAfter` recalculado para momento da mudança + 90 dias |
| Pedido fechado | `deleteAfter` = fechamento + 1.825 dias (`5 * 365`) |
| Sessão de cliente | 30 dias; expiração também conferida na autenticação |
| Token de nova senha | 30 minutos; uso único e validação por consulta |
| Link compartilhado do PDF | Até 30 dias, limitado também à existência do pedido |
| Cache de endereço de CEP | 90 dias |
| Conta de cliente | Até exclusão; não há TTL de conta |
| Vendas, fotos e movimentos de estoque | Não há expiração automática declarada para essas coleções |

A limpeza por TTL do MongoDB é assíncrona. A regra de 5 anos se aplica ao documento do **pedido**: a coleção de vendas não possui TTL equivalente. Editar o pedido ou salvar uma anotação, isoladamente, não renova sua retenção. Os textos da interface resumem essa política; para manutenção, prevalecem as regras acima.

Excluir uma conta apaga seu cadastro e sessões e remove `customerId` de pedidos e vendas. Os dados comerciais copiados nesses registros, como nome e telefone no pedido, não são apagados por essa função.

## 6. Catálogo, importação e imagens

### Catálogo e cache

MongoDB é a origem persistente dos produtos. A primeira leitura administrativa sem produtos executa a carga inicial a partir de `PRODUCTS` em `catalog-data.ts`. A carga inicial é ilustrativa, conforme comentário desse arquivo; dados reais de produção precisam ser conferidos pela loja.

Leituras públicas usam `unstable_cache`, tag `ferragem-produtos` e revalidação de 60 segundos. Alterações por Server Actions usam `updateTag`; o upload com SKU usa `revalidateTag` com expiração imediata. A listagem pública omite ficha técnica e textos longos para reduzir o tamanho do cache; a página individual lê o produto completo. O preço de custo é removido da representação pública.

Quando o banco está vazio, a vitrine pode mostrar os produtos iniciais. Se há produtos cadastrados e todos estão inativos, a vitrine fica vazia. Em erro de banco, o fallback público também retorna os produtos do código, que podem ter preços diferentes do cadastro real. Ver a vitrine carregando não comprova a saúde da persistência.

### Cadastro individual

- Nome com pelo menos 3 caracteres; SKU com 2 a 20 caracteres, letras, números e hífen.
- SKU é normalizado para maiúsculas. SKU e slug permanecem fixos após o cadastro.
- Categorias são as oito definidas em `CATEGORIES`; não há editor de departamentos no painel.
- Preços à vista e cartão devem ser positivos; cartão não pode ser menor que à vista.
- Preço “de”, quando preenchido, deve superar o preço à vista.
- Até 12 especificações, escritas como `Nome: valor`; descrição completa de até 3.000 caracteres.
- Código de barras opcional com 8 a 14 dígitos. Peso e custo são opcionais.
- Marcação `heavy` é independente do peso numérico e determina o frete da vitrine.
- Novo produto aceita saldo e mínimo iniciais. Em produto existente, ajustes de saldo são feitos pelo Estoque ou pela importação.
- Desativar remove o produto da vitrine. Excluir remove o cadastro e tenta remover sua foto, se não houver outro produto usando-a. Pedidos e vendas preservam suas cópias de itens e valores.

### CSV

`ProductImport.tsx` aceita arquivo de até 5 MiB, com até 3.000 linhas de dados. O envio usa blocos de 150 linhas. Arquivos `.xlsx`, `.xls`, `.ods` e `.numbers` devem ser convertidos para CSV. O leitor trata UTF-8 ou Windows-1252, separadores `;`, vírgula ou tabulação e campos entre aspas.

| Colunas oficiais | Observação |
| --- | --- |
| `codigo`, `nome`, `marca`, `categoria`, `unidade` | `codigo` identifica a atualização; categoria deve existir |
| `preco_a_vista`, `preco_cartao`, `preco_de`, `preco_custo` | Valores em reais no arquivo, como `39,90` |
| `estoque`, `estoque_minimo` | Inteiros de 0 a 99.999; estoque define saldo absoluto |
| `codigo_barras`, `peso_kg`, `pesado` | Peso em kg; pesado aceita `sim`/`nao` |
| `selo`, `foto`, `resumo`, `descricao`, `especificacoes`, `na_loja` | Especificações separadas por `|`; `na_loja` aceita `sim`/`nao` |

O código aceita aliases de colunas definidos em `COLUMNS`, mas o modelo baixado pelo painel é a referência mais simples. Não se importa slug ou ícone diretamente por coluna.

Regras de atualização:

1. Código existente atualiza; código novo cria produto e gera slug pelo nome.
2. Coluna ausente ou célula vazia mantém o valor já cadastrado. `-` limpa campos opcionais textuais compatíveis; não usar como substituto geral de booleano ou número.
3. Para produto novo, nome, categoria e preço à vista precisam permitir um cadastro válido. Marca ausente assume `Sem marca`; preço de cartão ausente assume o preço à vista; unidade assume `unidade`.
4. Em produto existente cujo preço de cartão era igual ao à vista, alterar somente o à vista também atualiza o cartão.
5. A prévia destaca erros; linhas inválidas não são importadas. Colunas desconhecidas são ignoradas. A gravação revalida cada bloco no servidor.
6. A importação é parcial: uma falha não desfaz blocos anteriores. Reenviar o mesmo arquivo atualiza os mesmos códigos. Colunas de estoque preenchidas redefinem o saldo, portanto conferir movimentações ocorridas desde a preparação do arquivo.

Exportações de produtos incluem custos e saldos. São úteis para conferência, mas não equivalem a backup completo. A exportação de produtos protege textos iniciados como fórmulas com apóstrofo.

### Fotos

O POST `/painel/foto` exige login e campo multipart `foto`; `sku` opcional aplica a foto diretamente ao produto correspondente. Limites: 12 MiB por arquivo e 60 milhões de pixels de entrada. O processamento permite formatos reconhecidos JPEG, PNG, WebP, AVIF e HEIF; o seletor da interface oferece JPEG, PNG, WebP e AVIF. Para o usuário, JPG, PNG e WebP são os formatos orientados pela interface.

O Sharp corrige orientação, reduz para caber em 1600 × 1600 px sem ampliar, aplica fundo branco e converte para WebP com qualidade 82. O arquivo fica no MongoDB, em vez da pasta substituída no deploy. A URL é `/fotos/<id>.webp`, com cache público imutável de um ano. Fotos distribuídas em `public/images/ferragem` acompanham o código.

O produto guarda a foto principal em `image` e, quando há duas ou mais, a lista completa em `images` (até 8, incluindo a principal). Cards, carrinho e imagem OpenGraph usam `image`; a página do produto mostra a principal primeiro (`productPhotos`), em carrossel com lupa e tela cheia com zoom (`ProductGallery`). A coluna `foto` do CSV e o envio em lote trocam apenas a principal.

O carrossel da home é montado em `src/lib/banner-settings.ts` a partir do documento `banners` de `ferragem_config` (até 8 itens: `slug`, `image`, `label`, `fill`), com cache pela tag `ferragem-banners`. Produto inativo, apagado ou sem foto é ignorado; sem itens ou sem banco, a home mostra a foto fixa `hero-obra.webp`.

Os textos do topo vêm de `src/lib/home-texts.ts` (documento `home-textos` de `ferragem_config`, tag `ferragem-home-textos`), com os valores iniciais e limites em `home-model.ts`. Os banners de serviços e de locação têm texto próprio; enquanto não há um gravado, vale o da página, e salvar a página antes guarda o texto atual do banner (`detachBanners`). O hero ocupa o que sobra da tela: `StoreHeader` mede o cabeçalho e grava `--header-h` no `<html>`; `.banner` calcula `--h` a partir dela, e o título usa `--h` e `--len` (letras da frase mais longa) para definir o tamanho da letra.

No lote, o nome do arquivo sem extensão deve ser o SKU; são processados até os primeiros 300 arquivos da seleção. A foto antiga é removida apenas quando nenhum produto a utiliza. O upload individual sem SKU grava a imagem antes de salvar o formulário; não há limpeza periódica de uploads abandonados implementada.

## 7. Pedidos, pagamentos e estoque

### Criação pelo carrinho

1. O carrinho guarda itens por slug, dados de entrega, observação e preferência de pagamento em `localStorage`, chave `total-lar-carrinho-v1`.
2. `loadCart` consulta produtos atuais e remove itens que saíram do catálogo. A conta autenticada pode completar campos vazios do formulário.
3. `sendFerragemOrder` valida o pedido e consulta novamente o catálogo. Preços são obtidos no servidor; não são aceitos os totais enviados pelo navegador.
4. Entrega exige nova conferência do CEP no servidor. Calculam-se frete, totais e plano de pagamento.
5. O pedido é inserido com `requestId` único, código legível, situação `novo` e cópia dos itens. Se houver sessão de cliente válida, recebe `customerId` e e-mail da conta.
6. A ação devolve a URL do WhatsApp com texto e código. O navegador abre a conversa; **a pessoa precisa enviar a mensagem**.
7. Após registro bem-sucedido, itens e observação são limpos; o endereço permanece no aparelho. Se o registro falhar, o fluxo pode oferecer mensagem de WhatsApp sem código e preservar o carrinho.

O mesmo `requestId` é reutilizado nas tentativas do mesmo conteúdo para evitar gravação duplicada. O código legível é gerado com prefixo `TL-` e cinco caracteres de alfabeto reduzido; a chave persistente real é o ObjectId. Cadastro posterior não vincula retroativamente pedidos de visitante. Pedido manual da loja também não recebe vínculo com conta apenas por ter o mesmo telefone ou e-mail.

### Situações

| Valor interno | Entrega | Retirada | Efeito |
| --- | --- | --- | --- |
| `novo` | Novo | Novo | Pedido recebido do site |
| `andamento` | Em andamento | Em andamento | Confirmado e em separação; inicial de pedido manual |
| `pendencia` | Com pendência | Com pendência | Aguardando resolução |
| `pronto` | Saiu para entrega | Pronto para retirar | Separação concluída |
| `entregue` | Entregue | Retirado | Fechado: registra venda e movimenta estoque |
| `cancelado` | Cancelado | Cancelado | Fora da fila; se era venda, estorna |

O botão de próximo passo sugere a sequência de atendimento, mas o seletor permite outras mudanças. `changeStatus` não fecha diretamente; `closeOrder` exige método e valor recebido. Não existe confirmação bancária automática.

### Edição e lançamento pela loja

`saveFerragemOrder` permite criar pedido de balcão ou editar pedido aberto. O painel pode alterar itens, quantidades, preços do pedido, cliente, endereço, frete, desconto, preferência de pagamento e observações. Isso não altera o cadastro geral dos produtos.

`editOrder` usa `version` para recusar gravação quando outro atendimento modificou o pedido. Pedidos entregues ou cancelados precisam ser reabertos antes da edição. Se o total no cartão ou o plano mudar, o link de pagamento anterior é descartado no registro. Isso **não cancela uma cobrança já criada no provedor externo**.

A validação de pedido manual é diferente da vitrine: exige nome, itens e valores válidos; telefone é opcional, e entrega exige rua e bairro. A consulta de CEP preenche a estimativa quando disponível, mas a ação de salvar do painel não bloqueia automaticamente um atendimento manual fora da cobertura. A decisão operacional é da loja.

### Regras de preço e pagamento

- Preço “de” apenas demonstra desconto; `cashPrice` e `cardPrice` determinam os totais.
- Total = subtotal de itens menos desconto, limitado a zero, mais frete. O desconto do painel não pode superar o subtotal à vista.
- Parcelamento: máximo de 10 vezes e parcela mínima de R$ 30,00, definidos em `STORE`. Quantidade máxima é `max(1, min(10, floor(totalCartao / 3000)))`. Cada produto pode ter um limite menor (`installments`, campo "Parcelas no cartão" no painel e coluna `parcelas` no CSV); vazio = máximo possível. A conta vira `max(1, min(10, limite, floor(totalCartao / 3000)))`. No carrinho vale o menor limite entre os itens. A página do produto mostra a tabela de 1x até esse máximo. O parcelamento vale só para a maquininha: `readPlan` grava o link de pagamento sempre com `installments: 1` (`installmentsAllowed`), inclusive ao ler pedidos antigos.
- Preferências no carrinho: `avista`, `link` ou `maquininha`. No fechamento, métodos efetivos: Pix, dinheiro, débito, crédito ou outro.
- Somente crédito sugere o total de cartão no fechamento; demais métodos sugerem o total à vista. A loja pode informar outro valor recebido.
- O link padrão é salvo em `ferragem_config`, documento `pagamento`. Campo vazio volta para `/pagamento-demonstracao`.
- Links externos aceitos usam HTTPS, sem credenciais na URL, sem espaços e com até 500 caracteres. Não há API que crie cobranças ou confira o valor real do link.

### Venda e estoque

Ao fechar o pedido, grava-se pagamento e `closedAt`; uma venda com o mesmo `_id` é inserida ou atualizada em `ferragem_vendas`. O estoque é ajustado por SKU apenas para itens com controle já iniciado. Item de combo guarda `parts` (SKU e quantidade por combo) e a baixa sai de cada item; item com `service: true` não mexe no estoque e entra nas vendas com a categoria `servicos`. O saldo de um combo na loja é calculado na leitura (`comboStock`): quantos combos dá para montar com o saldo dos itens. Ao enviar o pedido, o servidor soma combos e itens avulsos que dividem o mesmo SKU.

Variação: o produto tem no máximo uma (`variation: { name, options: [{ option, cashPrice, cardPrice, listPrice? }] }`); `cashPrice`/`cardPrice`/`listPrice` do produto são os da opção mais barata. Cada opção tem saldo próprio na chave `SKU.opção` (`stockKeyOf`, com `optionKey` normalizando o texto; o formulário recusa duas opções com a mesma chave). Na leitura, `withStock` preenche `optionStock` e `stock` (soma). O item do pedido guarda `option` e a baixa sai de `stockKeyOf(sku, option)` (`stockOfItem`). `settleStockKeys` roda ao salvar e ao importar: quando o produto ganha, perde ou muda as opções, leva o saldo das chaves que saíram para a primeira chave nova e apaga as linhas zeradas. Os tipos ficam em `ferragem_variacoes` (aba Variações, `src/lib/ferragem-variations.ts`); renomear, tirar opção ou apagar o tipo atualiza os produtos pelo mesmo caminho. Combo não tem variação e não aceita item com variação. Pedidos da primeira época das variações (antes de 11/12/2026) têm `stockKey` sem `option`: a baixa deles sai do SKU, para onde o saldo voltou naquela época. Flags `stockApplied` e `saleSynced` procuram evitar repetição.

Reabrir ou mudar um pedido fechado para outra situação limpa pagamento e fechamento, marca a venda como estornada e devolve o estoque controlado. Estorno no sistema não executa devolução de dinheiro no banco ou no provedor de pagamento.

O estoque administrativo permite entrada, saída e mínimo. Saída manual com saldo insuficiente é recusada. No fechamento automático, saldo insuficiente é limitado a zero, sem impedir a venda. O catálogo não reserva saldo nem bloqueia a compra de produto zerado.

`repairSales` tenta sincronizar até 500 pedidos entregues ainda não sincronizados, no máximo uma vez por minuto por processo, ao consultar vendas. Não é um job independente. Para pedidos legados sem pagamento ou data de fechamento, preserva a suposição de estoque já conferido e evita nova baixa.

**Limite de consistência:** operações entre pedido, saldo, histórico e venda não usam transação MongoDB. As flags e o reparo não garantem recomposição completa em qualquer interrupção. Se o saldo for insuficiente na baixa, o estorno devolve a quantidade integral dos itens, mesmo que a baixa tenha sido limitada a zero. Conferir o estoque físico após falhas de fechamento ou estornos desse tipo.

## 8. Entrega e CEP

`consultarCep` chama `quoteDelivery`. O ViaCEP preenche o endereço; a decisão de cobertura vem das faixas cadastradas pela loja. O endereço é cacheado no banco por 90 dias; se o banco estiver indisponível, tenta-se consulta direta. O fetch tem timeout de 5 segundos. Indisponibilidade do ViaCEP não equivale automaticamente a CEP inexistente: uma faixa válida ainda pode permitir entrega, com preenchimento manual do endereço.

### Cobertura

- Cada região possui CEP inicial/final, nome, regra e coordenadas opcionais.
- Se mais de uma faixa contiver o CEP, vence a mais estreita. Em empate, a primeira encontrada permanece.
- Modo `raio`: considera o ponto central da região em relação à loja; `sempre` e `nunca` são exceções explícitas.
- Modo `lista`: somente faixas `sempre` recebem entrega.
- CEP sem faixa cadastrada fica fora da cobertura, mesmo que próximo da loja.
- Um CEP individual marcado `sempre`, com início igual ao fim, pode ser aceito mesmo se ainda não constar no ViaCEP.
- A distância é em linha reta, não rota viária nem distância exata até a casa do cliente. O GPS enviado pelo cliente auxilia o mapa, sem redefinir a cobertura.

O padrão do código usa Santa Maria/DF, CEP `72583-200`, raio de 15 km, corte às 14h, entregas de segunda a sábado e prazos por distância de 1–2, 1–3 e 2–4 dias. Esses valores são o **ponto de partida**, substituído pela configuração salva em Painel → Entregas; não comprovam a operação real da loja.

### Prazos e frete

Os prazos usam os dias de entrega configurados e horário de Brasília. No horário de corte ou depois dele, ou em dia sem entrega, o início da contagem avança até o próximo dia permitido. Os dias mínimos/máximos são adicionados a partir desse início. Feriados não são descontados automaticamente. A região pode ter prazo próprio; na falta dele, usa a faixa de distância correspondente, ou a última faixa como fallback.

O frete da vitrine é independente da distância: entrega com qualquer item `heavy` cobra **R$ 25,00 uma vez por pedido**; entrega sem item pesado e retirada não cobram frete. O peso em kg não calcula a tarifa. O painel de pedidos pode ajustar o frete de um atendimento; o valor padrão fica no código, não no editor de regiões.

O painel aceita até 400 regiões e até 10 faixas de prazo. A ferramenta “Testar um CEP” usa o rascunho da tela, sem consultar existência no ViaCEP; só “Salvar regras” aplica as alterações ao site.

## 9. Contas e controle de acesso

### Administração

Existe um par de credenciais administrativas de ambiente, sem usuários individuais, perfis de permissão ou editor de senha administrativa no painel. O cookie `totallar_painel` é HttpOnly, SameSite Strict, com duração de 12 horas e assinatura HMAC-SHA256. A chave é aleatória por processo; reiniciar a aplicação encerra as sessões administrativas. Múltiplos processos independentes não compartilham essa chave.

O login limita cinco falhas por IP em cinco minutos, por memória de processo. O proxy deve repassar corretamente o IP; os cabeçalhos recebidos influenciam os limites.

### Clientes

- Senhas de 8 a 128 caracteres são derivadas com `scrypt` e sal individual, com comparação resistente à diferença de tempo.
- `totallar_cliente` guarda token aleatório de sessão; somente SHA-256 do token é salvo no banco. Cookie HttpOnly, SameSite Lax e duração de 30 dias.
- `totallar_nome` contém primeiro nome legível pela interface. Não concede acesso.
- `authVersion` permite invalidar sessões anteriores ao trocar a senha.
- Cadastro registra aceite de privacidade. E-mail é único e normalizado para minúsculas; não há confirmação de propriedade do e-mail implementada.
- Recuperação usa token aleatório, resumo salvo no cadastro, prazo de 30 minutos e consumo único. O token vai no fragmento `#token` da URL.
- Recuperação por e-mail responde genericamente para evitar revelar existência da conta. Sem Resend configurada, orienta atendimento da loja.
- A loja pode gerar um link de nova senha em Clientes; não vê nem define a senha do cliente.

### Limites de requisição

| Operação | Limite implementado | Persistência |
| --- | --- | --- |
| Login administrativo | 5 falhas / 5 min / IP | Memória |
| Envio de pedido da vitrine | 8 / 10 min / IP | Memória; excedente pode usar WhatsApp direto |
| Consulta pública de CEP | 40 / 10 min / IP | Memória |
| Cadastro de cliente | 10 / hora / IP | MongoDB |
| Login de cliente | 10 / 15 min / e-mail e 60 / 15 min / IP | MongoDB |
| Troca de senha ou exclusão | Contador compartilhado de 10 / 15 min / cliente | MongoDB |
| Solicitar recuperação | 3 / 15 min / e-mail e 20 / 15 min / IP | MongoDB |
| Consumir recuperação | 20 / 15 min / IP | MongoDB |

Os contadores persistentes usam janelas fixas e chaves derivadas por hash. Contadores em memória não são compartilhados entre processos e reiniciam com o servidor. Cadastro e envio de pedido também usam campo oculto para reduzir envios automatizados simples.

## 10. PDF, WhatsApp e e-mail

O PDF é gerado sob demanda por `pdf-lib`, com cliente, endereço ou retirada, itens, valores, desconto, frete, situação, preferência ou registro de pagamento e observação do cliente. A anotação interna fica fora do documento. O rodapé informa que o PDF não é nota fiscal.

Há três acessos: sessão administrativa; sessão do cliente com filtro por `customerId`; token compartilhado sem login. O token de PDF tem 48 caracteres hexadecimais e validade inicial de 30 dias. É reutilizado se ainda tiver mais de sete dias de validade; caso contrário, gera-se outro. Por isso um reenvio não renova necessariamente os 30 dias. Quem recebe esse endereço pode abrir o documento enquanto o link e o pedido existirem.

O PDF compartilhado reflete o estado atual do pedido ao abrir o link. Para preservar um orçamento em uma versão específica, baixar e guardar o arquivo daquela data. Respostas PDF usam `private, no-store`, `noindex, nofollow`, `nosniff` e política de referência `no-referrer`.

WhatsApp é integração por URL `wa.me`, sem envio automático por API. Preparar a mensagem ou registrar “reenviado” no histórico não prova entrega ou leitura. O usuário conclui o envio no aplicativo. O compartilhamento do arquivo PDF pelo menu nativo depende do aparelho e navegador.

O e-mail é opcional e sai pela API da Resend (HTTPS, limite de 15 segundos). Para PDF por e-mail, exige configuração ativa e e-mail no pedido; é enviado como anexo. Recuperação de senha agenda o envio sem aguardar a conclusão; resposta de sucesso não confirma entrega do e-mail.

## 11. Vendas e relatórios

**Vendas** usa registros ativos por data de fechamento. Oferece valor recebido, quantidade de vendas, ticket médio, unidades, fretes, descontos, margem bruta, comparação com período anterior, gráficos, ranking, categorias, pagamentos, origens, bairros, dias da semana, horários dos pedidos vendidos, combinações e produtos parados.

Ticket médio = valor recebido dividido pelo número de vendas. Margem bruta considera somente vendas em que todos os itens têm custo registrado: receita recebida menos frete menos custos. Não representa lucro líquido nem desconta automaticamente tributos, taxas de cartão e despesas da operação. Custos e categorias são copiados para a venda no momento da sincronização; editar depois o produto não recalcula automaticamente vendas já sincronizadas.

O total por produto é proporcional à receita efetiva dos itens (`valor recebido - frete`), distribuindo desconto e ajustes. Assim, valores de produtos e categorias não incluem o frete, enquanto o total geral recebido inclui.

**Relatórios** consulta pedidos por data de criação, com filtros de situação, entrega/retirada, origem e busca. Oferece CSV, impressão, tempo médio até o fechamento, PDF por pedido e abertura do atendimento. Seus totais não são necessariamente iguais aos de Vendas para o mesmo período: um usa criação do pedido, o outro fechamento da venda.

### Limites de leitura

| Tela / consulta | Limite atual |
| --- | --- |
| Pedidos do painel | 300 mais recentes no total; busca e filtros atuam sobre esse conjunto |
| Pedidos da conta | 60 mais recentes vinculados ao cliente |
| Clientes | 2.000 cadastros mais recentes |
| Pedidos no relatório | 10.000 por consulta |
| Vendas | 20.000 ativas por consulta |
| Intervalo de relatório | Até 1.100 dias; interface resume como até 3 anos |
| Movimentos de estoque na interface | 40 mais recentes |
| Tabela de vendas / relatório | Primeiras 100 vendas / 200 pedidos; CSV usa os dados carregados; relatório permite mostrar todos |

O painel busca novos pedidos a cada 20 segundos quando a aba está visível e ao voltar para ela. Isso não atualiza continuamente todos os módulos: estoque e relatórios têm carregamento próprio. Indicadores de “hoje” em Pedidos são calculados sobre os 300 registros carregados; para períodos e volume maior, usar os relatórios, respeitando seus limites. A exportação de Clientes segue a busca aplicada e seus totais vêm dos pedidos vinculados ainda existentes.

## 12. Publicação, continuidade e diagnóstico

### Fluxo de publicação observado

`.github/workflows/deploy.yml` executa em push na `main` ou acionamento manual dessa branch, com concorrência serializada no grupo `totallar-production`, sem cancelar a execução em andamento. O job usa Ubuntu 24.04 e limite de 30 minutos.

Secrets necessários: `VPS_HOST`, `VPS_USER`, `VPS_PORT` (fallback `22`), `VPS_SSH_KEY` e `VPS_KNOWN_HOSTS`. O workflow valida a configuração, prepara a chave SSH, exige conferência de host e executa remotamente:

```bash
sudo -n /usr/local/bin/deploy-totallar '<SHA do commit>'
```

A chave temporária é removida no final do job. O script `/usr/local/bin/deploy-totallar`, a unidade de serviço, o proxy, certificados, variáveis da VPS e a política de rollback não estão versionados neste repositório. Logo, não se documentam caminhos de releases, porta de serviço ou comandos de reinício como se estivessem confirmados. O usuário SSH precisa poder executar esse comando específico sem senha interativa.

### Continuidade e cópias de segurança

Não foram encontrados scripts de backup, restauração, monitoramento ou endpoint dedicado de saúde no projeto. Como procedimento operacional a definir pela manutenção:

1. Fazer cópias consistentes do banco, incluindo fotos, configurações, clientes, pedidos, vendas e estoque.
2. Guardar separadamente a configuração protegida do ambiente e os componentes externos da implantação.
3. Manter o código e os arquivos de `public` versionados.
4. Validar restauração em ambiente isolado, com credenciais próprias e sem envio de mensagens ou cobranças reais.
5. Definir frequência, retenção, responsáveis e procedimento de recuperação antes de depender do sistema na operação.

Exportações CSV não carregam o conjunto completo do banco e não substituem essa cópia. O checkout do Git sozinho também não recupera dados cadastrados pelo painel.

### Diagnóstico direcionado

| Sintoma | Pontos a conferir |
| --- | --- |
| Painel informa que não foi configurado | `FERRAGEM_ADMIN_PASSWORD` e carregamento de ambiente |
| Login volta imediatamente à tela inicial | Cookie Secure em HTTP, validade da sessão, reinício ou múltiplos processos |
| Vitrine abre, mas painel não carrega dados | Banco, URI, nome selecionado, acesso e criação de índices; catálogo pode estar em fallback |
| Foto falha no envio | Sessão, tamanho, formato, limite de pixels, Sharp e disponibilidade do banco |
| Erro 413 antes da resposta da aplicação | Limite de upload do proxy; considerar 12 MiB mais o overhead multipart |
| Produto alterado continua antigo | Cache/tag, sessão da página já aberta e atualização do navegador |
| E-mail não sai ou botão não aparece | `RESEND_*`, domínio verificado na Resend, remetente e e-mail salvo no pedido |
| Link do PDF ou de senha usa domínio errado | `APP_ORIGIN`; para SEO e textos, revisar também as referências fixas |
| CEP não permite entrega | Faixa mais específica, regra, modo, ponto central e configuração salva |
| Venda não aparece | Fechamento, intervalo, data comercial, estado estornado e limites da consulta |
| Estoque divergiu | Controle iniciado por SKU, baixa automática, saída manual duplicada, CSV com saldo absoluto e falhas parciais |
| Deploy falha | Secrets, chave sem senha interativa, known hosts, acesso SSH, sudo e logs do script remoto |

## 13. Limitações e pontos para produção

Estes pontos foram identificados no código e não alterados por este trabalho de documentação:

1. **Demonstração presente:** `DemoShell.tsx` inclui `DemoOverlay.tsx`, com faixa e marca d'água. Produtos iniciais são descritos como ilustrativos. Existem títulos e textos com “Demo” e “demonstração”. Homologar os dados e a apresentação antes da abertura comercial.
2. **SEO e domínio incompletos:** categorias e produtos usam `noindex`. A home permite indexação, mas mantém texto de demonstração. `CatalogPage.tsx` e a página de produto ainda usam `https://nexusync.online` em dados estruturados; a mensagem de dúvida sobre produto também usa essa origem. `site-metadata.ts` mantém `siteName` NexuSync e imagem padrão `/images/og-nexusync.jpg`. Não há `sitemap` ou arquivo de rota `robots` em `src/app` na versão analisada. Configurar `APP_ORIGIN` isoladamente não resolve esses pontos.
3. **Dependências externas opcionais:** existência da tela de e-mail ou de link não comprova Resend ativa nem provedor de cobrança configurado. Página demonstrativa não efetua pagamento.
4. **Estoque consultivo:** não há reserva nem bloqueio de venda por saldo. Fechamento pode zerar o saldo insuficiente. Confirmar disponibilidade na operação e conferir estornos.
5. **Consistência entre coleções:** ausência de transações e reconciliação completa exige investigação manual se houver falha entre etapas de fechamento/estorno.
6. **Sessão administrativa por processo:** reinícios e balanceamento entre instâncias afetam continuidade do acesso; não há contas individuais de funcionários.
7. **Retenção comercial parcial:** TTL de pedidos não remove automaticamente documentos de vendas. Exclusão de conta não anonimiza todos os dados comerciais copiados.
8. **Limites de consulta:** telas, CSVs e indicadores podem representar subconjuntos em bases acima dos limites documentados. Relatórios não oferecem busca histórica ilimitada.

## 14. Roteiro de validação e manutenção

O roteiro abaixo é uma proposta de homologação; **não foi executado nesta análise documental**. Usar ambiente separado para cadastros, pedidos e estoque de teste.

- [ ] Instalação com lockfile, ESLint, tipos e build concluídos no ambiente de publicação.
- [ ] Catálogo e produto exibem nome, foto, preço à vista, cartão e frete esperados.
- [ ] Criar, editar, duplicar, desativar e reativar produto; conferir a vitrine.
- [ ] Importar CSV pequeno com criação, atualização, erro e estoque absoluto; conferir o resultado e a exportação.
- [ ] Enviar foto individual e lote com SKU correto e inexistente.
- [ ] Enviar pedido como visitante e autenticado; conferir código, registro, vínculo da conta e mensagem preparada no WhatsApp.
- [ ] Simular clique repetido e verificar idempotência por `requestId`.
- [ ] Testar CEP permitido, negado e exceção individual; conferir prazo, corte e retirada.
- [ ] Lançar pedido manual, editar e exercitar conflito de versão em duas abas.
- [ ] Fechar pedido com estoque controlado; verificar pagamento, venda e baixa. Reabrir e conferir estorno sem saída manual duplicada.
- [ ] Conferir comportamento com saldo insuficiente e quantidade devolvida no estorno.
- [ ] Abrir PDF pelo painel, conta correta, conta diferente e token válido/inválido.
- [ ] Testar recuperação de senha, vencimento e uso único; o e-mail deve usar destinatários de teste.
- [ ] Conferir Vendas versus Relatórios pelas datas corretas e filtros aplicados.
- [ ] Homologar domínio, metadados, imagens sociais, indexação e retirada dos avisos de demonstração.
- [ ] Validar backup, restauração, HTTPS, processo de publicação e recuperação no servidor.

Ao mudar regras, atualizar em conjunto o módulo correspondente, este documento e o guia do cliente. Preservar `.env.local` e dados reais fora do controle de versão.
