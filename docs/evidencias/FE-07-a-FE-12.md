# FE-07 a FE-12 — implementação e validação

Registro de 14/12/2026. A branch `herbert` reúne as seis issues de José Herbert
Andrade Silva em uma entrega para revisão de Genisson Emílio. A validação deste
registro usa dados fictícios e respostas simuladas no frontend.

## Entregas e commits

| Issue | Commit | Entrega | Principais arquivos |
| --- | --- | --- | --- |
| [FE-07](https://github.com/GenissonEmilio/coleta-seletiva-frontend/issues/7) | `340ef33` | Administração de pontos com paginação, filtro de situação, detalhe, cadastro, edição, inativação e reativação. O erro de solicitações abertas é exibido e a situação é preservada. | `src/screens/PontosScreen.tsx`, `src/components/PontoForm.tsx`, `src/components/PontoDetalhe.tsx`, `src/services/pontos.ts` |
| [FE-08](https://github.com/GenissonEmilio/coleta-seletiva-frontend/issues/8) | `226f3f1` | Materiais aceitos acessíveis pelo detalhe do ponto, com observações e limite opcional na unidade do material. Repetir o `PUT` atualiza o mesmo vínculo. A remoção pede confirmação e respeita o bloqueio por solicitações abertas. | `src/components/PontoMateriais.tsx`, `src/services/pontoMateriais.ts` |
| [FE-09](https://github.com/GenissonEmilio/coleta-seletiva-frontend/issues/9) | `72b9c89` | Administração de operadores com listagem paginada, cadastro, detalhe, edição e vínculos com pontos. E-mail duplicado aparece junto ao campo. A troca de perfil ou um `403` descarta os dados administrativos carregados. | `src/screens/OperadoresScreen.tsx`, `src/services/operadores.ts`, `src/mocks/operadoresMock.ts` |
| [FE-10](https://github.com/GenissonEmilio/coleta-seletiva-frontend/issues/10) | `ee8a2f2` | Consulta sem login por nome, município, bairro e material, com paginação, detalhe e orientações dos materiais ativos. A busca mantém os filtros ao voltar do detalhe. O morador pode seguir com o ID de um ponto que oferece recolhimento domiciliar. | `src/screens/ConsultaPublicaScreen.tsx`, `src/services/consultaPublica.ts` |
| [FE-11](https://github.com/GenissonEmilio/coleta-seletiva-frontend/issues/11) | `308446b` | Solicitação com endereço próprio, vários materiais, estimativas e protocolo. A correção de endereço e itens usa a versão lida. Em conflito, o morador pode consultar a versão atual antes de decidir sobre um novo envio. | `src/screens/NovaSolicitacaoScreen.tsx`, `src/services/solicitacoes.ts`, `src/mocks/solicitacoesMock.ts` |
| [FE-12](https://github.com/GenissonEmilio/coleta-seletiva-frontend/issues/12) | `d719ac1` | Lista por contexto, período, situação e ponto. O detalhe mostra ID, versão, endereço e unidades copiados, estimativas, efetivos e histórico cronológico. Inclui máscara de data e callback para atualizar detalhe, histórico e lista após ações futuras. | `src/screens/SolicitacoesScreen.tsx`, `src/services/solicitacoes.ts`, `src/types/solicitacao.ts` |

## Ambiente e contrato

- Frontend validado em `d719ac15dd63d75be80bf574c5ba2485adb59964`.
- Node.js 24.18.1, npm 10 ou 11 conforme o ambiente, Expo 58.1.3,
  React Native 0.88.2, React Native Web 0.21.4, Chrome 158.0.8127.107
  e Playwright 1.66.0. A execução registrada usou npm 11.16.0.
- Os serviços seguem as rotas e DTOs do [OpenAPI da base](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/b6bf194847132fd72fb6e0e302f2ba534c30a9e9/docs/openapi.yaml).
  A autenticação JWT e o uso de Bearer seguem a integração indicada na
  [documentação do frontend](../../README.md#backend-e-acesso).
- A API continua responsável pelas permissões e pelas regras de negócio.
  Os mocks simulam os retornos e mantêm alterações em memória durante a sessão
  do app. As consultas públicas usam chamadas sem token.
- Na FE-12, as datas exibidas usam `America/Fortaleza`. Os filtros usam
  início inclusivo e fim exclusivo com offset. A data final digitada é
  convertida para a meia-noite do dia seguinte, incluindo o dia inteiro na busca.

## Resultados

- `npm run typecheck` passou. Os **13 testes do cliente HTTP** passaram,
  incluindo os erros por campo e a preservação das mensagens da API.
- Os exports **web e Android** passaram. O export Android valida a geração
  do bundle para a plataforma.
- Os **12 cenários de navegação com mocks** cobriram as seis issues nas duas
  larguras. A execução conferiu ausência de rolagem horizontal nas telas
  capturadas. Mais **quatro cenários** simularam respostas de acesso indevido
  e registro inexistente, em 360 px e 1366 px.

| Issue | Sucesso verificado | Falha ou restrição verificada |
| --- | --- | --- |
| FE-07 | Cadastro, edição, filtro, paginação e mudança de situação refletida na lista | Cadastro inválido indica os campos. O Ecoponto 02 permanece ativo após o `409`. |
| FE-08 | Paginação, associação repetida sem duplicar, edição do limite e remoção permitida | Limites zero, negativo e fracionário em UNIDADE são rejeitados. A remoção de Papel no Ecoponto 02 é bloqueada e mantém a linha. |
| FE-09 | Cadastro, edição, paginação, vínculo idempotente, remoção e atualização dos pontos no contexto do operador | E-mail duplicado aparece no formulário. O `403` simulado remove os dados antes exibidos. |
| FE-10 | Busca anônima com filtros combinados, detalhe e passagem do ID para o formulário de solicitação | Busca sem resultado tem estado vazio. Pontos inativos ficam fora da consulta. A ação de solicitar exige morador e recolhimento domiciliar. |
| FE-11 | Solicitação com Vidro e Latas gera protocolo. A correção atualiza os dados e consulta o detalhe | Quantidade fracionária em UNIDADE e limite excedido preservam o rascunho. Versão antiga exige releitura. Após agendamento, a correção fica indisponível. |
| FE-12 | Escopo por perfil, paginação, datas com barras automáticas, filtros combinados, endereço copiado e histórico cronológico | Período inválido, lista vazia, `403` na lista e `404` no detalhe e histórico. |

Na FE-11, também foram verificados no mock o erro de material incompatível,
o caminho de campo do item duplicado e o conflito quando duas correções
tentam usar a mesma versão. Na FE-12, o endereço copiado da solicitação
`CS-DEMO-1001` foi conferido contra o endereço atual do morador.

## Capturas

Todas as imagens abaixo usam dados fictícios. As capturas foram feitas no
Expo Web com as larguras de referência do projeto.

| Tela ou cenário | Desktop, 1366 px | Celular, 360 px |
| --- | --- | --- |
| FE-07 — cadastro inválido | [Captura](imagens/fe07-cadastro-invalido-desktop.png) | [Captura](imagens/fe07-cadastro-invalido-mobile.png) |
| FE-07 — inativação bloqueada | [Captura](imagens/fe07-bloqueio-desktop.png) | [Captura](imagens/fe07-bloqueio-mobile.png) |
| FE-08 — materiais aceitos | [Captura](imagens/fe08-materiais-aceitos-desktop.png) | [Captura](imagens/fe08-materiais-aceitos-mobile.png) |
| FE-08 — remoção bloqueada | [Captura](imagens/fe08-remocao-bloqueada-desktop.png) | [Captura](imagens/fe08-remocao-bloqueada-mobile.png) |
| FE-09 — pontos vinculados | [Captura](imagens/fe09-vinculos-desktop.png) | [Captura](imagens/fe09-vinculos-mobile.png) |
| FE-09 — e-mail duplicado | [Captura](imagens/fe09-email-duplicado-desktop.png) | [Captura](imagens/fe09-email-duplicado-mobile.png) |
| FE-10 — consulta filtrada | [Captura](imagens/fe10-filtros-desktop.png) | [Captura](imagens/fe10-filtros-mobile.png) |
| FE-10 — detalhe público | [Captura](imagens/fe10-detalhe-desktop.png) | [Captura](imagens/fe10-detalhe-mobile.png) |
| FE-11 — protocolo | [Captura](imagens/fe11-protocolo-desktop.png) | [Captura](imagens/fe11-protocolo-mobile.png) |
| FE-11 — conflito de versão | [Captura](imagens/fe11-conflito-desktop.png) | [Captura](imagens/fe11-conflito-mobile.png) |
| FE-12 — lista do morador | [Captura](imagens/fe12-lista-morador-desktop.png) | [Captura](imagens/fe12-lista-morador-mobile.png) |
| FE-12 — histórico | [Captura](imagens/fe12-historico-desktop.png) | [Captura](imagens/fe12-historico-mobile.png) |
| FE-12 — registro fora do contexto | [Captura](imagens/fe12-nao-encontrada-desktop.png) | [Captura](imagens/fe12-nao-encontrada-mobile.png) |

## Reprodução e pendências

Na raiz do frontend, execute:

```bash
npm run typecheck
node --import tsx tests/http.test.ts
EXPO_PUBLIC_USE_MOCKS=true npm run web -- --clear
```

| Perfil fictício | E-mail |
| --- | --- |
| Administrador | `admin@example.org` |
| Operador | `operadora@example.org` |
| Morador | `morador@example.org` |

A senha fictícia das três contas é `MockPontos123`. O Ecoponto 02 permite
reproduzir bloqueios nas FE-07 e FE-08. Na FE-11, o Ecoponto 03 permite pedir
dois materiais. Os pontos 05 e 09 simulam, respectivamente, alteração concorrente
de versão e agendamento durante a correção. Na FE-12, filtre por `12/12/2026`
nas duas datas, ponto `1` e situação **Concluída** para abrir `CS-DEMO-1001`.

A **validação final de ponta a ponta com a API real** permanece pendente,
incluindo a consulta de atendimentos reais pelo operador após vincular um
ponto. Para repetir com o backend compatível, use
`EXPO_PUBLIC_USE_MOCKS=false`, configure a URL em `EXPO_PUBLIC_API_URL` e
siga o roteiro do [README](../../README.md#validar). A execução do bundle
em aparelho Android também permanece pendente neste registro.