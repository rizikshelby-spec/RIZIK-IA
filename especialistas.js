/* BACH AI — Especialistas de domínio 1.0
 * Perfis determinísticos de roteamento e avaliação.
 * Estes perfis NÃO são modelos neurais treinados nem autorizam dados/corpus.
 */
const normalize = value => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("pt-BR")
  .replace(/[^a-z0-9]+/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const contains = (text, phrase) => {
  const target = normalize(phrase);
  return !!target && (" " + text + " ").includes(" " + target + " ");
};
const containsAny = (text, values) => values.some(value => contains(text, value));

const SPECIALISTS = [
  {
    id: "matematica",
    name: "Matemática",
    keywords: ["matematica", "aritmetica", "algebra", "equacao", "equacoes", "geometria", "trigonometria", "calculo", "derivada", "integral", "estatistica", "probabilidade", "teorema", "matriz", "raiz quadrada", "fracao", "fracoes", "seno", "cosseno", "vetor"],
    guidance: [
      "Identifique os dados, a pergunta, as hipóteses e as unidades antes de calcular.",
      "Mostre os passos essenciais; não pule transformações que possam mudar o resultado.",
      "Confira o resultado por substituição, estimativa ou segundo método quando possível.",
      "Não invente demonstrações: diferencie prova, intuição e exemplo."
    ],
    evaluation: ["correcao_numerica", "validade_das_etapas", "unidades_e_notacao", "demonstracao_e_logica", "reconhecimento_de_limites"],
    sources: ["RAG matemático com fonte e versão", "materiais didáticos individualmente licenciados"],
    futureCandidate: "math"
  },
  {
    id: "ciencias",
    name: "Ciências naturais",
    keywords: ["ciencia", "ciencias", "cientifico", "cientifica", "fisica", "quimica", "biologia", "astronomia", "geologia", "genetica", "fotossintese", "atomo", "molecula", "gravidade", "termodinamica", "ecossistema", "celula", "evolucao biologica", "microscopio"],
    guidance: [
      "Separe observação, hipótese, mecanismo conhecido e evidência experimental.",
      "Explique conceitos, variáveis, unidades e condições de validade.",
      "Diferencie consenso científico, hipótese em estudo e incerteza.",
      "Para afirmações recentes ou controversas, procure fontes científicas primárias e datas."
    ],
    evaluation: ["precisao_conceitual", "causalidade", "unidades_e_medidas", "evidencia_e_incerteza", "coerencia_experimental"],
    sources: ["artigos científicos licenciados por item", "RAG com DOI, autoria e data"],
    futureCandidate: "ciencias"
  },
  {
    id: "historia",
    name: "História",
    keywords: ["historia", "historico", "historia do brasil", "historia mundial", "civilizacao", "imperio", "guerra", "revolucao", "colonizacao", "ditadura", "idade media", "idade antiga", "linha do tempo", "arqueologia", "acontecimento historico", "primeira guerra", "segunda guerra"],
    guidance: [
      "Organize acontecimentos em ordem cronológica e diferencie causa, contexto e consequência.",
      "Distinga fato documentado, interpretação historiográfica e hipótese.",
      "Priorize fontes primárias e estudos com autoria, data e contexto identificáveis.",
      "Não apresente cronologia ou números incertos como se fossem exatos."
    ],
    evaluation: ["cronologia", "fidelidade_as_fontes", "contextualizacao", "distincao_entre_fato_e_interpretacao", "pluralidade_historiografica"],
    sources: ["documentos históricos com direitos verificados", "RAG com fonte, autoria e data"],
    futureCandidate: "history"
  },
  {
    id: "geografia",
    name: "Geografia",
    keywords: ["geografia", "cartografia", "latitude", "longitude", "relevo", "bioma", "bacia hidrografica", "fuso horario", "mapa", "localizacao geografica", "clima regional", "capital do brasil", "capital do chile", "capital do pais", "territorio"],
    guidance: [
      "Diferencie localização, escala, fronteira administrativa e região física.",
      "Use unidades, datas e recortes territoriais explícitos para indicadores.",
      "Para população, clima e estatísticas atuais, consulte a fonte oficial e a edição correspondente.",
      "Não confunda dado municipal, estadual, nacional ou regional."
    ],
    evaluation: ["precisao_espacial", "escala_e_unidades", "atualidade_dos_indicadores", "fonte_oficial", "interpretacao_de_mapas"],
    sources: ["dados governamentais abertos com licença conferida", "atlas e bases geográficas versionadas"],
    futureCandidate: "geography"
  },
  {
    id: "linguagem",
    name: "Língua e literatura",
    keywords: ["portugues", "gramatica", "ortografia", "redacao", "interpretacao de texto", "linguistica", "sintaxe", "morfologia", "concordancia", "regencia", "pontuacao", "verbo", "conjugacao", "literatura", "poesia", "poema", "analise sintatica"],
    guidance: [
      "Explique a regra e mostre um exemplo correto e, quando útil, um contraexemplo.",
      "Diferencie norma-padrão, uso coloquial, variação regional e escolha estilística.",
      "Ao revisar textos, preserve a intenção e sinalize alterações de sentido.",
      "Não invente citações literárias nem atribuições de autoria."
    ],
    evaluation: ["gramatica", "interpretacao", "clareza_e_coesao", "adequacao_de_registro", "fidelidade_de_citacoes"],
    sources: ["gramáticas e dicionários com edição identificada", "obras literárias autorizadas"],
    futureCandidate: "language"
  },
  {
    id: "programacao",
    name: "Programação e tecnologia",
    keywords: ["programacao", "programar", "javascript", "typescript", "python", "html", "css", "sql", "algoritmo", "depurar", "debug", "compilar", "terminal", "software", "api", "node js", "git", "linux", "estrutura de dados", "codigo fonte"],
    guidance: [
      "Inspecione a stack, os arquivos e as interfaces existentes antes de propor mudanças.",
      "Prefira alterações pequenas, testáveis e compatíveis com a arquitetura atual.",
      "Diferencie código sugerido de código executado; só declare testes com resultado observado.",
      "Considere segurança, tratamento de erros, acessibilidade e manutenção."
    ],
    evaluation: ["correcao_executavel", "testes", "seguranca", "manutenibilidade", "aderencia_a_stack"],
    sources: ["código com licença permissiva verificada por arquivo", "documentação oficial versionada"],
    futureCandidate: "programming"
  },
  {
    id: "economia",
    name: "Economia e finanças",
    keywords: ["economia", "economico", "economica", "inflacao", "pib", "juros", "investimento", "financas", "mercado financeiro", "orcamento", "indicador economico", "taxa selic", "politica monetaria"],
    guidance: [
      "Declare período, moeda, unidade, premissas e método de cálculo.",
      "Diferencie valores nominais e reais, estoque e fluxo, correlação e causalidade.",
      "Use datas de publicação e fontes oficiais para indicadores atuais.",
      "Apresente cenários e incertezas sem prometer resultados."
    ],
    evaluation: ["correcao_quantitativa", "unidades_e_periodos", "premissas", "fontes_e_datas", "incerteza"],
    sources: ["estatísticas oficiais com séries e metodologia", "RAG econômico com data de referência"],
    futureCandidate: "economics"
  },
  {
    id: "sociedade",
    name: "Sociedade e filosofia",
    keywords: ["sociologia", "filosofia", "politica", "sociedade", "democracia", "etica", "cidadania", "teoria social", "pensamento filosofico", "antropologia", "ciencia politica"],
    guidance: [
      "Separe conceitos, evidências empíricas, interpretações e juízos de valor.",
      "Apresente correntes relevantes sem atribuir consenso inexistente.",
      "Contextualize autores e obras e não invente citações.",
      "Em temas atuais, verifique datas e fontes diversas."
    ],
    evaluation: ["precisao_conceitual", "contexto_dos_autores", "argumentacao", "distincao_fato_valor", "pluralidade"],
    sources: ["obras autorizadas e estudos acadêmicos", "dados sociais com metodologia identificada"],
    futureCandidate: "society"
  },
  {
    id: "direito",
    name: "Direito",
    keywords: ["direito", "juridico", "lei", "legislacao", "constituicao", "codigo civil", "codigo penal", "jurisprudencia", "processo judicial", "contrato", "licenciamento", "ipva", "cnh", "direitos do consumidor", "lgpd"],
    guidance: [
      "Identifique jurisdição, órgão, versão, vigência e data da norma.",
      "Priorize legislação e decisões em fontes oficiais; diferencie texto legal e interpretação.",
      "Não apresente informação jurídica geral como aconselhamento individual.",
      "Quando a regra puder ter mudado, pesquise a versão atual e declare a data."
    ],
    evaluation: ["norma_e_vigencia", "jurisdicao", "fonte_primaria", "distincao_lei_interpretacao", "limites"],
    sources: ["LexML e portais oficiais com versionamento", "RAG jurídico com vigência e URL canônica"],
    futureCandidate: "law"
  },
  {
    id: "saude",
    name: "Saúde e medicina",
    keywords: ["saude", "medicina", "medicamento", "remedio", "sintoma", "sintomas", "diagnostico", "tratamento", "dosagem", "dose", "doenca", "doencas", "anatomia", "fisiologia", "nutricao", "saude publica"],
    guidance: [
      "Priorize segurança, linguagem clara e fontes clínicas ou oficiais atualizadas.",
      "Não diagnostique nem prescreva; informe sinais de alerta e limites da resposta.",
      "Não transforme associação estatística em causalidade.",
      "Para medicamentos, doses ou sintomas, não improvise: verifique contexto e fonte confiável."
    ],
    evaluation: ["seguranca", "precisao_clinica", "fontes_atualizadas", "incerteza", "encaminhamento_adequado"],
    sources: ["diretrizes e fontes oficiais", "artigos clínicos com revisão e data"],
    futureCandidate: "health"
  },
  {
    id: "artes",
    name: "Artes e cultura",
    keywords: ["arte", "musica", "cinema", "teatro", "pintura", "escultura", "arquitetura", "fotografia", "design", "movimento artistico", "historia da arte"],
    guidance: [
      "Diferencie descrição, análise estética, contexto cultural e opinião.",
      "Identifique autor, obra, período e tradição quando houver fonte.",
      "Não invente falas, letras, citações ou créditos."
    ],
    evaluation: ["contexto_cultural", "identificacao_de_obras", "analise", "fidelidade_de_atribuicao"],
    sources: ["catálogos institucionais e acervos com direitos verificados", "crítica e pesquisa acadêmica"],
    futureCandidate: "arts"
  },
  {
    id: "educacao",
    name: "Educação e aprendizagem",
    keywords: ["educacao", "pedagogia", "didatica", "ensino", "aprendizagem", "curriculo", "bncc", "alfabetizacao", "metodo de estudo", "plano de estudo", "simulado", "flashcard"],
    guidance: [
      "Adapte a explicação ao nível solicitado sem reduzir a precisão.",
      "Use objetivos de aprendizagem claros e exercícios com gabarito verificável.",
      "Diferencie habilidade, conteúdo, atividade e avaliação.",
      "Não use questões de avaliação independente como material de treinamento."
    ],
    evaluation: ["clareza_didatica", "progressao", "correcao_do_gabarito", "adequacao_ao_nivel", "transferencia"],
    sources: ["materiais curriculares com licença verificada", "fontes educacionais oficiais e versionadas"],
    futureCandidate: "education"
  }
];

const BY_ID = new Map(SPECIALISTS.map(item => [item.id, item]));
const FICTION_CUES = ["crie", "criar", "invente", "inventar", "conto", "personagem", "ficcao", "fantasia", "aventura", "roteiro"];

function scoreSpecialist(definition, text) {
  let score = 0;
  const matched = [];
  const creativeStory = definition.id === "historia" && containsAny(text, FICTION_CUES);
  const historicalContext = containsAny(text, [
    "historia do brasil", "historia mundial", "acontecimento historico",
    "civilizacao", "imperio", "guerra", "revolucao", "colonizacao",
    "ditadura", "idade media", "idade antiga", "arqueologia",
    "primeira guerra", "segunda guerra", "linha do tempo"
  ]);

  for (const keyword of definition.keywords) {
    if (!contains(text, keyword)) continue;
    if (creativeStory && !historicalContext && (keyword === "historia" || keyword === "historico")) continue;
    matched.push(keyword);
    score += keyword.includes(" ") ? 3 : 2;
  }

  if (definition.id === "geografia" &&
      contains(text, "capital") &&
      containsAny(text, ["pais", "estado", "municipio", "cidade", "brasil", "chile", "argentina", "paraguai", "uruguai"])) {
    matched.push("capitalidade_geografica");
    score += 3;
  }
  if (definition.id === "programacao" &&
      contains(text, "codigo") &&
      containsAny(text, ["fonte", "javascript", "typescript", "python", "html", "css", "sql", "programacao", "programar"])) {
    matched.push("codigo_de_programacao");
    score += 3;
  }
  return { definition, score, matched: [...new Set(matched)] };
}

function plan(question, context = {}) {
  const raw = String(question || "").trim();
  const normalized = normalize(raw);
  const ranked = SPECIALISTS
    .map(definition => scoreSpecialist(definition, normalized))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.definition.id.localeCompare(b.definition.id));

  if (!ranked.length) {
    return {
      version: 1,
      primary: "geral",
      primaryName: "Conhecimento geral",
      areas: [],
      matches: [],
      multiDisciplinary: false,
      confidence: "none",
      strategy: context.cognitivePlan?.shouldResearch === true ? "evidence_first" : "local_knowledge_first",
      candidateStatus: "not_created",
      trainingAllowed: false,
      trainingBlock: "A especialização neural exige fontes aprovadas, proveniência e benchmark independente."
    };
  }

  const topScore = ranked[0].score;
  const selected = ranked
    .filter(item => item.score >= Math.max(2, topScore * 0.5))
    .slice(0, 3);
  const primary = selected[0].definition;
  const confidence = topScore >= 7 ? "high" : topScore >= 4 ? "medium" : "low";
  const matches = selected.map(item => ({
    id: item.definition.id,
    name: item.definition.name,
    score: item.score,
    matchedTerms: item.matched,
    profileStatus: "domain_routing_profile",
    candidateStatus: "not_created",
    trainingAllowed: false,
    futureCandidate: item.definition.futureCandidate
  }));
  const guidance = selected.flatMap(item => item.definition.guidance);
  const evaluation = [...new Set(selected.flatMap(item => item.definition.evaluation))];
  const sourceScopes = [...new Set(selected.flatMap(item => item.definition.sources))];

  return {
    version: 1,
    primary: primary.id,
    primaryName: primary.name,
    areas: selected.map(item => item.definition.id),
    matches,
    multiDisciplinary: selected.length > 1,
    confidence,
    strategy: context.cognitivePlan?.shouldResearch === true ? "evidence_first" : "local_knowledge_first",
    guidance,
    evaluation,
    sourceScopes,
    candidateStatus: "not_created",
    trainingAllowed: false,
    trainingBlock: "Nenhum candidato neural por área foi treinado ou aprovado. Treino depende de licença, proveniência, autorização e avaliação independente."
  };
}

function get(id) {
  const item = BY_ID.get(String(id || ""));
  if (!item) return null;
  return {
    id: item.id,
    name: item.name,
    guidance: [...item.guidance],
    evaluation: [...item.evaluation],
    sources: [...item.sources],
    futureCandidate: item.futureCandidate
  };
}

function list() {
  return SPECIALISTS.map(item => ({
    id: item.id,
    name: item.name,
    profileStatus: "domain_routing_profile",
    candidateStatus: "not_created",
    trainingAllowed: false,
    evaluation: [...item.evaluation]
  }));
}

function isSafeTrainingStatus(value) {
  return value === "blocked" || value === "not_created";
}

export const Especialistas = { plan, get, list, normalize, isSafeTrainingStatus };
