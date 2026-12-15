# Contratos entre os módulos

A base usa TypeScript e React Native com Expo e suporte web. A navegação usa
React Navigation. Telas ficam em `src/screens`, componentes em `src/components`,
serviços por recurso em `src/services`, tipos em `src/types` e sessão em
`src/context`. A organização permanece simples para os três integrantes.

## Interfaces compartilhadas

- `src/types/api.ts`: `Page<T>` usa `number` como índice da página; entrada
  `PageParams` usa `page`/`size`. `Contexto` tem `tipo`, `id`, `nome`, `pontoIds`.
- `src/services/http.ts`: `api.get<T>(path, query?, options?)`,
  `post<T>(path, body?, options?)`, `put<T>`, `patch<T>`, `delete<T>`.
  `options` aceita `signal` e `anonymous`; parâmetros de query podem ser
  string, number, boolean, null ou undefined. A base já inclui `/api/v1`.
- Falhas lançam `ApiError` com `status`, `codigo`, `message`, `errosCampos`.
  `asApiError(error)` converte erro desconhecido; `fieldErrors(error)` retorna
  `Record<string,string>`, preservando caminhos como `itens[0].quantidade`.
- `src/context/SessionContext.tsx`: `useSession()` expõe `contexto`, `token`,
  `sessionKey`, `autenticando`, `entrar(email,senha)`, `cadastrar(request)`,
  `sair()`, `atualizarContexto()`, `enderecoSelecionado`, `selecionarEndereco(value|null)`.
  A identidade vem do login JWT. Trocar sessão desmonta telas e limpa dados.
  Endereço selecionado só pode pertencer ao próprio MORADOR autenticado.

## Indicadores (FE-16)

- `src/services/indicadores.ts`: `indicadoresService.solicitacoes({inicio?, fim?}, signal?)` devolve
  `{situacao, total}[]` (seis linhas, pela data de criação) e
  `indicadoresService.recolhimentos({inicio?, fim?, page?, size?}, signal?)` devolve `Page` de
  `{materialId, nomeMaterial, unidade, quantidadeEfetiva}` (pela data de conclusão).
  `inicio` é inclusivo e `fim` exclusivo, ambos ISO 8601 com offset. Só o administrador acessa.
- `src/components/periodo.ts`: `dataCivil`, `periodoDosCampos(inicio, fim)` (converte e valida as datas
  digitadas) e `descreverPeriodo`. Usado pelo painel e pela lista de solicitações.
- `src/components/indicadores.ts`: `totaisPorSituacao` (sempre as seis situações, na ordem do fluxo),
  `somaDosTotais`, `quantidadeComUnidade` e `nomesUnidades`.

## Componentes em `src/components/ui.tsx`

- `Screen`: `title`, `subtitle?`, `action?:ReactNode`, `children`.
- `Card`: `children`, `style?:StyleProp<ViewStyle>`.
- `Button`: `label`, `onPress`, `variant?:primary|secondary|danger|ghost`,
  `disabled?`, `loading?`, `accessibilityLabel?`, `testID?`.
- `ButtonRow`: `children` (os botões), `end?`, `style?`. Agrupa botões. No celular, divide a
  linha em partes iguais e empilha quando o rótulo mais longo não cabe lado a lado; em telas
  largas, cada botão tem a largura do texto e `end` alinha à direita.
- `Field`: `label`, `required?`, `error?` e propriedades de `TextInput`.
- `Select`: `label`, `value`, `options:{label,value}[]`, `onChange(value)`,
  `required?`, `error?`, `disabled?`.
- `Notice`: `message`, `tone?:error|success|info`, `onRetry?`.
- `EmptyState`: `title`, `description?`, `onRetry?`.
- `PaginationSummary`: `page`, `size`, `totalPages`, `totalElements`, `loading?`,
  `onSizeChange(size)`. Fica no topo da lista: total, página atual e itens por página
  (10, 20, 50, 100).
- `Pagination`: `page`, `totalPages`, `loading?`, `onPageChange(page)`. Fica no rodapé, com
  só Anterior e Próxima, e não aparece com uma página. Aceita as mesmas props do resumo,
  para a tela montar um objeto e repassar aos dois.
- `Grade`: `itens`, `colunas`, `chave(item)`, `render(item)`. Cartões com colunas de largura
  igual; use `colunasGrade(largura)` (1, 2 ou 3 colunas).
- `Segmented`: `label`, `value`, `options:{label,value}[]`, `onChange(value)`, `disabled?`,
  `fill?`. Opções curtas lado a lado, como abas.
- `OptionsDialog`: `visible`, `title`, `options:{label,description?,onPress}[]`, `onClose()`.
  Janela de "Mais opções" com X no topo; escolher uma opção fecha a janela.
- `ConfirmDialog`: `visible`, `title`, `message?`, `confirmLabel?`, `cancelLabel?`, `destructive?`,
  `loading?`, `onConfirm(reason?)`, `onCancel()`, `reasonRequired?`, `error?`
  (falha do envio exibida no próprio diálogo, preservando o motivo).
- `Badge`: `label`, `tone?:info|warning|progress|success|danger|neutral`. Selo em pílula
  com fundo colorido e texto; usado para a situação das solicitações e dos pontos.
- `transicao`: estilo de transição suave (só web) para efeitos de hover.

`src/components/decoracao.tsx`: `Ondas`, `RecorteCurvo`, `MosaicoMateriais`, `BotaoSeta`,
`useAvanco(ativo)` (seta que avança no hover) e `useEndireitar(inclinacao)` (peça inclinada
que fica reta no hover).

`src/navigation/trilha.tsx`: `useTrilha(passos)` publica o caminho de pão da tela
(`{rotulo, abrir?}[]`, sem o Início); o cabeçalho (`src/navigation/Cabecalho.tsx`) mostra
o caminho no desktop e só o nome da tela atual no celular.

`src/theme.ts` exporta `colors`, `radius` (`card`, `control`, `pill`) e `shadow`. As cores,
a tipografia, os espaços, a navegação e as animações estão descritos em
[DESIGN.md](DESIGN.md), que é a regra para qualquer tela nova. Não incluir dependências de
UI por funcionalidade.

## Próximos módulos

Herbert implementa FE-07 a FE-12 e Felipe FE-13 a FE-18, conforme as issues.
Importar os componentes/cliente existentes e acrescentar telas à navegação.
Regras e permissões continuam validadas pelo backend. A FE-04 substitui a
seleção fictícia de ator pelo login, conforme a evolução do contrato da API.
