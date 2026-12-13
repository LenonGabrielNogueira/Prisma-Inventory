# Decisões da fase 1

- Projeto em `inventario/`, seguindo a árvore fornecida ao final do pedido. Arquivos adicionais restritos ao funcionamento e à verificação desta fase.
- Acrescentado `Empresa.ativa` para permitir desativação, ausente no schema proposto. Empresas são criadas/listadas via Clerk Organizations; nome e CNPJ locais são editados em `/empresas`. Nome local não renomeia a Organization. Desativar bloqueia o acesso aos dados; uma reativação administrativa pode ser feita no banco.
- A sessão identifica a Organization; `getContexto()` confirma a associação atual na API do Clerk e mapeia `org:admin` → ADMIN, `org:gerente` → GERENTE, demais papéis → ESTOQUISTA. Não usamos metadados de cliente para concessão de acesso. O papel é atualizado a cada acesso, cobrindo alteração de papel mesmo sem evento de webhook.
- Provisionamento e webhook são exceções necessárias à resolução por `empresaId`: localizam a empresa por `clerkOrgId` autenticado/assinado. Toda consulta de cadastro recebe contexto confiável. Serviços recebem o contexto resolvido pela borda do servidor, nunca dados de empresa do navegador.
- Categorias excluídas são restauradas ao cadastrar novamente o mesmo nome, preservando a restrição única fornecida. Ao excluir uma categoria sem itens ativos, desvinculamos seus itens inativos/excluídos para que nenhuma leitura exponha categoria deletada. Código de barras de item excluído permanece reservado, mas não aparece nas buscas.
- Bloqueio da linha da empresa serializa criação/edição de itens e exclusão/edição de categorias. O incremento e a criação do item ocorrem na mesma transação. Isso privilegia correção e previsibilidade nesta fase. Códigos usam no mínimo seis dígitos; após 999999 passam a sete, sem reinício.
- Paginação por offset, 20 itens, desempate por ID. Busca global executa três consultas indexáveis, mescla resultados e remove duplicatas preservando prioridade: barras exato, interno exato, nome parcial case-insensitive. GIN/pg_trgm acelera ILIKE. Não há garantia universal de 300 ms: latência depende da região, aquecimento do Neon e API Clerk; medir serviço e endpoint separadamente.
- Imagens são URLs HTTPS, sem upload ou processamento. Valor monetário é string decimal na borda e Decimal no banco. CNPJ é opcional e valida somente formato de 14 dígitos nesta fase.
- Nenhum saldo, localização, QR, movimentação, inventário operacional, nota fiscal ou relatório é implementado. `altoValor` é apenas um campo cadastral solicitado.
- Sem service worker/cache offline. Manifest e ícones permitem instalação em navegadores compatíveis; autenticação e dados exigem conexão.
- Testes de integração usam PostgreSQL real em `TEST_DATABASE_URL`, sem mocks do banco. Sem essa variável, ficam explicitamente ignorados. O teste unitário de concorrência simula somente a operação atômica; o teste de 1.000 itens valida a transação real.
- A migration `000_inicial` precede `000_pg_trgm` na ordem lexicográfica; assim o índice manual só é criado após a tabela.
- Deploy alvo é Vercel, conforme solicitado; nenhum recurso Sites/Cloudflare é criado.

## Fase 2

- Mantidos Next.js 15, middleware existente e a versão Clerk 7 presente no projeto no início desta fase. Não foi criado um segundo middleware/proxy. As credenciais e conexões do `.env` existente foram preservadas.
- Seção tem código informado e normalizado; demais níveis usam maior ordem já utilizada no mesmo pai, incluindo excluídos. O bloqueio da linha da unidade serializa alterações de estrutura e alocações. Lotes usam `createMany` por prateleira na mesma transação, com limite de 2.000 posições por operação. Os serviços específicos de cada nível delegam ao mesmo núcleo para preservar as regras.
- Código e pai de localização são imutáveis. Não implementamos movimentação de estruturas entre pais/unidades. As edições seguem os campos disponíveis: seção/módulo com nome e descrição; prateleira com nome; posição com descrição.
- Código de seção excluída fica reservado; não há restauração de localização nesta fase. QR tem restauração explícita por geração, usando a linha já existente, versão incrementada e token novo. Nenhum nível é excluído em cascata. Só é permitida exclusão após remover todos os filhos ativos ou alocações.
- A unidade atual fica em cookie HttpOnly, SameSite=Lax e Secure em produção. Sem cookie, usa-se a primeira unidade ativa por nome. Cookie inválido/inativo/de outra empresa é rejeitado. O cabeçalho mantém o seletor disponível para recuperação; não há reutilização silenciosa do ID inválido ao trocar de empresa.
- A resolução de token é a exceção necessária ao filtro inicial por unidade: consulta `QRCode` por empresa e token, descobre a unidade do alvo dentro dessa empresa e valida a unidade antes de consultar seu conteúdo. Isso permite o aviso de outra unidade exigido no pedido. Leitura por ID, imagem e impressão permanecem estritas à unidade atual.
- Na leitura de QR de outra unidade, exibimos o conteúdo em modo de consulta. O usuário precisa confirmar a troca da unidade antes de alterar alocações ou navegar por seus detalhes. Não mudamos o cookie só por abrir um link.
- O seletor de empresa usa somente um retorno interno no formato `/q/<token>`; o login usa fallback de navegação para preservar o redirect da autenticação. Tokens de outra empresa, inválidos e excluídos têm a mesma página 404.
- Excluir item faz soft delete e remove suas alocações em uma transação. Alocar trava o item antes de criar a relação, prevenindo associação nova com item excluído em concorrência. Alocações duplicadas atualizam a observação sem criar outra linha. Não há quantidade.
- Itens e posições são sempre filtrados por empresa; posições e alocações também por unidade. A seção agrega seus itens por ID, mantendo todas as posições e observações de cada um. Itens continuam compartilhados entre unidades como cadastro.
- A busca mantém a função de itens da Fase 1 e acrescenta localizações em grupo próprio. Código exato tem prioridade independente dos primeiros 20 nomes. Para posição, que não possui nome no schema, a busca é pelo código. O scanner usa `exato=1` no endpoint existente, evitando novos endpoints e evitando interpretar nomes como códigos.
- O scanner nunca navega diretamente para conteúdo arbitrário. Somente QR da origem configurada vira URL interna; outras strings, inclusive códigos CODE128 com dois-pontos, são consultadas como código exato antes de navegar para o ID de um item. Erros deixam disponível a entrada manual. A abertura da câmera é uma ação explícita do usuário.
- Fichas exigem QR ativo; um leitor não gera ou restaura QR implicitamente ao imprimir. Etiquetas recebem IDs de QRs, validam todos os alvos antes de renderizar e limitam a seleção a 200. Formato A4 é uma grade genérica 3×8, sem compromisso com marca de papel pré-cortado; térmica é 50×30 mm exatos.
- As fontes PDF são Helvetica, sem downloads em tempo de execução. Códigos têm quebras explícitas nos hífens originais e não recebem hífens extras. Itens com poucas posições ficam juntos na ficha; itens com muitas posições podem ocupar mais de uma página. O QR inclui margem de silêncio e correção M.
- Ativado `type: module` para o renderer e `oxc.jsx.runtime: automatic` no Vitest. Ambos foram necessários nos testes com Node 26. Mantido `serverExternalPackages` para renderer e qrcode. Não foi alterado o runtime da aplicação para Edge.
- `getContexto()` é memoizado por requisição com `React.cache`, evitando chamadas repetidas ao Clerk entre layout e página. Não há cache de autorização compartilhado entre usuários/requisições.
- Seed utiliza upserts para a hierarquia e alocações, preservando tokens existentes e sem duplicação. As amostras de PDF são dados fictícios independentes do banco e não criam estrutura ou QRs reais.
- Saldo, movimentações, inventários operacionais, avaria, notas fiscais e relatórios gerais continuam fora do escopo. Não há serviço offline de câmera ou impressão.

## Fase 3 — Estoque

- O lado efetivo de uma movimentação vem de seu tipo. Nesse lado, posição nula identifica o balde **Sem posição**. O saldo posterior nulo indica um lado sem efeito. No estorno, a origem e o destino são invertidos e a quantidade original é preservada mesmo após alteração da unidade de medida do item.
- A migration mantém a unicidade composta do Prisma e adiciona o índice parcial para o balde sem posição. Motivos também usam índice parcial, com reutilização de nome após exclusão lógica. Um marcador transacional de inicialização impede recriar motivos padrão removidos pela empresa.
- O UUID é criado no navegador e reutilizado até a confirmação da gravação. Uma trava transacional por empresa e UUID sincroniza retries. A mesma chave em outra empresa tem escopo independente e a mesma chave em outra unidade da empresa é rejeitada.
- As escritas de saldo são SQL parametrizado e atômico. Transferências seguem a ordem dos IDs com a posição nula primeiro. O lançamento mantém travas compartilhadas na unidade e no item para coordenar as exclusões e a remoção de alocação. Baldes com saldo zero e alocações de posições que chegaram a zero são preservados.
- Movimentações de itens e posições excluídos continuam consultáveis. Estornos exigem item e posições que ainda possam receber movimentações. Usuários removidos da organização ficam registrados com a data de remoção para preservar a autoria. O nome exibido usa o perfil disponível no Clerk, com o ID como alternativa.
- As fotos são enviadas diretamente ao ImageKit com assinatura curta e nome vinculado à empresa, unidade, usuário e UUID do lançamento. O serviço verifica os metadados retornados pelo provedor antes de gravar os anexos na transação. O detalhe entrega a imagem pela aplicação e mantém a URL temporária assinada no servidor.
- O histórico interpreta as datas no horário de São Paulo. O estoque mostra todos os itens vigentes, com a opção de ocultar os itens zerados. A ficha de posição segue a exigência de QR ativo das fichas da hierarquia.

## Fase 4 — Inventários

- A identidade de um par no estoque inclui a unidade, inclusive quando a posição é nula. Criação e inclusão de novos pares usam o mesmo lock transacional por empresa e unidade. O contador sequencial é atualizado atomicamente na linha da empresa. A previsão de linhas é recalculada na criação.
- Contagens compartilham o lock do inventário e travam apenas a linha gravada. Encerramento, cancelamento e demais ações de gestão usam lock exclusivo no inventário. A rodada esperada protege formulários antigos e retries. A última gravação da mesma rodada prevalece e só o autor dessa gravação vê a quantidade na tela de contagem. Dispensas e confirmações permanecem no histórico.
- O ajuste e seu vínculo com a linha são confirmados na mesma transação do lançamento. Se houver rollback, o erro fica na linha enquanto o ajuste estiver pendente. A interface percorre o lote em páginas de 20 ajustes, com transações individuais e resumo acumulado. Se a conexão cair, repetir o lote tenta apenas os ajustes ainda pendentes. Estornos continuam disponíveis no histórico de movimentações com as regras da Fase 3.
- A acurácia usa as linhas confirmadas sem divergência sobre o total de linhas. Linhas dispensadas integram o total e ficam sem delta. Valores usam o valor unitário cadastrado no momento da revisão, com sinal para perdas e ganhos. A revisão e o relatório podem ser consultados pela gestão após a conclusão.
- A folha de contagem imprime o primeiro código de barras ordenado de cada item quando houver. A leitura exata prioriza o código de barras sobre o código interno. Quando o item aparece em várias posições, a posição lida por QR orienta a seleção ou a tela apresenta as linhas correspondentes.

## Fase 5 · Programações de inventário

- `inicioEm` guarda a referência local da recorrência. Após fevereiro, uma programação mensal do dia 31 volta a usar o dia 31. Alterar a data ou a recorrência redefine a referência. Pausar preserva a data para que a retomada use a primeira ocorrência futura do mesmo ciclo. Uma execução única encerrada exige uma nova data antes da reativação.
- A execução pega o lock da linha da programação e reserva a chave única da ocorrência com `ON CONFLICT DO NOTHING`. Um savepoint delimita a geração pelo serviço da Fase 4. Uma falha nessa geração desfaz o inventário, as linhas e o avanço da numeração antes de registrar o resultado e avançar a programação na mesma transação.
- **Executar agora** usa a hora recebida pelo servidor. A coluna `manual` distingue essas execuções das disparadas pelo cron. Requisições manuais da mesma programação feitas a até dois segundos de uma execução manual já registrada recebem o resultado existente. Se o cron encontrar a mesma ocorrência já processada manualmente, avança a data agendada.
- Itens fixos de rotativos precisam de saldo ou alocação na unidade para entrar na programação. O catálogo e as categorias são compartilhados pela empresa. A seleção manual segue o catálogo, com as linhas derivadas da unidade atual. A seleção por alto valor é reavaliada a cada execução.
- `confirmadaEm` guarda o instante da confirmação da linha. As linhas já confirmadas na migração recebem `atualizadoEm` como melhor referência histórica disponível. A última contagem retorna a linha confirmada mais recente e a divergência daquela posição.
- O soft delete tira a programação das consultas e dos avisos ativos. O inventário gerado e seu histórico de execução ficam no banco. Quando a origem está excluída, o detalhe do inventário continua com o selo **Automático**.

## Fase 6 · Transferências, consulta entre unidades e exportação

- A aba **Todas** reúne recebimentos e envios que envolvem a unidade atual. O detalhe e o romaneio podem ser consultados por qualquer papel da empresa.
- A unidade atual precisa ser o destino no recebimento. Para cancelar e resolver divergências, a gestão pode operar na origem ou no destino.
- A resolução trata todas as linhas pendentes na mesma confirmação, com uma decisão por linha. O motivo da perda fica no item da transferência. A devolução usa a posição original quando ela ainda está ativa.
- O envio repetido com a mesma chave retorna o documento existente. Um novo recebimento, cancelamento ou resolução após a gravação é rejeitado com conflito de estado. Nenhum desses conflitos repete movimentos.
- O estoque nas outras unidades separa saldo disponível de quantidade em trânsito. O trânsito é atribuído ao destino até o recebimento, a resolução ou o cancelamento. Na busca, o total em trânsito é somado para todos os destinos da empresa.
- A exportação percorre toda a lista filtrada, inclusive quando a tela está em outra página. Estoque exporta os totais da lista por item. Localizações exporta a hierarquia da unidade em linhas.
- A etapa opcional de cegueira adicional do estoque ficou fora desta entrega. A contagem cega existente segue o fluxo do inventário.

## Retirada da emissão de notas fiscais

- A emissão de NF-e da Fase 7 foi retirada. O código e a migration fiscal permanecem no histórico local do Git, no ramo `arquivo/fase-7` (`294371b`).
- A migration fiscal já havia sido aplicada no banco Neon anterior. A aplicação seguirá com um banco Neon novo, cujo histórico termina nas nove migrations das Fases 1 a 6. A retirada não executa SQL no banco anterior e não cria uma migration de remoção.
## Fase 8 — decisões de segurança

- A política Content-Security-Policy fica para uma fase futura: os componentes
  atuais ainda precisam de uma revisão de compatibilidade antes de restringir
  scripts, estilos e os PDFs.
- Usuários sem vínculos ativos recebem a mensagem de acesso sem unidade no
  layout da aplicação. O cookie inválido é apagado e a unidade autorizada de
  menor nome é selecionada como padrão.
- A migração concede acesso a todas as unidades ativas aos usuários existentes
  que não são ADMIN, preservando a operação após o deploy.

## Fase 9 — decisões do Marco A

- Idioma e formato regional são resolvidos separadamente. A preferência da
  pessoa tem precedência sobre cookie, navegador e padrão da empresa; o formato
  regional usa a região anunciada pelo navegador antes do padrão do idioma.
- A opção pt-BR segue como padrão do banco e da interface para preservar as
  contas existentes. A seleção de idioma usa cookie essencial e, para usuários
  autenticados, uma preferência associada ao Clerk ID global da pessoa.
- A pseudo-localização de desenvolvimento pode ser ativada com o cookie
  `pseudo-locale=on`; o request handler ignora esse cookie em produção.
- Os PDFs existentes usam fontes padrão com cobertura Latin-1. Idiomas com
  outros alfabetos exigem uma fonte embutida e ficam fora dos dois idiomas
  atuais.
- Justificativas e outros textos livres já gravados continuam no idioma usado
  na criação; conteúdo digitado por usuários não é traduzido.
- Os cookies de sessão do Clerk, idioma e unidade atual são essenciais para
  autenticação, preferência de idioma e operação da unidade selecionada.


- Marco B documenta cookies de sess�o do Clerk, idioma e unidade atual como essenciais para autentica��o e funcionamento. A prefer�ncia regional fica associada � conta; os dados operacionais e o livro-raz�o permanecem no PostgreSQL da implanta��o.
- A regi�o de resid�ncia depende das regi�es escolhidas para Neon e Vercel no provisionamento. A aplica��o n�o faz migra��o ou sele��o autom�tica de regi�o.
- Hor�rios civis inexistentes durante o avan�o do rel�gio s�o deslocados para o primeiro hor�rio v�lido seguinte; hor�rios repetidos usam a primeira ocorr�ncia. O identificador de fuso acompanha a unidade.
- A busca sem acento usa a extensão `unaccent` quando disponível; sem ela, mantém o filtro case-insensitive existente. A ordenação consulta a collation ICU `und-x-icu` quando está instalada. Sem essa collation, listas paginadas pequenas e a busca global ordenam os resultados apresentados com `Intl.Collator`.
- Exporta��es de privacidade incluem no m�ximo 5.000 a��es do pr�prio usu�rio, sem nome, e-mail ou conte�do de auditoria potencialmente referente a terceiros. Remo��o de um membro do Clerk � um passo administrativo separado da anonimiza��o local.
