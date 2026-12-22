/** The drawing (by its name in the atlas) of each unit, by the letters its codes start with. */
const UNITS: Readonly<Record<string, string>> = {
  ADM: "Administração",
  BOT: "Ambiente",
  CDS: "Ambiente",
  CCA: "Contabilidade",
  CEL: "Biologia",
  CEN: "Teatro",
  CFS: "Biologia",
  CIC: "Programação",
  COM: "Comunicação",
  DAN: "Antropologia",
  DAP: "Cinema",
  DIN: "Interação",
  DSC: "Saúde",
  ECL: "Ambiente",
  ECO: "Economia",
  EFL: "Floresta",
  ELA: "Sociedade",
  ENC: "Estruturas",
  ENE: "Circuitos",
  ENF: "Enfermagem",
  ENM: "Mecânica",
  EPR: "Projetos",
  EST: "Estatística",
  FAC: "Comunicação",
  FAR: "Farmácia",
  FAU: "Arquitetura",
  FAV: "Campo",
  FCE: "Saúde",
  FCI: "Arquivo",
  FCS: "Saúde",
  FCTE: "Projetos",
  FCTS: "Saúde",
  FDD: "Direito",
  FED: "Educação",
  FEF: "Esporte",
  FGA: "Projetos",
  FIL: "Filosofia",
  FIT: "Biologia",
  FMD: "Saúde",
  FTD: "Projetos",
  FUP: "Campo",
  GEA: "Geografia",
  GEM: "Genética",
  GPP: "Política",
  HIS: "História",
  ICB: "Biologia",
  ICE: "Inteligência",
  ICH: "Geografia",
  IDA: "Artes",
  IFD: "Física",
  IGD: "Geologia",
  IPD: "Psicologia",
  IQD: "Química",
  IRI: "Relações internacionais",
  JOR: "Jornalismo",
  LET: "Línguas",
  LIP: "Linguística",
  MAT: "Cálculo",
  MTC: "Educação",
  MUS: "Música",
  NUT: "Nutrição",
  ODT: "Odontologia",
  PAD: "Educação",
  PCL: "Psicologia",
  PED: "Psicologia",
  POL: "Política",
  PPB: "Psicologia",
  PRO: "Arquitetura",
  PST: "Psicologia",
  SER: "Sociedade",
  SOL: "Sociedade",
  TAU: "Arquitetura",
  TEC: "Arquitetura",
  TEF: "Educação",
  TEL: "Humanidades",
  VIS: "Artes",
  ZOO: "Zoologia",
};

type Rule = readonly [words: RegExp, drawing: string];

/** What the name says better than the unit, in any unit. */
const ANYWHERE: readonly Rule[] = [
  [/^calculo (\d|numerico|diferencial)/, "Cálculo"],
  [/fisica estatistica/, "Física"],
  [/estatistic|probabilidade/, "Estatística"],
  [/inteligencia artificial|aprendizado de maquina/, "Inteligência"],
  [/bancos? de dados/, "Banco de dados"],
  [/\bmusic/, "Música"],
  [/\blibras\b|lingua de sinais/, "Línguas"],
];

const HEALTH: readonly Rule[] = [
  [
    /fonoaudiolog|comunicacao|lingu(agem|istic)|\bvoz\b|\bfala\b|audi(cao|olog)/,
    "Fala",
  ],
  [/fisioterap|terapia ocupacional|movimento|reabilita|ortope/, "Movimento"],
  [/enferma/, "Enfermagem"],
  [/farmac|medicament|toxicolog/, "Farmácia"],
  [/nutri|aliment|bromatolog/, "Nutrição"],
  [/psicolog|saude mental/, "Psicologia"],
  [/genetic|molecular/, "Genética"],
  [
    /microbiolog|parasit|imunolog|hematolog|biolog|citolog|histolog|patolog/,
    "Biologia",
  ],
  [/quimic/, "Química"],
  [/direito|bioetica/, "Direito"],
  [/sociedade|sociolog|antropolog/, "Sociedade"],
];

/** Units that hold courses of many areas: the first words found decide. */
const MIXED: Readonly<Record<string, readonly Rule[]>> = {
  FCE: HEALTH,
  FCS: HEALTH,
  FCTS: HEALTH,
  FUP: [
    [/educa|ensino|pedagog|didatic|escola|aprendizagem/, "Educação"],
    [/matematic|geometria|algebra|aritmetic/, "Cálculo"],
    [
      /fisica|mecanica|eletromagnet|termodinamic|universo|astronom|optica/,
      "Física",
    ],
    [/quimic/, "Química"],
    [/genetic|molecular|(?:\be evolucao$)/, "Genética"],
    [/zoolog/, "Zoologia"],
    [/biolog|microbiolog|fisiolog/, "Biologia"],
    [/geolog|\bsolos?\b/, "Geologia"],
    [/geoprocessamento|cartograf|geograf|territori/, "Geografia"],
    [/ambient|ecolog|botanic|sustentab|recursos naturais|hidric/, "Ambiente"],
    [/filosof|\betica/, "Filosofia"],
    [/direito|legisla/, "Direito"],
    [/politica|estado/, "Política"],
    [/economi|mercado|financ|comercializ/, "Economia"],
    [/contabil|custos/, "Contabilidade"],
    [/administra|gestao|empresa|marketing|logistic/, "Administração"],
    [/sociolog|sociedade|social|\bcultura\b|identidade/, "Sociedade"],
    [/litera/, "Humanidades"],
    [/linguistic|semantic|portugues|fonolog|sintaxe|texto/, "Linguística"],
    [/teatro|cenic/, "Teatro"],
    [/\bartes?\b|artistic/, "Artes"],
    [/historia/, "História"],
  ],
};

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The name of the drawing for a course the atlas does not list by its code. */
export function subjectOf(code: string, name = ""): string | undefined {
  const unit = /^[A-Z]+/.exec(code)?.[0] ?? "";
  const text = plain(name);
  const rules = [...ANYWHERE, ...(MIXED[unit] ?? [])];
  return rules.find(([words]) => words.test(text))?.[1] ?? UNITS[unit];
}
