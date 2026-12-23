/* Inferência condicional determinística de escopo limitado.
 * Reconhece modus ponens, modus tollens, afirmação do consequente
 * e negação do antecedente. Não tenta resolver lógica livre.
 */
const normalize = value => String(value || "")
  .toLowerCase()
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const cleanSentence = value => String(value || "").trim().replace(/[.!?]+$/g, "").trim();

function splitSentences(value) {
  return (String(value || "").match(/[^.!?\n]+[.!?]?/g) || [])
    .map(cleanSentence)
    .filter(Boolean);
}

function parseConditionalRule(value) {
  const sentence = cleanSentence(value);
  const match = sentence.match(/^se\s+(.+?),\s*(?:(?:ent[aã]o)\s+)?(.+)$/i);
  if (!match) return null;

  const antecedent = cleanSentence(match[1]);
  const consequent = cleanSentence(match[2]);
  const a = normalize(antecedent);
  const b = normalize(consequent);
  if (!a || !b || a === b || a.length > 180 || b.length > 180) return null;
  return { antecedent, consequent, normalizedAntecedent: a, normalizedConsequent: b };
}

function removeOneNegation(value) {
  const words = String(value || "").split(" ");
  const index = words.indexOf("nao");
  if (index < 0) return null;
  words.splice(index, 1);
  return words.join(" ").trim();
}

function differsOnlyByNegation(left, right) {
  return removeOneNegation(left) === right || removeOneNegation(right) === left;
}

function capitalize(value) {
  const text = String(value || "").trim();
  return text ? text[0].toLocaleUpperCase("pt-BR") + text.slice(1) : text;
}

function makeResult(text, inference) {
  return {
    texto: text,
    origem: "🧠 lógica condicional determinística",
    ultimoTema: "lógica condicional",
    value: { inference }
  };
}

function resolve(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > 600) return null;

  const sentences = splitSentences(raw);
  if (sentences.length < 3) return null;

  const rule = parseConditionalRule(sentences[0]);
  if (!rule) return null;

  const query = normalize(sentences.slice(2).join(" "));
  if (!/\b(conclus|infer|deduz|resultado|explica|acontece|valido|possivel|pode concluir)\w*/.test(query)) return null;

  let fact = normalize(sentences[1]);
  fact = fact.replace(/^(?:o fato e que|foi informado que|sabemos que|considere que)\s+/, "");
  if (!fact || fact.length > 180) return null;

  const { normalizedAntecedent: a, normalizedConsequent: b } = rule;

  if (fact === a) {
    return makeResult(
      "Conclusão válida (modus ponens): " + capitalize(rule.consequent) +
      ". A regra liga o antecedente à consequência, e o antecedente foi confirmado.",
      "modus_ponens"
    );
  }

  if (differsOnlyByNegation(fact, b)) {
    return makeResult(
      "Conclusão válida (modus tollens): o antecedente não é verdadeiro. " +
      "Se o antecedente fosse verdadeiro, a consequência ocorreria; como a consequência foi negada, " +
      "a regra permite negar o antecedente.",
      "modus_tollens"
    );
  }

  if (fact === b) {
    return makeResult(
      "Não é possível concluir que o antecedente ocorreu. A regra diz que ele implica a consequência, " +
      "mas observar a consequência não prova a causa; outras situações podem produzi-la.",
      "affirming_the_consequent"
    );
  }

  if (differsOnlyByNegation(fact, a)) {
    return makeResult(
      "Não é possível concluir que a consequência não ocorreu. A regra mostra que o antecedente é " +
      "suficiente para a consequência, mas não afirma que seja a única maneira de ela acontecer.",
      "denying_the_antecedent"
    );
  }

  return null;
}

export const LogicaCondicional = { resolve };
