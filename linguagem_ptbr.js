/* Auditoria conservadora de português brasileiro.
 * Apenas sinaliza padrões de alta confiança; não reescreve nem inventa correções.
 */
const NON_PT = /^(?:en|en-us|english|ingles|es|es-es|espanol|fr|fr-fr|frances|de|de-de|alemao|it|it-it|italiano|ja|japanese|zh|chinese)$/i;
const PT_STOPWORDS = new Set("a o as os um uma uns umas de do da dos das em no na nos nas por para com sem e ou que se ao aos à às como qual quais quem quando onde porque pois mas mais menos muito muita muitos muitas pouco pouca poucos poucas já ainda também então seu sua seus suas este esta esse essa isso aquilo ele ela eles elas nós vocês eu tu me te lhe é são ser foi foram tem têm tinha tinham há haver".split(" ").map(word => word.normalize("NFD").replace(/[\u0300-\u036f]/g, "")));

function normalizeLanguage(value) {
  return String(value || "").trim().toLowerCase().replace(/_/g, "-");
}

function removeNonProse(value) {
  return String(value || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\]\([^)]*\)/g, ")")
    .replace(/\s+/g, " ")
    .trim();
}

function lexicalMetrics(text) {
  const prose = removeNonProse(text);
  const words = prose.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) || [];
  const contentWords = words.filter(word => word.length > 2 && !PT_STOPWORDS.has(word));
  const unique = new Set(contentWords);
  return {
    word_count: words.length,
    content_word_count: contentWords.length,
    unique_content_word_count: unique.size,
    content_lexical_diversity: contentWords.length ? Number((unique.size / contentWords.length).toFixed(4)) : null
  };
}

function audit(text, options = {}) {
  const raw = String(text || "").trim();
  const language = normalizeLanguage(options.language);
  if (NON_PT.test(language) || /^(?:pt|pt-br|portugu[eê]s|portugu[eê]s brasileiro)$/i.test(language) === false && language) {
    return { passed: true, skipped: true, language: language || "unspecified", issues: [] };
  }
  if (!raw) return { passed: false, skipped: false, language: "pt-BR", issues: ["resposta vazia"] };

  const prose = removeNonProse(raw);
  if (!prose || /^\s*[\[{][\s\S]*[\]}]\s*$/.test(prose)) {
    return { passed: true, skipped: true, language: "pt-BR", issues: [] };
  }

  const issues = [];
  const add = (code, message) => {
    if (!issues.some(item => item.code === code)) issues.push({ code, message });
  };

  if (/[�]|Ã[\u0080-\u00BF]|Â[\u0080-\u00BF]|â€[™œž“”‘’]/u.test(prose)) {
    add("encoding_corruption", "possível texto corrompido ou problema de codificação");
  }

  const spelling = [
    [/\bconcerteza\b/iu, "concerteza", "grafia incorreta; a forma padrão é “com certeza”"],
    [/\bmenas\b/iu, "menas", "forma não padrão; em português, use “menos”"],
    [/\bseje\b/iu, "seje", "forma verbal não padrão; a forma padrão é “seja”"],
    [/\besteje\b/iu, "esteje", "forma verbal não padrão; a forma padrão é “esteja”"],
    [/\bpob(?:le|re)ma\b/iu, "problema", "grafia incorreta; a forma padrão é “problema”"],
    [/\bprevil[eé]gio\b/iu, "privilégio", "grafia incorreta; a forma padrão é “privilégio”"],
    [/\bvoçe\b/iu, "você", "grafia incorreta; a forma padrão é “você”"],
    [/\benchergar\b/iu, "enxergar", "grafia incorreta; a forma padrão é “enxergar”"],
    [/\bmecher\b/iu, "mexer", "grafia incorreta; a forma padrão é “mexer”"],
    [/\bexcess[aã]o\b/iu, "exceção", "grafia incorreta; a forma padrão é “exceção”"],
    [/\bimpecilho\b/iu, "empecilho", "grafia incorreta; a forma padrão é “empecilho”"],
    [/\bderrepente\b/iu, "de repente", "as palavras são escritas separadamente: “de repente”"],
    [/\bapartir\b/iu, "a partir", "a expressão é escrita separadamente: “a partir”"],
    [/\bporisso\b/iu, "por isso", "a expressão é escrita separadamente: “por isso”"],
    [/\bmais\s+melhor\b/iu, "melhor", "comparativo redundante; prefira “melhor” ou “muito melhor”"]
  ];
  for (const [pattern, code, message] of spelling) {
    if (pattern.test(prose)) add("spelling_" + code, message);
  }

  const pluralSubjects = "(?:crianças|pessoas|alunos|alunas|meninos|meninas|mulheres|homens|plantas|máquinas|arquivos|ferramentas|opções|respostas|perguntas|ideias|frases|palavras|resultados|modelos|sistemas|dados)";
  const singularVerbs = "(?:é|está|foi|tem|faz|brinca|vai|pode|precisa|deve|consegue|funciona)";
  const agreement = new RegExp("\\b(?:as|os|essas|esses|aquelas|aqueles)\\s+" + pluralSubjects + "\\s+" + singularVerbs + "\\b", "iu");
  if (agreement.test(prose)) {
    add("subject_verb_agreement", "possível discordância entre sujeito plural e verbo no singular");
  }

  const singularSubjects = "(?:criança|pessoa|aluno|aluna|menino|menina|mulher|homem|planta|máquina|arquivo|ferramenta|opção|resposta|pergunta|ideia|frase|palavra|resultado|modelo|sistema|dado)";
  const pluralDeterminers = "(?:as|os|essas|esses|aquelas|aqueles|estas|estes|umas|uns)";
  if (new RegExp("\\b" + pluralDeterminers + "\\s+" + singularSubjects + "\\b", "iu").test(prose)) {
    add("noun_number_agreement", "possível discordância de número entre determinante plural e substantivo singular");
  }

  const feminineDeterminers = "(?:a|uma|essa|esta|aquela)";
  const masculineNouns = "(?:problema|sistema|tema|dia|mapa|planeta|idioma|programa|sintoma|clima)";
  if (new RegExp("\\b" + feminineDeterminers + "\\s+" + masculineNouns + "\\b", "iu").test(prose)) {
    add("noun_gender_agreement", "possível discordância de gênero entre determinante e substantivo");
  }

  if (/\ba\s+gente\s+(?:vamos|fomos|temos|somos|estamos)\b/iu.test(prose)) {
    add("a_gente_agreement", "“a gente” pede verbo na terceira pessoa do singular na norma-padrão");
  }

  if (/\bhá\s+(?:\d+|um|uma|dois|duas|três|quatro|cinco|vários|alguns|muitos)\s+(?:dia|dias|m[eê]s|meses|ano|anos)\s+atrás\b/iu.test(prose)) {
    add("time_redundancy", "“há” e “atrás” juntos criam redundância temporal");
  }
  if (/\bhouveram\s+(?:muitos|vários|alguns|dois|duas|três|\d+)\b/iu.test(prose)) {
    add("impersonal_haver", "no sentido de existir, o verbo “haver” é impessoal: use “houve”");
  }
  if (/\bfazem\s+(?:\d+|um|uma|dois|duas|três|quatro|cinco)\s+(?:dia|dias|m[eê]s|meses|ano|anos)\b/iu.test(prose)) {
    add("impersonal_fazer_time", "na indicação de tempo decorrido, use “faz” no singular");
  }

  return {
    passed: issues.length === 0,
    skipped: false,
    language: "pt-BR",
    issues,
    vocabulary: lexicalMetrics(prose)
  };
}

export const LinguagemPtBR = { audit, lexicalMetrics };
