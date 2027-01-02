// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { ATLAS, PAINTS, TILES } from "../../../../src/app/icons/atlas";
import {
  CourseIcon,
  artOf,
  CourseNames,
  drawingOf,
} from "../../../../src/app/icons/course-icon";

afterEach(cleanup);

describe("CourseIcon", () => {
  it("has one drawing for each of the 145 courses offered at Gama", () => {
    const codes = ATLAS.flatMap(({ codes }) => codes);
    expect(codes).toHaveLength(145);
    expect(new Set(codes).size).toBe(145);
    expect(new Set(ATLAS.map(({ name }) => name)).size).toBe(ATLAS.length);
  });

  it.each(ATLAS)(
    "$name fits the tile and only uses known paints",
    (drawing) => {
      const rows = drawing.pixels;
      expect(rows.length).toBeLessThanOrEqual(14);
      for (const row of rows) {
        expect(row.length).toBeLessThanOrEqual(14);
        for (const paint of row.replaceAll(".", ""))
          expect(PAINTS[paint]).toBeTruthy();
      }
      expect(TILES[drawing.tile]).toBeTruthy();
    },
  );

  it("puts the outline around the shape and joins the runs", () => {
    const { paths, wide } = artOf(["yy"]);
    expect(wide).toBe(false);
    expect(paths).toEqual([
      ["k", "M7 6h2v1H7ZM6 7h1v1H6ZM9 7h1v1H9ZM7 8h2v1H7Z"],
      ["y", "M7 7h2v1H7Z"],
    ]);
  });

  it("uses the colour of the course, or the one of its area", () => {
    const { container, rerender } = render(
      <CourseIcon code="FGA0146" color="red" />,
    );
    const tile = () =>
      container.querySelector("svg")!.style.getPropertyValue("--tile");
    expect(tile()).toBe("red");
    rerender(<CourseIcon code="FGA0146" />);
    expect(tile()).not.toBe("red");
    expect(tile()).not.toBe("");
  });

  it.each([
    ["FMD0001", "Clínica Médica", "Clínica"],
    ["FMD0002", "Introdução à Medicina", "Saúde"],
    ["FMD0010", "Fundamentos de Microbiologia Médica", "Biologia"],
    ["FMD0011", "Morfofuncional 3", "Anatomia"],
    ["FMD0012", "Parasitologia Médica", "Parasitologia"],
    ["FMD0013", "Atenção Primária à Saúde", "Saúde pública"],
    ["FMD0014", "Psicologia Médica 3", "Psicologia"],
    ["FMD0015", "Processos Patológicos Prática", "Patologia"],
    ["FMD0016", "Técnica Operatória e Cirurgia Experimental", "Cirurgia"],
    ["FMD0017", "Diagnóstico por Imagem", "Diagnóstico"],
    ["DSC0001", "Saúde Coletiva 1", "Saúde pública"],
    ["DSC0002", "Epidemiologia", "Saúde pública"],
    ["DSC0003", "Estágio Supervisionado", "Estágio"],
    ["DSC0004", "Atividade Física e Sedentarismo", "Saúde"],
    ["ENF0001", "Enfermagem em Saúde Coletiva", "Enfermagem"],
    ["ENF0002", "Anatomia Humana", "Anatomia"],
    ["FAR0001", "Farmacologia Básica", "Farmácia"],
    ["FAR0002", "Parasitologia Clínica", "Parasitologia"],
    ["NUT0001", "Nutrição Clínica", "Nutrição"],
    ["ODT0001", "Clínica Odontológica", "Odontologia"],
    ["ODT0002", "Materiais Dentários", "Odontologia"],
    ["CEL0001", "Histologia Básica", "Patologia"],
    ["CFS0001", "Fisiologia Humana", "Anatomia"],
    ["ICB0001", "Imunologia Básica", "Parasitologia"],
    ["LET0001", "", "Línguas"],
    ["ADM0192", "CALCULO FINANCEIRO", "Administração"],
    ["ENM0227", "CÁLCULO NUMÉRICO APLICADO", "Cálculo"],
    ["ENC0139", "CALCULO PLASTICO DAS ESTRUTURAS", "Estruturas"],
    ["FEF0001", "ESTATÍSTICA", "Estatística"],
    ["FCE0001", "FISIOTERAPIA BASEADA EM EVIDÊNCIAS", "Movimento"],
    ["FCE0002", "PROMOÇÃO DA SAÚDE", "Saúde"],
    ["FCE0003", "Exposição Acidental a Material Biológico", "Biologia"],
    ["FCE0004", "Materiais Dentários", "Odontologia"],
    ["FUP0001", "DIDÁTICA DAS CIÊNCIAS", "Educação"],
    ["FUP0002", "INTRODUÇÃO AO AGRONEGÓCIO", "Campo"],
    ["FUP0003", "ARITMÉTICA 1", "Cálculo"],
    ["FUP0004", "TEORIA E HISTÓRIA DO TEATRO", "Teatro"],
    ["FUP0005", "EVOLUÇÃO DA AGRICULTURA FAMILIAR", "Campo"],
    ["IFD0031", "TERMODINÂMICA E FÍSICA ESTATÍSTICA", "Física"],
    ["MUS0102", "HARMONIA SUPERIOR 1", "Música"],
    ["IDA0001", "PRÁTICAS MUSICAIS DA CULTURA 4", "Música"],
    ["MTC0149", "FUNDAMENTOS DA LINGUAGEM MUSICAL NA EDUCAÇÃO", "Música"],
    ["FGA0146", "QUALQUER NOME", "Estruturas 1"],
  ])("draws %s %s as %s", (code, name, drawing) => {
    expect(drawingOf(code, name)?.name).toBe(drawing);
  });

  it.each([
    ["ADM0001", "PROJETO DE PESQUISA EM ADMINISTRAÇÃO", "Pesquisa"],
    ["CIC0001", "METODOLOGIA CIENTÍFICA", "Pesquisa"],
    ["DAN0001", "MÉTODOS E TÉCNICAS EM ANTROPOLOGIA SOCIAL", "Pesquisa"],
    ["MUS0003", "INTRODUÇÃO À PESQUISA EM MÚSICA", "Pesquisa"],
    ["FDD0001", "ESTÁGIO 1", "Estágio"],
    ["HIS0001", "LABORATÓRIO DE ENSINO DE HISTÓRIA (ESTÁGIO)", "Estágio"],
    ["MUS0262", "ESTÁGIO SUPERVISIONADO EM MÚSICA 1", "Estágio"],
    ["ENM0001", "PROJETO DE GRADUAÇÃO 1", "Conclusão de curso"],
    ["CEN0001", "DIPLOMAÇÃO EM INTERPRETAÇÃO TEATRAL", "Conclusão de curso"],
    [
      "IDA0436",
      "SEMINÁRIO PRESENCIAL DE CONCLUSÃO DE CURSO",
      "Conclusão de curso",
    ],
    ["ENE0001", "LABORATÓRIO DE REDES", "Laboratório"],
    ["IQD0001", "QUÍMICA ORGÂNICA EXPERIMENTAL", "Laboratório"],
    ["HIS0002", "TÓPICOS ESPECIAIS EM HISTÓRIA MEDIEVAL", "Seminário"],
    ["FCI0001", "SEMINÁRIO EM MUSEOLOGIA 1", "Seminário"],
    ["MUS0001", "PRÁTICA DE ORQUESTRA 1", "Câmara"],
    ["MUS0002", "LABORATÓRIO ORQUESTRAL 1", "Câmara"],
    ["MUS0003", "CANTO CORAL 2", "Câmara"],
    ["MUS0129", "MÚSICA DE CÂMARA 1", "Câmara"],
    ["MTC0001", "DIDÁTICA FUNDAMENTAL", "Ensino"],
    ["IFD0001", "METODOLOGIA DO ENSINO DE FÍSICA", "Ensino"],
    ["ICB0040", "LABORATÓRIO DE ENSINO DE CIÊNCIAS", "Ensino"],
    ["LIP0120", "ABORDAGENS, MÉTODOS E TÉCNICAS DO ENSINO DE PBSL", "Ensino"],
    ["FAV0001", "PRODUÇÃO DE AVES E SUÍNOS", "Criação animal"],
    ["PRO0001", "PROJETO DE URBANISMO 1", "Urbanismo"],
    ["ICH0001", "GEOGRAFIA DAS CIDADES", "Urbanismo"],
    ["FDD0002", "DIREITO PROCESSUAL CIVIL 1", "Prática jurídica"],
    ["LET0001", "TEORIA DA TRADUÇÃO 1", "Tradução"],
    ["MUS0004", "VIOLONCELO 1", "Cordas"],
    ["MUS0005", "INSTRUMENTO PRINCIPAL VIOLÃO 1", "Cordas"],
  ])("gives %s %s the theme %s in place of its unit", (code, name, drawing) => {
    expect(drawingOf(code, name)?.name).toBe(drawing);
  });

  it.each([
    // Words that only look like the theme.
    ["EPR0001", "PESQUISA OPERACIONAL EM ENGENHARIA 1", "Projetos"],
    ["FEF0002", "METODOLOGIA DAS LUTAS", "Esporte"],
    ["DAP0001", "PRÉ-PROJETO EXPERIMENTAL", "Cinema"],
    ["ECL0001", "DELINEAMENTO EXPERIMENTAL", "Ambiente"],
    ["LIP0001", "LABORATÓRIO DE GRAMÁTICA", "Linguística"],
    ["CCA0174", "LABORATÓRIO CONTÁBIL", "Contabilidade"],
    ["ECO0006", "LABORATÓRIO DE ECONOMETRIA", "Economia"],
    ["FCE0784", "LABORATÓRIO DE ATIVIDADES 1: PRÁTICAS EXPRESSIVAS", "Saúde"],
    ["DAP0128", "LABORATÓRIO EM PUBLICIDADE E PROPAGANDA", "Cinema"],
    ["CEN0002", "INTERPRETAÇÃO TEATRAL 1", "Teatro"],
    ["DAP0002", "MARKETING EM PUBLICIDADE E PROPAGANDA", "Cinema"],
    ["ENE0002", "ELETRICIDADE BÁSICA", "Circuitos"],
    ["MUS0006", "INSTRUMENTAÇÃO E ORQUESTRAÇÃO 1", "Música"],
    // Sanitation, biology, or the degree name alone is not town planning.
    ["ENC0002", "SISTEMAS DE DRENAGEM URBANA", "Estruturas"],
    ["ENC0003", "RESÍDUOS SÓLIDOS URBANOS", "Estruturas"],
    ["ENC0007", "TRATAMENTO DE ÁGUAS RESIDUÁRIAS URBANAS", "Estruturas"],
    ["ZOO0005", "BIODIVERSIDADE URBANA", "Zoologia"],
    [
      "PRO0062",
      "INVENÇÕES E PATENTES EM ARQUITETURA E URBANISMO",
      "Arquitetura",
    ],
    [
      "TAU0007",
      "ARQUITERURA E URBANISMO DA SOCIEDADE INDUSTRIAL",
      "Arquitetura",
    ],
    // Theory courses in law are not legal practice.
    ["FDD0017", "TEORIA GERAL DO PROCESSO 1", "Direito"],
    ["FDD0165", "TEORIA GERAL DO DIREITO PENAL", "Direito"],
    // Themes that only count in their own units.
    ["ADM0002", "GESTÃO DE CONJUNTOS", "Administração"],
    ["DIN0001", "ANIMAÇÃO COM ANIMAIS", "Interação"],
    ["ENC0001", "PROCESSOS CONSTRUTIVOS", "Estruturas"],
    // Picked by code or by name before: the theme does not take over.
    ["FGA0146", "ESTÁGIO EM PESQUISA", "Estruturas 1"],
    ["EST0001", "PESQUISA EM ESTATÍSTICA", "Estatística"],
    ["FMD0018", "PESQUISA EM CLÍNICA MÉDICA", "Clínica"],
    ["ENF0003", "ESTÁGIO EM ENFERMAGEM", "Enfermagem"],
    ["FUP0006", "ENSINO DE CIÊNCIAS", "Educação"],
  ])("keeps %s %s as %s", (code, name, drawing) => {
    expect(drawingOf(code, name)?.name).toBe(drawing);
  });

  it("gives no theme to a unit with no drawing", () => {
    expect(drawingOf("XYZ0001", "ESTÁGIO SUPERVISIONADO")).toBeUndefined();
  });

  it("has every drawing the units and the rules ask for, and uses all of them", () => {
    // Only the tables: the code below them holds no drawing name, and a mutation run rewrites it.
    const [source, code] = readFileSync(
      "src/app/icons/subjects.ts",
      "utf8",
    ).split("const plain");
    const asked = new Set(
      [...source.matchAll(/"(\p{Lu}\p{Ll}[^"]+)"/gu)].map(([, name]) => name),
    );
    const names = new Set(ATLAS.map(({ name }) => name));
    expect([...asked].filter((name) => !names.has(name))).toEqual([]);
    expect(
      ATLAS.filter(({ codes, name }) => !codes.length && !asked.has(name)),
    ).toEqual([]);
    expect(ATLAS.filter(({ name }) => code.includes(`"${name}"`))).toEqual([]);
  });

  it("reads the name of the course from the offer", () => {
    const { container } = render(
      <CourseNames value={new Map([["FCE0009", "Farmacologia Clínica"]])}>
        <CourseIcon code="FCE0009" />
      </CourseNames>,
    );
    expect(container.querySelector("svg")!.dataset.icon).toBe("Farmácia");
  });

  it("shows nothing for a unit it does not know", () => {
    const { container } = render(<CourseIcon code="XYZ0001" />);
    expect(container.innerHTML).toBe("");
  });
});

describe("a course the atlas does not list", () => {
  it.each(["", "123", "1MAT0001"])(
    "has no drawing when its code %j does not start with a unit",
    (code) => {
      expect(drawingOf(code)).toBeUndefined();
    },
  );
});
