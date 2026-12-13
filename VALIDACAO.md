# Validação — Fases 1 e 2

Executada em 15/11/2026, no Windows, com PostgreSQL 18 temporário real.

| Verificação                                     | Resultado                                                                                                                        |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `tsc --noEmit`                                  | Passou com TypeScript estrito                                                                                                    |
| Vitest com PostgreSQL (`npm run test:postgres`) | 23 testes passaram em 6 arquivos; nenhum ignorado                                                                                |
| Concorrência real                               | 1.000 itens criados por chamadas paralelas; 1.000 códigos distintos e sequência contínua                                         |
| Isolamento                                      | Leituras, alterações e exclusões entre duas empresas bloqueadas em categorias, itens e códigos; busca e unidades isoladas        |
| Soft delete                                     | Itens deixam de aparecer em leitura/busca; categorias com itens ativos não podem ser excluídas; restauração pelo nome verificada |
| Códigos de barras                               | EAN-13, EAN-8, UPC, códigos livres, unicidade, edição e exclusão física verificados                                              |
| Webhook                                         | Assinatura válida aceita; corpo adulterado e assinatura expirada rejeitados; associação criada/removida encaminhada ao serviço   |
| Migrations                                      | Inicial e `pg_trgm` aplicadas em uma base vazia                                                                                  |
| Seed                                            | Duas execuções: 1 empresa, 2 unidades, 5 categorias, 50 itens e 50 códigos; sem duplicação                                       |
| Build Next.js de produção                       | Compilação, checagem de tipos e geração de rotas concluídas                                                                      |
| `npm audit` após ajustes                        | Nenhuma vulnerabilidade reportada                                                                                                |
| Ícones PWA                                      | PNGs 192×192 e 512×512 confirmados; ícone inspecionado visualmente                                                               |

Na primeira tentativa, npm e o download do engine Prisma foram bloqueados pela rede do sandbox. Após autorização, a instalação e geração funcionaram. Vitest também precisou de execução autorizada porque o esbuild não conseguia ler diretórios ancestrais. As primeiras etapas avançaram durante a instalação e não têm snapshots de testes independentes; a suíte final valida o conjunto completo. A primeira compilação sem chaves Clerk tentou pré-renderizar o provider; o layout dinâmico resolveu a dependência de credenciais durante o build, sem desabilitar autenticação.

Há avisos não bloqueantes de depreciação da configuração de seed do Prisma 6 e de carregamento futuro de configuração do Vite. As versões são fixadas pelo `package-lock.json`.

## Limites

- Não foram fornecidas chaves de uma aplicação Clerk. O fluxo real de login, as chamadas à API de associações e a entrega remota de webhooks precisam de teste no ambiente configurado. Os testes locais de webhook usam assinaturas Svix reais com segredo exclusivo de teste e serviços simulados; integração de cadastros usa banco real.
- O teste de busca abaixo de 300 ms passou no serviço aquecido do PostgreSQL local. Não equivale a uma medição do endpoint em Neon/Vercel, que inclui chamadas ao Clerk e latência de rede.
- O layout responsivo e os alvos principais de toque foram implementados; não houve sessão autenticada de navegador nem teste em aparelho físico. Instalação PWA requer verificação em navegador compatível, HTTPS e ambiente Clerk configurado.
- Nenhum deploy foi realizado; o projeto está preparado para Vercel conforme o README.

## Fase 2 — resultado consolidado

Verificação realizada em 15/11/2026 com Node.js 26.3.0, Next.js 15.5.29 e PostgreSQL 18 real temporário. O `.env` do usuário foi preservado. O banco configurado pelo usuário não foi migrado automaticamente.

| Verificação            | Resultado                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TypeScript estrito     | `tsc --noEmit` passou                                                                                                                                  |
| Suíte completa         | 39 testes passaram em 14 arquivos, sem ignorados no runner PostgreSQL                                                                                  |
| Migrations             | Três migrations aplicadas em base vazia, incluindo tabelas/índices da Fase 2 e CHECK de QR                                                             |
| Hierarquia             | CRUD dos quatro níveis, códigos gerados, metadados editados e exclusão lógica conferidos                                                               |
| Concorrência           | 50 posições paralelas no mesmo pai sem repetir código; regressão de 1.000 itens paralelos preservada                                                   |
| Não reutilização       | Ordem de posição excluída não é reutilizada; código de seção excluída é reservado                                                                      |
| Lote atômico           | Limite validado; conflito durante criação de posições reverte também as prateleiras criadas antes da falha                                             |
| Alocações              | Múltiplas posições por item e itens por posição; duplicação impedida; seção agrega sem repetir itens; bloqueio de exclusão e remoção física conferidos |
| Isolamento             | Outra empresa não lê, altera, exclui, aloca, resolve token, obtém imagem ou imprime dados da empresa original                                          |
| Unidade                | Cookie de outra empresa rejeitado; consultas por unidade isoladas; QR de outra unidade da mesma empresa resolve com contexto do alvo                   |
| QR                     | Token aleatório base64url/128 bits, URL, geração idempotente, regeneração, exclusão e restauração com token novo conferidos                            |
| CHECK de QR            | Inserções sem alvo, com dois alvos ou tipo incompatível rejeitadas no PostgreSQL                                                                       |
| Scanner                | Reconhecimento de origem e destino interno testado; código exato não usa busca por nome; formatos livres preservados                                   |
| PDFs autorizados       | A4, térmica e ficha gerados no serviço com papel ESTOQUISTA; outra empresa e seleção acima de 200 rejeitadas                                           |
| Seed idempotente       | Duas execuções: 2 seções, 6 módulos, 24 prateleiras, 144 posições, 8 QRs e 20 alocações, além dos dados da Fase 1                                      |
| Build                  | `next build` concluiu com todas as novas rotas                                                                                                         |
| PDFs visuais           | A4 210×297 mm, térmica 50×30 mm; ficha paginada com cabeçalho e rodapé; textos longos e acentos inspecionados                                          |
| Leitura do QR impresso | URL da amostra térmica decodificada com ZXing a partir da renderização do PDF em 203 dpi                                                               |

As sete etapas tiveram chamadas de TypeScript e Vitest. Etapas iniciais executaram a suíte unitária, com integrações explicitamente ignoradas sem `TEST_DATABASE_URL`; as rodadas completas usaram `npm run test:postgres`, que cria uma base real e isolada. Um conflito de tipos na união de resultados de busca foi corrigido. O primeiro teste PDF revelou JSX preservado no Vitest; a transformação explícita corrigiu a execução. A amostra com código longo revelou hifenização e, após desabilitá-la, truncamento; quebras explícitas nos separadores originais corrigiram ambos, confirmadas por extração de texto e renderização.

As amostras em `output/pdf/` são fictícias: duas páginas A4 com 25 etiquetas, duas páginas térmicas e uma ficha de cinco páginas com 70 itens. Foram renderizadas com PyMuPDF para inspeção; as dependências de conferência ficam somente na pasta temporária ignorada, fora do runtime da aplicação. A impressora física não foi testada.

### Limites ainda externos à validação local

- Não houve autenticação interativa no Clerk, teste de retorno pós-login em celular ou sessão visual autenticada das novas telas.
- A câmera traseira, as mensagens de permissão do navegador e a instalação PWA precisam de teste físico com origem HTTPS configurada. As rotinas de reconhecimento e consulta exata foram testadas automaticamente.
- A origem real de `NEXT_PUBLIC_APP_URL` precisa ser configurada antes de gerar etiquetas utilizáveis no celular. As amostras usam domínio reservado e não apontam para dados reais.
- Migrations e deploy no Neon/Vercel do usuário não foram executados. A latência real depende desse ambiente; o teste de busca aquecida local abaixo de 300 ms continua passando.

## Fase 3 — Estoque e movimentações

Validação local em 22/11/2026 com PostgreSQL 18 temporário e a suíte Vitest das três fases.

| Cenário | Verificação |
| --- | --- |
| TypeScript e Vitest | `tsc --noEmit` passou. 69 testes passaram em 21 arquivos no PostgreSQL real. |
| Build | `npm run build` concluiu com as rotas de estoque, movimentações, motivos e fotos. |
| Migration | Quatro migrations aplicadas a um banco vazio. Os testes fazem inserções inválidas para verificar os CHECKs e a unicidade parcial. |
| Concorrência | 100 saídas sobre saldo 60 produzem 60 sucessos, 40 conflitos e saldo final zero. 50 entradas simultâneas no balde sem posição geram uma linha. Transferências cruzadas e 10 retries da mesma chave são exercitados em paralelo. |
| Atomicidade | A falha do débito reverte um crédito executado antes dele na transferência. A remoção de alocação e a exclusão de item verificam saldo positivo, incluindo o saldo de outra unidade na exclusão. |
| Estorno | Os seis tipos originais são invertidos. A suíte cobre estornos concorrentes da mesma origem, estorno de estorno, autorização e déficit com posição e saldo atualizado. |
| Quebras e fotos | Motivo obrigatório, inativo, excluído e de outra empresa. Metadados do ImageKit simulados em testes com PostgreSQL real, cobrindo configuração ausente, formato, tamanho, vínculo e recuperação idempotente. |
| Isolamento | Empresas distintas não compartilham histórico, saldos, motivos, fotos ou resultados de idempotência. Posições e movimentações de outra unidade são rejeitadas no lançamento e no estorno. |
| Seed e reconciliação | Duas execuções mantêm 45 movimentos e 7 motivos. A reconciliação do seed e de uma sequência mista testada retorna zero divergências. |
| Ficha | A ficha de posição usa a quantidade registrada. O teste renderiza o PDF com os dados do PostgreSQL. |

A tentativa de usar o Neon configurado neste ambiente encontrou uma falha de conexão. O runner local usou um banco descartável e a migration do ambiente Neon ficou pendente. A câmera em celular físico e o envio para uma conta real do ImageKit exigem validação no ambiente com Clerk, HTTPS e credenciais do provedor.

## Fase 4 — Inventários

Validação local em 28/11/2026, em um PostgreSQL temporário.

| Cenário | Verificação |
| --- | --- |
| TypeScript, build e testes | `tsc --noEmit` e `npm run build`. 89 testes em 27 arquivos passaram com PostgreSQL real, incluindo as regressões das fases anteriores. |
| Migration e seed | Cinco migrations em banco vazio. Testes verificam escopo válido, quantidades não negativas, ajuste vinculado e unicidade para posição nula. Duas execuções do seed mantêm um inventário de categoria na primeira unidade ativa. |
| Concorrência | 20 criações paralelas com códigos sequenciais, conflito de pares em inventários abertos, 30 contagens paralelas, upsert por linha e rodada, encerramento repetido e um único lançamento sob aprovações concorrentes. |
| Cegueira e papéis | Inspeção recursiva dos DTOs, autoria da contagem atual, ausência da rodada anterior na recontagem, folha cega e relatório restrito. Empresa ou unidade diferente não consegue carregar nem alterar um inventário. |
| Ajustes | A movimentação posterior permanece no saldo. Lote com sucesso e falha de saldo insuficiente, conclusão bloqueada enquanto há pendências e reconciliação sem diferenças após aplicação. |
| PDFs | As duas rotas Node.js retornam PDFs com autorização e cache privado. Conteúdo conferido nos testes e amostras renderizadas visualmente. Os dois `route.js.nft.json` incluem os chunks CJS e ESM de `standardGlyphNames` do PDFKit. |
| Navegador | Chromium com Clerk simulado e PostgreSQL real. Fluxo de criação, contagem por QR e código digitados, recontagem, revisão, lote, vínculo da movimentação e conclusão. Layout conferido em 360 × 640, 390 × 844, 844 × 390 e desktop em 1280 × 800. |

A revisão usa `notFound()` para ESTOQUISTA. O App Router exibe a tela de cadastro não encontrado. Em respostas HTML cujo streaming já começou, o Next.js pode manter HTTP 200. O endpoint de relatório retorna HTTP 403 para esse papel.

A validação de câmera física por HTTPS e a execução da migration e dos PDFs no Neon/Vercel de destino são externas à validação local.

## Fase 5 · Programações e rotativos cíclicos

`npm run test:postgres` cria um banco PostgreSQL local, aplica as migrations em ordem, executa o seed duas vezes e roda a suíte Vitest. O seed precisa terminar com duas programações e zero execuções.

Os testes cobrem os ciclos no horário de São Paulo, a retomada do dia 31, o salto de ocorrências vencidas, os CHECKs, a seleção manual de itens, a última contagem, o isolamento por empresa e unidade e os avisos. Os cenários de execução incluem dez chamadas paralelas para a mesma ocorrência, sobreposição da execução manual com o cron, falha de banco dentro da transação, conflito de item e posição, escopo vazio e seleção por alto valor resolvida no momento da execução.

### Resultados locais

- `npm run typecheck` e `npm run build` passaram. O build rodou sem `INNGEST_EVENT_KEY` e `INNGEST_SIGNING_KEY`.
- A suíte Vitest passou em PostgreSQL real com 105 testes em 31 arquivos. As duas migrations da Fase 5 foram aplicadas separadamente e o seed foi conferido em duas execuções.
- Em modo cloud sem chaves, a rota do Inngest retornou `503`. Com chave de teste, o SDK rejeitou com `401` requisições sem assinatura de consulta, execução e sincronização direta. A sincronização direta assinada retornou `200` e incluiu a função agendada. Em modo de desenvolvimento, a consulta retornou `200` sem chaves.

### Conferência em ambiente autenticado

1. Na gaveta mobile e na sidebar, abra **Operação → Programações**. Como ADMIN ou GERENTE, crie uma programação em cada aba, edite, pause e ative. Use **Executar agora** e abra o inventário pelo resultado ou pelo histórico.
2. Confirme o selo **Automático** e o vínculo de origem. Siga o fluxo de contagem cega e revisão. Após a confirmação de uma linha, confira a data e a divergência na ficha do item e no detalhe do rotativo.
3. Como ESTOQUISTA, confira programações, histórico e avisos. Compare a listagem de avisos ao trocar de unidade.
4. Em Inventários, crie um inventário manual com **Itens específicos**. No catálogo, filtre itens marcados e desmarcados como **Alto valor**.
5. Para conferir o cron integrado, sincronize o app conforme o README, agende uma execução e verifique o resultado pelo histórico e pelo painel do Inngest.

## Fase 6 · Transferências e exportações

- `npm run test:postgres` aplica as duas migrations da Fase 6 separadamente, executa o seed duas vezes, confere um único documento de exemplo e roda a reconciliação e o Vitest com PostgreSQL local.
- Os novos testes verificam rollback por saldo, envios paralelos até o limite do estoque, unicidade de código, recebimento simultâneo, cancelamento, conservação por saldo, trânsito e perdas, avisos, permissões, isolamento, CSV e PDFs.
- Após `npm run build`, confira as duas rotas com `Select-String -LiteralPath '.next/server/app/api/exportar/[recurso]/route.js.nft.json', '.next/server/app/api/pdf/transferencia/[id]/romaneio/route.js.nft.json' -Pattern 'standardGlyphNames'`.

### Resultados locais

- As duas migrations foram aplicadas em PostgreSQL real. O seed executado duas vezes manteve uma transferência e a reconciliação retornou sem divergências.
- O Vitest passou com 134 testes em 37 arquivos.
- As duas rotas incluíram `standardGlyphNames` nos manifestos de rastreamento. As amostras de exportação em A4 paisagem e de romaneio em A4 retrato foram conferidas em duas páginas.

### Conferência em ambiente autenticado

1. Abra **Transferências** na sidebar e na gaveta mobile. Envie de uma unidade, abra o detalhe e use o atalho para trocar para o destino.
2. Faça um recebimento com diferença. Pela gestão, registre uma perda e uma devolução em linhas distintas. Confira os lançamentos, os avisos e o trânsito na aba **Estoque** do item.
3. Em uma lista com filtros, baixe CSV e PDF. No celular, abra **Compartilhar** e confira o diálogo do sistema. Cancele e verifique que nenhum erro é exibido.
4. No ambiente de destino, execute as migrations e abra os dois tipos de PDF em sessão autenticada.

### Validação do novo banco

- `npm run test:postgres` reaplica as nove migrations em um PostgreSQL vazio e executa `prisma migrate diff --exit-code` entre o banco migrado e `prisma/schema.prisma` antes de rodar o seed, a reconciliação e a suíte completa.
- A comparação retornou sem diferenças. O seed rodou duas vezes sem duplicação, a reconciliação ficou sem divergências e os 165 testes em 41 arquivos passaram. `npm run build` e `tsc --noEmit` também passaram.
## Fase 9 — Marco A (base de idioma)

- Migration regional aplicada em PostgreSQL temporário; `prisma migrate diff --exit-code` sem diferenças; seed repetido e reconciliação sem divergências.
- `npm run typecheck` e `npm run build` passaram. `npm run test:postgres`: 172 testes em 44 arquivos passaram, incluindo os testes de resolução, paridade de catálogo e persistência de preferência.
- Cobertura desta etapa: resolução/preferência de idioma, catálogo base, seletor e localização do Clerk. A extração de todos os textos das telas, enums, PDFs/CSV, a migração de todos os erros e o verificador de textos fixos ainda precisam ser concluídos antes de considerar o Marco A aprovado.

## Fase 9 — Marco B (regionalização e privacidade)

- `npm run typecheck` passou e `npm run build` gerou as rotas de configuração regional, privacidade e exportação de dados.
- `npm run test:postgres`: 51 arquivos e 184 testes passaram em PostgreSQL temporário. As 12 migrations foram aplicadas; `prisma migrate diff --exit-code` não detectou diferenças. O seed foi executado duas vezes, confirmou a empresa pt-BR/BRL com unidades em São Paulo e a empresa en/USD com unidade em Nova York; a reconciliação de saldos terminou sem divergências.
- A migration nova `202612130002_fase9_busca_sem_acentos` instala `unaccent` quando disponível e cria a função/índices. A busca trata lista vazia de resultados e mantém fallback sem extensão. Listas usam ICU quando disponível e `Intl.Collator` como fallback.
- Cobertura funcional: moedas e confirmação regional; fuso IANA por unidade e resolução de horário de verão; leitura estrita de números e precisão por unidade de medida; busca sem acento; exportação/anônimização de dados e identificação de referências anonimizadas.

### Formulários e telas atualizados

- Item novo/edição: preço com `CampoMoeda` e catálogo traduzido de unidade de medida; item e detalhe exibem preço conforme moeda da empresa.
- Movimentação nova, transferência nova/recebimento, contagem e item extra: quantidades com `CampoNumero` e precisão conforme a unidade de medida.
- Unidades: criação/edição ADMIN com seletor de fuso pesquisável.
- Configurações regionais: idioma padrão, moeda, aviso de não conversão, confirmação administrativa e banner pendente.
- Preferências, usuários e privacidade: exportação dos próprios dados, exportação administrativa e anonimização com confirmação.
- Busca, estoque, dashboard, movimentações, inventários/revisão, programações, transferências e avisos: datas, quantidades e valores usam contexto regional da empresa/usuário/unidade.
- CSV, tabelas PDF, relatório/folha de inventário, romaneio de transferência, ficha e QR: moeda, números e datas usam locale e fuso aplicáveis.

### Pontos fixos substituídos

- A resolução de locale/fuso em `src/i18n/request.ts`, contexto em `src/server/contexto.ts` e ocorrências em `src/lib/recorrencia.ts` substituem conversões de apresentação fixadas em São Paulo/pt-BR. São Paulo continua como padrão para empresas/unidades legadas, preservando o comportamento existente.
- Exportadores CSV/PDF, PDFs de inventário/transferência/ficha e telas de histórico/revisão passaram a receber locale, moeda e fuso do contexto. A execução do cron permanece em UTC e a ocorrência é calculada no horário local da unidade.
- Aplicação não converte valores quando a moeda da empresa muda. Residência dos dados continua sendo decisão de implantação documentada no README; os textos jurídicos de privacidade/termos devem ser fornecidos pelo responsável pelo sistema.
