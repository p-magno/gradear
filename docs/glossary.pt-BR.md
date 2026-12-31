# Gradear

O Gradear ajuda um estudante universitário a escolher a grade do próximo período: monta todas as grades viáveis com as disciplinas que ainda faltam, dá uma nota a cada uma pelos critérios do próprio estudante e permite comparar e escolher.

Os termos abaixo são os nomes usados no código, nas especificações e nos registros de decisão, por isso ficam em inglês, seguidos do nome na interface.

## Estrutura acadêmica

**Course** (disciplina):
Uma disciplina de um **Curriculum**, identificada pelo código.
_Evitar_: subject, matéria

**Section** (turma):
Uma oferta de uma **Course** em um **Term**, com seus **Professors**, **Meeting times**, sala e vagas.
_Evitar_: class, turma (no código)

**Meeting time** (horário):
Um dia da semana e uma faixa de horário em que uma **Section** se reúne, como escrito no código da universidade (por exemplo `24T23`).
_Evitar_: horário (no código), slot

**Term** (período):
Um semestre letivo, como 2027.1.
_Evitar_: semester, período (no código)

**Curriculum** (fluxograma):
As **Courses** que um curso exige e os pré-requisitos entre elas.
_Evitar_: flowchart, fluxograma (no código)

**Degree** (curso):
Um curso de graduação da universidade, como Engenharia de Software, que tem uma ou mais versões do seu **Curriculum**.

**Curriculum version** (matriz):
Uma versão de um **Curriculum**, escrita como o código do curso e a versão, como 6360/2; a que está em vigor vem primeiro, e o **Transcript** do estudante diz qual ele segue. A que não tem o número do SIGAA é escrita pelo **Term** e pelo tipo, como "2019.2 bacharelado", e nunca é dita em vigor.
_Evitar_: grade, flowchart

**Shift** (turno):
Quando são as aulas de um **Degree**, de dia ou à noite; pertence ao código do curso e só aparece quando um documento da universidade confirma aquele código (na tela: *diurno*, *noturno*).
_Evitar_: period, turno (no código)

**Level** (nível):
O lugar de uma **Course** na versão do **Curriculum**, como ela sugere; optativas não têm.
_Evitar_: term, semester

**Transcript** (histórico):
O registro das **Courses** que um **Student** cursou e nas quais foi aprovado.
_Evitar_: histórico (no código), record

**Pending course** (disciplina pendente):
Uma **Course** do **Curriculum** ainda não aprovada cujos pré-requisitos o **Transcript** cumpre. Em "Meu curso", são as obrigatórias da **Curriculum version** escolhida ainda não aprovadas, por **Level**.

**Equivalent course** (equivalente):
Uma **Course** cuja aprovação conta como outra, na direção que a universidade publica: passar em Y cumpre X, o que não quer dizer que passar em X cumpra Y.
_Evitar_: similar course, substitute

**Alternative** (alternativa):
Uma **Equivalent course**, ou um grupo delas exigidas juntas, que o **Student** aceitou no lugar de uma **Course** desejada; uma **Schedule** tem a disciplina ou a alternativa, nunca as duas.
_Evitar_: option, replacement

**Campus**:
Um local da universidade onde uma **Section** se reúne; o Gama (FCTE) e o Darcy Ribeiro ficam distantes um do outro.

**Professor**:
Quem dá aula em uma **Section**, identificado pelo nome que a universidade publica; apelidos são resolvidos para ele.

**Student** (estudante):
A pessoa que planeja o seu **Term** no Gradear.
_Evitar_: user

## Grades e notas

**Schedule** (grade):
Um conjunto de **Sections**, no máximo uma por **Pending course**, que não quebra nenhuma **Hard constraint**.
_Evitar_: timetable, grade (no código), combination

**Hard constraint** (restrição rígida):
Uma regra cuja violação torna uma **Schedule** impossível: um choque de horário, um **Campus travel conflict**, créditos fora da faixa permitida, um pré-requisito não cumprido, uma **Course** já aprovada ou uma aula em **Blocked hour**.
_Evitar_: filter

**Blocked hour** (horário que não pode):
Um horário da semana que o aluno marca como impossível ("não posso" na tela). As **Sections** com aula nele saem da busca, menos a fixada. A marca fica no aparelho. Um horário a evitar ("evitar" na tela) é um **Criterion**.
_Evitar_: unavailable slot, busy hour

**Campus travel conflict** (conflito de deslocamento):
Dois **Meeting times** consecutivos em **Campuses** diferentes sem tempo suficiente para ir de um ao outro.

**Criterion** (critério):
Uma preferência que aumenta ou diminui a **Score** de uma **Schedule** sem removê-la, como o almoço livre, um dia livre ou menos janelas entre as aulas.
_Evitar_: filter, soft constraint

**Weight** (peso):
Quanto um **Criterion** conta na **Score**.

**Score** (nota):
Um valor de 0 a 100 dado a uma **Schedule**: a soma ponderada dos valores dos seus **Criteria**.

**Score breakdown** (de onde vem a nota):
A parte da **Score** com que cada **Criterion** contribui.

**Guided path** (caminho guiado):
As perguntas que levam um **Student** de toda **Schedule** possível a uma: o que a semana não pode deixar de ter, o que a estraga e qual horário é preferido.

**Condition** (condição):
Um sim ou não sobre uma semana, como um sábado livre, que uma resposta do **Guided path** pede.
_Evitar_: filter

**Funnel** (funil):
Quantas **Schedules** sobram depois de cada resposta do **Guided path**.

**Character sheet** (ficha de personagem):
O modo avançado em que o **Student** distribui pontos em **Criteria** como nos atributos de um personagem de RPG.

## Avaliações

**Review source** (fonte de avaliações):
Uma origem de avaliações de **Professors** e **Courses**: UnDb, AvaliaUnB, a planilha de avaliação dos estudantes, grupos de estudantes (contagens numéricas e **Themes**) ou o questionário anônimo do Gradear.

**Theme** (tema):
Uma frase curta sobre o ensino de um **Professor** ou sobre uma **Course**, reescrita a partir de mensagens de grupos de estudantes sem identificar quem as escreveu.
_Evitar_: comment, quote

**Pass rate** (taxa de aprovação):
A parcela dos estudantes que passaram em uma **Course** ou nas **Sections** de um **Professor**, oficial ou provisória. A oficial de uma **Course** inteira conta em um **Criterion**, o da dificuldade equilibrada; as outras aparecem só como informação.

**Term percentage** (porcentagem por período):
A porcentagem de quem passou ou de quem reprovou em uma **Course** em um **Term**, como a UnB mandou, sem o número de estudantes. Nunca vira média nem **Pass rate**, e não entra no **Score**.
