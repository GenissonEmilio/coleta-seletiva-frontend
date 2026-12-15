# Relatório da Unidade 2 — frontend da Coleta Seletiva

Registro de 15/12/2026. Separa o que foi **medido** do que está **pendente**, e mostra a interface
responsiva em 360 px e 1366 px. Requisitos RNF06 e RNF07 e a seção 14 do enunciado (o PDF não está nos
repositórios; a conferência dessa seção ficou pendente).

## Resumo

O aplicativo (React Native com Expo, rodando na web e no celular) cobre os requisitos RF01 a RF15 do
enunciado pela interface e conversa com a API real. Há 10 telas e 4 perfis (visitante, morador,
operador e administrador). Os oito cenários da seção 13 passam no navegador, nas duas larguras, contra uma
API e um PostgreSQL de verdade, inclusive depois de reiniciar a API. O que não foi feito está na seção
"Pendências".

## Versões e commits usados

| Parte | Versão |
| --- | --- |
| Frontend | branch `felipe`, último commit antes da FE-18: `78fc28b` (PR #21 aberto, base `main` em `a8b9011`) |
| Backend | `eebffce`, branch `feat/refatorar-paginacao-permissoes` ([PR #49](https://github.com/GenissonEmilio/coleta-seletiva-backend/pull/49), aberto; `main` em `b6bf194`) |
| Ferramentas | Node.js 24.12.0, npm 11.6.2, Expo 58.1.3, React Native 0.88.2, Playwright 1.66.0, Chrome 158, JDK 21, PostgreSQL 17, Docker 29.10 |

## Resultados medidos

Todos em 15/12/2026, na máquina descrita em [FE-18](evidencias/FE-18.md).

| O que | Como foi medido | Resultado |
| --- | --- | --- |
| Regras e conversões | `npm test` | **33 testes passaram** |
| Tipos, versões e bundles | `npm run typecheck`, `check:expo`, `export:web` e `export:android` no CI do PR #21 | Passaram (CI verde em `78fc28b`, 2 min 9 s) |
| Navegador com API real, em 360 e 1366 px | `scripts/validar-integracao.py --reiniciar-api` | **46 testes passaram**, a API foi reiniciada com o mesmo banco e **2 testes passaram** depois do reinício |
| Backend persistente com perfil demo | Compose, `./mvnw spring-boot:run -Dspring-boot.run.profiles=demo` e `npm run web`, com a suíte de navegador | API pronta em 6,9 s; os 4 atores entram e veem o menu certo; **38 testes passaram** |
| Oito cenários de aceite | `e2e/aceite.spec.ts` | Passam nas duas larguras; resultados em [FE-17](evidencias/FE-17.md) |
| Todas as telas sem rolagem horizontal | `e2e/telas.spec.ts` | 19 telas ou estados no celular e 20 no desktop, sem rolagem horizontal e sem erro de página |
| Contraste | Cálculo das cores do tema ([DESIGN.md](DESIGN.md)) | Texto ≥ 4,5:1; contornos de campo e botão ≥ 3,1:1 |
| Limpeza dos temporários | `scripts/limpar-temporarios.py` | Apagou 3,3 MiB de artefatos gerados; espaço livre de 1.601,5 para 1.604,9 MiB; nenhum arquivo versionado afetado |
| Tamanho do repositório no commit `78fc28b` | `git ls-files` | 275 arquivos versionados, 53 em `src/` e 168 imagens de evidência |

## Interface responsiva

Capturas feitas pelo teste `e2e/telas.spec.ts` (API real, dados fictícios, visual atual) e pelo roteiro de
aceite. O menu é uma gaveta no celular e uma barra lateral recolhível no desktop; por isso a seção "Menu" tem uma
captura da gaveta (só celular) e duas da barra (só desktop).

### Visitante

| Tela | Celular, 360 px | Desktop, 1366 px |
| --- | --- | --- |
| Início (visitante) | [Captura](evidencias/imagens/aceite-tela-inicio-visitante-mobile.png) | [Captura](evidencias/imagens/aceite-tela-inicio-visitante-desktop.png) |
| Consultar pontos de coleta | [Captura](evidencias/imagens/aceite-tela-consulta-mobile.png) | [Captura](evidencias/imagens/aceite-tela-consulta-desktop.png) |
| Detalhe público do ponto | [Captura](evidencias/imagens/aceite-tela-consulta-detalhe-mobile.png) | [Captura](evidencias/imagens/aceite-tela-consulta-detalhe-desktop.png) |
| Conta: entrar | [Captura](evidencias/imagens/aceite-tela-conta-entrar-mobile.png) | [Captura](evidencias/imagens/aceite-tela-conta-entrar-desktop.png) |
| Conta: criar conta | [Captura](evidencias/imagens/aceite-tela-conta-cadastro-mobile.png) | [Captura](evidencias/imagens/aceite-tela-conta-cadastro-desktop.png) |

### Administrador

| Tela | Celular, 360 px | Desktop, 1366 px |
| --- | --- | --- |
| Início (administrador) | [Captura](evidencias/imagens/aceite-tela-inicio-administrador-mobile.png) | [Captura](evidencias/imagens/aceite-tela-inicio-administrador-desktop.png) |
| Indicadores | [Captura](evidencias/imagens/aceite-tela-indicadores-mobile.png) | [Captura](evidencias/imagens/aceite-tela-indicadores-desktop.png) |
| Materiais | [Captura](evidencias/imagens/aceite-tela-materiais-mobile.png) | [Captura](evidencias/imagens/aceite-tela-materiais-desktop.png) |
| Pontos | [Captura](evidencias/imagens/aceite-tela-pontos-mobile.png) | [Captura](evidencias/imagens/aceite-tela-pontos-desktop.png) |
| Operadores | [Captura](evidencias/imagens/aceite-tela-operadores-mobile.png) | [Captura](evidencias/imagens/aceite-tela-operadores-desktop.png) |
| Moradores | [Captura](evidencias/imagens/aceite-tela-moradores-mobile.png) | [Captura](evidencias/imagens/aceite-tela-moradores-desktop.png) |
| Solicitações (todas) | [Captura](evidencias/imagens/aceite-tela-solicitacoes-administrador-mobile.png) | [Captura](evidencias/imagens/aceite-tela-solicitacoes-administrador-desktop.png) |

### Morador

| Tela | Celular, 360 px | Desktop, 1366 px |
| --- | --- | --- |
| Início (morador) | [Captura](evidencias/imagens/aceite-tela-inicio-morador-mobile.png) | [Captura](evidencias/imagens/aceite-tela-inicio-morador-desktop.png) |
| Meus dados e endereços | [Captura](evidencias/imagens/aceite-tela-meus-dados-mobile.png) | [Captura](evidencias/imagens/aceite-tela-meus-dados-desktop.png) |
| Minhas solicitações | [Captura](evidencias/imagens/aceite-tela-minhas-solicitacoes-mobile.png) | [Captura](evidencias/imagens/aceite-tela-minhas-solicitacoes-desktop.png) |
| Solicitação com histórico | [Captura](evidencias/imagens/aceite-tela-minha-solicitacao-detalhe-mobile.png) | [Captura](evidencias/imagens/aceite-tela-minha-solicitacao-detalhe-desktop.png) |

### Operador

| Tela | Celular, 360 px | Desktop, 1366 px |
| --- | --- | --- |
| Solicitações do ponto | [Captura](evidencias/imagens/aceite-tela-solicitacoes-operador-mobile.png) | [Captura](evidencias/imagens/aceite-tela-solicitacoes-operador-desktop.png) |
| Solicitação com as ações do operador | [Captura](evidencias/imagens/aceite-tela-solicitacao-operador-detalhe-mobile.png) | [Captura](evidencias/imagens/aceite-tela-solicitacao-operador-detalhe-desktop.png) |

### Menu

| Elemento | Captura |
| --- | --- |
| Gaveta aberta (celular, 360 px) | [Captura](evidencias/imagens/aceite-tela-menu-gaveta-mobile.png) |
| Barra lateral aberta (desktop, 1366 px) | [Captura](evidencias/imagens/aceite-tela-menu-lateral-desktop.png) |
| Barra lateral recolhida (desktop, 1366 px) | [Captura](evidencias/imagens/aceite-tela-menu-recolhido-desktop.png) |

### Formulários e fluxos cobertos pelo roteiro de aceite

| Tela | Celular, 360 px | Desktop, 1366 px |
| --- | --- | --- |
| Novo ponto, depois de salvar | [Captura](evidencias/imagens/aceite-1-ponto-cadastrado-mobile.png) | [Captura](evidencias/imagens/aceite-1-ponto-cadastrado-desktop.png) |
| Materiais aceitos pelo ponto | [Captura](evidencias/imagens/aceite-1-materiais-aceitos-mobile.png) | [Captura](evidencias/imagens/aceite-1-materiais-aceitos-desktop.png) |
| Formulário de solicitação com dois itens | [Captura](evidencias/imagens/aceite-2-formulario-mobile.png) | [Captura](evidencias/imagens/aceite-2-formulario-desktop.png) |
| Solicitação criada, com protocolo | [Captura](evidencias/imagens/aceite-2-protocolo-mobile.png) | [Captura](evidencias/imagens/aceite-2-protocolo-desktop.png) |
| Agendamento com data passada | [Captura](evidencias/imagens/aceite-4-data-passada-mobile.png) | [Captura](evidencias/imagens/aceite-4-data-passada-desktop.png) |
| Solicitação concluída | [Captura](evidencias/imagens/aceite-5-concluida-mobile.png) | [Captura](evidencias/imagens/aceite-5-concluida-desktop.png) |
| Histórico com tentativa e reagendamento | [Captura](evidencias/imagens/aceite-7-historico-mobile.png) | [Captura](evidencias/imagens/aceite-7-historico-desktop.png) |
| Indicadores: recolhimentos por material | [Captura](evidencias/imagens/aceite-8-recolhimentos-mobile.png) | [Captura](evidencias/imagens/aceite-8-recolhimentos-desktop.png) |

## Pendências

Nada do que está aqui foi medido ou concluído.

| Pendência | Detalhe |
| --- | --- |
| Reprodução pelos outros dois integrantes | Genisson e Herbert ainda não registraram a reprodução seguindo o README (tabela em [FE-18](evidencias/FE-18.md)) |
| Acesso do professor aos repositórios | O repositório do frontend é **privado** e tem 3 colaboradores (os três integrantes). O professor não aparece. O backend é público. Falta saber o usuário do professor no GitHub e conceder acesso |
| PR #22 duplicado | Existe um PR "Felipe" (#22) da mesma branch `felipe` para `main`, com a descrição em branco, além do #21 |
| Backend | O PR #49 continua aberto; o aceite só vale com ele |
| Dispositivo Android real | Só houve teste no emulador, na FE-15, com dados simulados |
| Suíte de navegador no CI | Não roda no GitHub (precisa de Docker, JDK, o jar da API e Chrome); roda localmente |
| Tela de operadores (FE-09) e filtros da lista de solicitações (FE-12) | O cadastro, o vínculo e a remoção de ponto pela tela de Operadores e os filtros de período, situação e ponto não são exercitados pelos testes de navegador com API real (as capturas atuais mostram só a lista) |
| Capturas antigas | As imagens das FE-01 a FE-12 e a pasta `docs/referencias-visuais/app` mostram o visual anterior à gaveta do menu e ao novo contraste |
| Desempenho (RNF04) | O p95 de 2 s com 1.000 solicitações é um requisito do backend (API-18); o frontend não mediu tempo de tela |
| Margem do texto digitado no Android | Nos campos de texto o valor digitado fica quase colado na borda esquerda (visto no emulador), o que não acontece na web; não foi corrigido |
| Seção 14 do enunciado | O PDF não está nos repositórios; não foi conferida |
| Espaço em disco | O disco da máquina estava em 100% (cerca de 1,6 GB livres de 226 GB). Os temporários do projeto somam poucos MiB; o espaço está ocupado por outros diretórios, fora do projeto, e não foi alterado |

## Participação de cada integrante

| Integrante | Issues | Entregas e commits | PR |
| --- | --- | --- | --- |
| Genisson Emilio dos Santos (@GenissonEmilio) | FE-01 a FE-06 | Planejamento (`3141ed2`) e a base: Expo, HTTP, componentes, acesso, materiais, moradores e endereços (`2724ff5`, 44 arquivos) | [#19](https://github.com/GenissonEmilio/coleta-seletiva-frontend/pull/19), mesclado |
| José Herbert Andrade Silva (@Jose-Herbert-13) | FE-07 a FE-12 | Pontos (`340ef33`), materiais aceitos (`226f3f1`), operadores (`72b9c89`), consulta pública (`ee8a2f2`), solicitações (`308446b`), lista e histórico (`d719ac1`) e a evidência (`6203204`) | [#20](https://github.com/GenissonEmilio/coleta-seletiva-frontend/pull/20), mesclado |
| Felipe Menezes de Jesus (@felipmz) | FE-13 a FE-18 | Agendar, recusar e cancelar (`3aecd6d`); iniciar e concluir (`9878398`); reagendar e tentativa sem sucesso (`785eb10`); indicadores (`2a178b9`); roteiro de aceite (`6932cae`); menu em gaveta, botões e contraste (`ffbcf0e`); mais as evidências e esta entrega | [#21](https://github.com/GenissonEmilio/coleta-seletiva-frontend/pull/21), aberto |

Cada PR é revisado por outro integrante. O código de cada parte e as perguntas que cada um deve saber
responder estão no [roteiro de apresentação](APRESENTACAO.md).
