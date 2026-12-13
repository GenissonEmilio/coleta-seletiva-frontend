# Como contribuir

Siga o [fluxo de contribuição compartilhado](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/CONTRIBUTING.md).

Use commits com autoria própria e PR para `main` revisado por outro integrante. A rodada FE-01 a FE-06 está na branch `genisson`; nas próximas rodadas, combine branches curtas por funcionalidade. Consulte o [guia da equipe](https://github.com/GenissonEmilio/coleta-seletiva-backend/blob/main/docs/GUIA_IMPLEMENTACAO.md) e os [contratos do frontend](docs/CONTRATOS_FRONTEND.md).

Na validação, informe o commit do backend utilizado, confira os fluxos em 360 px e 1366 px e registre evidências de sucesso e erro. Execute `npm run typecheck`, `npm test` e os exports Expo; fluxos com backend real usam `scripts/validar-integracao.py`. Use um worker para testes de navegador e no máximo dois workers para bundling. Neste notebook, use o limitador local de recursos e preserve 3 GiB de RAM para o desktop. Remova somente temporários próprios e preserve dados e evidências finais.
