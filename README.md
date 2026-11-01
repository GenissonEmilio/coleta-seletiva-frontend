# Coleta Seletiva - Frontend

Interface web do projeto acadêmico de Programação Web I. Repositório privado preparado para a Unidade 2; **ainda não há aplicação, dependências ou telas executáveis**.

O backend da primeira unidade será implementado manualmente pela equipe em [coleta-seletiva-backend](https://github.com/GenissonEmilio/coleta-seletiva-backend).

## Planejamento compartilhado

- [Guia de implementação e divisão das três pessoas](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/GUIA_IMPLEMENTACAO.md)
- [Requisitos e critérios de aceite](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/REQUISITOS.md)
- [Contrato proposto da API](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/CONTRATO_API.md)
- [Issues da primeira unidade](https://github.com/GenissonEmilio/coleta-seletiva-backend/issues)

O guia no backend é a fonte central de planejamento, evitando duas cópias divergentes.

## Divisão na Unidade 2

| Integrante | Telas e fluxos |
| --- | --- |
| Genisson Emilio dos Santos - @GenissonEmilio | Administração de materiais e agendamento/recusa/cancelamento |
| Felipe Menezes de Jesus - @felipmz | Moradores, endereços, pontos, materiais aceitos e execução/reagendamento |
| Jośe Herbert Andrade silva - @Jose-Herbert-13 | Consulta pública, solicitação com vários itens, lista/detalhe/histórico e indicadores |

Cada integrante implementa e valida a integração dos seus fluxos. Os três revisam os componentes compartilhados e a demonstração completa.

## Antes de implementar

1. Criar e revisar os protótipos previstos na Etapa 1 do PDF, seguindo a issue PLAN-03 no backend.
2. Confirmar com o professor a stack de frontend. Proposta inicial: HTML, CSS e JavaScript modular; o PDF exige responsividade e comportamentos, sem fixar framework.
3. Fechar contrato, tratamento de erros, paginação e seleção de ator fictício com o backend.
4. Só então definir estrutura, dependências e comandos de execução e registrá-los neste README.

## Critérios da interface

- Funcionar em 360 px e 1366 px sem rolagem horizontal nas telas principais.
- Identificar campos obrigatórios e mostrar erros próximos aos campos.
- Confirmar cancelamentos e tratar carregamento, vazio, sucesso e falha.
- Cobrir consulta de pontos/materiais, cadastros, administração, vínculo de materiais, solicitação com itens, histórico, operador e resumo.
- Exibir as unidades corretas e quantidades efetivas separadas das estimadas.
- Manter regras e validações de negócio no backend; não versionar segredos.
- Selecionar ator para demonstração não constitui autenticação.

As issues de implementação do frontend serão detalhadas na Unidade 2, após revisão dos protótipos e estabilização dos contratos. Este repositório não inclui funcionalidades geradas automaticamente.
