# Roteiro de apresentação (10 minutos)

Os três apresentam e cada um precisa explicar o código e os requisitos da própria parte. O fio
condutor são os oito cenários da seção 13 dos requisitos. Este roteiro usa os atores do perfil
demo; o passo a passo para subir tudo está no [README](../README.md#backend-com-banco-persistente-e-perfil-demo).

## Antes de começar (fora dos 10 minutos)

1. Suba o banco, a API com o perfil `demo` e o app (`npm run web`), como no README.
2. A sessão fica só em memória e recarregar a página desloga. Por isso, **abra uma janela por
   ator** (janelas anônimas ou perfis diferentes do navegador) e entre antes de começar:
   administrador, Maria e Ana. Deixe a janela de Bruno à mão para mostrar o isolamento entre pontos.
3. O perfil demo não cria materiais, vínculos nem endereços. Prepare, fora do tempo, só o que cada
   cena não mostra ao vivo (tabela de "Dados fictícios" do README): por exemplo, os materiais Papel e
   Plástico e o endereço de Maria. O vínculo ao ponto e a solicitação são feitos ao vivo.
4. Confira que as portas 8080 e 8081 estão livres e que `docker ps` mostra o banco saudável.

## Divisão da fala

| Tempo | Quem | Cena | Ator | Requisitos |
| --- | --- | --- | --- | --- |
| 0:00 a 1:00 | Todos | Abertura: o problema, a arquitetura em uma frase (app Expo na web, API REST, PostgreSQL) e a divisão do trabalho | | |
| 1:00 a 3:00 | Genisson | Acesso e cadastros: login e troca de ator, cadastro de material com unidade, endereço de Maria | Administrador e Maria | RF01 a RF03, RN02 |
| 3:00 a 6:00 | Herbert | **Cenários 1, 2 e 3**: ponto que aceita papel e plástico, pesquisa por município e material, solicitação com dois itens e material incompatível | Administrador e Maria | RF04 a RF09, RN01, RN04, RN06 |
| 6:00 a 9:30 | Felipe | **Cenários 4 a 8**: data passada, agendar, iniciar e concluir, cancelar, falha e reagendamento, indicadores depois de reiniciar a API | Ana e administrador | RF10 a RF15, RN02, RN03, RN06 |
| 9:30 a 10:00 | Todos | Fechamento: testes automatizados, reprodução em um comando e o que ficou pendente | | RNF02, RNF03, RNF08 |

## O que mostrar em cada parte

**Genisson (2 min).** Entra como administrador, cria um material com unidade em quilogramas e mostra o erro
de nome duplicado. Entra como Maria e cadastra um endereço. Mostra que o menu muda de ator para ator.

**Herbert (3 min).**
1. Administrador abre **Pontos**, cadastra o ponto (mostra um campo obrigatório vazio com erro local) e,
   em **Materiais aceitos**, associa Papel e Plástico, este com limite de 8 un.
2. Em **Consultar pontos**, filtra por município e por material: o ponto aparece para Papel e some para
   um material que ele não aceita.
3. Maria escolhe **Solicitar recolhimento**, o endereço, Papel 2,5 kg e Plástico 6 un., e envia. Mostra o
   protocolo e o histórico inicial.
4. Cenário 3: no formulário, informa Plástico 9 un. (acima do limite) e mostra o erro. Em **Solicitações**,
   mostra que nada foi gravado a mais.

**Felipe (3,5 min).** Ana abre a solicitação de Maria em **Solicitações**.
1. Agenda para uma data passada e mostra o erro no campo; a solicitação continua **Solicitada**.
2. Agenda para uma data futura, inicia (diálogo de confirmação) e conclui com Papel 2,5 kg e Plástico 4 un.
   Mostra o histórico completo.
3. Em uma segunda solicitação, cancela com motivo e mostra que não há mais ações. Em uma terceira, registra
   uma **tentativa sem sucesso** e **reagenda**: o histórico guarda a tentativa e o horário anterior.
4. Com duas janelas abertas na mesma solicitação, altera em uma e tenta iniciar na outra: aparece o conflito
   de versão e a releitura. Mostra o clique duplo em confirmar enviando uma só requisição.
5. Administrador abre **Indicadores**: Papel em kg e Plástico em unidades, em linhas separadas. Reinicia a API
   (`Ctrl+C` e o mesmo comando, mantendo o banco), recarrega, entra de novo e mostra os mesmos números.

## Código e requisitos que cada um explica

| Quem | Arquivos | O que dizer | Testes |
| --- | --- | --- | --- |
| Genisson | `src/services/http.ts`, `src/context/SessionContext.tsx`, `src/components/ui.tsx`, `src/screens/ContaScreen.tsx`, `MateriaisScreen.tsx`, `MoradoresScreen.tsx` | Cliente HTTP único com token em memória e erros por campo; sessão que limpa tudo ao trocar de ator; componentes compartilhados | `e2e/fluxos.spec.ts` (materiais, moradores, endereços, acesso) |
| Herbert | `src/screens/PontosScreen.tsx`, `src/components/PontoForm.tsx`, `PontoMateriais.tsx`, `src/screens/ConsultaPublicaScreen.tsx`, `NovaSolicitacaoScreen.tsx`, `SolicitacoesScreen.tsx` | Vínculo ponto-material com limite; consulta pública paginada pelo banco; solicitação com vários itens, em uma transação, sem gravação parcial | `e2e/fluxos.spec.ts` (pontos) e `e2e/aceite.spec.ts`, cenários 1 a 3 |
| Felipe | `src/components/SolicitacaoAcoes.tsx`, `acoesSolicitacao.ts`, `periodo.ts`, `indicadores.ts`, `src/screens/IndicadoresScreen.tsx`, `src/navigation/*`, `e2e/aceite.spec.ts` | Ações por situação e por ator; versão enviada em toda alteração; indicadores por material e unidade; menu e responsividade | `tests/acoesSolicitacao.test.ts`, `tests/periodoIndicadores.test.ts` e `e2e/aceite.spec.ts`, cenários 4 a 8 |

A tela só **oferece** o que o ator pode fazer; quem decide é sempre a API (`403`, `404`, `409`). Mostre esta
frase se perguntarem onde ficam as regras de negócio.

## Perguntas prováveis e respostas curtas

**Genisson**
- *Onde fica o token e por quê?* Em memória: não vai para o armazenamento do navegador, então recarregar
  pede novo login. Em `401` da sessão atual, o app limpa consultas e formulários.
- *Como a unidade do material é tratada?* KG e litro aceitam decimais, peças só inteiros (RN02). A unidade
  é copiada para o item da solicitação (RN04), então mudar o material depois não reescreve o passado.

**Herbert**
- *Quem impede um material que o ponto não aceita?* A API (`409 MATERIAL_INCOMPATIVEL`), e a criação é uma
  transação só, então nada fica pela metade (RN01, RN06). A tela já oferece só os materiais do ponto.
- *O que o filtro de material faz?* Só retorna pontos **ativos** que aceitam o material (RF06); a paginação
  e a ordem vêm do banco, com no máximo 100 por página.

**Felipe**
- *Como evita o envio duplicado?* Uma trava por requisição em andamento no botão e a `versao` na API: duas
  gravações com a mesma versão não passam (RN06). O teste de versão desatualizada (`e2e/aceite.spec.ts`) confere que um clique duplo envia uma única requisição.
- *O que é a versão desatualizada?* Toda alteração envia a versão lida. Se outra pessoa alterou antes, a API
  devolve `409 CONFLITO_VERSAO`, a tela não grava nada e oferece reler.
- *Por que os indicadores não misturam unidades?* A API agrupa por material e unidade **copiada** no item, e
  só soma efetivos de solicitações concluídas (RF15).

## Se algo falhar

- **API ou banco fora do ar:** mostre a interface com dados simulados: `EXPO_PUBLIC_USE_MOCKS=true npm run web`,
  com `admin@example.org`, `operadora@example.org` e `morador@example.org` (senha `MockPontos123`). As
  solicitações `CS-DEMO-1017`, `1018` e `1019` mostram reagendamento, tentativa sem sucesso e histórico.
  Diga com clareza que isso **não é a integração**.
- **Sessão perdida ao recarregar:** é esperado (token só em memória). Entre de novo.
- **Porta ocupada:** `lsof -iTCP:8080 -sTCP:LISTEN` mostra quem usa; não encerre o que não for seu.
