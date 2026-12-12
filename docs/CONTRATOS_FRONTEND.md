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

## Componentes em `src/components/ui.tsx`

- `Screen`: `title`, `subtitle?`, `action?:ReactNode`, `children`.
- `Card`: `children`, `style?:StyleProp<ViewStyle>`.
- `Button`: `label`, `onPress`, `variant?:primary|secondary|danger|ghost`,
  `disabled?`, `loading?`, `accessibilityLabel?`, `testID?`.
- `Field`: `label`, `required?`, `error?` e propriedades de `TextInput`.
- `Select`: `label`, `value`, `options:{label,value}[]`, `onChange(value)`,
  `required?`, `error?`, `disabled?`.
- `Notice`: `message`, `tone?:error|success|info`, `onRetry?`.
- `EmptyState`: `title`, `description?`, `onRetry?`.
- `Pagination`: `page`, `size`, `totalPages`, `totalElements`, `loading?`,
  `onPageChange(page)`, `onSizeChange(size)`; tamanhos 10, 20, 50, 100.
- `ConfirmDialog`: `visible`, `title`, `message?`, `confirmLabel?`, `destructive?`,
  `loading?`, `onConfirm(reason?)`, `onCancel()`, `reasonRequired?`.

`src/theme.ts` exporta `colors`: `background`, `surface`, `text`, `muted`,
`primary`, `primarySoft`, `border`, `danger`, `dangerSoft`, `success`, `info`.
Usar cores claras e verde escuro, contraste legível, espaços consistentes e
campos com largura flexível. Não incluir dependências de UI por funcionalidade.

## Próximos módulos

Herbert implementa FE-07 a FE-12 e Felipe FE-13 a FE-18, conforme as issues.
Importar os componentes/cliente existentes e acrescentar telas à navegação.
Regras e permissões continuam validadas pelo backend. A FE-04 substitui a
seleção fictícia de ator pelo login, conforme a evolução do contrato da API.
