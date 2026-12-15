# Coleta Seletiva — Frontend

React Native com Expo e suporte web para Programação Web I. Esta rodada entrega
FE-01 a FE-06: base, HTTP, navegação, componentes, login, materiais e moradores/endereços.

## Executar

Requer Node.js 22.23.1 (ou versão compatível com Expo 58), npm e o backend atualizado.
Versões estão fixadas no manifest e no lockfile.

```bash
npm ci
cp .env.example .env
npm run web
```

O navegador abre em `http://localhost:8081`. A variável pública
`EXPO_PUBLIC_API_URL` inclui `/api/v1`, por exemplo `http://localhost:8080/api/v1`.
Reinicie o Expo ao alterar o `.env`. Não coloque senhas ou tokens em `EXPO_PUBLIC_*`.

Para Android/iOS, execute `npm start` e leia o QR Code no Expo Go compatível com
SDK 58, em um aparelho na mesma rede. Use o IP local do computador na URL da API:
`localhost` no aparelho aponta para o próprio aparelho. No emulador Android padrão,
use `10.0.2.2`. O backend precisa escutar na interface de rede apropriada.
`npm run android` e `npm run ios` abrem um dispositivo disponível; simulador iOS
requer macOS. Não é necessário gerar projetos nativos para usar Expo Go.

## Backend e acesso

Esta versão usa o contrato da [PR #49 do backend](https://github.com/GenissonEmilio/coleta-seletiva-backend/pull/49).
Enquanto ela não estiver na main, use a branch `feat/refatorar-paginacao-permissoes`
daquele repositório. A seleção fictícia de ator foi substituída por login.

Siga o README do backend para PostgreSQL e API. Configure `APP_ADMIN_EMAIL` e
`APP_ADMIN_PASSWORD` para criar o primeiro administrador, ou use o perfil `demo`
com uma `DEMO_PASSWORD` escolhida localmente. No demo, os e-mails são:

| E-mail | Perfil |
| --- | --- |
| `admin@demo.exemplo.org` | Administrador |
| `maria@demo.exemplo.org` | Morador |
| `ana@demo.exemplo.org` | Operador |
| `bruno@demo.exemplo.org` | Operador |

Entre pela aba **Conta**. Cadastro público cria somente morador. Administradores
mantêm materiais e consultam/cadastram moradores por ID; moradores cuidam dos
próprios dados e endereços. O painel do operador pertence às próximas issues.

O token fica em memória e é enviado como Bearer. Recarregar a aplicação exige
novo login. Sair, expirar ou receber 401 da sessão corrente limpa consultas,
formulários e endereço selecionado. As permissões continuam validadas pela API.

O backend aceita por padrão as origens `http://localhost:8081` e
`http://127.0.0.1:8081`. Outra origem web exige configurar no servidor
`APP_CORS_ALLOWED_ORIGINS`, com origens exatas separadas por vírgula.
O aplicativo nativo não depende de CORS.

## Organização e divisão

```text
App.tsx
src/
  navigation/AppNavigator.tsx
  screens/
  components/ui.tsx
  context/SessionContext.tsx
  services/
  types/
  theme.ts
tests/
e2e/
scripts/validar-integracao.py
```

Consulte os [contratos compartilhados](docs/CONTRATOS_FRONTEND.md) e as
[regras de design](docs/DESIGN.md) antes de criar novos módulos. As páginas enviam `page`/`size` e recebem `number` do Spring.
Filtros reiniciam a página. O banco ordena e pagina. O cliente preserva os erros
por campo e não repete mutações automaticamente. O endereço selecionado no
contexto pertence ao próprio morador e fica disponível para FE-11.

| Integrante | Issues desta rodada |
| --- | --- |
| Genisson Emilio dos Santos — @GenissonEmilio | FE-01 a FE-06: base, HTTP, componentes, acesso, materiais, moradores/endereços |
| Jośe Herbert Andrade Silva — @Jose-Herbert-13 | FE-07 a FE-12: pontos, vínculos, operadores, consulta pública e solicitações |
| Felipe Menezes de Jesus — @felipmz | FE-13 a FE-18: ações de solicitações, indicadores, aceite e reprodução |

## Validar

```bash
npm run check:expo
npm run typecheck
npm test
npm run export:web
npm run export:android
```

O web fica em `dist`. O Android fica em `build/android`: é a verificação do
bundle nativo, sem produzir APK. Para testar com API real, Docker, Python 3,
JDK e Google Chrome:

```bash
python3 -B scripts/validar-integracao.py --backend /caminho/coleta-seletiva-backend
```

O roteiro gera credenciais, PostgreSQL descartável de até 512 MiB/uma CPU,
API e export web. Testa 360 px e 1366 px com um worker, sem usar o `.env` ou
banco de desenvolvimento do backend, e encerra seus próprios processos.
As portas 8080 e 8081 precisam estar livres; `--api-port` e `--web-port` alteram
as portas. `--usar-builds-existentes` exige que API e export web já correspondam
ao código e às URLs atuais. `--evidencias` salva capturas em `docs/evidencias/imagens`
(`--evidencias aceite` grava só as do roteiro de aceite).

`--reiniciar-api` roda a suíte em duas fases e reinicia a API, com o mesmo banco, entre
elas: é o cenário 8 do aceite (persistência e indicadores depois do reinício).
Exporte o web com `EXPO_PUBLIC_API_URL` apontando para a API do roteiro antes de usar
`--usar-builds-existentes`. O passo a passo, os resultados e as capturas dos oito
cenários estão em [FE-17](docs/evidencias/FE-17.md).

Para executar `npm run test:e2e` diretamente, configure `E2E_API_URL`,
`E2E_WEB_URL`, `E2E_ADMIN_EMAIL` e `E2E_PASSWORD` para um ambiente reservado aos
testes: os cenários criam cadastros. O canal do navegador pode ser alterado em
`E2E_BROWSER_CHANNEL` (padrão `chrome`). `e2e/fluxos.spec.ts` cobre os módulos e
`e2e/aceite.spec.ts` é o roteiro executável dos oito cenários de aceite; `e2e/apoio.ts`
reúne os auxiliares (a navegação entende o menu do celular).

Neste notebook, use o limitador de recursos local para builds/testes pesados,
com no máximo dois workers e reserva de 3 GiB para o desktop. Não contorne
recusas do limitador. Evidências: [FE-01 a FE-06](docs/evidencias/FE-01-a-FE-06.md),
[FE-07 a FE-12](docs/evidencias/FE-07-a-FE-12.md), [FE-13](docs/evidencias/FE-13.md),
[FE-14](docs/evidencias/FE-14.md), [FE-15](docs/evidencias/FE-15.md),
[FE-16](docs/evidencias/FE-16.md) e [FE-17 (aceite)](docs/evidencias/FE-17.md).

## Referências

- [Requisitos](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/REQUISITOS.md)
- [Contrato da API](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/feat/refatorar-paginacao-permissoes/docs/CONTRATO_API.md)
- [Guia da equipe](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/GUIA_IMPLEMENTACAO.md)
- [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/)
- [React Navigation](https://reactnavigation.org/docs/getting-started/)
