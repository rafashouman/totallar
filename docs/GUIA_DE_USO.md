# Total Lar — Guia de uso da loja

**Atualizado em:** 11/12/2026  
**Para quem é:** responsáveis pela loja, atendentes e pessoas que compram pelo catálogo.

Este guia foi preparado com base nos recursos encontrados no projeto Total Lar. A versão analisada ainda contém avisos de demonstração. Antes de divulgar o catálogo para compras reais, confira com o responsável pelo site se os produtos, preços, entregas e formas de pagamento já foram aprovados pela loja.

Os caminhos abaixo usam o domínio definido no projeto, [www.totallar.com](https://www.totallar.com). A configuração do site publicado não foi verificada nesta análise. Se você estiver usando um endereço de teste, use o mesmo caminho no endereço fornecido pelo responsável.

## Onde encontrar cada assunto

1. [Comece por aqui](#1-comece-por-aqui)
2. [Como o cliente faz um pedido](#2-como-o-cliente-faz-um-pedido)
3. [Conta e acompanhamento do cliente](#3-conta-e-acompanhamento-do-cliente)
4. [Entrar no painel da loja](#4-entrar-no-painel-da-loja)
5. [Atender e finalizar pedidos](#5-atender-e-finalizar-pedidos)
6. [Criar ou corrigir um pedido](#6-criar-ou-corrigir-um-pedido)
7. [Enviar orçamento ou pedido em PDF](#7-enviar-orçamento-ou-pedido-em-pdf)
8. [Cadastrar e organizar produtos](#8-cadastrar-e-organizar-produtos)
9. [Cadastrar vários produtos por planilha](#9-cadastrar-vários-produtos-por-planilha)
10. [Controlar o estoque](#10-controlar-o-estoque)
11. [Definir onde a loja entrega](#11-definir-onde-a-loja-entrega)
12. [Configurar e enviar links de pagamento](#12-configurar-e-enviar-links-de-pagamento)
13. [Consultar vendas e relatórios](#13-consultar-vendas-e-relatórios)
14. [Consultar clientes e ajudar com a senha](#14-consultar-clientes-e-ajudar-com-a-senha)
15. [Rotina sugerida](#15-rotina-sugerida)
16. [Resolver dúvidas comuns](#16-resolver-dúvidas-comuns)

## 1. Comece por aqui

O cliente escolhe os produtos, monta o carrinho e toca em **Fazer pedido**. O site tenta registrar o pedido e abre o WhatsApp com a mensagem pronta. A pessoa toca em **enviar** no WhatsApp, e a loja confirma os detalhes do atendimento.

Três regras ajudam a usar o sistema corretamente:

- **Pedido ainda não é venda.** Ele entra nas vendas quando a loja o fecha como entregue ou retirado e informa o pagamento recebido.
- **O site não confirma o pagamento sozinho.** A loja confere o Pix, o dinheiro, o cartão ou o pagamento por link.
- **A baixa no estoque acontece no fechamento.** Todo produto tem estoque controlado; combo dá baixa em cada item dele, e serviço não mexe no estoque. Evite lançar uma segunda saída para o mesmo pedido.

Os preços e prazos mostrados servem para orientar o pedido. A equipe confirma estoque, valores e entrega com o cliente.

A página [Sobre a Total Lar](https://www.totallar.com/sobre) explica ao cliente como funciona o atendimento, a política de entregas, as formas de pagamento, trocas e garantia. O link fica no rodapé do site e vai junto no e-mail do pedido e no e-mail de confirmação do cadastro. O texto está em `docs/sobre-a-total-lar.md`; para mudar a página, peça ao responsável pelo site.

## 2. Como o cliente faz um pedido

### Encontrar produtos

1. Abra o catálogo.
2. Escolha um departamento (e, se houver, uma subcategoria) ou use a busca por nome, marca ou código.
3. Se desejar, marque **Só ofertas** ou ordene por **Menor preço** ou **Maior desconto**.
4. Abra o produto para ver detalhes, ficha técnica e opções de pagamento.
5. Se a loja oferecer um serviço com o produto, como a instalação, marque-o em **Serviços da loja**.
6. Escolha a quantidade e adicione ao carrinho.

Na página do produto, a pessoa também pode consultar o CEP, tirar uma dúvida com a loja e compartilhar o link por WhatsApp, outras redes ou **Copiar link**. Em alguns celulares, aparece a opção de compartilhar com mais aplicativos. Mais abaixo aparecem **Compre junto** (produtos escolhidos pela loja) e produtos parecidos.

O que o cliente vê em casos especiais:

| Caso | Na loja |
| --- | --- |
| **Produto sem estoque** | Aparece como **Indisponível**, sem preço, com o botão para consultar a loja pelo WhatsApp. Não dá para pôr no carrinho |
| **Pouco estoque** | Com 5 unidades ou menos, aparece, por exemplo, “Últimas 3 unidades em estoque”. O carrinho não aceita mais que o saldo |
| **Combo** | Selo “Combo”, a lista do que vem nele e quanto o cliente economiza em relação aos itens separados |
| **Produto com variação** | O card mostra “a partir de” com o menor preço e o botão **Escolher opção**. Na página, o cliente escolhe a opção (110 V, 220 V…) e vê o preço dela; opção sem saldo aparece como esgotada |
| **Serviço** | Entra no carrinho como uma linha à parte, com uma unidade para cada produto; dá para mudar a quantidade ou tirar. Se o produto sair do carrinho, o serviço sai junto |

### Conferir e enviar

1. Abra o carrinho e confira produtos e quantidades.
2. Preencha o nome e o WhatsApp com DDD.
3. Escolha **Entrega** ou **Retirar na loja**.
4. Para entrega, preencha o CEP e confira rua, número, bairro e demais dados. Se o endereço não tiver número, use `s/n`.
5. Se quiser ajudar o entregador, toque em **Usar minha localização** e permita o acesso. Isso é opcional; o endereço escrito continua necessário.
6. Escolha como pretende pagar: à vista, cartão por link ou maquininha.
7. Confira o total e acrescente uma observação, se precisar.
8. Toque em **Fazer pedido**.
9. No WhatsApp aberto, confira a mensagem e toque em **enviar**.

Quando o registro funciona, aparece um código como **TL-ABCDE**. Use esse código para localizar o atendimento. Se o WhatsApp não abrir, toque em **Abrir o WhatsApp com o pedido** na tela de confirmação.

Ao enviar, o site confere o estoque de novo, somando combos e produtos avulsos que usam o mesmo item. Se faltar saldo, avisa quanto há disponível para o cliente ajustar o carrinho.

Se aparecer um aviso de que o pedido não foi registrado, ainda pode ser possível enviá-lo pelo WhatsApp. Nesse caso, a loja deve conferir a conversa e, se necessário, lançar o pedido manualmente no painel.

### Frete e parcelas

| Situação | Regra encontrada no projeto |
| --- | --- |
| Retirada na loja | Sem frete |
| Entrega sem produto marcado como pesado | Sem frete |
| Entrega com produto marcado como pesado ou volumoso (ou combo com item pesado) | R$ 25,00 uma vez por pedido |
| Cartão | Na maquininha, até 10 parcelas, respeitando o valor mínimo de R$ 30,00 por parcela. Pelo link de pagamento, sempre 1x no cartão. No cadastro do produto, o campo "Parcelas no cartão" vem em "Máximo possível" e permite escolher menos parcelas |

O número de parcelas da maquininha depende do total no cartão e do produto com o menor limite de parcelas no carrinho. Serviço tem o mesmo preço à vista e no cartão. A taxa de entrega não é multiplicada pelo número de produtos pesados. O peso informado em kg, sozinho, não muda o frete: o que define a cobrança é a marcação de produto pesado no cadastro.

Se o CEP estiver fora da área atendida, o cliente pode escolher retirada ou conversar com a loja.

## 3. Conta e acompanhamento do cliente

É possível fazer pedido sem criar conta. A conta ajuda a preencher os dados e acompanhar os pedidos feitos enquanto a pessoa está conectada.

### Criar conta

1. Toque em **Criar conta**.
2. Informe nome, WhatsApp, e-mail e uma senha com pelo menos 8 caracteres.
3. Preencha o endereço se desejar; ele pode ser informado depois.
4. Leia e aceite a política de privacidade.
5. Toque em **Criar minha conta**.
6. Abra o e-mail de boas-vindas e toque em **Confirmar e-mail**. O link vale 48 horas.

Quem está conectado só consegue enviar pedidos depois de confirmar o e-mail. Se o link vencer ou não chegar, peça outro em **Minha conta**. O e-mail de confirmação também traz o link da página Sobre a Total Lar.

### Usar Minha conta

Em [Minha conta](https://www.totallar.com/conta), o cliente pode:

- Ver os pedidos vinculados à conta e sua situação.
- Abrir o PDF de um pedido.
- Abrir o link de pagamento que a loja enviou, enquanto o pedido estiver em aberto.
- Usar **Comprar de novo**, que adiciona os itens ao carrinho atual. É preciso conferir quantidades, disponibilidade e preços de agora antes de enviar.
- Corrigir nome, WhatsApp e endereço e tocar em **Salvar**.
- Trocar a senha ou excluir a conta.

O e-mail é mostrado como identificação da conta; não há campo para trocá-lo nessa tela. Pedidos feitos sem login ou lançados pela loja não aparecem automaticamente só porque usam o mesmo telefone. A área mostra até os 60 pedidos mais recentes vinculados. Recarregue a página para consultar uma mudança recente no atendimento.

Ao trocar a senha, os outros aparelhos são desconectados. Para excluir a conta, a pessoa informa a senha e confirma. Os dados de acesso e o endereço do cadastro são apagados, mas os registros dos pedidos podem continuar com a loja pelo prazo de guarda; excluir a conta não apaga todo o histórico comercial.

### Esqueceu a senha

1. Na tela de entrada, toque em **Esqueci a senha**.
2. Informe o e-mail da conta.
3. Se a recuperação por e-mail estiver ativa, confira a caixa de entrada e o spam.
4. Abra o link e crie uma nova senha. Ele vale por 30 minutos e só pode ser usado uma vez.

Se o site avisar que a recuperação por e-mail ainda não está ligada, use **Falar com a loja**. A equipe pode enviar um link pelo WhatsApp depois de confirmar quem está pedindo ajuda.

## 4. Entrar no painel da loja

1. Abra [www.totallar.com/painel](https://www.totallar.com/painel).
2. Informe o login e a senha fornecidos pelo responsável pelo site.
3. Toque em **Entrar**.

O acesso da loja é separado da conta de comprador. Se ainda não recebeu a senha, solicite ao responsável; não existe uma senha padrão publicada neste guia.

| Aba | Para que serve |
| --- | --- |
| **Pedidos** | Atender, editar, acompanhar, fechar e enviar pedidos |
| **Financeiro** | Reúne três abas: **Vendas** (valores vendidos, gráficos e produtos mais vendidos), **Relatórios** (pedidos por período, filtros, exportação e impressão) e **Pagamento** (link padrão de pagamento) |
| **Produtos** | Cadastrar produtos e combos, corrigir, duplicar e retirar da vitrine |
| **Categorias** | Criar departamentos e subcategorias, ícones e o que aparece no menu |
| **Serviços** | Cadastrar serviços, como instalação, com o preço de cada um |
| **Banners** | Topo da página inicial: **Banners de produto** (carrossel) e **Banners de texto** (frases, aviso de entrega e faixa rolante) |
| **Páginas** | Textos da **Página de serviços** e da **Página de locação**, e **Outras páginas** criadas pela loja |
| **Estoque** | Registrar entradas, saídas e quantidade mínima |
| **Entregas** | Definir regiões atendidas e prazos |
| **Clientes** | Consultar pessoas com conta e ajudar a recuperar o acesso |

Use **Sair** ao terminar em aparelho compartilhado. O acesso pode terminar após 12 horas ou quando o sistema for reiniciado; nesse caso, entre novamente. Depois de várias tentativas de senha errada, aguarde alguns minutos antes de tentar outra vez.

## 5. Atender e finalizar pedidos

### Encontrar o atendimento

Na aba **Pedidos**, use **Em aberto**, **Novos**, **Com pendência**, **Fechados**, **Cancelados** ou **Todos**. A busca encontra código, cliente, telefone, bairro ou nome de produto.

Com a aba visível, a lista procura novidades aproximadamente a cada 20 segundos. Para consultar imediatamente, toque em **Atualizar**. A fila em aberto coloca os pedidos mais antigos primeiro.

A tela de Pedidos carrega os 300 registros mais recentes. Para consultar outros períodos, use **Relatórios**. Em bases grandes, os relatórios também possuem limites; peça apoio se precisar de uma extração completa.

### Entender as situações

| Situação | O que significa | Ação habitual |
| --- | --- | --- |
| **Novo** | Chegou do catálogo | Conferir e tocar em **Confirmar e separar** |
| **Em andamento** | Pedido confirmado e em separação | Separar os produtos |
| **Com pendência** | Falta resolver estoque, pagamento, endereço ou outra informação | Anotar o problema e falar com o cliente |
| **Saiu para entrega** | Pedido está a caminho | Acompanhar até o recebimento |
| **Pronto para retirar** | Pedido separado no balcão | Aguardar a retirada |
| **Entregue** ou **Retirado** | Atendimento fechado como venda | Pagamento e estoque já registrados no sistema |
| **Cancelado** | Pedido não será atendido | Pode ser reaberto ou apagado pela loja |

### Fazer o atendimento

1. Confira os itens, valores, forma de receber e preferência de pagamento.
2. Use **Chamar cliente** para confirmar os detalhes pelo WhatsApp. Envie a mensagem no aplicativo.
3. Toque em **Confirmar e separar**.
4. Se faltar algo, use **Marcar pendência** e escreva o motivo em **Anotação da loja**. Toque em **Salvar anotação**. Essa anotação não aparece para o cliente nem no PDF.
5. Resolvida a pendência, toque em **Pendência resolvida**.
6. Quando estiver separado, use **Saiu para entrega** ou **Pronto para retirar**.
7. Depois da entrega ou retirada e da conferência do pagamento, toque em **Marcar como entregue** ou **Marcar como retirado**.
8. Escolha como o cliente pagou, confira o **Valor recebido (R$)** e toque em **Registrar venda**.

O valor sugerido pode ser ajustado se houve outro valor combinado. O fechamento inclui a venda nos resultados e dá baixa no estoque: produto comum no próprio saldo, combo em cada item dele. Serviço não mexe no estoque.

### Corrigir, reabrir ou cancelar

- Para corrigir um pedido aberto, use **Editar**.
- Para corrigir um pedido fechado, use **Reabrir pedido**. A venda é estornada no sistema e o estoque é devolvido. Depois de corrigir, feche novamente quando o atendimento estiver concluído.
- Para cancelar um pedido aberto, use **Cancelar**.
- Para cancelar um pedido fechado, use **Cancelar venda**. O valor sai das vendas e o estoque volta.
- Um pedido cancelado pode ser apagado por **Apagar**.
- Se o pedido foi feito pelo link de pagamento, o envio do e-mail do pedido traz também o link da página Sobre a Total Lar. Essa exclusão não pode ser desfeita pela tela.

Cancelar uma venda no site não devolve dinheiro ao cliente automaticamente. Se necessário, faça o estorno também no banco ou no meio de pagamento e confira a devolução física dos produtos.

Se o pedido foi fechado com saldo de estoque insuficiente, confira a contagem ao reabrir ou cancelar: a devolução automática considera a quantidade inteira do pedido.

## 6. Criar ou corrigir um pedido

Use esse recurso para vendas combinadas no balcão ou pelo WhatsApp, ou para corrigir um atendimento já registrado.

1. Na aba **Pedidos**, toque em **Novo pedido** ou em **Editar** no pedido existente.
2. Busque produtos, combos ou serviços por nome, código ou código de barras e adicione os itens. Combo entra como uma linha e, no fechamento, dá baixa em cada item; serviço aparece marcado como “Serviço”.
3. Confira quantidades e preços à vista e cartão.
4. Preencha os dados do cliente. Informe telefone se precisar enviar mensagens e e-mail se desejar mandar o PDF por e-mail.
5. Escolha entrega ou retirada e confira o endereço.
6. Confira **Frete** e **Desconto**. O pedido manual pode precisar de ajuste de frete; a tela oferece um botão para usar o frete sugerido quando o valor estiver diferente.
7. Selecione a preferência de pagamento e, na maquininha, as parcelas. Link de pagamento é sempre 1x.
8. Preencha a observação do cliente ou a anotação interna.
9. Toque em **Lançar pedido** ou **Salvar pedido**.

O novo pedido lançado pela loja começa **Em andamento**. Lançar o pedido não o fecha como venda. Mudar o preço nesse atendimento não muda o preço geral do produto na vitrine.

Se aparecer que o pedido mudou enquanto você editava, feche a edição, confira a versão atual e abra novamente. Isso evita substituir a alteração de outro atendimento.

No pedido manual, a equipe é responsável por conferir se consegue fazer a entrega; a consulta do CEP ajuda, mas não substitui essa decisão.

## 7. Enviar orçamento ou pedido em PDF

No cartão do pedido, procure **Pedido em PDF**:

| Opção | Como usar |
| --- | --- |
| **Ver** | Abre o documento para conferir |
| **Baixar** | Salva o arquivo no aparelho |
| **WhatsApp** | Prepara uma mensagem com o link; conclua o envio no WhatsApp |
| **E-mail** | Envia o arquivo como anexo, quando o envio por e-mail estiver ativo e o pedido tiver e-mail |
| **Arquivo** | Compartilha o PDF por aplicativos compatíveis, quando essa opção aparecer no celular |

Para preparar um orçamento, lance ou edite o pedido com os itens e valores combinados, mantenha-o em aberto e confira o PDF antes de enviá-lo. O documento é apresentado como pedido e **não substitui nota fiscal**.

O link compartilhado tem validade de até 30 dias e pode ser reaproveitado em um reenvio sem renovar todo o prazo. Se vencer, gere outro pelo painel. Envie somente para quem deve receber os dados do pedido.

O link mostra os dados atuais do pedido: se você editar os valores depois, eles também mudam no PDF aberto pelo link. Para guardar um orçamento exatamente como foi enviado, baixe o arquivo daquela versão.

## 8. Cadastrar e organizar produtos

### Cadastrar um produto

1. Abra **Produtos** e toque em **+ Novo produto**.
2. Preencha nome, código, marca e categorias.
3. Confira o link sugerido para o produto.
4. Preencha os preços e a unidade de venda.
5. Envie as fotos, escolha a principal e escreva o resumo do produto.
6. Preencha os campos opcionais que fizerem sentido.
7. Informe o estoque inicial e, se quiser, o estoque mínimo. Vazio ou 0: o produto aparece como indisponível até a entrada no Estoque.
8. Toque em **Salvar na loja** e use **Ver** para conferir a página.

| Campo | O que informar |
| --- | --- |
| **Nome** | Nome claro para o cliente identificar o produto |
| **Código (SKU)** | Código único da loja, como `FM1010`; até 11 letras e números, sem espaço, hífen ou acento |
| **Link do produto** | Parte do endereço gerada pelo nome; confira antes do primeiro cadastro |
| **Marca** | Fabricante ou marca do produto |
| **Categorias** | A primeira linha é a principal (departamento e, se quiser, subcategoria): é a usada no caminho da página e no Google. Com **+ Outra categoria** o produto aparece também em outros departamentos ou subcategorias, até 10 |
| **Unidade** | Como é vendido: unidade, kit, saco, rolo etc. |
| **Preço “de”** | Preço anterior opcional, maior que o preço à vista |
| **À vista (Pix)** | Preço à vista, como `44,90` |
| **Total no cartão** | Valor total no cartão, e não o valor de uma parcela; deve ser igual ou maior que o à vista |
| **Parcelas no cartão** | “Máximo possível” ou um limite menor para este produto. Vale para a maquininha |
| **Selo** | Texto curto, como “Oferta” |
| **Fotos** | Até 5 imagens por produto; sem nenhuma aparece a imagem padrão |
| **Custo** | Valor pago pela loja; ajuda no cálculo da margem e não aparece ao comprador |
| **Peso em kg** | Informação do produto, como `1,5` |
| **Código de barras** | Número de 8 a 14 dígitos, se houver |
| **Resumo** | Explicação curta para facilitar a escolha, com até 480 caracteres (o contador fica embaixo do campo) |
| **Descrição completa** | Detalhes adicionais opcionais |
| **Especificações** | Uma por linha, como `Material: Aço` e `Tamanho: 8 polegadas`; até 12 linhas |
| **Produto pesado ou volumoso** | Marque para aplicar o frete de produto pesado quando houver entrega |
| **Serviços junto com o produto** | Serviços da aba **Serviços** que o cliente pode incluir na página deste produto |
| **Compre junto** | Até 8 outros produtos sugeridos na página deste produto e no carrinho de quem levar ele. Produto indisponível ou fora da loja não aparece para o cliente |

O código e o link ficam fixos depois do primeiro cadastro. Para criar um produto parecido, use **Duplicar**, preencha um novo código e confira o novo link antes de salvar.

### Variações (tensão, cor, tamanho…)

Quando o mesmo produto vem em opções diferentes, como um chuveiro em 110 V e 220 V, cadastre um produto só com uma **variação**. Cada produto tem no máximo uma variação, e cada opção tem **preço e estoque próprios**.

1. Na aba **Produtos › Variações**, confira os tipos (Tensão, Peso, Volume, Cor…) e as opções de cada um. Crie ou edite o que faltar; dá para incluir várias opções de uma vez, separadas por vírgula.
2. No cadastro do produto, em **Variação**, escolha o tipo e marque as opções que este produto tem.
3. Preencha à vista, cartão e preço “de” (opcional) de cada opção. A primeira opção marcada começa com o preço do produto, e as seguintes com o da anterior: é só ajustar o que muda. Em produto novo, informe também o estoque inicial de cada opção.
4. Toque em **Salvar na loja**.

Na loja, o produto aparece com “a partir de” e o menor preço; o cliente escolhe a opção antes de pôr no carrinho, e a opção vai escrita no carrinho, no pedido e no PDF. Na aba **Estoque**, cada opção vira uma linha própria (“Chuveiro Ducha — Tensão: 220 V”), e o fechamento do pedido dá baixa no saldo da opção vendida.

- Ao pôr variação num produto que já existia, o saldo dele vai para a primeira opção. Acerte as outras na aba **Estoque**.
- Ao tirar a variação, o saldo das opções volta para o produto e o preço passa a ser o da opção mais barata. Confira o preço antes de salvar de novo.
- Tirar uma opção de um tipo na aba **Variações** tira a opção de todos os produtos que a usam; o saldo dela vai para a primeira opção que ficou. Apagar o tipo tira a variação desses produtos.
- Combo não tem variação, e produto com variação não entra em combo.

### Criar um combo

Combo junta produtos já cadastrados num produto só, com preço próprio. Exemplo: chuveiro + resistência reserva.

1. Abra **Produtos** e toque em **+ Novo combo**.
2. Preencha nome, código, categoria e preços como em qualquer produto.
3. Em **Itens do combo**, busque cada produto e ajuste a quantidade. O painel mostra quanto os itens custam separados.
4. Toque em **Salvar na loja**.

O combo não tem estoque próprio e não aparece na aba **Estoque**: ele fica disponível enquanto houver saldo para montar pelo menos um. Ao fechar a venda, a baixa sai de cada item. Combo não entra em outro combo, e um produto que faz parte de um combo só pode ser apagado depois de sair do combo. Se algum item for pesado, o combo também cobra frete.

### Serviços (instalação)

Na aba **Serviços**, cadastre o que a loja faz, como “Instalação de chuveiro” ou “Instalação hidráulica”, com o preço de cada serviço. No cadastro do produto, marque em **Serviços junto com o produto** quais serviços ele oferece.

Na página do produto, o cliente marca o serviço antes de adicionar ao carrinho. O serviço entra com uma unidade para cada produto, aparece no carrinho e no pedido como uma linha à parte (“Instalação de chuveiro (para Chuveiro X)”) e não mexe no estoque. No painel, ao editar ou lançar um pedido, a busca também encontra os serviços.

### Categorias

Na aba **Categorias**, a loja organiza o menu:

1. Toque em **+ Novo departamento** ou, na linha de um departamento, em **+ Subcategoria**.
2. Preencha o nome e, para departamento, o nome curto do menu (opcional) e o ícone: escolha um da lista ou envie uma imagem.
3. Marque **Mostrar no menu principal** se ele deve aparecer no topo.
4. Salve.

Subcategorias abrem numa lista ao passar sobre o departamento no menu e viram filtros dentro dele. Na página inicial, o acesso rápido mostra os 8 primeiros departamentos que têm produto. Categoria sem produto ativo não aparece no menu nem no acesso rápido. Use **Editar** e **Apagar** na linha de cada categoria.

### Fotos e visibilidade

Use preferencialmente JPG, PNG ou WebP com até 12 MB. O site ajusta o tamanho da foto enviada e a prepara para o catálogo. Depois de enviar fotos no formulário individual, finalize com **Salvar na loja** para associá-las ao produto.

Em **Enviar fotos** (ou **Adicionar fotos**) dá para selecionar várias de uma vez, até 5 por produto. Em cada foto:

- **Estrela:** define a principal, que aparece na vitrine, no carrinho, na prévia do link e abre primeiro na página do produto.
- **Setas:** mudam a ordem das fotos.
- **Lixeira:** tira a foto do produto.

Na página do produto, o cliente passa as fotos pelas setas, miniaturas ou arrastando no celular. No computador, passar o mouse mostra uma lupa; tocar ou clicar abre a foto em tela cheia, com zoom.

Use os filtros **Na loja**, **Fora da loja**, **Combos**, **Sem foto** e **Todos** para localizar cadastros. A busca também ajuda por nome, código, marca, categoria e código de barras.

- **Tirar da loja:** esconde o produto da vitrine e mantém o cadastro.
- **Voltar para a loja:** publica novamente.
- **Apagar:** aparece para produto fora da loja e remove seu cadastro após confirmação. Pedidos e vendas anteriores continuam com os dados que já tinham. Produto que faz parte de um combo só pode ser apagado depois de sair do combo.

Com estoque zerado, o produto continua no catálogo, mas aparece como **Indisponível**, sem preço e sem botão de carrinho. Para não mostrar o produto de jeito nenhum, use **Tirar da loja**.

### Banners de texto (Banners > Banners de texto)

1. Abra **Banners** e depois **Banners de texto**.
2. Toque no que quer mudar: **Catálogo**, **Serviços**, **Locação**, **Aviso de entrega** ou **Faixa laranja rolante**.
3. Edite e toque em **Salvar**. Cada cartão é salvo separado, e a página inicial muda na hora.

- **Título:** uma frase por linha. A 2ª fica em laranja e as seguintes em contorno. Frases curtas ficam com letra maior.
- **Ordem:** as setas ao lado de Catálogo, Serviços e Locação mudam a ordem em que eles passam. Vale na hora.
- **Aparece / Escondido:** o botão com o olho mostra ou esconde cada um. Vale na hora. Com os três escondidos, o topo fica só com os banners de produto.
- **Números (Catálogo):** sem valor, o número é automático. Sem nome, ele não aparece.
- **{produtos} (Catálogo):** vira o total de produtos da loja.

O texto do banner é separado do texto da página: o começo das páginas de serviços e de locação é editado em **Páginas**.

O topo se ajusta para caber na primeira tela. Textos muito longos ou títulos de quatro linhas podem passar dela em telas pequenas.

### Banners de produto (Banners > Banners de produto)

Só aparecem no carrossel os produtos que a loja indicar.

1. Abra **Banners** e depois **Banners de produto**.
2. Busque o produto por nome, código ou marca e toque nele para incluir. É preciso estar **na loja** e ter foto.
3. Se o produto tiver várias fotos, toque na que deve aparecer no banner.
4. Se quiser, escreva a **chamada do mini-banner** (até 24 letras). Vazia, aparece “Oferta no Pix” para produto em oferta ou “Destaque da loja”.
5. Marque **Foto preenche o quadro** quando a foto for de ambiente; sem marcar, o produto aparece inteiro.
6. Ajuste a ordem com as setas e toque em **Salvar banners**.

São até 8 produtos. Nome e preços vêm do cadastro, então mudam junto com o produto. Produto retirado da loja ou sem foto some do carrossel. Com a lista vazia, o topo mostra a foto padrão, sem mini-banner.

## 9. Cadastrar vários produtos por planilha

### Preparar o arquivo

1. Em **Produtos**, toque em **Cadastrar por arquivo (.csv)**.
2. Use **Baixar modelo** para começar ou **Exportar meus produtos** para corrigir os cadastros existentes.
3. Abra o arquivo no Excel ou Google Planilhas e use uma linha por produto.
4. Preserve a coluna `codigo`. Ela determina qual produto será atualizado.
5. Salve como **CSV**. O site não recebe diretamente arquivos comuns do Excel, como `.xlsx`.

O arquivo deve ter até 3.000 linhas de produtos e 5 MB. Se for maior, divida em arquivos menores. Para começar, faça um teste com poucas linhas.

| Colunas mais usadas | Como preencher |
| --- | --- |
| `codigo` | Código único; código existente atualiza, novo código cria |
| `nome`, `marca`, `categoria`, `subcategoria`, `unidade` | Dados do produto; categoria e subcategoria iguais às da aba Categorias |
| `preco_a_vista`, `preco_cartao` | Valores em reais, como `39,90`; cartão é o total |
| `preco_de`, `preco_custo` | Preço anterior e custo, quando necessários |
| `parcelas` | Limite de parcelas do produto; vazio = máximo possível |
| `estoque`, `estoque_minimo` | Quantidades inteiras; zero é aceito. Em combo, deixe vazio: o estoque vem dos itens |
| `pesado`, `na_loja` | Use `sim` ou `nao` |
| `resumo`, `descricao`, `selo` | Textos do produto |
| `especificacoes` | Exemplo: `Material: Aço | Cabo: Madeira` |
| `codigo_barras`, `peso_kg` | Dados opcionais; peso como `1,5` |
| `foto` | Caminho de uma imagem já existente no site, usada como principal (`-` apaga todas as fotos); para fotos do computador, use o envio de fotos |
| `outras_categorias` | Outras categorias, separadas por `|`, como `Hidráulica | Jardim e casa` |
| `compre_junto` | Códigos dos produtos sugeridos, separados por `|` |
| `combo` | Itens do combo com a quantidade: `CH01 x1 | RE01 x2`. Os códigos precisam existir e não podem ser outro combo nem produto com variação |
| `variacao` | Variação com o preço de cada opção (à vista / cartão / “de”, opcional): `Tensão: 110 V = 89,90 / 94,90 | 220 V = 99,90 / 104,90`. Sem o cartão, vale o à vista. `-` tira a variação |
| `estoque_variacao` | Saldo de cada opção: `110 V = 5 | 220 V = 3`. No produto com variação, use esta coluna no lugar de `estoque` |

Os serviços de cada produto não vão na planilha: marque-os no cadastro do produto. Uma planilha que não traz a coluna mantém os serviços já marcados.

Em novos produtos, informe pelo menos código, nome, categoria e preço à vista válidos. Se a marca ficar vazia, entra como “Sem marca”; se o preço de cartão ficar vazio, usa o preço à vista. Para um cadastro mais completo, preencha todos os dados úteis ao comprador.

### Entender o que muda

- Código já cadastrado: o produto é atualizado.
- Código novo: um produto é criado.
- Coluna ausente ou célula vazia em produto existente: o valor cadastrado é mantido.
- `-` em um campo opcional de texto ou preço, como descrição ou preço “de”: permite limpar o campo. Para opções `sim`/`nao` e quantidades, use os valores próprios da coluna.
- Para zerar o saldo, escreva `0` na coluna `estoque`.
- Se um produto tinha preços à vista e cartão iguais, alterar só o à vista também altera o cartão. Preencha os dois se quiser valores diferentes.

**A coluna `estoque` informa o saldo final, não uma entrada adicional.** Se o saldo atual é 10 e o arquivo contém 25, o saldo passa a ser 25. Ao reenviar uma planilha antiga, confira as vendas e entradas ocorridas desde que ela foi preparada.

### Importar e conferir

1. Toque em **Escolher arquivo .csv** ou arraste o arquivo até a área indicada.
2. Confira a prévia: quantos produtos serão criados, atualizados ou recusados.
3. Verifique os erros. As linhas inválidas ficam fora da importação; as válidas podem ser importadas.
4. Toque em **Importar** e aguarde o resultado.
5. Se houver erros, use **Baixar os erros**, corrija e envie novamente.
6. Confira os produtos e os saldos depois da importação.

Se a conexão cair no meio, parte dos produtos pode já ter sido salva. Reenviar os mesmos códigos atualiza os cadastros; confira especialmente os saldos antes de reenviar.

### Enviar fotos em lote

1. Cadastre os produtos primeiro.
2. Renomeie cada foto com o código exato do produto. Exemplo: produto `FM1010` → foto `FM1010.jpg`.
3. Em **Cadastrar por arquivo (.csv)**, toque em **Enviar fotos em lote**.
4. Selecione até 300 fotos por vez.
5. Aguarde e confira os avisos de sucesso ou erro.

O lote substitui a **foto principal** dos códigos encontrados e mantém as outras fotos do produto. Cada arquivo deve respeitar o limite de 12 MB. O site considera até os primeiros 300 arquivos da seleção; faça outros lotes se houver mais.

## 10. Controlar o estoque

Abra **Estoque** para ver o saldo de cada produto. Produto com variação tem uma linha para cada opção. Combos não aparecem aqui: o saldo deles vem dos itens. Ao abrir o painel, todo produto sem saldo lançado ganha saldo 0 e fica indisponível na loja até a primeira entrada.

| Situação | Significado |
| --- | --- |
| **Sem controle** | Ainda não há registro de saldo; some depois que o painel carrega os produtos |
| **Zerado** | Saldo igual a zero |
| **Abaixo do mínimo** | Saldo positivo igual ou menor que o mínimo definido |
| **Em dia** | Há saldo acima do mínimo, ou não foi definido um mínimo de alerta |

### Registrar entrada ou saída

1. Encontre o produto pela busca ou pelos filtros.
2. Toque em **+ Entrada** ou **- Saída**.
3. Informe uma quantidade inteira maior que zero.
4. Escolha o motivo, como compra de fornecedor, perda ou ajuste de contagem.
5. Toque em **Registrar**.

O saldo também pode ser definido pelo estoque inicial no cadastro ou pela coluna `estoque` do arquivo de produtos.

Para definir o alerta, altere o campo **Mínimo** na linha do produto e clique fora dele para salvar. Esse campo fica disponível depois de iniciar o controle. Consulte **Últimas movimentações** para ver até os 40 lançamentos mais recentes. Use **Atualizar** nessa área para buscar o saldo novamente.

**Não dê saída manual de um pedido que você vai fechar no painel.** O fechamento já faz a baixa. Use a saída manual para movimentos que precisam de registro próprio, como perda ou venda que não foi registrada como pedido.

A saída manual maior que o saldo é recusada. No site, o cliente não consegue pedir mais que o saldo. Já o pedido lançado ou editado no painel não é barrado: ao fechar, ele consome o saldo disponível e o deixa em zero mesmo quando a quantidade era maior. Confirme a disponibilidade antes de atender.

## 11. Definir onde a loja entrega

Na aba **Entregas**, existem duas formas de decidir a cobertura:

| Opção | Como funciona |
| --- | --- |
| **Por raio** | Usa as regiões cadastradas e verifica se o ponto de cada região cabe no raio da loja |
| **Só CEPs liberados** | Entrega apenas nas regiões marcadas como **Sempre entrega** |

Um CEP precisa estar em uma região cadastrada. Estar perto da loja, sozinho, não libera uma entrega. A distância usada é uma aproximação em linha reta até o ponto da região; não é o trajeto que o entregador fará.

### Ajustar a cobertura

1. Escolha **Por raio** ou **Só CEPs liberados**.
2. Confira o CEP e o ponto da loja. Latitude e longitude são os números que indicam o ponto no mapa; peça ajuda ao responsável pelo site se precisar ajustá-los.
3. Em **Regiões por faixa de CEP**, confira nome, CEP inicial e final.
4. Escolha a regra de cada região:
   - **Pelo raio:** depende da distância e do modo selecionado.
   - **Sempre entrega:** libera essa faixa.
   - **Nunca entrega:** bloqueia essa faixa.
5. Para incluir uma região, use **Região**.
6. Para liberar um único CEP, preencha o mesmo número no início e no fim.
7. Toque em **Salvar regras**.

Quando duas faixas incluem o mesmo CEP, vale a mais específica, isto é, a menor faixa. Use isso para criar exceções dentro de uma região maior.

### Incluir vários CEPs

Em **Incluir vários CEPs**, cole uma linha por CEP ou faixa, por exemplo:

```text
72583-200; Minha rua
72500-000; 72549-999; Região atendida
```

Toque em **Incluir na lista**. Essas linhas entram como **Sempre entrega**. Confira o resultado e finalize com **Salvar regras**. A lista aceita até 400 regiões.

### Ajustar e testar prazos

Em **Prazo estimado**, defina as distâncias, o prazo mínimo e máximo, os dias da semana com entrega e o horário de corte. Uma região também pode ter prazo próprio.

O horário de corte indica quando novos pedidos passam a contar a partir do próximo dia de entrega. O sistema considera os dias da semana selecionados e o horário de Brasília; feriados não são retirados automaticamente da contagem. Confirme exceções com o cliente.

Use **Testar um CEP** para simular a cobertura e o prazo. O teste considera as alterações da tela, mesmo antes de salvar, e não confirma se o CEP existe no serviço de endereço. Para aplicar a configuração, toque em **Salvar regras** e depois confira uma consulta no catálogo.

A aba Entregas ajusta cobertura e prazo. O frete padrão de produto pesado é definido pelo responsável pelo site; para um atendimento específico, ajuste o frete ao editar o pedido.

## 12. Configurar e enviar links de pagamento

### Salvar o link padrão

1. Abra **Financeiro** › **Pagamento**.
2. Cole o link completo da loja, começando por `https://`.
3. Toque em **Salvar link**.
4. Use **Abrir o link atual** para conferir.

Se o campo ficar vazio, o sistema volta a usar o link demonstrativo, que não cobra nada. O link padrão serve para preencher os próximos envios; confira se o seu meio de pagamento exige um link diferente para cada pedido.

### Enviar o link de um pedido

1. Confirme os itens e o total no cartão.
2. Gere a cobrança no meio de pagamento usado pela loja, com o valor e as condições corretas.
3. No cartão do pedido em aberto, toque em **Enviar link**.
4. Gere o link em 1x no cartão, com o valor mostrado, e cole no campo.
5. Toque em **Enviar no WhatsApp** e conclua o envio no aplicativo.
6. Confira o recebimento no banco ou no meio de pagamento antes de registrar a venda.

O site não cria a cobrança e não verifica automaticamente se foi paga. Se você mudar o valor no cartão ou a preferência de pagamento do pedido, pode ser necessário gerar e enviar outro link. O sistema descarta o link anterior nesses casos, mas uma cobrança externa já criada precisa ser cancelada ou corrigida no próprio meio de pagamento.

Quando o cliente escolhe **Maquininha**, o pedido indica se a equipe deve levá-la à entrega ou passar o cartão na loja.

## 13. Consultar vendas e relatórios

### Vendas

Abra **Financeiro** › **Vendas** e escolha **Hoje**, **7 dias**, **30 dias**, **Este mês**, **Mês passado** ou as datas desejadas.

Essa área considera pedidos fechados, pela data em que foram fechados. Você encontra valor recebido, quantidade de vendas, unidades, fretes, descontos, gráficos, produtos mais vendidos e formas de pagamento. Também há informações sobre bairros, horários, produtos que saem juntos e produtos sem venda no período.

| Indicador | Como entender |
| --- | --- |
| **Vendido** | Soma dos valores registrados no fechamento das vendas, incluindo frete |
| **Vendas** | Quantidade de pedidos fechados no período |
| **Ticket médio** | Valor vendido dividido pela quantidade de vendas |
| **Margem bruta** | Valor dos produtos menos seus custos, calculado apenas nas vendas com custo de todos os itens informado |
| **Comparação com período anterior** | Compara com um intervalo anterior de mesma duração |

A margem não representa o lucro final da loja: despesas, impostos e taxas de cartão não são descontados automaticamente. Cadastre o custo antes de fechar os pedidos para que ele entre na venda; mudar o custo depois não refaz automaticamente os registros antigos.

Serviços aparecem nos produtos vendidos e na categoria **Serviços**, sem custo cadastrado (contam inteiros na margem). Combo aparece como um produto só, pelo código dele.

Use **CSV** ou **Exportar CSV** para baixar vendas ou produtos vendidos. A tabela de vendas mostra inicialmente até 100 registros, enquanto a exportação leva os dados carregados para o período.

### Relatórios

Abra **Financeiro** › **Relatórios**, escolha o período e filtre por situação, entrega/retirada, origem ou busca. Use:

- **CSV** para baixar a lista filtrada.
- **Imprimir** para abrir a impressão; se disponível no navegador, escolha **Salvar como PDF**.
- O código do pedido para voltar ao atendimento.
- **PDF** na linha para abrir o documento daquele pedido.

Relatórios considera a data em que o pedido foi feito. Vendas considera a data do fechamento. Por isso, um pedido feito ontem e entregue hoje entra no relatório de pedidos de ontem e nas vendas de hoje.

A tela de relatório mostra inicialmente até 200 pedidos e oferece **Mostrar todos** para os demais dados carregados. Consultas aceitam cerca de três anos por vez, com limites de 10.000 pedidos e 20.000 vendas. Para volumes maiores, solicite uma extração ao responsável pelo sistema.

Pedidos abertos ou cancelados têm prazo de guarda de 90 dias, renovado quando há mudança de situação. Pedidos fechados ficam por aproximadamente cinco anos. Para documentos importantes, baixe a cópia quando precisar mantê-la.

## 14. Consultar clientes e ajudar com a senha

Em **Clientes**, aparecem pessoas que criaram conta no site. Clientes que só enviaram pedidos como visitantes não entram automaticamente nessa lista.

Use a busca por nome, e-mail, WhatsApp ou bairro. A tela mostra contato, localização informada, quantidade de pedidos e valores de compras vinculadas. Esses números consideram os pedidos ainda guardados no sistema; não devem ser tratados como histórico vitalício completo. A lista carrega até 2.000 cadastros recentes. O botão **CSV** exporta a lista conforme a busca.

Para ajudar uma pessoa a entrar novamente:

1. Confirme que o pedido de ajuda vem da própria pessoa.
2. Localize o cadastro correto.
3. Toque em **Nova senha** e confirme a geração do link.
4. Confira o destinatário e envie a mensagem pelo WhatsApp.
5. Oriente a pessoa a abrir o link em até 30 minutos e escolher a própria senha.

A loja não vê a senha atual nem escolhe a nova senha. O link só pode ser usado uma vez; quem o receber pode redefinir o acesso daquela conta.

## 15. Rotina sugerida

### Antes de divulgar o catálogo

- Confira os produtos, combos, serviços, fotos e preços reais.
- Dê entrada no estoque de todos os produtos: sem saldo, eles aparecem como indisponíveis.
- Teste CEPs atendidos e não atendidos e confira os prazos.
- Confira o WhatsApp da loja e o link de pagamento usado.
- Faça um pedido de teste e acompanhe até o fechamento.
- Combine com o responsável pelo site a retirada dos avisos de demonstração e a ativação das configurações necessárias.

### No início do dia

- Entre no painel e confira pedidos novos e pendências.
- Atualize o estoque e consulte os produtos que precisam de reposição.
- Confira as entregas e retiradas combinadas.

### Durante o atendimento

- Confirme estoque, valores e pagamento com o cliente.
- Atualize a situação conforme o pedido avança.
- Registre os combinados na anotação da loja.
- Feche como venda apenas quando o atendimento estiver concluído e o pagamento conferido.

### Ao encerrar

- Confira se as entregas e retiradas concluídas foram fechadas.
- Consulte as vendas do dia e os recebimentos reais.
- Revise pendências para o dia seguinte.
- Baixe relatórios necessários e saia do painel em aparelhos compartilhados.

Os arquivos CSV ajudam na conferência. A cópia de segurança completa do sistema deve ser organizada com o responsável técnico.

## 16. Resolver dúvidas comuns

| O que aconteceu | O que fazer |
| --- | --- |
| O WhatsApp abriu, mas a loja não recebeu a mensagem | Confira se você tocou em **enviar** no WhatsApp |
| O pedido apareceu no painel antes da mensagem | Isso pode acontecer: o site registra antes de abrir a conversa. Confirme com o cliente |
| O site avisou que o pedido não ficou registrado | Confira a conversa no WhatsApp e lance o pedido manualmente se necessário; evite duplicar um registro já existente |
| Um pedido não aparece em Minha conta | Confira o login; pedidos feitos como visitante ou lançados pela loja não são vinculados automaticamente |
| O pedido não aparece na busca do painel | Confira filtros e código; use Relatórios para outros períodos, pois Pedidos mostra os 300 mais recentes |
| O pedido foi entregue, mas não aparece nas vendas | Confira se foi fechado com **Registrar venda** e se o período usa a data do fechamento |
| O estoque não baixou | Confira se o pedido foi fechado. Serviço nunca baixa estoque; combo baixa nos itens, não no código do combo |
| O estoque baixou duas vezes | Confira se houve saída manual além do fechamento automático; ajuste após conferir a contagem física |
| O produto aparece como indisponível | O saldo está em zero. Dê entrada na aba **Estoque**; em combo, confira o saldo de cada item |
| O combo está indisponível, mas os itens têm saldo | Confira as quantidades do combo: com “2x resistência”, são precisas pelo menos 2 resistências para montar um |
| Não consigo apagar um produto | Ele faz parte de um combo. Tire do combo primeiro |
| O cliente não consegue enviar o pedido estando conectado | Ele precisa confirmar o e-mail pelo link recebido; em **Minha conta** dá para pedir outro link |
| O CEP foi recusado | Confira os números e a área salva em Entregas. Para seguir, ofereça retirada ou atendimento pelo WhatsApp |
| O link abre uma demonstração de pagamento | Cadastre ou envie um link real do meio de pagamento; a demonstração não cobra |
| O botão de e-mail do PDF não aparece | O envio por e-mail precisa estar configurado e o pedido precisa ter e-mail |
| O link do PDF venceu | Gere outro envio pelo painel |
| A planilha não abre no importador | Salve como CSV e confira tamanho, coluna `codigo` e os erros mostrados |
| A foto em lote não foi encontrada | Confira se o nome do arquivo é exatamente o código do produto, seguido da extensão |
| A edição informa que o pedido mudou | Feche a edição, confira os dados atuais e abra novamente |
| A sessão terminou | Entre novamente no painel ou na conta |
| A lista não atualizou | Use **Atualizar** na área correspondente ou recarregue a página depois de salvar alterações |

Se o problema continuar, informe ao responsável pelo site o que tentou fazer, a mensagem exibida, o código do pedido ou produto e o horário aproximado. Não envie sua senha.

Para manutenção e configurações do sistema, consulte a [Documentação técnica](DOCUMENTACAO_TECNICA.md).
