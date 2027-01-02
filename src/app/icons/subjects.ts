/** The drawing (by its name in the atlas) of each unit, by the letters its codes start with. */
const UNITS: Readonly<Record<string, string>> = {
  ADM: "Administração",
  BOT: "Ambiente",
  CDS: "Ambiente",
  CBH: "Bioética",
  CCA: "Contabilidade",
  CER: "Cerrado",
  CET: "Turismo",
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

type Scope =
  { readonly only: readonly string[] } | { readonly except: readonly string[] };

type Rule = readonly [words: RegExp, drawing: string, scope?: Scope];

/** What the name says better than the unit, in any unit. */
const ANYWHERE: readonly Rule[] = [
  [/^calculo (\d|numerico|diferencial)/, "Cálculo"],
  [/fisica estatistica/, "Física"],
  [/estatistic|probabilidade/, "Estatística"],
  [/inteligencia artificial|aprendizado de maquina/, "Inteligência"],
  [/bancos? de dados/, "Banco de dados"],
  [/\bmusic/, "Música", { except: ["MUS"] }],
  [/\blibras\b|lingua de sinais/, "Línguas"],
];

const HEALTH: readonly Rule[] = [
  [/estagi/, "Estágio", { only: ["FAR", "ODT", "ICB"] }],
  [/pesquisa/, "Pesquisa", { only: ["ENF", "FAR"] }],
  [/seminario/, "Seminário", { only: ["FAR", "ICB", "NUT"] }],
  [/didatic|\bensino\b/, "Ensino", { only: ["ICB"] }],
  [
    /clinica odontolog|farmacia clinica|semiologia|nutricao clinica/,
    "Clínica",
    { only: ["ODT", "FAR", "ENF", "NUT"] },
  ],
  [
    /epidemiolog|vigilancia sanitaria|saude coletiva/,
    "Saúde pública",
    { only: ["FAR", "NUT"] },
  ],
  [/diagnostico bucal|urinalise/, "Diagnóstico", { only: ["ODT", "FAR"] }],
  [/quimica farmaceutica/, "Química", { only: ["FAR"] }],
  [
    /palpacao osteomioarticular|biomecanica da marcha/,
    "Movimento",
    { only: ["FCE"] },
  ],
  [/do gene a vida/, "Genética", { only: ["FCE"] }],
  [
    /medicina legal|odontologia forense/,
    "Direito penal",
    { only: ["FMD", "ODT"] },
  ],
  [
    /^(?!.*(analises clinicas|hematolog|patolog)).*(microbiolog|virolog|micolog|bacteriolog|agentes infecciosos|sistema imunitario)/,
    "Microbiologia",
    { only: ["CEL", "ICB", "FIT", "FAR", "FCE", "NUT"] },
  ],
  [
    /^(?!.*estagi).*(farmacotecnic|farmacognos|fitoterap|plantas medicinais|farmacia hospitalar|bioprosp|cosmetolog|farmacobotan|analise (organica|qualitativa e quantitativa) dos farmac|tecnica instrumental farmac|fisica industrial farmac)/,
    "Farmacotécnica",
    { only: ["FAR", "FCE"] },
  ],
  [
    /protes|implantodont|oclusao|temporomandibular|dentistica/,
    "Prótese",
    { only: ["ODT"] },
  ],
  [
    /^(?!.*seminario).*(dietetic|dietoterap|terapia nutricional|producao de refeicoes|avaliacao alimentar|ciencias dos alimentos|analise de alimentos|educacao alimentar|fases da vida)/,
    "Dietética",
    { only: ["NUT"] },
  ],
  [
    /^(?!.*(cirurg|saude coletiva|epidemiolog|estagi|terapia ocupacional)).*(cuidado|saude bucal coletiva|assistencia farmaceutic|atencao farmaceutic|sistematizacao da assistencia|promocao da saude|educacao em saude|atencao a saude|saude familiar|saude do trabalhador|relacao medico-paciente|praticas de saude|praticas integradas em saude|terapias comunitarias|saude indigena)/,
    "Cuidado em saúde",
    { only: ["ENF", "FCE", "DSC", "FMD", "ODT", "FAR", "NUT"] },
  ],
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
 * of its unit, and the first theme found decides. A theme may narrow or exclude units.
 */
const THEMES: readonly Rule[] = [
  [/estagi/, "Estágio"],
  [
    /conclusao de curso|trabalho de conclusao|monografia|projeto final|projeto de gradua|trabalho final|dissertac|projeto de curso|trabalho de curso|diplomacao/,
    "Conclusão de curso",
  ],
  [
    /camara|conjunto|orquestra(l)?\b|\bbanda\b|\bcoral\b|\bcoro\b|ensamble/,
    "Câmara",
    { only: ["MUS"] },
  ],
  [
    /violino|\bviola\b|violoncelo|contrabaixo|violao|\bharpa\b|\bcordas\b/,
    "Cordas",
    { only: ["MUS"] },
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
    {
      except: [
        "CCA",
        "CEN",
        "ECO",
        "IDA",
        "LET",
        "LIP",
        "MUS",
        "SOL",
        "TEL",
        "VIS",
      ],
    },
  ],
  [/seminario|topicos? (especi|avanc|em )/, "Seminário"],
  [
    /animal|animais|ruminant|\baves\b|suin|equin|bovin|veterinar|zootec/,
    "Criação animal",
    { only: ["FAV", "FUP"] },
  ],
  [
    /^(?!.*(aguas|residuos|drenagem|arquite[rt]ura e urbanismo)).*(\burban|\bcidades?\b|habitacao)/,
    "Urbanismo",
    { except: ["ZOO"] },
  ],
  [/pratica|processual|criminal/, "Prática jurídica", { only: ["FDD"] }],
  [/\bturism|destinos|hospedagem/, "Turismo", { except: ["CET"] }],
  [
    /bioetica/,
    "Bioética",
    { only: ["BOT", "CBH", "CER", "CET", "ECL", "EFL", "FAV", "IQD", "FUP"] },
  ],
  [/\bcerrado\b/, "Cerrado", { except: ["CER"] }],
  [/astro|universo|cosmolog/, "Astronomia"],
  [
    /optica|fisica 4|fisica moderna|quantic|relatividade|atomica e molecular|espectroscopia|conforto ambiental luminoso/,
    "Óptica",
    { only: ["IFD", "IQD", "TEC", "FUP"] },
  ],
  [
    /termo(?!fluidos)|fisica 2|\bondas\b|\bcalor\b|transferencia de (energia|massa|calor)/,
    "Calor e ondas",
    { only: ["IFD", "IQD", "ENM", "ENC", "FUP"] },
  ],
  [
    /\bsolos?\b|geotecn|fertilidade|adubacao|fundacoes|pedologia|edafologia|barragens de terra/,
    "Solo",
    { except: ["MUS"] },
  ],
  [/\borganic/, "Orgânica", { only: ["IQD", "FUP"] }],
  [
    /topograf|geodes|cartograf|geoprocess|sensoriamento|sensores remotos|fotointerpret|fotogeologia|informac(oes|ao) geografica/,
    "Topografia",
  ],
  [
    /hidraulic|hidrolog|saneamento|\baguas?\b|esgoto|irrigac|hidric|limnologia|aquatic|drenagem|bacias hidrograficas|aquicultura/,
    "Água",
    { only: ["ENC", "FAV", "EFL", "ECL", "IQD", "FUP"] },
  ],
  [
    /projeto (de arquitetura|arquitetonico|paisagist|de paisagismo|de edificios|de instalacao predial)|modelagem (tridimensional|da informacao)|\bbim\b|maquete/,
    "Projeto de arquitetura",
    { only: ["PRO", "TEC", "TAU", "FAU", "ENC"] },
  ],
  [
    /plantas|vegeta|fruticultura|horticultura|culturas? (de |energetic|granif)|forrag|semente|fitopat|olericult|criptogamas|fanerofitic|cultivos consorciados|paisagismo|arborizacao|pos-colheita|biofertilizantes|inoculantes|biotecnologia agricola|agricultura de precisao/,
    "Plantas",
    { only: ["FAV", "FUP", "BOT", "EFL", "ECL", "PRO"] },
  ],
  [
    /madeira|silvicultur|dendrolog|dendrometria|celulose|dasonomia|produtos florestais|agroflorest|manejo florestal|inventario florestal|colheita e transporte florestal/,
    "Madeira",
    { only: ["EFL", "BOT", "TEC"] },
  ],
  [
    /climatolog|meteorolog|bioclimat|conforto termico|mudancas climaticas|mudancas ambientais globais|paleoclima/,
    "Clima",
    { only: ["GEA", "IGD", "FAV", "FUP", "ENC", "ECL", "TEC", "PRO"] },
  ],
  [
    /mineral|petrolog|cristalograf|gemolog|paleontolog|estratigraf|tectonic|rochas|sedimentar|geofisica|prospeccao|carste|geomorfologia|geoquimica/,
    "Minerais",
    { only: ["IGD", "GEA"] },
  ],
  [
    /agronegoci|agroindustri|agricultura familiar|comercializacao (agricola|de produtos agropecuarios)|produtos agropecuarios|producao agropecuaria|extensao rural|administracao rural|marketing rural|imoveis rurais|processos da industria de alimentos|carne|leite e derivados|producao de cerveja|cosmeticos/,
    "Agronegócio",
    { only: ["FAV", "FUP", "IQD"] },
  ],
  [
    /transporte(?! de calor)|rodovia|ferrovia|transito|trafego|paviment|mobilidade|estradas/,
    "Transportes",
    { only: ["ENC", "EFL", "CET"] },
  ],
  [
    /analitica|fisico-?quimica|cinetica quimica|equilibrios? quimic/,
    "Analítica",
    { only: ["IQD", "IGD"] },
  ],
  [
    /(?:^analise (?:\d|real|matem))|variavel complexa|equacoes diferenciais|metodos matematicos da fisica|fundamentos matematicos da fisica|fisica matematica/,
    "Sinais e análise",
    { only: ["MAT", "IFD", "IGD"] },
  ],
  [/\balgebra\b|teoria dos numeros/, "Álgebra", { only: ["MAT", "FUP"] }],
  [/geometria|topologia/, "Geometria", { only: ["MAT", "PRO", "FUP"] }],
  [
    /operacoes|logistic|qualidade(?! da agua)|\bproducao(?! vegetal| de cerveja)|fabricacao|manufatura|(?<!computacao aplicada aos )processos (quimicos|eletroliticos)|pesquisa operacional|organizacao industrial|reatores quimicos|engenharia do (produto|trabalho)|ergonomia|desenvolvimento de produto/,
    "Operações",
    { only: ["EPR", "ENC", "ENM", "IQD", "EST", "FAV", "FUP"] },
  ],
  [
    /redes neurais|aprendiz(agem|ado) (profunda|nao supervisionad)|linguagem natural|sistemas multiagente|processamento de imagens/,
    "Inteligência",
    { only: ["CIC", "EST", "IGD"] },
  ],
  [/seguranca/, "Segurança", { only: ["CIC", "ENE", "EPR"] }],
  [
    /\bredes?\b|teleinformatica|roteamento|cabeamento|protocolos de transporte/,
    "Redes",
    { only: ["CIC", "ENE"] },
  ],
  [/\bgrafos?\b/, "Grafos", { only: ["CIC", "MAT"] }],
  [
    /circuitos logicos|sistemas digitais|logica (computacional|matematica)|automatos|computabilidade|teoria da computacao|fundamentos teoricos da computacao/,
    "Digital · teoria",
    { only: ["CIC", "ENE", "MAT"] },
  ],
  [
    /engenharia de software|desenvolvimento de (aplicativos|jogos|software)/,
    "Desenvolvimento",
    { only: ["CIC", "ENE"] },
  ],
  [/estruturas? de dados|algoritmos/, "Estruturas 1", { only: ["CIC", "ENE"] }],
  [
    /sistemas operacionais|sistemas embarcados|sistemas de tempo real|software basico|compiladores|arquitetura de (computadores|processadores)|sistemas microprocessados|sistemas de informacao|simulacao de sistemas|suporte a decisao/,
    "Sistemas",
    { only: ["CIC", "ENE", "EPR"] },
  ],
  [
    /\bcontrole\b|automacao|comando numerico|robos|sistemas dinamicos|eventos discretos/,
    "Controle",
    { only: ["ENE", "ENM", "FTD"] },
  ],
  [
    /\bsinais\b|antenas|comunicacoes opticas|principios de comunicacao|vibracoes|aeroacustica|sismic|conforto sonoro/,
    "Sinais",
    { only: ["ENE", "ENM", "IGD", "TEC"] },
  ],
  [
    /eletromagnet|teoria eletromagnetica|metodos eletricos/,
    "Magnetismo",
    { only: ["ENE", "IFD", "IGD"] },
  ],
  [/biomassa/, "Combustíveis", { only: ["IQD", "EFL"] }],
  [
    /energia|sistemas de potencia|eletronica de potencia|conversao de energia/,
    "Energia",
    { only: ["ENE", "ENC", "EFL", "IGD", "FUP"] },
  ],
  [
    /fluidos?|turbulencia|hidraulicos e pneumaticos|maquinas hidraulicas|quantidade de movimento/,
    "Fluidos",
    { only: ["ENM", "IQD"] },
  ],
  [
    /materiais|metalurgia/,
    "Materiais",
    { only: ["ENC", "ENE", "ENM", "IQD", "IGD"] },
  ],
  [
    /motores|maquinas (termicas|agricolas|de elevacao)|mecanizacao agricola/,
    "Motores",
    { only: ["ENM", "FAV"] },
  ],
  [
    /metrologia|instrumentacao|analise instrumental/,
    "Medição",
    { only: ["ENM", "ENE", "IQD"] },
  ],
  [
    /desenho (tecnico|mecanico|arquitetonico|de arquitetura|e plastica)/,
    "Desenho técnico",
    { only: ["ENC", "ENM", "FAV", "IGD", "PRO"] },
  ],
  [
    /(?:^mecanica(?! quantica))|mecanica dos solidos|estatica aplicada|dinamica aplicada/,
    "Mecânica",
    { only: ["IFD", "ENC"] },
  ],
  [
    /computac(ao|ionais)|programacao(?! visual)|informatica basica|microinformatica/,
    "Programação",
    { only: ["EST", "ENE", "ENC", "IFD", "IGD", "IQD", "ICH"] },
  ],
  [
    /sistemas estruturais|tecnicas de construcao|construcoes rurais/,
    "Estruturas",
    { only: ["TEC", "FAV"] },
  ],
  [
    /ambient|ecolog|biodiversidade|residuos solidos|areas degradadas|ciclo de vida|conservacao/,
    "Ambiente",
    { only: ["ENC", "EFL", "FAV", "IQD", "FUP", "TEC"] },
  ],
  [
    /economic|economia|financas|comercio internacional/,
    "Economia",
    { only: ["ENC", "EFL", "EPR", "FAV", "GEA"] },
  ],
  [/historia da /, "História", { only: ["IFD", "TAU", "IGD", "IQD"] }],
  [/\bguitarra\b/, "Cordas", { only: ["MUS"] }],
  [
    /flauta|clarinet|saxofone|trompete|trombone|trompa|oboe|fagote|tuba|\bsopro|\bmetais\b|madeiras/,
    "Sopros",
    { only: ["MUS"] },
  ],
  [
    /\bpiano\b|teclado|\borgao\b|\bcravo\b|correpeti/,
    "Teclado",
    { only: ["MUS"] },
  ],
  [
    /percuss|\bbateria\b|ritmos brasileiros/,
    "Percussão",
    { only: ["MUS", "IDA"] },
  ],
  [
    /\bcanto\b|vocal|\bvoz\b|lirica|\bopera\b/,
    "Canto",
    { only: ["MUS", "CEN"] },
  ],
  [
    /teoria|harmonia|contraponto|percepcao|analise musical|composic|solfejo|arranjo|regencia|estruturacao musical|orquestracao/,
    "Partitura",
    { only: ["MUS"] },
  ],
  [/fotograf|fotojorn/, "Fotografia"],
  [/museo|\bmuseus?\b|patrimonio/, "Museu"],
  [
    /bibliotec|bibliograf|cataloga|classificacao(?! arquiv)|indexa|acervos\b|estudo de usuarios/,
    "Biblioteca",
    { only: ["FCI"] },
  ],
  [
    /roteiro|\bsom\b|\bradio\b|\baudio\b|sonor|acustica musical|tecnologia musical|musica e tecnologia/,
    "Roteiro e som",
    { only: ["DAP", "JOR", "FAC", "COM", "MUS"] },
  ],
  [/literat|poesia|poetic|romance|narrativa|quixote|cervantes/, "Literatura"],
  [
    /conversa|expressao oral|comunicacao oral|frances oral|fonetic|fonolog|pronuncia/,
    "Conversação",
    { only: ["LET", "LIP"] },
  ],
  [
    /\btextos?\b|redacao|\bleitura\b|escrita|producao de textos?/,
    "Escrita",
    { only: ["LET", "LIP", "JOR", "DAP"] },
  ],
  [
    /morfossintax|\bsintax|\bmorfolog|gramatic|lexic|semantic|pragmatic|filolog|diacronic|sociolinguist|variacao linguist|aquisicao de (primeira|lingua)|analise do discurso|corpora|\bcorpus\b/,
    "Gramática",
    { only: ["LET", "LIP"] },
  ],
  [
    /interpretacao teatral|encenac|direcao(?! de arte)|pratica de montagem|interpretacao e montagem|performance|\bcena\b|danca|recital|formas animadas/,
    "Palco",
    { only: ["CEN", "MUS"] },
  ],
  [/direcao de atores/, "Palco", { only: ["DAP"] }],
  [
    /pintura|escultura|gravura|\bdesenho\b|atelie|estudo da forma|maquete/,
    "Ateliê",
    { only: ["VIS", "DIN"] },
  ],
  [
    /programacao visual|design|analise grafica|processos graficos|direcao de arte|editoracao|comunicacao visual|planejamento grafico|projeto de produto|quadrinhos|animacao|multimeios|multimidia|edicao e montagem/,
    "Design gráfico",
    { only: ["DIN", "DAP", "JOR", "COM", "FCI", "LIP"] },
  ],
  [
    /\blogica\b|epistemolog|metafisic|fenomenolog|filosofia da ciencia|filosofia da linguagem|teorias filosoficas da linguagem/,
    "Lógica",
    { only: ["FIL"] },
  ],
  [
    /\betica\b|responsabilidade social/,
    "Ética",
    { only: ["FIL", "JOR", "COM", "SER", "POL"] },
  ],
  [
    /historia antiga|historia medieval|filosofia antiga|filosofia medieval|\blatim\b|\bgrego\b/,
    "História antiga",
    { only: ["HIS", "FIL", "LIP"] },
  ],
  [
    /\bbrasil|amazonia|historia regional/,
    "História do Brasil",
    { only: ["HIS", "MUS", "VIS", "SOL"] },
  ],
  [
    /multilateral|negociacoes internacionais|organizacoes internacionais|migrac|refugio|globalizac|conferencias internacionais|atlantico sul|latino-american|estudos comparados sobre as americas|nas americas|intercultural/,
    "Diplomacia",
    { only: ["IRI", "ELA", "LET"] },
  ],
  [
    /civilizacao|cultura (hispanica|e instituicoes|japonesa|popular)|sociedade japonesa|estudos culturais|etnograf|sociedades camponesas|historia da africa|historia da america|\bchina\b|\bafrica\b|america latina/,
    "Culturas",
    { only: ["LET", "HIS", "DAN", "IDA", "IRI"] },
  ],
  [
    /\bgenero\b|feminis|etnico-racia|antirracist|direitos humanos|cidadania|movimentos sociais|seguridade social|assistencia social|previdencia|politica(s)? socia|questao social|estratificacao social|violencia|envelhecimento/,
    "Políticas sociais",
    { only: ["SER", "SOL", "POL", "HIS", "FIL", "IRI", "LET", "FCI"] },
  ],
  [
    /historia da arte|historia da musica|historia da lingua|historia do cinema|historia do jornalismo|historia da arquivologia|historia da filosofia|historia das relacoes/,
    "História",
    {
      only: [
        "VIS",
        "MUS",
        "LET",
        "LIP",
        "DAP",
        "JOR",
        "FCI",
        "FIL",
        "IRI",
        "DIN",
      ],
    },
  ],
  [
    /legisla|\bdireito\b/,
    "Direito",
    { only: ["DAP", "JOR", "COM", "IRI", "FCI", "SOL"] },
  ],
  [
    /economia politica|comercio internacional|sistema financeiro/,
    "Economia",
    { only: ["IRI", "SER"] },
  ],
  [
    /politicas? publica|politicas? de comunicacao|politicas? linguistic|politica do idioma|filosofia politica|jornalismo politico|politica e estado|politica ambiental|politica comparada|politica internacional|politica e midia/,
    "Política",
    { only: ["CEN", "LIP", "JOR", "COM", "FIL", "ELA", "IRI"] },
  ],
  [/\bjornalis/, "Jornalismo", { only: ["COM"] }],
  [/comunicacao|assessoria/, "Comunicação", { only: ["JOR", "DAP"] }],
  [
    /\bgestao\b|planejamento|empreendedorismo|administracao publicitaria|gerenciamento/,
    "Administração",
    { only: ["COM", "JOR", "DAP", "FCI", "SER"] },
  ],
  [
    /sistemas de informacao|informatica|bases de dados|ciberespaco|cultura digital|lingua e programacao|\bweb\b|arte eletronica/,
    "Programação",
    { only: ["FCI", "LET", "COM", "JOR", "VIS"] },
  ],
  [/redes de informacao/, "Redes", { only: ["FCI"] }],
  [
    /educacao|docente/,
    "Educação",
    { only: ["CEN", "LIP", "SOL", "FIL", "FCI", "MUS"] },
  ],
  [/psicanalise/, "Psicologia", { only: ["VIS"] }],
  [/meio ambiente|natureza e cultura/, "Ambiente", { only: ["DAN", "HIS"] }],
  [
    /sociolog|arte e pensamento|publicidade e sociedade/,
    "Sociedade",
    { only: ["VIS", "DAP", "LET"] },
  ],
  [/antropologia/, "Antropologia", { only: ["FIL"] }],
  [/geolinguistica/, "Geografia", { only: ["LET"] }],
  [/linguistica/, "Linguística", { only: ["LET", "DAN"] }],
  [/jornalismo em tv|radio e tv|wrtv/, "Cinema", { only: ["JOR", "COM"] }],
  [/pre-projeto de tcc/, "Conclusão de curso", { only: ["COM"] }],
  [
    /metodos quantitativos|metodos qualitativos|metodos sociologicos/,
    "Pesquisa",
    { only: ["POL", "SOL"] },
  ],
  [
    /extensao|\bvivencias?\b|atividade integrad|integradora|integrativo/,
    "Extensão",
  ],
  [/infanti|infancia|crianca|alfabetiz|0 a 6 anos/, "Infância"],
  [/marketing|publicidade|propaganda|analise de mercado/, "Marketing"],
  [/internacional/, "Direito internacional", { only: ["FDD"] }],
  [/penal|criminolog|medicina legal/, "Direito penal", { only: ["FDD"] }],
  [
    /trabalho|previdenciari|legislacao social/,
    "Direito do trabalho",
    { only: ["FDD"] },
  ],
  [
    /tribut|direito financeiro|direito economico/,
    "Direito tributário",
    { only: ["FDD"] },
  ],
  [
    /comercial|empresarial|industrial|patentes|propriedade intelectual/,
    "Direito empresarial",
    { only: ["FDD", "CEL"] },
  ],
  [
    /filosofia do direito|sociologia juridica|historia do direito|etica e direito|experiencia juridica|teoria geral do processo|exame de proficiencia|instituicoes de direito/,
    "Teoria do Direito",
    { only: ["FDD"] },
  ],
  [
    /constitucion|direito publico|administrativ|teoria geral do estado|direito ambiental/,
    "Direito público",
    { only: ["FDD"] },
  ],
  [
    /civil|direito privado|contrat|familia|obrigac|sucess|coisas/,
    "Direito privado",
    { only: ["FDD", "ODT"] },
  ],
  [
    /financ|orcament|investiment|atuaria|politica fiscal|monetaria|teoria do lucro|economia da saude/,
    "Finanças",
    { only: ["ADM", "CCA", "ECO", "GPP", "FCE", "DSC"] },
  ],
  [
    /auditoria|pericia|controladoria|\bcustos\b|controle gerencial|contabilidade (gerencial|tributaria)|management accounting/,
    "Auditoria",
    { only: ["CCA", "ADM"] },
  ],
  [/brasil|contabilidade nacional/, "Economia do Brasil", { only: ["ECO"] }],
  [
    /historia econom|historia do pensamento|evolucao das ideias/,
    "História",
    { only: ["ECO"] },
  ],
  [
    /econometr|economia quantitativa|microeconomia|macroeconomia|metodos quantitativos|analise de dados/,
    "Econometria",
    { only: ["ECO", "ADM", "CCA"] },
  ],
  [
    /politicas? publicas?|administracao publica|setor publico|servicos publicos|compras publicas|governo|governanca|programas governamentais|democracia|gestao (em|de sistemas|estrategica|do trabalho|ambiente|e promocao).*saude|planejamento e programacao em saude|regulacao em saude|monitoramento e avaliacao em saude|gerenciamento dos servicos de saude/,
    "Gestão pública",
    { only: ["ADM", "GPP", "CCA", "ECO", "DSC", "FCE", "PAD", "FEF", "ENF"] },
  ],
  [
    /pessoas|comportamento organizacional|comportamento humano no trabalho|psicologia das organizac|psicologia do trabalho|lideranca|cultura organizacional|teletrabalho|desempenho|relacionamento interpessoal|ergonomia|treinamento e desenvolvimento|processo de trabalho|relacoes humanas|lgbt nas organizacoes/,
    "Pessoas",
    { only: ["ADM", "PST", "PAD", "FCE", "ENF", "FEF"] },
  ],
  [
    /estrategi|inovacao|negociacao|decisoes|decisao|decisorio|empreendedorismo|internacionalizacao|teorias organizacionais|analise organizacional|organizacoes|eficiencia e produtividade|gestao em educacao fisica|gestao de eventos|oficina de produtos|analise de projetos|desenvolvimento economico|crescimento economico|economia industrial|economia internacional/,
    "Estratégia",
    { only: ["ADM", "ECO", "CCA", "GPP", "CEL", "FEF"] },
  ],
  [
    /pratica desportiva|fisiologia do exercicio|treinamento fisico|musculacao|biomecanica|medidas e avaliacao em educacao fisica|anatomia aplicada|nutricionais aplicados|primeiros socorros|programas preventivos/,
    "Treinamento físico",
    { only: ["FEF"] },
  ],
  [
    /danca|expressao corporal|gimnic|capoeira|corpo e cultura|\blutas\b|aquaticas|atletismo|esportes coletivos|\bjogo\b|lazer|estudante-atleta|atividade motora adaptada|grupos especiais|meditacao/,
    "Corpo e dança",
    { only: ["FEF", "FMD"] },
  ],
  [
    /biotecnolog|enzimat|enzimolog|fermentac|bioprocess|protein|bioinformatic|biologia sintetic|nanobiotecnolog|metabol|celula|hereditariedade|processos vitais|manutencao da vida|biofisica|biosseguranca|fitopatolog|patologia vegetal|patologia florestal|nematolog/,
    "Biotecnologia",
    { only: ["CEL", "GEM", "FAR", "FCE", "FIT"] },
  ],
  [
    /evoluc|evolutiv|conservacao animal|invasoes biologicas|entomolog|invertebrad|vertebrad|repteis|biologia marinha|comportamento animal|diversidade animal|reproducao em mamiferos|cognicao animal|biodiversidade urbana/,
    "Evolução",
    { only: ["GEM", "ZOO", "CFS", "PPB"] },
  ],
  [
    /curricul|avaliacao escolar|organizacao da educacao|planejamento educacional|organizacoes educativas|historia da educacao|filosofia da educacao|sociologia da educacao|antropologia e educacao|educacao (basica|profissional|matematica|em geografia|em artes|e trabalho|de jovens|fisica escolar|fisica no ens|inclusiva|das relacoes etnico-raciais)|genero e educacao|psicologia escolar|pratica educacional/,
    "Currículo e escola",
    { only: ["FED", "MTC", "PAD", "TEF", "FEF", "PED", "ICB"] },
  ],
  [
    /psicoterap|psicanal|psicopatolog|psicodrama|personalidade|psicologia clinica|psicologia comunitaria|psicologia social|psicologia da saude|psicologia aplicada a saude|saude mental|psicossocia|analise do comportamento|terapia analitica|psicodiagnostico|rorschach|arteterapia|pratica terapeutica|medidas em psicologia/,
    "Psicoterapia",
    { only: ["PCL", "PPB", "PST", "FCE"] },
  ],
  [
    /desenvolvimento humano|desenvolvimento motor|desenvolvimento e aprendizagem|desenvolvimento e construcao|desenvolvimento e necessidades|aprendizagem motora|psicologia da educacao|psicologia cognitiva|neurocienc|neuropsicolog|percepcao|criatividade|psicofarmacolog|neurodesenvolvimento|psicologia do esporte|aprendizagem a edf|superdotacao/,
    "Desenvolvimento humano",
    { only: ["PED", "PPB", "TEF", "FCE", "FEF", "FMD"] },
  ],
  [/embriolog|biologia estrutural/, "Anatomia", { only: ["GEM"] }],
  [/histolog/, "Patologia", { only: ["GEM"] }],
  [/meio ambiente|ambiental/, "Ambiente", { only: ["ECO", "FCE"] }],
  [
    /sistemas de informac|informacao em saude/,
    "Sistemas",
    { only: ["ADM", "CCA", "FCE"] },
  ],
  [
    /filosofia e etica|filosofia e historia das ciencias/,
    "Filosofia",
    { only: ["CCA", "ICB"] },
  ],
  [/sociologia aplicada/, "Sociedade", { only: ["ADM"] }],
];

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const matches = ([words, , scope]: Rule, unit: string, text: string) =>
  words.test(text) &&
  (!scope ||
    ("only" in scope
      ? scope.only.includes(unit)
      : !scope.except.includes(unit)));

/** The name of the drawing for a course the atlas does not list by its code. */
export function subjectOf(code: string, name = ""): string | undefined {
  const unit = /^[A-Z]+/.exec(code)?.[0] ?? "";
  const text = plain(name);
  const rules = [...ANYWHERE, ...(MIXED[unit] ?? [])];
  const named = rules.find((rule) => matches(rule, unit, text))?.[1];
  if (named || !UNITS[unit]) return named;
  return THEMES.find((rule) => matches(rule, unit, text))?.[1] ?? UNITS[unit];
}
