# FE-01 a FE-06 — implementação e validação

Registro de 12/12/2026. A branch `genisson` reúne as seis issues de Genisson.
As regras de negócio continuam na API. A FE-04 foi ajustada nas issues para
usar o login JWT e as roles persistidas aprovadas para o backend.

| Issue | Entrega | Principais arquivos |
| --- | --- | --- |
| FE-01 | Expo, React Native Web, TypeScript, versões fixadas, scripts e divisão atualizada | `package.json`, lockfile, `app.json`, README |
| FE-02 | URL pública por ambiente, Bearer, JSON/204, erros por campo, timeout e nenhuma repetição automática de mutações | `src/services/http.ts`, serviços por recurso, `tests/http.test.ts` |
| FE-03 | Navegação, tema, componentes, foco/teclado, feedback, confirmação e paginação | `src/navigation`, `src/components/ui.tsx`, `src/theme.ts` |
| FE-04 | Login/cadastro de morador, navegação por perfil, consulta de contexto e limpeza ao trocar sessão | `src/context/SessionContext.tsx`, `src/screens/ContaScreen.tsx` |
| FE-05 | Listagem/filtro paginados, cadastro, detalhe, edição e inativação/reativação de materiais | `src/screens/MateriaisScreen.tsx`, `src/services/materiais.ts` |
| FE-06 | Cadastro/consulta por ID/edição/situação de morador; endereços paginados, cadastro/edição e seleção do próprio endereço | `src/screens/MoradoresScreen.tsx`, serviços e tipos correspondentes |

## Ambiente e contrato

- Node.js 22.23.1, npm 10.9.8, Expo 58.1.3, React 19.3.0,
  React Native 0.88.2 e React Native Web 0.21.4.
- Google Chrome 158.0.8127.88, Playwright 1.66.0, Python 3.14.10.
- Backend em `eebffce218c62884b613eb57ff931f86c94da196`, na
  [PR #49](https://github.com/GenissonEmilio/coleta-seletiva-backend/pull/49).
  O código Java executado corresponde ao mesmo código desse commit; a alteração
  final do helper de teste apenas permite reduzir a memória do banco descartável.
- API com login real e banco PostgreSQL descartável, sem utilizar dados do
  desenvolvimento. CORS permite as duas origens locais explícitas na porta 8081.
- Resposta paginada usa `number`; entrada usa `page`/`size`. O cliente não monta
  uma paginação local nem permite selecionar a role da conta por cabeçalhos.

## Resultados

`npm run check:expo` confirmou dependências compatíveis. `npm run typecheck`
passou e os **13 testes do cliente HTTP** passaram, sem falhas ou ignorados.
Verificam JSON/Bearer, query com offset, 204, erros 400/403/404/409, 401 da sessão
corrente, resposta inválida, rede, timeout e cancelamento sem repetir uma mutação.

Os exports **web e Android** passaram. O export Android gerou o bundle de
855 módulos; não é um APK nem comprova execução em aparelho físico.
O primeiro export usou até dois workers e a validação final serializou o
bundling com um worker para respeitar a memória disponível no notebook.
O Expo também iniciou o Metro em modo offline e respondeu
`packager-status:running`; a requisição de desenvolvimento para Android retornou
HTTP 200 com 5.248.953 bytes de JavaScript. O servidor foi encerrado após o smoke.

Os **10 cenários de navegador** passaram com API real: cinco fluxos em 1366 px
e os mesmos cinco em 360 px, com um worker:

1. Login administrativo; material com validação de obrigatórios, criação, edição,
   inativação, reativação e duplicidade, preservando o formulário no erro.
2. Paginação real, reset de página ao filtrar, vazio, morador inexistente (404),
   consulta por ID, inativação e reativação.
3. Cadastro de conta de morador, edição dos próprios dados, endereço incompleto,
   cadastro sem número, edição, seleção, logout e troca para administrador sem
   manter o endereço da sessão anterior.
4. Cadastro administrativo com e-mail duplicado (409), erro junto ao campo,
   correção e criação bem-sucedida.
5. Login inválido, falha de conexão induzida no navegador e foco por teclado.

Os testes conferem ausência de rolagem horizontal nas telas visitadas e rótulos
de navegação dentro da área visível, incluindo a margem segura do dispositivo. Os fluxos
de sucesso e de validação usam a API real; somente o cenário específico de rede
interrompe a chamada no navegador para reproduzir indisponibilidade.

O ajuste relacionado de CORS passou pelos **219 testes do backend** e pelos
**8 cenários de aceite**. Quatro testes adicionais conferem preflight, origem
indevida, 401 com CORS e Bearer com/sem `Origin`.

## Capturas

Dados exibidos são fictícios e foram criados no banco temporário do ensaio.

| Tela | Desktop, 1366 px | Celular, 360 px |
| --- | --- | --- |
| Início | [Captura](imagens/inicio-desktop.png) | [Captura](imagens/inicio-mobile.png) |
| Material cadastrado | [Captura](imagens/material-desktop.png) | [Captura](imagens/material-mobile.png) |
| Morador administrativo | [Captura](imagens/morador-admin-desktop.png) | [Captura](imagens/morador-admin-mobile.png) |
| Endereço do morador | [Captura](imagens/enderecos-desktop.png) | [Captura](imagens/enderecos-mobile.png) |
| E-mail duplicado | [Captura](imagens/erro-email-desktop.png) | [Captura](imagens/erro-email-mobile.png) |

## Reprodução e pendência de dispositivo

Os comandos estão no [README](../../README.md#validar). O roteiro
`scripts/validar-integracao.py` encerra seus próprios servidores e banco ao
terminar. Na carga pequena de interface, o PostgreSQL usa limite de 256 MiB,
uma CPU e `shared_buffers=32MB`; a JVM usa heap de até 256 MiB. Os testes de
navegador usam um worker e limite de heap por renderer.

Nenhum dispositivo Android estava conectado (`adb devices` sem entradas).
O smoke test em aparelho físico, incluindo teclado e leitura do QR Code, fica
pendente para a equipe. A validação local cobre o bundle Android e a execução
web responsiva; não foi usado emulador para disputar memória com outros trabalhos.
