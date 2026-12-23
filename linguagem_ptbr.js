/* Auditoria conservadora de português brasileiro.
 * Apenas sinaliza padrões de alta confiança; não reescreve nem inventa correções.
 */
const NON_PT = /^(?:en|en-us|english|ingles|es|es-es|espanol|fr|fr-fr|frances|de|de-de|alemao|it|it-it|italiano|ja|japanese|zh|chinese)$/i;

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

  if (/\ba\s+gente\s+(?:vamos|fomos|temos|somos|estamos)\b/iu.test(prose)) {
    add("a_gente_agreement", "“a gente” pede verbo na terceira pessoa do singular na norma-padrão");
  }

  if (/\bhá\s+(?:\d+|um|uma|dois|duas|três|quatro|cinco|vários|alguns|muitos)\s+(?:dia|dias|m[eê]s|meses|ano|anos)\s+atrás\b/iu.test(prose)) {
    add("time_redundancy", "“há” e “atrás” juntos criam redundância temporal");
  }

  return {
    passed: issues.length === 0,
    skipped: false,
    language: "pt-BR",
    issues
  };
}

export const LinguagemPtBR = { audit };
