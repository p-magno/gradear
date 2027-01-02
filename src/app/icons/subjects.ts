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
  [/odontolog|\bdenta|estomatolog|periodont|endodont|ortodont/, "Odontologia"],
  [/psicolog|psiquiatr|saude mental|neurolog|neurocienc/, "Psicologia"],
  [/genetic|molecular/, "Genética"],
  [/parasit|imunolog|infectolog|doencas infecciosas/, "Parasitologia"],
  [/patolog|citolog|histolog|hematolog|analises clinicas/, "Patologia"],
  [/microbiolog|biolog/, "Biologia"],
  [/anatom|morfofuncional|morfolog|fisiolog|embriolog|cinesiolog/, "Anatomia"],
  [
    /radiolog|imagenolog|diagnostico por imagem|ultrassonograf|eletrocardiogram|\becg\b/,
    "Diagnóstico",
  ],
  [
    /cirurg|operatori|emergenc|urgenc|trauma|anestesiolog|terapia intensiva|\buti\b|primeiros socorros/,
    "Cirurgia",
  ],
  [
    /atencao primaria|saude publica|saude coletiva|saude da familia|epidemiolog|vigilancia|preventiva|\bsus\b|sanitari|politicas de saude/,
    "Saúde pública",
  ],
  [
    /clinica|semiolog|propedeutic|pediatr|ginecolog|obstetric|cardiolog|pneumolog|gastroenterolog|nefrolog|endocrinolog|dermatolog|oftalmolog|otorrinolaringolog|geriatr|ambulatori|internato/,
    "Clínica",
  ],
  [/quimic/, "Química"],
  [/direito|bioetica/, "Direito"],
  [/sociedade|sociolog|antropolog/, "Sociedade"],
];

/** Units that hold courses of many areas: the first words found decide. */
const MIXED: Readonly<Record<string, readonly Rule[]>> = {
  CEL: HEALTH,
  CFS: HEALTH,
  DSC: HEALTH,
  ENF: HEALTH,
  FAR: HEALTH,
  FCE: HEALTH,
  FCS: HEALTH,
  FCTS: HEALTH,
  FMD: HEALTH,
  ICB: HEALTH,
  NUT: HEALTH,
  ODT: HEALTH,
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

/**
 * What many units teach alike, such as an internship. Only for a course that would get the drawing
 * of its unit, and the first theme found decides. A theme with units counts only in them.
 */
const THEMES: readonly (readonly [
  words: RegExp,
  drawing: string,
  units?: readonly string[],
])[] = [
  [/estagi|internato/, "Estágio"],
  [
    /trabalho de conclusao|monografia|projeto final|projeto de gradua|trabalho final|dissertac|projeto de curso|trabalho de curso|diplomacao/,
    "Conclusão de curso",
  ],
  [
    /camara|conjunto|orquestra(l)?\b|\bbanda\b|\bcoral\b|\bcoro\b|ensamble/,
    "Câmara",
    ["MUS"],
  ],
  [
    /violino|\bviola\b|violoncelo|contrabaixo|violao|\bharpa\b|\bcordas\b/,
    "Cordas",
    ["MUS"],
  ],
  [
    /traducao|tradutor|interpretacao (simultanea|consecutiva|de conferencia)/,
    "Tradução",
  ],
  [
    /pesquisa(?! operacional)|metodologia (cientifica|do trabalho|das ciencias|da historia|da geografia)|metodos? e tecnicas (?!do ensino)|iniciacao cientifica/,
    "Pesquisa",
  ],
  [/licenciatura|\bensino\b|didatic|pedagog/, "Ensino"],
  [
    /(?:^(?!.*(projeto|delineamento) experimental).*experimental)|laboratorio(?! de atividades| em publicidade)/,
    "Laboratório",
  ],
  [/seminario|topicos? (especi|avanc|em )|estudos orientados/, "Seminário"],
  [
    /animal|animais|ruminant|\baves\b|suin|equin|bovin|veterinar|zootec/,
    "Criação animal",
    ["FAV", "FUP"],
  ],
  [
    /^(?!.*(aguas|residuos|drenagem)).*(\burban|\bcidades?\b|habitacao)/,
    "Urbanismo",
  ],
  [/pratica|processual|processo|penal|criminal/, "Prática jurídica", ["FDD"]],
];

/** Units of letters and arts, where a "laboratório" is a workshop and not a bench. */
const NO_BENCH = ["CEN", "IDA", "LET", "LIP", "MUS", "SOL", "TEL", "VIS"];

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The name of the drawing for a course the atlas does not list by its code. */
export function subjectOf(code: string, name = ""): string | undefined {
  const unit = /^[A-Z]+/.exec(code)?.[0] ?? "";
  const text = plain(name);
  const rules = [...ANYWHERE, ...(MIXED[unit] ?? [])];
  const named = rules.find(([words]) => words.test(text))?.[1];
  if (named || !UNITS[unit]) return named;
  const theme = THEMES.find(
    ([words, drawing, units]) =>
      words.test(text) &&
      (units?.includes(unit) ?? true) &&
      !(drawing === "Laboratório" && NO_BENCH.includes(unit)),
  );
  return theme?.[1] ?? UNITS[unit];
}
