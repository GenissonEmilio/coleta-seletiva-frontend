# Coleta Seletiva — Frontend

Aplicativo React Native com Expo e suporte web de Programação Web I (Unidade 2). Conecta
moradores, pontos de coleta e operadores de recolhimento de recicláveis. Entrega as issues
FE-01 a FE-18: acesso, materiais, moradores e endereços, pontos, vínculos, operadores,
consulta pública, solicitações, agendamento, execução, reagendamento, indicadores, aceite e
reprodução. Funciona em 360 px e 1366 px.

**Atalhos:** [roteiro de apresentação](docs/APRESENTACAO.md) ·
[relatório da Unidade 2](docs/RELATORIO-UNIDADE-2.md) ·
[evidência de aceite (FE-17)](docs/evidencias/FE-17.md) ·
[reprodução e limpeza (FE-18)](docs/evidencias/FE-18.md) ·
[regras de design](docs/DESIGN.md) · [contratos entre módulos](docs/CONTRATOS_FRONTEND.md)

## Versões fixadas

| Componente | Versão | Onde está fixada |
| --- | --- | --- |
| Node.js | 22.23.1 (o CI usa esta; também funcionam 24.3 ou mais novo, dentro de `engines`) | `.nvmrc`, `package.json` |
| npm | 10.9.8 | `packageManager` |
| Expo SDK | 58.1.3 | `package.json` e `package-lock.json` |
| React Native / React Native Web | 0.88.2 / 0.21.4 | idem |
| React | 19.3.0 | idem |
| React Navigation | 7.5.3 (`bottom-tabs` 7.22.1) | idem |
| TypeScript | 6.0.3 | idem |
| Playwright | 1.66.0 | idem |
| Backend (Java / Spring Boot / PostgreSQL) | 21 / 4.1.2 / 17 | [README do backend](https://github.com/GenissonEmilio/coleta-seletiva-backend#readme) |

Todas as dependências estão sem `^` ou `~` e o `package-lock.json` é versionado.

## Instalação e execução

Requisitos: Node.js compatível (veja acima), npm e um backend rodando (próxima seção).

```bash
npm ci
cp .env.example .env     # ajuste a URL da API, se preciso
npm run web              # abre http://localhost:8081
```

A única configuração é pública: `EXPO_PUBLIC_API_URL`, que inclui `/api/v1`, por exemplo
`http://localhost:8080/api/v1`. Reinicie o Expo ao alterá-la. **Não coloque senhas ou
tokens em variáveis `EXPO_PUBLIC_*`**: elas vão para o navegador.

Para ver o app sem backend, só em desenvolvimento: `EXPO_PUBLIC_USE_MOCKS=true npm run web`.
As respostas são simuladas em memória e as contas fictícias são `admin@example.org`,
`operadora@example.org` e `morador@example.org`, todas com a senha `MockPontos123`. Isso **não é
integração**: o build de produção ignora os mocks.

Android e iOS: `npm start` e leia o QR Code no Expo Go compatível com o SDK 58, em um aparelho
na mesma rede. Use o IP local do computador na URL da API (`localhost` no aparelho aponta para
o próprio aparelho; no emulador Android padrão use `10.0.2.2`). O backend precisa escutar na
interface de rede apropriada. `npm run android` abre um dispositivo disponível; simulador iOS
requer macOS. Não é preciso gerar projetos nativos.

## Backend com banco persistente e perfil demo

A integração usa o contrato do [PR #49 do backend](https://github.com/GenissonEmilio/coleta-seletiva-backend/pull/49)
(autenticação por papéis e paginação nativa do Spring). Enquanto ele não estiver na `main`,
use a branch `feat/refatorar-paginacao-permissoes`. Pré-requisitos: JDK 21, Git, Docker com o
plugin Compose e, para os roteiros de validação, Python 3.

Os comandos abaixo foram verificados em 15/12/2026, com a suíte de navegador inteira passando contra
eles (veja [FE-18](docs/evidencias/FE-18.md)); na verificação, as variáveis do `.env` foram exportadas
diretamente no shell. A partir da pasta `coleta-seletiva-api` do backend:

```bash
test -f .env || cp .env.example .env   # defina nele a senha do banco e a DEMO_PASSWORD (8+ caracteres)
docker compose up -d --wait db          # PostgreSQL 17 persistente, porta local 5433
set -a; . ./.env; set +a
./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
```

O banco fica em um volume do Docker, então os dados sobrevivem a reinícios da API (mantenha o
mesmo banco; com `JWT_SECRET` fixo os tokens também sobrevivem). `docker compose down` para o
banco sem apagar os dados; `docker compose down -v` apaga o volume.

Em outro terminal, na pasta do frontend:

```bash
EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1 npm run web
```

O backend aceita por padrão as origens `http://localhost:8081` e `http://127.0.0.1:8081`. Outra
origem web exige configurar `APP_CORS_ALLOWED_ORIGINS` no servidor, com origens exatas separadas
por vírgula. O aplicativo nativo não depende de CORS.

### Atores do perfil demo

Entre pela aba **Conta**, com a `DEMO_PASSWORD` escolhida. Para trocar de ator, saia e entre com
outra conta (a sessão fica só em memória; recarregar a página exige novo login).

| E-mail | Perfil | O que enxerga no menu |
| --- | --- | --- |
| `admin@demo.exemplo.org` | Administrador | Indicadores, Materiais, Pontos, Operadores, Moradores, além de Consultar pontos e Solicitações |
| `maria@demo.exemplo.org` | Morador | Consultar pontos, Minhas solicitações e Meus dados |
| `ana@demo.exemplo.org` | Operador do ponto A | Consultar pontos e Solicitações do **Ecoponto Demo A** |
| `bruno@demo.exemplo.org` | Operador do ponto B | Consultar pontos e Solicitações do **Ecoponto Demo B** |

`GET /api/v1/demo/atores` (só com token de administrador) lista os atores e os pontos de cada
operador. Sem token a resposta é `401` e com token de morador, `403`.

### Dados fictícios para os cenários

O perfil demo cria apenas os atores e os dois pontos (Ecoponto Demo A e B, em "Cidade
Demonstração", com recolhimento domiciliar). **Não cria materiais, vínculos, endereços nem
solicitações**: cada cenário monta os seus pela interface, como na apresentação.

| Cenário | Quem prepara | O que precisa existir antes |
| --- | --- | --- |
| 1. Cadastro e pesquisa de ponto | Administrador | Materiais (Papel e Plástico), criados em **Materiais**, e o vínculo ao ponto em **Pontos → Materiais aceitos** |
| 2. Solicitação com dois itens | Maria | Um endereço em **Meus dados** e o ponto com os dois materiais |
| 3. Material incompatível | Maria | A solicitação do cenário 2 e um limite no vínculo (por exemplo, 8 un.) |
| 4 a 7. Agendar, executar, cancelar, falha | Ana | A solicitação de Maria no **ponto A** (Bruno não a enxerga) |
| 8. Indicadores | Administrador | Pelo menos uma solicitação concluída |

Para repetir tudo sem digitar, a suíte de navegador cria esses dados sozinha (veja "Validar").

## Validar

```bash
npm run check:expo      # versões compatíveis com o SDK
npm run typecheck
npm test                # regras e conversões (tsx --test)
npm run export:web      # dist/
npm run export:android  # build/android (verifica o bundle nativo, sem gerar APK)
```

Navegador com API real, em 360 px e 1366 px (Docker, Python 3, JDK 21 e Google Chrome). Exporte o
web apontando para a API do roteiro e rode:

```bash
EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1 npm run export:web
python3 -B scripts/validar-integracao.py --backend /caminho/coleta-seletiva-backend \
  --api-port 8080 --web-port 8083 --usar-builds-existentes --reiniciar-api --evidencias aceite
```

O roteiro gera credenciais, sobe um PostgreSQL descartável (até 512 MiB), a API e o `dist`, roda
`npm run test:e2e` e encerra os próprios processos, sem usar o `.env` ou o banco do backend.
`--reiniciar-api` roda a suíte em duas fases e reinicia a API, com o mesmo banco, entre elas (cenário
8); `--evidencias aceite` (ou `telas`) grava só as capturas do aceite (ou do percurso por todas as telas) em
`docs/evidencias/imagens`. Sem
`--usar-builds-existentes` ele também empacota a API e exporta o web. As portas 8080 e 8083 precisam
estar livres (`--api-port` e `--web-port` mudam).

Para rodar `npm run test:e2e` direto, em um ambiente reservado aos testes (os cenários criam
cadastros), defina `E2E_API_URL`, `E2E_WEB_URL`, `E2E_ADMIN_EMAIL` e `E2E_PASSWORD`. Contra o
backend demo: `E2E_ADMIN_EMAIL=admin@demo.exemplo.org` e `E2E_PASSWORD` igual à `DEMO_PASSWORD`.
`E2E_BROWSER_CHANNEL` troca o navegador (padrão `chrome`). `e2e/fluxos.spec.ts` cobre os módulos,
`e2e/aceite.spec.ts` é o roteiro dos oito cenários, `e2e/telas.spec.ts` percorre todas as telas por perfil nas duas
larguras e `e2e/apoio.ts` reúne os auxiliares.

A suíte de navegador **não roda no CI** do GitHub (precisa de Docker, JDK, o jar da API e Chrome);
o CI roda `check:expo`, `typecheck`, `test` e os dois exports.

### Limpeza dos temporários

```bash
python3 -B scripts/limpar-temporarios.py              # só lista e mede
python3 -B scripts/limpar-temporarios.py --executar   # apaga e mede o espaço livre antes e depois
```

Apaga apenas artefatos gerados (`dist`, `build`, `.expo`, `test-results`, `playwright-report`,
`node_modules/.cache`), recusa qualquer pasta com arquivos versionados e confere ao final que nenhum
arquivo do Git sumiu. Código, documentação, evidências e dados não entram na lista. `--incluir-tmp`
inclui a pasta `tmp/` de rascunhos locais.

## Apresentação

O [roteiro de 10 minutos](docs/APRESENTACAO.md) divide a fala entre os três integrantes, liga cada
cena aos requisitos e aos arquivos de código e traz as perguntas mais prováveis. Há também um
[relatório da Unidade 2](docs/RELATORIO-UNIDADE-2.md), que separa o que foi medido do que está
pendente.

## Documentação e links

| Assunto | Onde |
| --- | --- |
| Requisitos e oito cenários | [REQUISITOS.md](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/REQUISITOS.md) |
| Protótipos de telas | [Prototipos_de_telas.docx](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/documentos-issues/issue-03/Prototipos_de_telas.docx) |
| Modelo de dados (DER) | [DER.md](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/DER.md) |
| Contrato da API | [CONTRATO_API.md](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/feat/refatorar-paginacao-permissoes/docs/CONTRATO_API.md) e [openapi.yaml](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/feat/refatorar-paginacao-permissoes/docs/openapi.yaml) (branch do PR #49) |
| Decisões do backend | [pasta documentos-issues](https://github.com/GenissonEmilio/coleta-seletiva-backend/tree/main/docs/documentos-issues) e [refatoração de autenticação e paginação](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/feat/refatorar-paginacao-permissoes/docs/evidencias/refatoracao-autenticacao-paginacao.md) |
| Evidências do backend | [api-17-aceite.md](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/evidencias/api-17-aceite.md) e [api-18-entrega.md](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/evidencias/api-18-entrega.md) |
| Guia da equipe | [GUIA_IMPLEMENTACAO.md](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/GUIA_IMPLEMENTACAO.md) |
| Evidências do frontend | [FE-01 a FE-06](docs/evidencias/FE-01-a-FE-06.md), [FE-07 a FE-12](docs/evidencias/FE-07-a-FE-12.md), [FE-13](docs/evidencias/FE-13.md), [FE-14](docs/evidencias/FE-14.md), [FE-15](docs/evidencias/FE-15.md), [FE-16](docs/evidencias/FE-16.md), [FE-17](docs/evidencias/FE-17.md), [FE-18](docs/evidencias/FE-18.md) |
| Decisões do frontend | Seção "Decisões" de cada evidência acima, [DESIGN.md](docs/DESIGN.md) e [CONTRATOS_FRONTEND.md](docs/CONTRATOS_FRONTEND.md) |
| Como contribuir | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Referências externas | [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [React Navigation](https://reactnavigation.org/docs/getting-started/) · [Expo Web](https://docs.expo.dev/workflow/web/) |

## Organização e divisão

```text
App.tsx
src/
  navigation/      menu (gaveta no celular, barra lateral no desktop), cabeçalho e caminho
  screens/         uma tela por assunto
  components/      ui.tsx (componentes compartilhados), regras de cada fluxo e decoração
  context/         sessão (login JWT em memória)
  services/        um serviço HTTP por recurso
  mocks/           respostas simuladas, só em desenvolvimento
  types/           tipos dos contratos
  theme.ts         cores, cantos e sombra
tests/             regras e conversões
e2e/               fluxos e roteiro de aceite no navegador
scripts/           validar-integracao.py e limpar-temporarios.py
docs/              design, contratos, relatório, apresentação e evidências
```

As páginas enviam `page`/`size` e recebem `number` do Spring, e filtros reiniciam a página. O banco
ordena e pagina. O cliente preserva os erros por campo e não repete mutações automaticamente.
O token fica em memória e é enviado como `Bearer`; sair, expirar ou receber `401` da sessão corrente
limpa consultas, formulários e o endereço selecionado. As permissões continuam validadas pela API.

| Integrante | Issues | Entregas |
| --- | --- | --- |
| Genisson Emilio dos Santos, @GenissonEmilio | FE-01 a FE-06 | Base Expo, HTTP, componentes, acesso, materiais, moradores e endereços |
| José Herbert Andrade Silva, @Jose-Herbert-13 | FE-07 a FE-12 | Pontos, vínculos de materiais, operadores, consulta pública e solicitações |
| Felipe Menezes de Jesus, @felipmz | FE-13 a FE-18 | Agendamento e execução, reagendamento, indicadores, aceite e reprodução |

Todo código passa por PR para `main` revisado por outro integrante, com commits de autoria própria.
O histórico de participação está em [RELATORIO-UNIDADE-2.md](docs/RELATORIO-UNIDADE-2.md#participação-de-cada-integrante).
