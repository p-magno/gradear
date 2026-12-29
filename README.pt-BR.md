# Gradear

[English](README.md) | **Português (Brasil)**

[![Live](https://img.shields.io/website?url=https%3A%2F%2Fgradear.com.br%2Fapi%2Fhealth&label=gradear.com.br)](https://gradear.com.br) [![CI](https://github.com/p-magno/gradear/actions/workflows/ci.yml/badge.svg)](https://github.com/p-magno/gradear/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=p-magno_gradear&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=p-magno_gradear)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=p-magno_gradear&metric=coverage)](https://sonarcloud.io/summary/new_code?id=p-magno_gradear)

O Gradear monta todas as grades sem choque de horário que um estudante pode cursar no próximo período, dá a cada uma uma
nota de 0 a 100 com o motivo de cada ponto e ajuda a comparar e escolher. Atende a Universidade de Brasília (UnB).

**Documentação:** <https://p-magno.github.io/gradear/pt-BR/> (as especificações, o glossário, as decisões e o histórico
de mudanças).

**Abra:** <https://gradear.com.br>, com a oferta de graduação de 2027.1 de 63 unidades da UnB, nos quatro campi:
3.366 disciplinas e 6.091 turmas, lidas do SIGAA entre 19 e 23/12/2026.

> **v0.1.0** (19/12/2026): a primeira versão inteira funciona para um estudante. Desde então: um caminho guiado de três
> perguntas, um visual novo, os códigos prontos para o SIGAA e um plano B para cada turma. A seguir: cinco colegas vão
> testá-la (v1).

![Gradear no computador: a semana da grade escolhida em uma janela sobre o cerrado, com suas seis disciplinas e sua nota](docs/img/gradear-computador.png)

## O que ele faz

- **Toda grade possível, nada impossível.** Só corta o que não pode acontecer: choque de horário, Gama e Darcy Ribeiro
  sem tempo de deslocamento, créditos fora da faixa, disciplina já aprovada
  ([ADR 0002](docs/adr/0002-only-impossible-constraints-cut-a-schedule.md)).
- **Uma nota de 0 a 100 com o motivo de cada ponto.** Doze critérios (almoço livre, dias livres, janelas, notas de
  professores, horários a evitar…) pesados por uma lista de prioridades que o estudante reordena
  ([ADR 0003](docs/adr/0003-weighted-score-with-gamified-weights.md),
  [ADR 0026](docs/adr/0026-criteria-thresholds-and-tier-weights.md)).
- **Um caminho de três perguntas** leva o estudante de todas as grades a uma, com um funil que mostra quantas sobram
  depois de cada resposta ([ADR 0032](docs/adr/0032-a-guided-path-that-narrows-the-choice.md)).
- **A semana como calendário, como tabela e como disco**, duas ou três grades comparadas lado a lado, favoritas, turmas
  fixadas, e a escolhida exportada para um arquivo de calendário ou uma imagem.
- **Pronto para o SIGAA**: os códigos e as turmas para copiar e, para cada uma, o que pegar se ela lotar.
- **O histórico fica no aparelho.** O PDF do SIGAA é lido no navegador; as disciplinas já aprovadas saem das grades e as
  obrigatórias pendentes podem ser adicionadas de uma vez
  ([ADR 0009](docs/adr/0009-transcript-parsed-in-the-browser.md)).
- **Notas de professores do UnDb, do [AvaliaUnB](https://avaliaunb.com.br) e da planilha do @UnBGeral**, somadas em uma nota e um total só, com o mês da resposta
  mais recente; ao lado do docente só o AvaliaUnB aparece com nome, link e quantas avaliações vieram de lá; só médias de três respostas ou mais, e a falta de dados é neutra, nunca negativa
  ([ADR 0010](docs/adr/0010-review-sources-and-public-display.md),
  [ADR 0047](docs/adr/0047-avaliaunb-with-name-link-and-count.md),
  [ADR 0028](docs/adr/0028-real-offering-public-ratings-after-the-privacy-page.md)).

## Como funciona

| Parte | Onde | Estrutura de dados |
| --- | --- | --- |
| Horários como `35M5 35T1` | `src/adapters/unb/meeting-time.ts` | uma máscara de bits por dia da semana: um choque é um `&` |
| A busca | `src/engine/generate.ts` | backtracking com poda, e um heap binário que guarda as N melhores |
| A nota | `src/criteria`, `src/scoring` | doze funções puras e uma média ponderada |
| Fora da thread da tela | `src/planner` | um Web Worker que a próxima busca cancela |
| Os dados | o repositório privado `gradear-dados` | contrato em JSON Schema, lido no build ([ADR 0016](docs/adr/0016-published-data-in-a-private-repository.md)) |

Com as minhas seis disciplinas de 2027.1, a busca encontra 336 grades em cerca de 30 ms.

## Próximas etapas

Cada marco sai o mais rápido possível:

- **v0.1** — o motor de grades, os critérios e as notas, com as três fontes de avaliações, para mim.
- **v1** — colegas da FCTE, antes da matrícula de 2027.1.
- **v2** — planejamento da graduação, critérios votados por estudantes e a retrospectiva do semestre.

## Desenvolvimento

```sh
npm ci            # instala as dependências
npm run data      # coloca os dados: a amostra inventada, a menos que GRADEAR_DATA_DIR ou GRADEAR_DATA_TOKEN esteja definido
npm run dev       # sobe a aplicação em http://localhost:3000
npm test          # roda os testes de unidade e de propriedade
npm run test:e2e  # roda os testes de ponta a ponta em um navegador real
```

O teste de mutação (StrykerJS) é lento, então não faz parte do `npm test` nem das verificações de pull request.
`npm run test:mutation` muta `src` (exceto as telas e a ligação com o Next.js), grava o relatório em `reports/mutation/`
e falha quando um grupo fica abaixo do piso: 85% em `src/engine` e `src/criteria`, 80% no resto. O workflow `Mutation`
roda toda segunda-feira e sob demanda, e guarda o relatório por 90 dias.

A versão do Node.js está fixada em `.nvmrc`.

## Segurança

Relate vulnerabilidades em particular, como descrito em [SECURITY.md](SECURITY.md).

## Licença

[GNU AGPL-3.0](LICENSE) ([ADR 0007](docs/adr/0007-agpl-3-0-license.md)). Os dados do UnDb e da planilha de avaliações
são usados com permissão dos donos e não fazem parte deste repositório, assim como as notas e os
comentários reescritos das páginas públicas do AvaliaUnB.
Os instrumentos de "Tocar a grade" foram gravados pela Versilian Studios, em domínio público ([CC0 1.0](public/sounds/LICENSE.txt), [cada gravação](public/sounds/CREDITS.md)).

## Saúde da aplicação

O endpoint de saúde, as chaves de funcionalidades e a verificação de produção estão descritos em
[Saúde da aplicação](https://p-magno.github.io/gradear/pt-BR/health/).
