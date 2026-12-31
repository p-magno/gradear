// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Footer } from "../../../../src/app/footer";
import { CORRECTION_URL } from "../../../../src/app/footer";
import Privacy from "../../../../src/app/privacidade/page";

afterEach(cleanup);

describe("privacy page", () => {
  it("says what is kept of an answer that was not sent", () => {
    render(<Privacy />);
    expect(
      screen.getByText(
        "Enquanto você responde, o rascunho (disciplina, docente, período, respostas e comentário) fica só neste navegador. Ele é apagado quando você envia, apaga o rascunho ou apaga o histórico, ou na primeira visita à avaliação depois de 7 dias.",
      ),
    ).toBeTruthy();
  });

  it("says what is kept to tell what changed in the sections, and how it is erased", () => {
    render(<Privacy />);
    expect(
      screen.getByText(
        "Para avisar quando uma turma abre, muda de horário ou sai da lista, este navegador guarda as turmas como você as viu por último: código, nome, departamento e horário das disciplinas da sua lista, das grades que você guardou, das que faltam no seu curso e das equivalentes. A comparação é feita aqui e nada disso é enviado. O botão “Apagar o histórico deste navegador” apaga essa cópia, e só o que você ainda tiver na lista ou nas grades é anotado de novo.",
      ),
    ).toBeTruthy();
  });

  it("says that the hours marked as not possible stay on the device, and how to erase them", () => {
    render(<Privacy />);
    expect(
      screen.getByText(
        "Os horários que você marca com “Não posso” ficam só neste navegador: não vão para o endereço da página, e quem recebe o seu link não vê. Para apagar, use “Limpar” ou “Liberar” em cada um. Os que você marca com “Evitar” são preferência e vão no link.",
      ),
    ).toBeTruthy();
  });

  it("says what stays on the device, what reaches a server and where the data come from", () => {
    render(<Privacy />);
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual([
      "O que fica no seu aparelho",
      "O que chega ao servidor",
      "De onde vêm os dados",
      "Questionário sobre as aulas",
      "Pedir correção ou retirada",
    ]);
    expect(document.body.textContent).not.toMatch(/autoriza|permiss/i);
    expect(
      screen.getByText(
        "Avaliações de professores: o UnDb, a planilha de avaliações do @UnBGeral, as páginas públicas do AvaliaUnB (avaliaunb.com.br) e grupos de WhatsApp de estudantes. As médias saem a partir de três respostas, com o número de avaliações. Sem avaliação é neutro, nunca negativo.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Frases curtas sobre as aulas, da planilha e dos grupos: reescritas sem o nome de quem escreveu e aprovadas antes de publicar pelo mantenedor ou, a pedido dele, por um modelo de IA de um serviço externo, que também pode corrigir o texto e lê só trechos com os nomes trocados por marcadores. Comentários do questionário nunca vão para esse modelo. Cada uma sai com o mês mais recente e com quantos relatos teve.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Quando há respostas na planilha e nenhuma frase aprovada, o site monta uma só com as respostas fechadas: se recomenda, didática de 0 a 10, dificuldade, presença, monitor, forma de avaliação e quanto aprendeu. As palavras são fixas, sem IA e sem aprovação uma a uma. O que a pessoa escreveu não entra.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Frases do AvaliaUnB: os comentários de lá já são públicos. Um modelo de IA de um serviço externo lê o texto inteiro e reescreve. Cada frase é aprovada antes de publicar pelo mantenedor ou, a pedido dele, por um modelo de IA de um serviço externo. Quando um comentário é apagado lá, a frase sai daqui na atualização seguinte.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "O convite aparece no seu aparelho; a lista das disciplinas sai do histórico lido aqui e não é enviada.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Também dá para responder sem histórico, na página “Avaliar um docente”: você escolhe a disciplina, o docente e o período, e nenhum histórico é lido. Essa resposta leva o aviso “sem histórico”, e o site mostra só quantas vieram assim.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Se você responder, vai: professor, disciplina, período, as respostas e o comentário. Nunca nome, matrícula nem o histórico.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "O seu endereço de internet (IP) não é guardado com a resposta nem em arquivo. Para limitar envios repetidos, o servidor transforma o IP num código, com uma chave sorteada quando ele liga, e conta até 30 respostas em 10 minutos e, à parte, até 20 pedidos de apagar em 1 hora. O código fica só na memória do servidor e é apagado quando esse tempo acaba; se o servidor estiver pausado nesse momento, é apagado depois que ele volta ou quando é desligado. Quem usa o mesmo Wi-Fi divide essas contagens.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "O resultado (situação e menção) só vai se você marcar a caixa própria; serve para uma taxa de aprovação marcada como provisória, mostrada só com 5 alunos ou mais e pelo menos 20% das vagas que o professor costuma abrir.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "As respostas ficam num repositório privado até a rodada semanal, que as passa para um banco no computador do mantenedor e apaga o arquivo.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "O comentário é reescrito sem nomes e só aparece depois de aprovado.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Com o código que aparece depois do envio, você pede para apagar a sua resposta. Use a seção “Apagar minha resposta” nesta página de Privacidade. A frase que só ela contava sai do site; a que outras respostas também contam fica, sem contar a sua. As cópias de segurança cifradas ainda guardam a resposta apagada por algumas semanas, até serem trocadas por cópias mais novas.",
      ),
    ).toBeTruthy();
    expect(screen.getByText(/nunca é enviado/)).toBeTruthy();
    expect(
      screen.getByText(/matriz do curso que você escolher à mão/),
    ).toBeTruthy();
    expect(screen.getByText(/não vai para o endereço/)).toBeTruthy();
  });
  it("sends a correction to the public issue form", () => {
    render(<Privacy />);
    expect(
      screen
        .getByRole("link", { name: "Pedir correção no GitHub" })
        .getAttribute("href"),
    ).toBe(CORRECTION_URL);
    expect(CORRECTION_URL).toContain("template=correcao-de-dados.yml");
  });
});

describe("footer", () => {
  it("links privacy, corrections and the code on every page", () => {
    render(<Footer />);
    const nav = screen.getByRole("navigation", { name: "Rodapé" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")]),
    ).toEqual([
      ["Privacidade", "/privacidade"],
      ["De onde vêm as opiniões", "/opinioes"],
      ["Pedir correção", CORRECTION_URL],
      ["Código aberto (AGPL-3.0)", "https://github.com/p-magno/gradear"],
    ]);
  });
});
