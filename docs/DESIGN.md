# Regras de design do frontend

Este guia mantém todas as telas do Coleta Seletiva no mesmo padrão visual. Leia antes de criar
ou alterar uma tela e confira o [checklist](#checklist-antes-do-pr) antes de abrir o PR.

- As referências visuais estão em [`docs/referencias-visuais/externas`](referencias-visuais/externas).
- As telas do app já no padrão estão em [`docs/referencias-visuais/app`](referencias-visuais/app).
- Os tokens (cores, raios, sombra) ficam em `src/theme.ts`.
- Os componentes compartilhados ficam em `src/components/ui.tsx` e `src/components/decoracao.tsx`.
- As props dos componentes estão em [`CONTRATOS_FRONTEND.md`](CONTRATOS_FRONTEND.md).

> Regra de ouro: **não crie estilo novo se um componente ou token já resolve.** Se precisar de
> algo que não existe, crie no componente compartilhado e documente aqui, para valer no app todo.

## 1. Referências

| Arquivo | O que usamos dela |
| --- | --- |
| `06-waste-solutions-painel.jpeg` | **Base principal.** Menu lateral escuro, conteúdo claro, cartões menta com borda verde, blocos verdes sólidos, atalhos brancos com ícone. |
| `01-eco-hero-escuro.jpeg` | Painel verde-escuro com ondas orgânicas no fundo; botão em pílula com seta em círculo. |
| `07-ecopulse-landing.jpeg` | Palavra de destaque em verde itálico no título ("Dê um *novo destino*"). |
| `05-greenos-landing.jpeg` | Seção "Como participar": painel areia com linhas de relevo e cartões escalonados e inclinados; faixa final com recorte curvo. |
| `02-cleancity-painel.jpeg` | Selos de situação coloridos, cartões de indicador com ícone. |
| `03-ecology-landing.jpeg`, `04-recycleon-painel.jpeg` | Cantos bem arredondados, cartões com fundos suaves. |
| `08-descricao-estetica.png` | Tipografia (Manrope), cartões com sombra discreta, ícones vetoriais simples. |
| `paleta-original.txt` | Paleta verde inicial; as cores finais estão na seção 3. |

As imagens são de projetos de terceiros e servem só como inspiração interna. Não copie
logotipos, textos, fotos nem ilustrações delas para o app.

## 2. Princípios

1. **Mobile first.** Desenhe para 360 px e depois amplie. Teste sempre em 360 px e em 1366 px ou mais.
2. **Personalidade, não só blocos.** Use os elementos de decoração da seção 9 (ondas, recorte
   curvo, mosaico inclinado, destaque em itálico) nas áreas de destaque. Os cartões de dados
   ficam limpos.
3. **Alinhamento.** Tudo em grade, com cartões de mesma largura e mesma altura na linha. Nada
   solto ou "espalhado".
4. **O cabeçalho fica parado.** Ao abrir um detalhe ou um seletor, só a parte de baixo da tela
   muda. Título e filtros continuam no lugar (seção 6).
5. **Acessível.** Contraste mínimo de 4,5:1 no texto. A cor nunca é a única pista. Todo botão
   e link tem rótulo para leitor de tela.

## 3. Cores

Use **sempre** `colors` de `src/theme.ts`. Não escreva hexadecimal solto na tela; se faltar uma
cor, adicione no tema.

| Token | Cor | Uso |
| --- | --- | --- |
| `background` | `#EEF1F3` | Fundo da área de conteúdo. Mais escuro que o branco dos cartões, para eles se destacarem em monitor ruim |
| `surface` | `#FFFFFF` | Cartões, campos, cabeçalho do desktop |
| `text` | `#16191C` | Títulos e textos principais |
| `muted` | `#4E5964` | Textos secundários, descrições |
| `primary` | `#2B8452` | Botão principal, ícones, passos anteriores do caminho de pão |
| `forest` | `#1F6B43` | Texto em fundo claro verde, hover do botão principal |
| `deep` | `#22392D` | Painéis de destaque escuros (com ondas) |
| `primarySoft` | `#EEF8F1` | Cartões menta, fundo dos ícones, hover dos botões de contorno |
| `accent` | `#A6DCB8` | Bordas verdes dos cartões menta e da caixa do ícone |
| `mint` | `#D3EDDE` | Caixa dos ícones nos cartões (com borda `accent` e ícone `forest`) |
| `border` | `#D5DBE0` | Linhas divisórias dentro dos cartões e do cabeçalho |
| `borderStrong` | `#AAB5BF` | **Contorno de cartão** e de caixa tracejada |
| `borderControl` | `#8794A0` | **Contorno de campo, opção, botão `ghost` e segmentado** (3,1:1 sobre o branco) |
| `nav`, `navActive`, `navText`, `navMuted`, `navAccent` | `#141414` … `#5CC08A` | Menu lateral e gaveta do menu no celular, escuros |
| `sand` / `sandLine` | `#F3F1E7` / `#E2DDCA` | Seções claras de destaque que não devem ser verdes (ex.: "Como participar"), linhas de relevo e bordas sobre a areia |
| `danger` / `dangerSoft` | `#C53030` / `#FDEEEE` | Ações destrutivas e erros |
| `info`, `warning`, `success` e os `*Soft` | — | Selos e avisos |

**Cores dos materiais** (mosaico e qualquer indicação de tipo de material), do padrão brasileiro
de coleta seletiva (CONAMA nº 275/2001): papel `#1F5FAE` (azul), plástico `#C53030` (vermelho),
vidro `#2B8452` (verde) e metal `#F2C230` (amarelo, com texto escuro `#1C1C1C`).

Contraste conferido: branco sobre `primary` dá 4,64:1, `navAccent` sobre `deep` dá 5,54:1,
`muted` sobre `background` dá 6,30:1 (sobre o branco, 7,15:1) e `forest` sobre `sand` dá 5,72:1.
Controles: `borderControl` sobre o branco dá 3,10:1 e a borda `primary` do botão secundário, 4,64:1.
Cartões: `borderStrong` dá 2,09:1 sobre o branco e 1,84:1 sobre o fundo. `primary` sobre `sand`
dá 4,1:1, então nesse fundo ele só pode ser usado em texto grande (título de 24 px ou mais).

**Evite o "verde de IA":** não use fundo verde-menta em seções grandes. O verde fica para
ações, ícones e destaques pequenos. As seções claras usam branco ou `sand`, e as de destaque usam `deep`. Ao combinar cores novas, meça o contraste antes.

## 4. Tipografia

- **Fonte:** Manrope (pacote `@fontsource-variable/manrope`, carregado em `src/fonte.web.ts`).
  No celular nativo fica a fonte do sistema. Não importe outra fonte.
- **Título da página:** componente `Screen`, peso 800. Tem 28 px no celular e 38 px no desktop.
- **Título de seção ou cartão:** 18 a 20 px, peso 800.
- **Texto:** 14 a 16 px. Use `muted` para texto secundário e entrelinha de cerca de 1,5.
- **Etiqueta** (ex.: "CUIDAR TAMBÉM É SEPARAR"): 11 px, peso 700, maiúsculas, espaçamento 1,4.
- **Destaque com personalidade:** uma ou duas palavras do título em **verde itálico**
  (`fontStyle: 'italic'`, cor `primary` em fundo claro ou `navAccent` em fundo escuro). Use
  com moderação: um destaque por bloco.

## 5. Espaçamento, cantos e sombra

- **Espaços:** use 8, 12, 16, 20 e 24 px. Entre cartões da grade, 16 px. Dentro do cartão, padding de 20 px.
- **Cantos** (`radius`):
  - cartões: `card` (16);
  - botões e campos: `control` (8);
  - painéis de destaque: 28;
  - selos: `pill`.
- **Sombra:** só o token `shadow`, que é discreto. Hover pode aumentar a sombra (seção 10).
- **Largura:** o conteúdo ocupa a largura útil, com padding lateral de 40 px no desktop e 16 px
  no celular. Ele fica alinhado à esquerda com o cabeçalho, sem faixas vazias.

## 6. Navegação e layout

- **Menu:**
  - no desktop, barra lateral escura com a marca no topo, o item ativo com marca verde à
    esquerda e Conta no rodapé;
  - o botão redondo encaixado na borda da barra, na altura da marca, recolhe a barra (82 px,
    só o símbolo e os ícones) e a expande de novo. A largura anima em 240 ms, os nomes somem
    aos poucos e a seta gira. O símbolo e os ícones ficam sempre na mesma coluna, para nada
    pular. Recolhida, o nome do item aparece num balão ao passar o mouse. A escolha fica
    salva no navegador;
  - no celular, **menu hambúrguer**: o botão ☰ fica à esquerda da marca, no cabeçalho, e abre uma
    gaveta escura que desliza da esquerda sobre um véu. Ela mostra os mesmos itens da barra lateral,
    com Conta no rodapé, e fecha pelo X, tocando fora, pelo Esc/Voltar ou ao escolher um destino.
    Não existe barra inferior.
- **Cabeçalho no desktop:** caminho de pão à esquerda e conta à direita.
  - O Início aparece como a peça verde inclinada com a casa, sem a palavra "Início".
  - Os passos anteriores ficam em verde itálico e são clicáveis. A posição atual fica em negrito.
  - Na própria Início aparece o lema "Pequenas escolhas, *novos destinos*".
- **Cabeçalho no celular:** só a faixa escura, com o ☰ do menu, a marca e a conta. **Sem caminho
  de pão e sem faixa com o nome da tela**: o título da página já está logo abaixo.
- **Como publicar o caminho:** cada tela chama `useTrilha([...])` (`src/navigation/trilha.tsx`)
  com os passos depois do Início. Exemplo:
  ```tsx
  useTrilha(pontoId !== null
    ? [{ rotulo: 'Consultar pontos de coleta', abrir: voltarABusca }, { rotulo: nomeDoPonto }]
    : [{ rotulo: 'Consultar pontos de coleta' }]);
  ```
- **Voltar é sempre um passo:** cada passo anterior e cada botão "Voltar…" levam ao nível
  imediatamente anterior, nunca a outro ponto do fluxo. Exemplo: a nova solicitação volta ao
  ponto de onde veio, e o ponto volta à busca.
- **Botões de entrada abrem o começo da área:** "Encontrar um ponto" sempre abre a busca e
  "Consultar solicitações" sempre abre a lista, mesmo que um detalhe tenha ficado aberto. Passe
  os parâmetros vazios no `navigate`.
- **Título fixo:** detalhe, seletor e formulário mudam só a parte de baixo. O título da página
  (`Screen`) continua o mesmo e o caminho de pão mostra onde a pessoa está.
- **Detalhe:** botão "Voltar…" no topo, depois o painel escuro com o nome e os blocos de informação.

## 7. Componentes

Todos em `src/components/ui.tsx`, salvo indicação.

| Componente | Regra |
| --- | --- |
| `Screen` | Toda tela usa. Título curto e subtítulo de uma linha. A ação principal vai em `action` (canto direito). |
| `Card` | Fundo branco, borda neutra e sombra. Para dados, listas e formulários. |
| `Grade` + `colunasGrade(largura)` | **Toda lista de cartões.** Tem 1 coluna até 600 px, 2 até 1280 px e 3 acima. As colunas têm a mesma largura e a última linha não estica. |
| `Button` | `primary` para a ação principal (só uma por bloco), `secondary` para as outras, `ghost` para cancelar ou limpar e `danger` para destruir. Todos têm borda e mudam de cor no hover. |
| `ButtonRow` | **Todo grupo de botões usa.** No celular, os botões da mesma linha têm largura igual e preenchem a linha; se o rótulo mais longo não cabe lado a lado, cada botão ocupa a linha inteira. O rótulo nunca quebra em duas linhas por falta de espaço. Em telas largas, cada botão tem a largura do texto (`end` alinha à direita, nos diálogos). |
| `Badge` | Selo de situação: fundo colorido e texto, **sem bolinha**. O texto sempre diz a situação. |
| `Field` | Sempre com **placeholder de exemplo** (`Ex.: Aracaju`, `nome@exemplo.com`, `00000-000`, `DD/MM/AAAA`). |
| `Segmented` | Até 4 opções curtas lado a lado, como abas (ex.: Entrar / Criar conta, itens por página). Com `fill`, as opções ocupam a largura toda; no celular elas têm 44 px de altura e o resumo da paginação usa `fill`. |
| `Select` | Lista de opções em pílulas, quando são muitas ou longas. No celular, as pílulas da mesma linha têm largura igual. |
| `PaginationSummary` | **No topo da lista**: total de resultados e itens por página. |
| `Pagination` | **No rodapé da lista**: só Anterior e Próxima. Some quando há uma página. Passe as mesmas props para os dois. |
| `OptionsDialog` | "Mais opções" no celular. Tem um X no topo para fechar e continuar na página. |
| `ConfirmDialog` | Confirmar ação irreversível, com motivo quando a regra pedir. |
| `Notice` | Avisos de sucesso, erro e informação dentro da tela. |

### Painéis de números (`IndicadoresScreen`)

- **Período em cima**, valendo para todos os quadros; datas `DD/MM/AAAA` com o fim incluído.
- **Contagens por categoria:** cartões lado a lado no desktop e **lista** (selo à esquerda, número à
  direita) no celular, para o selo nunca quebrar. Zero aparece como zero, em cinza, com um aviso que explica.
- **Quantidades:** sempre com a unidade copiada do item (`5,75 kg`, `8,25 L`, `40 un.`). Unidades diferentes
  nunca se somam e o mesmo material pode aparecer em linhas separadas.
- **Lista paginada:** resumo no topo, tabela (desktop) ou linhas empilhadas (celular) e Anterior/Próxima embaixo.
- **Erros:** período inválido volta para o campo da data, e permissão negada vira aviso. Esses dois **não** oferecem
  "Tentar novamente", porque repetir a mesma consulta não resolve; rede e servidor oferecem.

## 8. Formulários e filtros

- **Desktop:**
  - campos e botões do filtro na **mesma linha**, com os botões alinhados à base dos campos;
  - com muitos campos, use duas linhas, nunca um botão por linha.
- **Celular:**
  - campos empilhados;
  - embaixo, **dois botões lado a lado** ("Buscar" e "Mais opções"), cada um com metade da largura, via `ButtonRow`; em telas muito estreitas eles se empilham;
  - as ações secundárias (escolher material, limpar filtros) vão para a janela "Mais opções".
- **Rótulos:** acima do campo, peso 700. Campo obrigatório leva `*` e a mensagem de erro fica
  logo abaixo do campo.
- **Seletor que abre uma lista** (ex.: material): o campo tem a aparência de um input com seta
  ▾, e a lista abre **abaixo dos filtros**, não em outra página.

## 9. Elementos de personalidade (`src/components/decoracao.tsx`)

| Elemento | Onde usar |
| --- | --- |
| `Ondas` | Fundo de painéis escuros (`deep`): destaque da Início, cabeçalho de detalhe e painel do login. |
| `RecorteCurvo` | Borda de baixo de faixas de destaque, com a cor do fundo da página. |
| `MosaicoMateriais` | Peças inclinadas com as cores dos materiais. Usado no destaque da Início e no login. Não use foto de banco de imagem no lugar dele sem combinar com a equipe. |
| `BotaoSeta` | Chamada principal sobre painel escuro: pílula branca com seta em círculo. Use no máximo um por tela. |
| `LinhasRelevo` | Curvas de nível ao fundo de painéis `sand` (cor `sandLine`). |
| Passos de um processo | Cartões brancos **escalonados e inclinados** (deslocamento de 48 px por passo no desktop; inclinação de ±1 a 2°, pela metade no celular), com ícone em círculo `deep` e a etiqueta "PASSO 01". Ao passar o mouse, o cartão fica reto (`useEndireitar`). Modelo: `ComoParticipar` em `InicioScreen.tsx`. |
| Ícone em quadrado | Ícone de 20 a 22 px em quadrado `primarySoft` de 44 px e raio 12. Usado em cartões de ponto e blocos de informação. |
| Cabeçalho de seção de destaque | Etiqueta em maiúsculas (ex.: "COMO PARTICIPAR") e título de 24 a 36 px com uma palavra em verde itálico. Use só em seções de destaque e não repita o mesmo tratamento em seções vizinhas. |

- **Ícones:** só `lucide-react-native`, de traço simples. Tamanho de 16 a 22 px.
- **Imagens:** não use emoji nem ícones copiados de outros projetos.
- **Favicon:** é o do próprio Coleta (`src/favicon.web.ts`).

## 10. Animações (hover)

As animações aparecem ao passar o mouse, na web. São curtas (160 a 220 ms) e nunca escondem
informação.

| Elemento | Efeito |
| --- | --- |
| `Button` | Muda de cor: o principal escurece e os de contorno ganham fundo verde-claro. |
| `BotaoSeta` | A seta avança alguns pixels e o círculo fica verde (`useAvanco`). |
| Peças e cartões inclinados (casa do caminho de pão, mosaico, passos) | Balançam e ficam retos; ao sair o mouse, voltam inclinados (`useEndireitar`). |

Para um elemento novo, reutilize `transicao` (de `ui.tsx`), `useAvanco` ou `useEndireitar`. Não
crie animações que se repetem sozinhas.

## 11. Não fazer

Estes erros já apareceram e foram corrigidos. Não os repita:

- Cartões com larguras diferentes ou "distribuídos de forma aleatória". Use `Grade`.
- Cada botão numa linha quando cabem lado a lado.
- Botões do mesmo grupo com larguras ou alturas diferentes, ou com o rótulo quebrado em duas
  linhas porque o outro botão ficou com mais espaço. Use `ButtonRow`.
- Alvo de toque menor que 44 px no celular.
- Seletor ou grupo de botões que passa da borda do cartão em telas de 280 a 360 px.
- Página inteira trocando de forma brusca ao clicar. Troque só a parte de baixo.
- Paginação completa embaixo da lista. O resumo vai no topo; embaixo, só Anterior e Próxima.
- Bolinhas decorativas soltas (como as que havia nos selos).
- Botões sem borda que não parecem botões.
- Campos sem placeholder.
- Muito espaço vazio: conteúdo estreito no meio da tela ou cabeçalho em branco.
- Seção inteira em verde-menta com cartões brancos iguais lado a lado ("cara de IA").
- Repetir na mesma página o mesmo recurso visual (ondas, relevo, cabeçalho com etiqueta) em
  seções seguidas. Cada seção precisa de um tratamento próprio.
- Seção de atalhos que só repete o que o menu e o destaque já oferecem.
- Caminho de pão completo no celular, ou uma faixa com o nome da tela repetindo o título que vem logo abaixo.
- Cor como única forma de informar algo.
- Hexadecimal solto na tela, fonte nova ou biblioteca de UI nova por tela.
- Contorno de cartão, campo ou botão claro demais (como `#E5E9EC` ou `accent` sobre branco, 1,2:1 a 1,6:1): em monitor ruim o elemento some. Use `borderStrong` no cartão e `borderControl` no controle.
- Botão secundário sem borda verde forte, ou caixa de ícone sem fundo e borda: viram texto solto.

## Checklist antes do PR

- [ ] Testei em 360 px e em 1366 px (ou mais), sem rolagem horizontal, e conferi também em 320 px e 280 px (celulares pequenos e dobráveis).
- [ ] Usei os tokens de `theme.ts` e os componentes compartilhados; nenhum estilo duplicado.
- [ ] Listas de cartões em `Grade`; paginação com o resumo no topo e a navegação embaixo.
- [ ] Todos os campos têm rótulo, placeholder de exemplo e mensagem de erro no lugar certo.
- [ ] A tela publica o caminho com `useTrilha`, e voltar leva ao passo anterior.
- [ ] O título da página fica parado; só a parte de baixo muda.
- [ ] Botões em `ButtonRow`, com borda; no celular, largura igual na linha, rótulo numa linha só e ações extras em "Mais opções".
- [ ] Contraste ≥ 4,5:1 nos textos novos e ≥ 3:1 nos contornos de campo e botão; a cor não é a única pista.
- [ ] Conferi a tela com o filtro de "monitor ruim" (no Chrome, F12 → Console: `document.documentElement.style.filter='contrast(.62) brightness(1.18) saturate(.85)'`): cartões, botões e ícones continuam visíveis.
- [ ] Nenhuma imagem ou ícone copiado de outro projeto.
- [ ] Capturas da tela em `docs/evidencias` mostrando o padrão.
