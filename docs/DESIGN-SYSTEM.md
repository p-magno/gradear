# Design system

> Official source for Gradear's screens (ADR 0027). Written in Portuguese, like the interface (ADR 0014).
> The tokens live in `src/app/globals.css`; when the two disagree, the code is right and this page is fixed.
> Since ADR 0033 the look is the one of prototype V13 (a white window over the cerrado, an ipê-pink rail). Section 0 holds it; sections 2.1 and 2.2 are the older paper palette and no longer describe the screens.

## 0. A janela V13 (vale no lugar das cores do papel)

A tela é uma **janela** sobre a paisagem do cerrado (`public/scenery`, arquivos de 800×500 ampliados com `image-rendering: pixelated`; `-phone` até 760 px). A paisagem acompanha o relógio: dia, **tarde das 16h às 18h59** e noite quando o tema está escuro. `data-scene` (`day`, `dusk`, `night`) e `data-theme` (`light`, `dark`; ausente = claro, o padrão) ficam no `html`, postos por um script antes da primeira pintura (`src/app/theme.ts`) e refeitos a cada minuto. A escolha fica em `localStorage` (`gradear-theme`).

A letra é a **IBM Plex Sans** (interface e imagem exportada) e a marca é o calendário com broto (`public/brand/calendar.png`), escolhas de 20/12/2026. A cor da identidade é o **ipê-rosa** (matiz 332), escolhida entre seis no mesmo dia; o verde ficou só para o que é bom na nota (`--good`).

### 0.1 Tokens (nomes em `src/app/globals.css`)

| Papel | Variável | Claro | Escuro |
|---|---|---|---|
| Janela e diálogos | `--surface` | #ffffff | #281b21 |
| Painel e horários vazios | `--surface-2` | #f9f6f7 | #312128 |
| Fundo de alternadores | `--tint` | #f4ecef | #402b35 |
| Divisória | `--line` | #e6dbe0 | #58414c |
| Texto principal | `--ink` | #301823 | #f9f4e6 |
| Texto secundário | `--ink-muted` | #634f59 | #d1c2c9 |
| Texto de ação e anel | `--accent` | #ab2b69 | #ffb0d2 |
| Fundo de seleção | `--accent-soft` | #fae5ef | #52283c |
| Botão primário | `--on-accent` sobre `--accent` | #ffffff sobre #ab2b69 | #431029 sobre #ffb0d2 |
| Trilho | `--rail` | #431029 | #1d1117 |
| Aba ativa | `--lime` | #ffbcd8 | #ffbcd8 |
| Alternativa B | 7,47 | 7,01 |
| Aulas em comum | 8,38 | 9,07 |

Cores das disciplinas, na ordem das escolhidas: `--cat-1` a `--cat-7` (claro #3271ce, #8551c6, #bb6226, #0a8977, #3c8a35, #97790c, #4b6b8f). O bloco de aula usa 15% da cor sobre a janela, texto `--ink` e borda cheia (à esquerda no computador, em cima no celular). O nome da disciplina identifica o bloco; a cor nunca é a única pista.

### 0.2 Contraste medido (WCAG, razão de luminância relativa)

| Texto sobre fundo | Claro | Escuro |
|---|---:|---:|
| Principal sobre janela | 16,40 | 15,06 |
| Secundário sobre janela | 7,52 | 9,67 |
| Secundário sobre painel | 7,00 | 8,90 |
| Secundário sobre alternador | 6,48 | 7,60 |
| Destaque sobre janela | 6,40 | 9,77 |
| Destaque sobre seleção | 5,34 | 7,17 |
| Texto do botão primário | 6,40 | 9,22 |
| Texto sobre o trilho | 15,62 | 16,69 |
| Texto da aba ativa | 9,99 | 9,99 |
| Alternativa B | 7,47 | 7,01 |
| Aulas em comum | 8,38 | 9,07 |
| Âmbar (preferência) | 6,69 | 8,54 |
| Texto principal sobre o pior bloco de disciplina | 13,38 | 10,58 |

Calculado como no protótipo: `c / 12,92` até 0,04045 e `((c + 0,055) / 1,055) ** 2,4` acima; `L = 0,2126 R + 0,7152 G + 0,0722 B`. As fotos ficam atrás da janela, em áreas sem texto.

### 0.3 Componentes da casca

| Componente | Computador | Celular (390×844) |
|---|---|---|
| Janela `.window` | até 1256×836, 93vw × 90dvh, raio 25, sombra `--shadow-window`; só o conteúdo rola | largura total, margens de 8, raio 19; o conteúdo fica a 14 px das bordas (`--pad`) |
| Trilho `nav[aria-label=Principal]` | 72 de largura, botões de 52, marca de 44; Matérias, Grades, Semana, Comparar, Pesos (e Guia com o caminho ligado) | barra de 62 embaixo, mesmas ações; tema e marca saem do trilho |
| Painel esquerdo `aside[aria-label=Menu]` | 232 (204 até 1160 px): minha matrícula, grade aberta com as turmas, atalhos, cartão da paisagem e rodapé | vira o diálogo "Menu" |
| Cabeçalho | 64: caminho e botão da nota | 55: menu, marca, nota e tema |
| Anel da nota `ScoreRing` | 38 no cabeçalho, 48 na lista | 34 e 41 |
| Diálogo "De onde vem a nota" | 530 de largura, décimos e pontos por critério, "Ajustar prioridades" | 94vw |
| Miniatura `MiniWeek` | 6 dias × 5 faixas de duas horas (mais uma à noite, se houver aula) | igual |

Breakpoints: 1160 px (painel mais estreito), 1000 px (o painel vira menu), 760 px (trilho embaixo). Atalhos: 1 a 5 abrem Matérias, Grades, Semana, Comparar e Pesos; ↑ e ↓ percorrem as grades na Semana. Ficam quietos em campos, seletores e diálogos. Toque de 44 px, foco de 3 px, `prefers-reduced-motion` desliga animações.

### 0.4 A caixa de conversa e as opiniões (ADRs 0043, 0044 e 0045)

| Peça | Regra |
|---|---|
| **Caixa do calendário (`.talk`)** | No pé da tela, até 760 px, nunca modal. Moldura de 4 px em `--rail` no claro e ipê claro no escuro, cantos cortados em degraus de 4 px. Retrato do calendário sobre a paisagem, nome na placa. |
| **Letra de pixel (`--font-pixel`)** | Só na fala e nas respostas do calendário, 25 a 27 px na fala e 22 px nas respostas. Nunca em dado, código, horário ou texto longo: ali é IBM Plex Sans. |
| **Fala** | Uma frase por vez, escrita letra a letra (22 ms), inteira de uma vez no leitor de tela e com movimento reduzido. |
| **Passos (`Stepper`)** | Quatro paradas com número; a feita mostra ✓. No celular só a atual mostra o nome. |
| **O que dizem do docente** | Nome, "didática X de 5", até duas frases entre aspas, e uma linha pequena com hábitos e total. Faixa de 4 px na cor da disciplina. Sem nome de fonte. |
| **O que a disciplina abre** | "Abre N disciplinas" sob o código, em `--accent`, 12 px, com seta; o toque mostra "Abre já" e "Vem depois" em `--ink-muted`. Quem não abre nada não mostra nada. Sem turma, o número vai ao lado do nome: "(abre 7)". |
| **Sem turma, com equivalente (ADR 0062)** | Linha própria no semestre: nome, "sem turma em 2027.1", "Conta como ela" com a data da lista, e a equivalente recuada com borda de 4 px em `--line` e o botão "Aceitar". Resumo do semestre: "· N com equivalente". |
| **Sem turma, sem equivalente (ADR 0062)** | Linha com o dia da lista e os nomes. Um aviso só por tela, em `--mid-soft`, com os links para conferir no SIGAA. Nunca um aviso por linha. |
| **O que mudou nas turmas (ADR 0063)** | Um cartão só, no alto de qualquer tela, até o toque em "Entendi" ou "Refazer as grades". Primeiro "Mudou na sua grade", em `--mid-soft`; depois "Abriu turma", em `--accent-soft`. Na primeira visita em que mostra uma turma nova, sem nada em "Mudou na sua grade", o título é "ABRIU TURMA!". Até 3 turmas por disciplina e 4 disciplinas; o resto atrás de "Mais N". Embaixo, o dia da lista e o link do SIGAA. Nunca aparece na primeira visita. |
| **Frases que comemoram (ADRs 0043, 0063 e 0038)** | "ACHOOU!", "ABRIU TURMA!" e "PEGOU TUDO!": só na hora em que acontece, no tamanho e na cor do título do lugar, com a entrada `arrive` de 200 ms, parada para quem pede menos movimento. As maiúsculas ficam em `aria-hidden`; o leitor de tela recebe a frase normal ("Achou!"). Nunca ao lado de uma notícia ruim. |
| **Cópia e espera (ADR 0043)** | "Copiado! Agora é no SIGAA." depois de cada cópia que deu certo, com a mesma entrada. "Embaralhando as grades…" enquanto conta as grades, sem movimento; repetida em várias opções, o leitor de tela ouve a espera uma vez só. |
| **Etiquetas desde dezembro (ADR 0064)** | Pílula discreta ao lado da turma (`abriu depois de DD/MM` ou `já existia e agora entra nas grades depois de DD/MM` em `--accent-soft`/`--accent` sobre `--surface`, e em `--other-soft`/`--other` nas listas de disciplinas para se destacar da linha escolhida em `--accent-soft`; `horário mudou depois de DD/MM` com `era …` em `--mid-soft`/`--mid`) nos detalhes da turma, nos códigos do SIGAA e nas listas de disciplinas, usando sempre o dia da unidade na referência. Rodapé de uma linha com `offering.collectedAt` e o link do SIGAA. Turma salva ou fixada no link que saiu aparece como aviso discreto dentro do painel, sem segundo cartão no topo. |
| **Braço do disco (ADR 0068)** | É a única agulha. Medidas em fração da largura do disco (`geometry.ts`), ponta em `--accent`. Para em -15° ao lado do disco e entra 4,98° por dia. A partir de 768 px é botão, com 48 px de largura de toque; abaixo disso só acompanha a música. Com movimento reduzido, muda de lugar sem animar. |
| **Seta de giz (`ChalkArrow`, ADR 0068)** | Frase e seta desenhadas em `--accent`, sem carregar fonte. Aponta para o que o aluno ainda não usou e some de vez no primeiro uso. Nunca duas ao mesmo tempo, nunca durante a apresentação. É enfeite: o que ela aponta diz sozinho o que faz. |
| **Marca no horário (ADR 0069)** | Todo horário é botão, livre ou com aula, com 44 px de toque no celular. A palavra vai escrita no quadrado: "evitar" em `--mid` sobre `--mid-soft`, "não posso" em `--bad` sobre `--bad-soft`. Sobre uma aula vira uma faixa cheia no pé do bloco, com as cores trocadas. Uma marca só por horário. |
| **Barra do horário (ADR 0069)** | Abre logo abaixo do calendário, com dia, hora e a aula que está ali. Botões "Evitar", "Não posso" e, com marca, "Limpar". Recebe o foco ao abrir e o devolve ao horário ao fechar. Embaixo, quantas turmas o "Não posso" tirou, e cada horário marcado com o botão de liberar. |
| **Semana de marcar (ADR 0069)** | Aberta do Começo e do baralho, no lugar da tela. Semana vazia, de segunda a sábado, com a noite sempre à vista. O toque põe e tira só o "Não posso"; "evitar" aparece escrito. No pé, sempre na tela, "Pronto · N grades" e "Limpar". |
| **Linha "Você não pode" (ADR 0069)** | Abaixo de "Começar" e da carta do baralho, borda tracejada em `--line-strong`. Sem marca, a pergunta e "Marque…" em `--accent`; com marca, os horários e "Mudar". Recebe o foco quando a semana fecha. |
| **Aviso de horário (ADR 0069)** | Turma fixada, semana guardada e grade aberta com aula em "Não posso" não somem: aviso em `--bad-soft`, com borda `--bad`, o horário e um botão para sair (soltar a turma, ver outra grade ou liberar). |
| **Sem histórico** | "2 sem histórico" no fim da linha que conta as avaliações, em `--ink-muted`, só quando há alguma. Nunca em um comentário. |
| **Página aberta (`/avaliar`)** | Coluna de leitura, como Privacidade. Busca da disciplina, depois docente e período em campos de 48 px, depois a caixa do calendário. O título de cada passo recebe o foco. |
| **Sem avaliação** | Uma linha só para todos, em `--ink-muted`. Nunca vermelho, nunca selo de alerta: é neutro na nota. |

### 0.5 Nomes curtos

`shortName` e `shortNames` (`src/text/short-name.ts`) dão nomes de até uns 16 caracteres ("Estruturas de Dados 1" → "Estruturas 1"; "Teoria de Eletrônica Digital 1" → "Eletr. Digital 1 (T)") e nunca repetem entre as escolhidas. Espera e dias livres da lista vêm de `src/text/week-summary.ts`.

## 1. Direção visual e princípios

O Gradear ajuda estudantes da UnB (FCTE / Gama e Darcy Ribeiro) a montar a grade do próximo período sem esconder opções viáveis. A linguagem visual une o melhor dos quatro protótipos originais:

- **Base clara de papel quente (G1 + G3):** fundo off-white quente (`#f6f5f1`) com cartões brancos nítidos e bordas suaves, confortável para sessões longas de decisão sem parecer planilha fria nem dashboard genérico.
- **Precisão tabular e grade semanal limpa (G2):** números alinhados (`tabular-nums`), códigos SIGAA (`FGA0157`, `24T23`) em monoespaçada e blocos de aula proporcionais ao tempo.
- **Transparência sobre a conta e a incerteza (G3):** toda nota (0–100 da grade ou 0–10 do professor) explica de onde veio; incerteza aparece como faixa visual e borda tracejada; comentários crus nunca aparecem, só temas agregados.
- **Modo escuro nativo opcional (G4):** paleta escura de alto contraste derivada do G4 para quem monta a grade de madrugada, sem perder hierarquia nem leitura das cores de disciplina.

### Regras de produto refletidas na interface
1. **Impossível ≠ penalidade (ADR 0002):** só o que viola restrição rígida (choque de horário, viagem Gama ↔ Darcy sem tempo, créditos fora da faixa, pré-requisito não cumprido, disciplina já cursada, horário que a pessoa marcou com "Não posso", ADR 0069) aparece como bloqueio/erro. Preferências (almoço livre, dia livre, sem sábado, buracos, nota do professor, dificuldade) só alteram a nota de 0 a 100 — e marcar um horário com *"Evitar"* usa estilo de penalidade (hachura/tracejado âmbar), nunca vermelho de erro.
2. **Nota sempre explicada (ADR 0003 / 0005):** toda nota de 0 a 100 vem acompanhada da contribuição por critério (barras individuais ou barra segmentada expansível), com soma exata de 100% nas participações.
3. **Cor nunca é a única pista:** todo estado, faixa de nota, disciplina no calendário e diferença na comparação combina cor com texto, símbolo, padrão de borda ou posição.
4. **Vocabulário da UI em pt-BR (ADR 0014 + GLOSSARY.md):** usar *disciplina* (não "matéria"), *turma*, *horário*, *período*, *fluxograma*, *histórico*, *grade*, *critério*, *peso*, *nota*, *perfil*, *duelo*, *ficha de personagem*, *tema*.

---

## 2. Cores e tokens semânticos

Todos os pares de texto/fundo abaixo cumprem **WCAG AA** (`>= 4.5:1` para texto normal, `>= 3:1` para texto grande e elementos gráficos).

> **Ajuste em relação a G1–G3:** em `base.css`, `--faint: #8b8e96` tinha contraste ~3.3:1 sobre `#ffffff`, e `--medio: #a96b00` ficava no limite. Os tokens abaixo preservam o tom visual e garantem contraste >= 4.5:1.

### 2.1 Tema claro (padrão)

```css
:root {
  /* Superfícies */
  --bg: #f6f5f1;              /* fundo da página (papel quente, G1) */
  --surface: #ffffff;         /* cartões, painéis, grade semanal */
  --surface-2: #f0eee8;       /* cabeçalhos de tabela, trilhos de barra, pills neutras */
  --surface-warm: #f7f3ec;    /* destaque editorial / bloco de explicação (G3) */
  --border: #dfdcd2;          /* divisórias e bordas padrão */
  --border-strong: #c8c3b6;   /* hover de borda e controles interativos */

  /* Texto */
  --tx: #1d1f24;              /* principal (contraste ~16:1 em #fff) */
  --tx-muted: #525660;        /* secundário (contraste ~7.3:1 em #fff) */
  --tx-faint: #666a73;        /* metadados e rótulos auxiliares (contraste ~5.3:1 em #fff) */

  /* Acento principal (interação, seleção, foco) */
  --accent: #1f6feb;          /* ações primárias, selecionado (contraste ~4.6:1 em #fff) */
  --accent-hover: #1759c4;    /* hover do botão primário */
  --accent-soft: rgba(31, 111, 235, 0.10);
  --accent-border: rgba(31, 111, 235, 0.35);
  --focus-ring: #1f6feb;

  /* Semântica de nota e status */
  --good: #167947;            /* nota alta (>= 75/100 ou >= 7,5/10), contraste ~5.4:1 */
  --good-soft: #e8f5ee;
  --mid: #925800;             /* nota média (50–74/100) e penalidade suave, contraste ~5.7:1 */
  --mid-soft: #fdf3e1;
  --bad: #b42318;             /* nota baixa (< 50/100) e restrição impossível, contraste ~6.1:1 */
  --bad-soft: #fdeceb;

  /* Paleta categórica para critérios (breakdown) e disciplinas na semana */
  /* Todas com contraste >= 4.5:1 com texto branco (#fff) */
  --cat-1: #2563a6;           /* azul cobalto */
  --cat-2: #1f7a4c;           /* verde pinho */
  --cat-3: #8f5614;           /* ocre escuro */
  --cat-4: #9b2c2c;           /* vinho */
  --cat-5: #6441b5;           /* roxo */
  --cat-6: #1e6e70;           /* petróleo */
  --cat-7: #a13d63;           /* ameixa */
}
```

### 2.2 Tema escuro (derivado do G4)

Ativado via `[data-theme="dark"]` ou `@media (prefers-color-scheme: dark)` quando o protótipo oferecer alternância.

```css
[data-theme="dark"] {
  --bg: #0e1117;
  --surface: #141922;
  --surface-2: #1b2230;
  --surface-warm: #171d28;
  --border: #273042;
  --border-strong: #3a4760;

  --tx: #e6e9ef;
  --tx-muted: #a3aab8;
  --tx-faint: #848d9f;

  --accent: #7cc4ff;
  --accent-hover: #9bd3ff;
  --accent-soft: rgba(124, 196, 255, 0.14);
  --accent-border: rgba(124, 196, 255, 0.42);
  --focus-ring: #7cc4ff;

  --good: #7fd1a8;
  --good-soft: rgba(127, 209, 168, 0.14);
  --mid: #e7c66b;
  --mid-soft: rgba(231, 198, 107, 0.14);
  --bad: #f08d8d;
  --bad-soft: rgba(240, 141, 141, 0.14);

  /* No tema escuro, blocos de disciplina usam fundo translúcido (16%) + borda esquerda 3px + texto claro */
  --cat-1: #7cc4ff;
  --cat-2: #7fd1a8;
  --cat-3: #e7c66b;
  --cat-4: #f08d8d;
  --cat-5: #c9a7ff;
  --cat-6: #7fd4d8;
  --cat-7: #f2a7c8;
}
```

### 2.3 Regras de uso de cor
- **Faixas da nota da grade (0–100):** `75–100` → `--good` (`▲` ou selo "Forte"); `50–74` → `--mid` (`●` ou selo "Equilibrada"); `0–49` → `--bad` (`▼` ou selo "Apertada").
- **Preferência vs. impossibilidade:** horário marcado com *"Evitar"* usa `--mid-soft` com borda tracejada `--mid` e a palavra escrita; horário marcado com *"Não posso"* usa `--bad-soft`, borda `--bad` e a palavra escrita; choque de horário ou conflito de deslocamento Gama ↔ Darcy usa `--bad-soft`, borda sólida `--bad` e rótulo explícito (*"Choque"* / *"Sem tempo Gama ↔ Darcy"*).

---

## 3. Tipografia

Sem CDN obrigatória nos protótipos: pilhas nativas que funcionam offline com duplo clique e casam com `Inter` + `JetBrains Mono` quando instalados.

```css
:root {
  --font-sans: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}
```

> **Nota sobre serifada (G3):** `Georgia` fica restrita a experimentos editoriais de ficha de professor; nas telas operacionais (lista de grades, calendário, comparação, pesos), usar exclusivamente `--font-sans` + `--font-mono`.

| Papel | Tamanho | Peso | Altura de linha | Fonte / Recurso | Uso |
|---|---|---|---|---|---|
| `score-hero` | `32px` (mobile `28px`) | `800` | `1.0` | `--font-sans`, `tabular-nums` | Nota principal da grade (`87`) |
| `h1` | `24px` (mobile `21px`) | `700` | `1.2` | `--font-sans`, `-0.02em` | Título da tela |
| `h2` | `18px` | `700` | `1.25` | `--font-sans`, `-0.01em` | Título de seção / disciplina |
| `card-title` | `16px` | `600` | `1.3` | `--font-sans` | Nome da grade, professor, painel |
| `body` | `15px` | `400` | `1.45` | `--font-sans` | Texto corrido, descrições |
| `body-sm` | `13.5px` | `400–500` | `1.4` | `--font-sans` | Metadados de turma, critérios, chips |
| `caption` | `12px` | `500` | `1.35` | `--font-sans` | Selos, contagens, legendas |
| `code` | `12.5px` | `500` | `1.3` | `--font-mono`, `tabular-nums` | Códigos (`FGA0157`, `24T23`), horas (`08:00`) |

**Regra obrigatória:** todo valor numérico comparável (notas, pesos, créditos, percentuais, horários) usa `font-variant-numeric: tabular-nums`.

---

## 4. Espaçamentos, layout e raios

### 4.1 Escala de espaçamento (base 4 px)

```css
:root {
  --sp-1: 4px;    /* micro: ícone-texto, barra-rótulo */
  --sp-2: 8px;    /* compacto: chips, itens de lista internos */
  --sp-3: 12px;   /* padrão interno de controles e linhas */
  --sp-4: 16px;   /* padding de cartões e gap entre cartões */
  --sp-5: 20px;   /* separação de blocos relacionados */
  --sp-6: 24px;   /* margem entre seções */
  --sp-8: 32px;   /* respiro principal no desktop */
}
```

### 4.2 Grid e breakpoints
- **Container principal:** `max-width: 1120px`, centralizado, padding horizontal `16px` no celular e `24px` no desktop.
- **Breakpoints padrão dos protótipos:**
  - **Mobile:** `390px` (coluna única, ações de toque `>= 44px`, calendário alterna fácil para tabela equivalente).
  - **Tablet / médio:** `768px` (controles e lista começam a dividir 2 colunas quando fizer sentido).
  - **Desktop:** `1280px` (sidebar ou painel de pesos/comparação lado a lado com a lista/calendário).

### 4.3 Raios de borda e elevação

```css
:root {
  --radius-sm: 6px;     /* blocos de aula na semana, tags internas */
  --radius-md: 10px;    /* botões, inputs, seletores de opção */
  --radius-lg: 14px;    /* cartões principais, calendário semanal */
  --radius-pill: 999px; /* chips, selos de confiança, barras de progresso */

  --shadow-none: none;
  --shadow-sm: 0 1px 2px rgba(20, 22, 28, 0.06);
  --shadow-md: 0 6px 20px rgba(20, 22, 28, 0.10);
}
```

**Regra de elevação:** superfícies em repouso preferem **borda `1px solid var(--border)`** em vez de sombra pesada. Sombras ficam para elementos flutuantes (barra fixa de comparação, popovers, drawers).

---

## 5. Motion e transições

Inspirado no comportamento do componente `44847` (*Breakdown Stat Card*, 21st.dev) e nas regras do projeto:

- **Nunca animar a partir de `scale(0)`.** Entradas usam `opacity` + `translateY(6px–10px)` ou crescimento horizontal (`width` / `scaleX` a partir de `0` só em barras de progresso, nunca em cartões/modais).
- **Curva padrão (`ease-out`):** `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`.
- **Durações:**
  - Micro-interações (hover, borda, foco, toggle): `140ms var(--ease-out)`.
  - Abertura de detalhes / breakdown / barra de critério: `260ms var(--ease-out)`.
  - Reordenação suave ou troca de grade: `320ms var(--ease-out)`.
- **Movimento reduzido obrigatório:**
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  ```

---

## 6. Acessibilidade (checklist obrigatório em toda tela)

1. **Alvo de toque mínimo:** botões, chips, checkboxes clicáveis, abas e linhas interativas têm área clicável mínima de **`44×44px`** em telas menores que `768px` (no desktop, mínimo `36px` de altura).
2. **Foco visível no teclado:** nunca remover outline sem substituto. Padrão:
   ```css
   :focus-visible {
     outline: 2px solid var(--focus-ring);
     outline-offset: 2px;
   }
   ```
3. **Semântica ARIA:** toggles usam `aria-pressed`, painéis expansíveis usam `aria-expanded` + `aria-controls`, atualizações ao vivo de nota/contagem usam `aria-live="polite"`.
4. **Cor + segunda pista:** toda barra ou selo colorido carrega número, ícone ou texto legível; o calendário semanal sempre oferece uma **tabela equivalente** (ADR 0005) acessível para leitores de tela e telas estreitas.

---

## 7. Catálogo de componentes do Gradear

| Componente | Origem / Referência | Estrutura e comportamento |
|---|---|---|
| **Topo (`sg-header`)** | G1–G4 | Marca `Gradear` + período (`2027.1`) + selo discreto de dados de exemplo quando protótipo + navegação principal (Lista, Semana, Comparar, Pesos). |
| **Cartão de grade (`schedule-card`)** | G1 + 21st `44847` | Exibe posição (`#1`), nota `0–100` (`score-hero` + faixa textual), resumo rápido (dias no campus, janelas, créditos, campus), ações (*Favoritar*, *Comparar*, *Abrir semana*) e o **Score breakdown**. |
| **Explicação da nota (`score-breakdown`)** | G2/G3 + 21st `44847` | Dois modos compatíveis: **(a) barra segmentada** cujo total fecha em 100% com destaque ao passar/focar cada critério, e **(b) lista de barras por critério** (nome, peso, barra, pontos somados `+24`). |
| **Chip de disciplina / filtro (`chip`)** | G1/G2 + 21st `22213` | Pílula com código em `--font-mono` e nome curto. `aria-pressed="true"` ativa fundo `--accent-soft`, borda `--accent` e marcador visual (`✓`). |
| **Selo de confiança (`confidence-badge`)** | G1/G3 | Mostra `n avaliações`. Com `n < 5`, usa borda **tracejada** (`border-style: dashed`) e texto *"poucas avaliações"*. |
| **Faixa de incerteza (`uncertainty-band`)** | G3 | Eixo `0–10` com banda translúcida de incerteza, linha vertical tracejada na média geral e ponto sólido na nota ajustada (média bayesiana). |
| **Calendário semanal + tabela (`week-grid`)** | G2/G4 + 21st `46526`, `24924` | Grade `Seg–Sáb` × horários (`08:00–22:00`, ocultando noite se vazia). Blocos usam `--cat-1..7` com código, turma e sala. Todo horário, livre ou com aula, aceita o toque e abre a barra com *"Evitar"* e *"Não posso"* (ADR 0069). Alternador visível para **Tabela equivalente**. |
| **Controle de peso (`weight-control`)** | G2 + 21st `317` | Slider ou seletor por nível (Baixo / Médio / Alto / Máximo) com valor numérico visível e atualização imediata da lista de grades. |
| **Barra de comparação (`compare-tray`)** | ADR 0005 | Barra fixa inferior (`position: sticky/fixed`, `--shadow-md`) quando 1 a 3 grades estão marcadas para comparar, com contador (`2/3 selecionadas`) e botão *Comparar lado a lado*. |
| **Botão primário / secundário / fantasma** | G1 | Primário preenchido (`--accent`, texto `#fff`), secundário com borda (`--border-strong`), fantasma transparente para ações de ícone (favoritar, fixar turma). |

---

## 8. Estados obrigatórios

Todo componente interativo e toda tela de protótipo devem prever visualmente estes estados:

| Estado | Como aparece |
|---|---|
| **Padrão (default)** | Superfície `--surface`, borda `1px solid var(--border)`. |
| **Hover** | Borda `--border-strong` (ou `--accent-border` em cartões clicáveis), transição `140ms var(--ease-out)`. |
| **Focus (teclado)** | `outline: 2px solid var(--focus-ring); outline-offset: 2px`. |
| **Selecionado / Ativo** | Borda `--accent`, fundo `--accent-soft` ou halo `0 0 0 3px var(--accent-soft)` + ícone/rótulo de estado. |
| **Turma fixada (pinned)** | Selo explícito *"Fixada"* + ícone de alfinete em `--accent-soft`; a grade mantém aquela turma ao recalcular. |
| **Preferência / Penalidade** | Fundo `--mid-soft`, borda tracejada `--mid`, rótulo de impacto na nota (ex.: `−8 pts · almoço apertado`). Nunca bloqueia a grade. |
| **Impossível / Conflito** | Fundo `--bad-soft`, borda sólida `--bad`, texto explicando a causa (*"Choque 24T23"* ou *"Gama → Darcy sem tempo"*). |
| **Incerteza (poucas avaliações)** | Borda tracejada `--border-strong` no selo + nota explicativa de ajuste bayesiano. |
| **Vazio (nenhuma grade viável)** | Cartão calmo explicando qual restrição rígida zerou as opções + **sugestão concreta de qual disciplina retirar** para destravar grades (ADR 0005). |

---
