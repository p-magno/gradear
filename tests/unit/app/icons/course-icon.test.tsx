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
      expect(rows.length).toBeGreaterThan(0);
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
    ["NUT0001", "Nutrição Clínica", "Clínica"],
    ["ODT0001", "Clínica Odontológica", "Clínica"],
    ["ODT0002", "Materiais Dentários", "Odontologia"],
    ["CEL0001", "Histologia Básica", "Patologia"],
    ["CFS0001", "Fisiologia Humana", "Anatomia"],
    ["ICB0001", "Imunologia Básica", "Parasitologia"],
    ["LET0001", "", "Línguas"],
    ["CET0001", "Teoria Geral do Turismo", "Turismo"],
    ["CBH0004", "Bioética Fundamental", "Bioética"],
    ["CER0001", "Ecologia do Cerrado", "Cerrado"],
    ["ADM0192", "CALCULO FINANCEIRO", "Finanças"],
    ["ENM0227", "CÁLCULO NUMÉRICO APLICADO", "Cálculo"],
    ["ENC0139", "CALCULO PLASTICO DAS ESTRUTURAS", "Estruturas"],
    ["FEF0001", "ESTATÍSTICA", "Estatística"],
    ["FCE0001", "FISIOTERAPIA BASEADA EM EVIDÊNCIAS", "Movimento"],
    ["FCE0002", "PROMOÇÃO DA SAÚDE", "Cuidado em saúde"],
    ["FCE0003", "Exposição Acidental a Material Biológico", "Biologia"],
    ["FCE0004", "Materiais Dentários", "Odontologia"],
    ["FUP0001", "DIDÁTICA DAS CIÊNCIAS", "Educação"],
    ["FUP0002", "INTRODUÇÃO AO AGRONEGÓCIO", "Agronegócio"],
    ["FUP0003", "ARITMÉTICA 1", "Cálculo"],
    ["FUP0004", "TEORIA E HISTÓRIA DO TEATRO", "Teatro"],
    ["FUP0005", "EVOLUÇÃO DA AGRICULTURA FAMILIAR", "Agronegócio"],
    ["IFD0031", "TERMODINÂMICA E FÍSICA ESTATÍSTICA", "Física"],
    ["MUS0102", "HARMONIA SUPERIOR 1", "Partitura"],
    ["IDA0001", "PRÁTICAS MUSICAIS DA CULTURA 4", "Música"],
    ["MTC0149", "FUNDAMENTOS DA LINGUAGEM MUSICAL NA EDUCAÇÃO", "Música"],
    ["POL0017", "POLÍTICA BRASILEIRA 1", "Política"],
    ["IRI0170", "O BRASIL E O MULTILATERALISMO", "Diplomacia"],
    ["HIS0100", "HISTÓRIA DO BRASIL 1", "História do Brasil"],
    ["CCA0179", "CONTABILIDADE EMPRESARIAL", "Contabilidade"],
    [
      "FDD0004",
      "INSTITUIÇÕES DE DIREITO PÚBLICO E PRIVADO",
      "Teoria do Direito",
    ],
    ["FDD0019", "TEORIA GERAL DO DIREITO PÚBLICO", "Direito público"],
    [
      "IQD0003",
      "INTRODUÇÃO À COMPUTAÇÃO APLICADA AOS PROCESSOS QUÍMICOS",
      "Programação",
    ],
    ["ECO0021", "HISTÓRIA ECONÔMICA GERAL", "História"],
    ["ECO0025", "HISTORIA DO PENSAMENTO ECONOMICO", "História"],
    ["ECO0023", "FORMAÇÃO ECONÔMICA DO BRASIL", "Economia do Brasil"],
    [
      "FCE0819",
      "TERAPIA OCUPACIONAL EM CONTEXTOS HOSPITALARES E CUIDADOS PALIATIVOS",
      "Movimento",
    ],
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
    ["MUS0007", "GUITARRA ELÉTRICA 1", "Cordas"],
    // Full offering coverage across sciences, engineering, humanities, law, health, sports and management.
    ["IFD0002", "ONDAS E CALOR", "Calor e ondas"],
    ["IFD0003", "ÓPTICA GEOMÉTRICA", "Óptica"],
    ["IFD0004", "INTRODUÇÃO À ASTRONOMIA", "Astronomia"],
    ["IQD0002", "QUÍMICA ORGÂNICA 1", "Orgânica"],
    ["IQD0003", "QUÍMICA ANALÍTICA QUANTITATIVA", "Analítica"],
    ["MAT0001", "ÁLGEBRA LINEAR", "Álgebra"],
    ["MAT0002", "GEOMETRIA ANALÍTICA", "Geometria"],
    ["MAT0003", "ANÁLISE REAL 1", "Sinais e análise"],
    ["ENC0004", "TOPOGRAFIA BÁSICA", "Topografia"],
    ["ENC0005", "MECÂNICA DOS SOLOS 1", "Solo"],
    ["ENC0006", "ENGENHARIA DE TRANSPORTES", "Transportes"],
    ["PRO0002", "PROJETO DE ARQUITETURA 1", "Projeto de arquitetura"],
    ["BOT0001", "SISTEMÁTICA VEGETAL", "Plantas"],
    ["IGD0001", "MINERALOGIA BÁSICA", "Minerais"],
    ["EFL0001", "TECNOLOGIA DA MADEIRA", "Madeira"],
    ["GEA0001", "CLIMATOLOGIA GEOGRÁFICA", "Clima"],
    ["EFL0019", "ECOLOGIA DO CERRADO", "Cerrado"],
    ["MUS0008", "TROMPETE 1", "Sopros"],
    ["MUS0009", "CANTO ERUDITO 1", "Canto"],
    ["MUS0010", "PIANO COMPLEMENTAR 1", "Teclado"],
    ["MUS0011", "PERCUSSÃO 1", "Percussão"],
    ["LET0002", "REDAÇÃO EM LÍNGUA PORTUGUESA", "Escrita"],
    ["TEL0001", "LITERATURA BRASILEIRA 1", "Literatura"],
    ["DAP0003", "ROTEIRO AUDIOVISUAL", "Roteiro e som"],
    ["VIS0001", "FOTOGRAFIA DIGITAL", "Fotografia"],
    ["FCI0002", "MUSEOLOGIA E PATRIMÔNIO", "Museu"],
    ["LET0003", "CONVERSAÇÃO EM INGLÊS 1", "Conversação"],
    ["FCI0003", "BIBLIOTECONOMIA E CATALOGAÇÃO", "Biblioteca"],
    ["HIS0003", "HISTÓRIA DO BRASIL COLONIAL", "História do Brasil"],
    ["DAN0010", "ETNOGRAFIA DAS INSTITUIÇÕES", "Culturas"],
    ["SER0001", "POLÍTICAS SOCIAIS NO BRASIL", "Políticas sociais"],
    ["ELA0010", "ESTUDOS COMPARADOS SOBRE AS AMÉRICAS", "Diplomacia"],
    ["VIS0002", "ATELIÊ DE PINTURA 1", "Ateliê"],
    ["HIS0004", "HISTÓRIA ANTIGA", "História antiga"],
    ["FIL0001", "LÓGICA SIMBÓLICA", "Lógica"],
    ["FIL0002", "ÉTICA CONTEMPORÂNEA", "Ética"],
    ["LET0921", "GEOLINGUÍSTICA APLICADA À LÍNGUA INGLESA", "Geografia"],
    ["FDD0004", "DIREITO CONSTITUCIONAL 1", "Direito público"],
    ["FDD0065", "DIREITO DAS COISAS", "Direito privado"],
    ["FDD0039", "DIREITO PENAL 1", "Direito penal"],
    ["FDD0267", "DIREITO DO TRABALHO", "Direito do trabalho"],
    ["FDD0033", "DIREITO TRIBUTÁRIO", "Direito tributário"],
    ["FDD0072", "DIREITO COMERCIAL 1", "Direito empresarial"],
    ["FDD0035", "DIREITO INTERNACIONAL PÚBLICO", "Direito internacional"],
    ["FDD0006", "INTRODUÇÃO AO DIREITO 1", "Direito"],
    ["ADM0003", "GESTÃO DE PESSOAS", "Pessoas"],
    ["ADM0004", "PLANEJAMENTO ESTRATÉGICO", "Estratégia"],
    ["CCA0001", "AUDITORIA CONTÁBIL", "Auditoria"],
    ["ECO0001", "ECONOMIA BRASILEIRA", "Economia do Brasil"],
    ["ADM0014", "ADMINISTRAÇÃO PÚBLICA E GESTÃO SOCIAL", "Gestão pública"],
    ["FEF0104", "PRÁTICA DESPORTIVA 1", "Treinamento físico"],
    ["CEL0002", "MICROBIOLOGIA GERAL", "Microbiologia"],
    ["GEM0001", "BIOTECNOLOGIA MOLECULAR", "Biotecnologia"],
    ["FAR0167", "ANÁLISE ORGÂNICA DOS FÁRMACOS", "Farmacotécnica"],
    ["ODT0003", "PRÓTESE FIXA", "Prótese"],
    ["NUT0002", "DIETOTERAPIA 1", "Dietética"],
    ["FED0001", "CURRÍCULO E ESCOLA", "Currículo e escola"],
    ["FED0002", "EDUCAÇÃO INFANTIL", "Infância"],
    ["PCL0001", "PSICOTERAPIA BREVE", "Psicoterapia"],
    [
      "PED0001",
      "PSICOLOGIA DO DESENVOLVIMENTO HUMANO",
      "Desenvolvimento humano",
    ],
    ["PRO0003", "ATIVIDADE DE EXTENSÃO EM ARQUITETURA", "Extensão"],
  ])("gives %s %s the theme %s in place of its unit", (code, name, drawing) => {
    expect(drawingOf(code, name)?.name).toBe(drawing);
  });

  it.each([
    // Words that only look like the theme.
    ["EPR0001", "PESQUISA OPERACIONAL EM ENGENHARIA 1", "Operações"],
    ["FEF0002", "METODOLOGIA DAS LUTAS", "Corpo e dança"],
    ["DAP0001", "PRÉ-PROJETO EXPERIMENTAL", "Cinema"],
    ["ECL0001", "DELINEAMENTO EXPERIMENTAL", "Ambiente"],
    ["LIP0001", "LABORATÓRIO DE GRAMÁTICA", "Gramática"],
    ["CCA0174", "LABORATÓRIO CONTÁBIL", "Contabilidade"],
    ["ECO0006", "LABORATÓRIO DE ECONOMETRIA", "Econometria"],
    ["FCE0784", "LABORATÓRIO DE ATIVIDADES 1: PRÁTICAS EXPRESSIVAS", "Saúde"],
    ["DAP0128", "LABORATÓRIO EM PUBLICIDADE E PROPAGANDA", "Marketing"],
    ["CEN0002", "INTERPRETAÇÃO TEATRAL 1", "Palco"],
    ["DAP0002", "MARKETING EM PUBLICIDADE E PROPAGANDA", "Marketing"],
    ["ENE0002", "ELETRICIDADE BÁSICA", "Circuitos"],
    ["MUS0006", "INSTRUMENTAÇÃO E ORQUESTRAÇÃO 1", "Partitura"],
    // Sanitation, biology, or the degree name alone is not town planning.
    ["ENC0002", "SISTEMAS DE DRENAGEM URBANA", "Água"],
    ["ENC0003", "RESÍDUOS SÓLIDOS URBANOS", "Ambiente"],
    ["ENC0007", "TRATAMENTO DE ÁGUAS RESIDUÁRIAS URBANAS", "Água"],
    ["ZOO0005", "BIODIVERSIDADE URBANA", "Evolução"],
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
    ["FDD0017", "TEORIA GERAL DO PROCESSO 1", "Teoria do Direito"],
    ["FDD0165", "TEORIA GERAL DO DIREITO PENAL", "Direito penal"],
    // Themes that only count in their own units.
    ["ADM0002", "GESTÃO DE CONJUNTOS", "Administração"],
    ["DIN0001", "ANIMAÇÃO COM ANIMAIS", "Design gráfico"],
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
