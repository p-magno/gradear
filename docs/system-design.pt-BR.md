# Desenho do sistema

Como o Gradear funciona hoje, por que aguenta o dia da matrícula, onde quebra primeiro e o que a v2 acrescenta. As decisões já tomadas
apontam para a sua ADR; as que estão em aberto aparecem no final, com quem decide.

## 1. O que o sistema precisa fazer

| Necessidade | Meta |
| --- | --- |
| Toda grade possível, com nota e explicação | Primeiros resultados em menos de 1 s para uma escolha comum (até 8 disciplinas) em um celular intermediário |
| Dia da matrícula | Milhares de estudantes nas mesmas horas, sem o site ficar lento |
| Dados atualizados | As vagas mudam de hora em hora durante a matrícula; a oferta muda toda semana no resto do período (ADR 0002) |
| Privacidade | O histórico nunca sai do aparelho; sem contas na v1 (ADR 0009, ADR 0012) |
| Custo | Só planos gratuitos até o produto se pagar |
| Funciona com conexão ruim | Últimos dados disponíveis sem internet (#29) |

## 2. A arquitetura hoje: site estático, cálculo no aparelho, coleta de dados sem servidor no ar

```mermaid
flowchart LR
  subgraph home["Meu computador"]
    S["Página do SIGAA salva pelo navegador"] --> C["Coletores (Python)"]
    U["API do UnDb"] --> C
    A["Páginas públicas do AvaliaUnB"] --> C
  end
  C -->|"JSON validado, um commit por rodada"| D[("gradear-dados (privado)")]
  D -->|"token somente leitura no build"| B["Build na Vercel"]
  B --> CDN["CDN: páginas, scripts e term.json"]
  CDN --> UI["Navegador: telas"]
  UI <-->|"postMessage"| W["Web Worker: motor e nota"]
  UI <--> L[("localStorage: escolhas, códigos do histórico")]
  CDN -. "cópia em cache" .-> SW["Service worker (sem internet)"]
```

- **Nenhum servidor trabalha por estudante.** A CDN entrega os mesmos arquivos para todo mundo; a busca roda em um Web Worker no aparelho
  do estudante (ADR 0004). O pico da matrícula vira acerto de cache na CDN, que é para o que CDNs são feitas.
- **Os dados são um artefato do build.** Os coletores publicam JSON validado por JSON Schema no `gradear-dados` (ADR 0016); o build o lê com
  um token somente leitura e descarta o que a tela não mostra, como as avaliações enquanto estão desligadas (ADR 0028).
- **O código específico da universidade fica atrás de adaptadores** (ADR 0011): códigos de horário, campi, períodos, formato do histórico,
  arquivo da oferta.

### Números medidos em 19/12/2026

| O quê | Valor |
| --- | --- |
| Oferta da FCTE em 2027.1 | 133 disciplinas, 229 turmas; 87 KB de JSON, 7 KB comprimido |
| Minhas 6 disciplinas | 1.368 grades, 336 com todas as obrigatórias, cerca de 30 ms no navegador |
| Sintético, 8 disciplinas × 6 turmas | 507.561 grades em 2,6 s com os doze critérios |
| UnB inteira (estimativa, não medida) | cerca de 40 vezes a FCTE: por volta de 3–4 MB de JSON, 0,3 MB comprimido |

## 3. Onde quebra primeiro, e a resposta

| Pressão | O que acontece | Resposta |
| --- | --- | --- |
| Muitos estudantes ao mesmo tempo | Nada chega a um servidor além de arquivos estáticos | CDN; sonda de saúde duas vezes por hora (#59) |
| Muitas turmas por disciplina | A busca cresce de forma multiplicativa | Hoje: poda por choque, poda por créditos, heap das k melhores. Próximo passo: **branch and bound** (abaixo) |
| A busca trava a tela | — | Web Worker, cancelado pela busca seguinte (#14) |
| As vagas mudam de hora em hora | Um build é a única forma de dados novos chegarem ao site | **Deploy hook**: um commit no `gradear-dados` dispara um novo build na Vercel (cerca de 1 minuto) |
| O SIGAA recusa busca automatizada | A atualização depende de alguém salvar a página | Página salva lida pelo coletor (ADR 0008 do gradear-dados); ver a decisão em aberto 4 |
| Dado errado | Um horário errado mostraria uma grade com um choque escondido | Schema no CI, códigos desconhecidos recusados, toda turma rejeitada listada, cargas horárias conferidas |
| Conexão fraca | — | Service worker com os últimos dados e a data em que foram coletados (#29) |
| Opiniões sobre pessoas | Risco jurídico e de reputação | Avaliações atrás de uma chave (ADR 0028), formulário público de correção (ADR 0029), contagens sempre visíveis |

**Branch and bound.** A nota é uma média ponderada de valores entre 0 e 1. Para uma grade parcial, cada critério pode informar o melhor valor
que ainda conseguiria alcançar (por exemplo, "sem aula no sábado" continua 1 só enquanto nenhuma turma de sábado for escolhida). A média
ponderada desses valores otimistas é um limite superior; quando ele fica abaixo da k-ésima melhor nota já guardada, o ramo inteiro é pulado.
Isso não muda resultado nenhum, só o tempo: o teste de propriedade por força bruta que hoje protege o gerador protege isso também.

## 4. O dia da matrícula, passo a passo

1. Na semana anterior, o coletor roda todo dia; cada rodada faz um commit, e o deploy hook reconstrói o site.
2. O estudante abre o site: HTML e scripts vêm da CDN, o `term.json` uma vez (7 KB para a FCTE), e o service worker guarda uma cópia.
3. O estudante escolhe as disciplinas; o Web Worker busca e dá as notas no celular. O servidor não vê nada.
4. As vagas acabam: na rematrícula, a rodada seguinte do coletor atualiza `seats`, as turmas lotadas saem da busca (ADR 0038), e a página mostra
   quando os dados foram coletados, para ninguém confiar em um número velho.
5. Se o site cair, a verificação de disponibilidade falha no GitHub Actions; se o SIGAA mudar a página, a etapa de leitura do coletor falha e
   o alerta de saúde dele dispara, e o site continua com os últimos dados bons.

## 5. O que a v2 acrescenta

| Funcionalidade | Por que precisa de mais que um site estático | Formato |
| --- | --- | --- |
| Planejador de graduação (#35) | Planejar período a período o fluxograma inteiro é uma busca maior (a ADR 0004 já a coloca em um servidor) | Uma função que recebe disciplinas pendentes e restrições e devolve um plano; um solver de restrições atrás de uma porta |
| Contas (#36) | Manter pesos e planos entre aparelhos | Um provedor de identidade; o histórico continua no aparelho |
| Critérios e votos dos estudantes (#37) | Estado compartilhado, escrito por muita gente | Um banco de dados com um voto por conta, limites de uso e moderação |
| Universidade inteira (#39) | 40 vezes mais dados | Um arquivo por unidade acadêmica e um índice pequeno; a tela carrega só as unidades em uso |
| Outras universidades (#41) | — | Um conjunto de adaptadores por universidade (ADR 0011) |

## 6. O fluxo dentro do site

Cada parada responde a uma pergunta só, e o passado nunca aparece na mesma tela que o plano (ADR 0043).

```mermaid
flowchart LR
  A["1. Já cursei<br/>PDF, à mão ou pular"] --> B["2. Quero pegar<br/>o que falta, por semestre, ou a busca"]
  B --> C["3. Achar a grade<br/>duas perguntas e o baralho"]
  C --> D["4. Levar ao SIGAA<br/>códigos, calendário, disco"]
  D -. "saiu o resultado" .-> C
  D -. "convite opcional" .-> E["Conversa com o calendário"]
  C <-. "a qualquer momento" .-> F["Pesos, campus, equivalências, comparar"]
```

**De quem é cada dado.** Uma informação tem um dono só; as telas leem dele e nunca guardam cópia.

| Dado | Onde vive | Sai do aparelho? | Quem muda |
| --- | --- | --- | --- |
| Já cursadas, matriz e docentes que teve | `localStorage`, `gradear.transcript` | Nunca | Parada 1 |
| Lista, pesos, campus, turmas fixadas, tela | Endereço, depois do `#` | Só se a pessoa compartilhar o link | Paradas 2 a 4 |
| Horários marcados com "Não posso" | `localStorage`, `gradear.blocked` | Nunca, nem no link | Paradas 3 e 4 e "Semana" |
| Respostas e posição no baralho | `sessionStorage`, por oferta | Nunca | Parada 3 |
| Semanas guardadas | `localStorage`, por período | Nunca | Paradas 3 e 4 |
| Turmas como foram vistas por último | `localStorage`, `gradear.seen`, por período | Nunca | Cada visita; o que não foi lido espera o aluno |
| O que já foi perguntado | `localStorage`, `gradear.questionnaire` | Nunca | A conversa e `/avaliar` |
| Resposta sobre um docente | Caixa de entrada privada | Só no último botão, "Enviar" | A conversa, vinda do convite ou de `/avaliar` |

**Regras que evitam estado impossível**

- As grades são sempre calculadas a partir do que está acima; nenhuma tela guarda uma grade pronta. Mudou a lista ou o campus, a busca refaz.
- O caminho sabe em qual oferta foi andado: se as turmas mudam, ele recomeça e avisa.
- Uma disciplina sem turma tem um motivo só: atividade com orientador, outro campus, sem turma neste período, ou não sabemos. A tela diz qual.
- O convite espera três coisas: uma semana na tela, alguém para avaliar e nenhuma apresentação aberta. Ele nunca bloqueia a tela.
- A apresentação empresta disciplinas de exemplo e devolve no fim; o que a pessoa escolheu no caminho fica.

**De onde vem um comentário.** As fontes somam num resumo por docente e disciplina (`src/app/ratings/summary.ts`), que o baralho, a semana, a
comparação e o resultado leem igual. Entrar uma fonte nova não muda nenhuma tela: muda o arquivo de dados e a página "De onde vêm as opiniões".

## 7. Decisões

**Delegadas (baratas de desfazer), a fazer quando for preciso:** o deploy hook do `gradear-dados` para a Vercel; branch and bound no
gerador; um arquivo de dados por unidade acadêmica quando a universidade inteira chegar.

**Minhas (caras de desfazer), uma de cada vez, cada uma com alternativas e uma recomendação quando for a vez dela:**

1. Stack de servidor e hospedagem do planejador de graduação (D201, #33).
2. Provedor de identidade para as contas (D202, #34).
3. Banco de dados dos critérios e votos dos estudantes.
4. Como os dados do SIGAA são atualizados durante a matrícula: a página salva à mão, uma execução agendada de um navegador de verdade no meu
   computador, ou outra fonte.
