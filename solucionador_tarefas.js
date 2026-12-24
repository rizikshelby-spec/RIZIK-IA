/*
 * BACH AI — solucionador de tarefas verificáveis
 * Regras gerais e conservadoras. Não treina pesos nem usa serviços externos.
 */
const normalize = value => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/\s+/g, " ")
  .trim();

const answer = (texto, tipo) => ({
  texto: String(texto),
  origem: "🧩 solucionador determinístico",
  tipo
});

const NUMBER_WORDS = new Map([
  ["um",1],["uma",1],["dois",2],["duas",2],["tres",3],["quatro",4],
  ["cinco",5],["seis",6],["sete",7],["oito",8],["nove",9],["dez",10],
  ["onze",11],["doze",12],["treze",13],["quatorze",14],["catorze",14],
  ["quinze",15],["dezesseis",16],["dezessete",17],["dezoito",18],
  ["dezenove",19],["vinte",20]
]);

function parseNumber(value) {
  const raw = String(value ?? "").trim().replace(/[^\d,.-]/g, "");
  if (!raw) return null;
  let normalized = raw;
  if (raw.includes(",")) normalized = raw.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(raw)) normalized = raw.replace(/\./g, "");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function parseCount(value) {
  const key = normalize(value).replace(/[.,!?;:]+$/g, "");
  if (/^\d+$/.test(key)) return Number(key);
  return NUMBER_WORDS.get(key) ?? null;
}

function fmt(value, max = 3) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: max }).format(Number(value));
}
function money(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL",
    minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(Number(value));
}

function findCurrency(text) {
  const match = String(text).match(/R\$\s*([\d.]+(?:,\d{1,2})?)/i);
  if (match) return parseNumber(match[1]);
  return null;
}


function solveGroupedQuantity(text) {
  const raw = String(text);
  const group = raw.match(
    /\b(?:tenho|h[aá]|existem|comprei|recebi|s[aã]o)\s+(\d+)\s+(caixas?|pacotes?|cestos?|sacos?|cartelas?|grupos?)\b/iu
  );
  if (!group) return null;

  const singular = group[2].toLowerCase().replace(/s$/, "");
  const eachPattern = new RegExp(
    "\\bcada\\s+(?:" + singular + ")\\s+(?:tem|cont[eé]m|possui)\\s+(\\d+)\\s+([\\p{L}]+)",
    "iu"
  );
  const each = raw.match(eachPattern) || raw.match(
    /\b(\d+)\s+([\p{L}]+)\s+(?:em\s+)?cada\s+(?:caixa|pacote|cesto|saco|cartela|grupo)s?\b/iu
  ) || raw.match(/\b(?:com|de)\s+(\d+)\s+([\p{L}]+)\s+cada\b/iu);
  if (!each) return null;

  const perGroup = Number(each[1]);
  const unit = String(each[2] || "unidades").trim();
  const total = Number(group[1]) * perGroup;
  const removal = raw.match(
    /\b(?:bebo|bebi|usei|retirei|consumi|gastei|vendi|perdi|doei|foram\s+usadas?)\s+(\d+)\b/iu
  );
  if (!Number.isSafeInteger(total) || total < 0) return null;

  if (!removal) {
    if (!/\b(?:quant[oa]s?|total|ao\s+todo)\b/iu.test(raw)) return null;
    return answer(
      "Há " + group[1] + " " + group[2] + " com " + perGroup +
      " " + unit + " cada: " + group[1] + " × " + perGroup + " = **" + total + "** " + unit + ".",
      "contagem_de_quantidades"
    );
  }

  const used = Number(removal[1]);
  const remaining = total - used;
  if (!Number.isSafeInteger(remaining) || remaining < 0) return null;
  if (!/\b(restam|restar|sobram|sobrar|quant[oa]s?)\b/iu.test(raw)) return null;
  return answer(
    "Total inicial: " + group[1] + " × " + perGroup + " = " + total + ". " +
    "Depois de retirar " + used + ": " + total + " − " + used +
    " = **" + remaining + "** unidades restantes.",
    "contagem_de_quantidades"
  );
}

function solveFractionOf(text) {
  const raw = normalize(text);
  if (!/\b(quanto|calcule|calcular|resolva|resultado|valor)\b/.test(raw)) return null;
  const numeric = raw.match(/\b(\d+)\s*\/\s*(\d+)\s+de\s+(\d+(?:[.,]\d+)?)\b/);
  const words = new Map([
    ["metade", [1,2]], ["um quarto", [1,4]], ["uma quarta parte", [1,4]],
    ["dois quartos", [2,4]], ["tres quartos", [3,4]],
    ["um terco", [1,3]], ["dois tercos", [2,3]],
    ["um quinto", [1,5]], ["dois quintos", [2,5]], ["tres quintos", [3,5]],
    ["um sexto", [1,6]], ["cinco sextos", [5,6]],
    ["um decimo", [1,10]], ["tres decimos", [3,10]]
  ]);
  let numerator, denominator, baseRaw;
  if (numeric) {
    numerator = Number(numeric[1]);
    denominator = Number(numeric[2]);
    baseRaw = numeric[3];
  } else {
    const phrase = [...words.keys()].sort((a,b)=>b.length-a.length)
      .find(item => raw.includes(item + " de "));
    if (!phrase) return null;
    const escapedPhrase = phrase.split(" ").join("\\s+");
    const match = raw.match(new RegExp(escapedPhrase + "\\s+de\\s+(\\d+(?:[.,]\\d+)?)", "i"));
    if (!match) return null;
    [numerator, denominator] = words.get(phrase);
    baseRaw = match[1];
  }

  const base = parseNumber(baseRaw);
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) ||
      numerator < 0 || denominator <= 0 || numerator > denominator || base === null) return null;
  const unit = base / denominator;
  const value = unit * numerator;
  if (!Number.isFinite(value)) return null;
  return answer(
    "Divida " + fmt(base) + " por " + denominator + ": " + fmt(unit) +
    ". Depois multiplique por " + numerator + ": " + fmt(unit) +
    " × " + numerator + " = **" + fmt(value) + "**.",
    "calculo_de_fracao"
  );
}

const UNIT_FACTORS = new Map([
  ["km", ["quilômetros", 1000]], ["quilometro", ["quilômetros", 1000]],
  ["quilometros", ["quilômetros", 1000]], ["m", ["metros", 1]],
  ["metro", ["metros", 1]], ["metros", ["metros", 1]],
  ["cm", ["centímetros", 0.01]], ["centimetro", ["centímetros", 0.01]],
  ["centimetros", ["centímetros", 0.01]], ["mm", ["milímetros", 0.001]],
  ["milimetro", ["milímetros", 0.001]], ["milimetros", ["milímetros", 0.001]]
]);

function solveMetricConversion(text) {
  const raw = normalize(text);
  const match = raw.match(
    /\b(\d+(?:[.,]\d+)?)\s*(km|quilometros?|m|metros?|cm|centimetros?|mm|milimetros?)\s+para\s+(km|quilometros?|m|metros?|cm|centimetros?|mm|milimetros?)\b/
  );
  if (!match || !/\b(converta|converter|conversao)\b/.test(raw)) return null;
  const value = parseNumber(match[1]);
  const from = UNIT_FACTORS.get(match[2]);
  const to = UNIT_FACTORS.get(match[3]);
  if (value === null || !from || !to) return null;
  const converted = value * from[1] / to[1];
  const rawConverted = Number.isInteger(converted)
    ? String(converted)
    : String(Number(converted.toPrecision(12)));
  return answer(
    fmt(value) + " " + from[0] + " = **" + fmt(converted) + " " + to[0] + "**. " +
    "Valor numérico sem formatação: " + rawConverted + ". " +
    "Fator de conversão aplicado: " + fmt(from[1] / to[1]) + ".",
    "conversao_de_unidades"
  );
}

function solveOrderRelation(text) {
  const raw = String(text);
  if (!/\b(primeiro|primeira|ultimo|ultima|ordem|sequencia|chegou|entrou|antes|depois)\b/i.test(raw)) return null;

  const edges = [];
  const participants = new Set();
  const addEdge = (before, after) => {
    const a = String(before || "").trim();
    const b = String(after || "").trim();
    if (!a || !b || a.toLocaleLowerCase("pt-BR") === b.toLocaleLowerCase("pt-BR")) return;
    participants.add(a);
    participants.add(b);
    edges.push([a, b]);
  };

  // Relações explícitas: "A chegou antes de B" ou "A chegou depois de B".
  const relationPattern = /\b([\p{Lu}][\p{L}'-]+)\s+(?:(?:chegou|entrou|saiu|apareceu|terminou|ficou|veio)\s+)?(antes|depois)\s+de\s+([\p{Lu}][\p{L}'-]+)\b/giu;
  for (const match of raw.matchAll(relationPattern)) {
    if (normalize(match[2]) === "antes") addEdge(match[1], match[3]);
    else addEdge(match[3], match[1]);
  }

  // Relação composta: "X veio depois de Y, mas antes de Z".
  const compound = raw.match(
    /\b([\p{Lu}][\p{L}'-]+)\s+(?:chegou|entrou|saiu|apareceu|terminou|ficou|veio)\s+depois\s+de\s+([\p{Lu}][\p{L}'-]+)[,;]?\s+mas\s+antes\s+de\s+([\p{Lu}][\p{L}'-]+)/iu
  );
  if (compound) {
    addEdge(compound[2], compound[1]);
    addEdge(compound[1], compound[3]);
  }

  // Ordem explícita por posição, com pessoas identificadas no mesmo enunciado.
  const positionPattern = /\b([\p{Lu}][\p{L}'-]+)\s+(?:chegou|ficou|terminou)\s+(primeir[oa]|por\s+últim[oa]|por\s+ultimo)\b/giu;
  let firstPosition = null, lastPosition = null;
  for (const match of raw.matchAll(positionPattern)) {
    const position = normalize(match[2]);
    participants.add(match[1]);
    if (position.startsWith("primeir")) firstPosition = match[1];
    else lastPosition = match[1];
  }
  if (firstPosition) {
    for (const name of participants) if (name !== firstPosition) addEdge(firstPosition, name);
  }
  if (lastPosition) {
    for (const name of participants) if (name !== lastPosition) addEdge(name, lastPosition);
  }

  if (participants.size < 2 || edges.length < participants.size - 1) return null;

  const names = [...participants];
  const outgoing = new Map(names.map(name => [name, new Set()]));
  const indegree = new Map(names.map(name => [name, 0]));
  for (const [before, after] of edges) {
    if (!outgoing.has(before) || !outgoing.has(after) || outgoing.get(before).has(after)) continue;
    outgoing.get(before).add(after);
    indegree.set(after, indegree.get(after) + 1);
  }

  // Só responde quando existe uma única ordenação topológica; ciclos ou empates
  // significam que as relações ainda não determinam uma sequência completa.
  const orders = [];
  function enumerate(prefix, degree, remaining) {
    if (orders.length > 1) return;
    if (prefix.length === names.length) {
      orders.push(prefix.slice());
      return;
    }
    const available = remaining.filter(name => degree.get(name) === 0 && !prefix.includes(name));
    for (const name of available) {
      const nextDegree = new Map(degree);
      for (const target of outgoing.get(name)) nextDegree.set(target, nextDegree.get(target) - 1);
      enumerate([...prefix, name], nextDegree, remaining);
      if (orders.length > 1) return;
    }
  }
  enumerate([], indegree, names);
  if (orders.length !== 1) return null;

  const order = orders[0];
  return answer(
    "A ordem determinada pelas relações é: " +
    order.map((name, index) => (index + 1) + "º " + name).join("; ") + ".",
    "relacao_de_ordem"
  );
}

function solveAgeRelation(text) {
  const raw = String(text);
  const match = raw.match(
    /([\p{Lu}][\p{L}'-]+)\s+tem\s+(\d+)\s+anos[,]?\s+e\s+([\p{Lu}][\p{L}'-]+)\s+tem\s+o\s+dobro\s+da\s+idade(?:\s+dele|\s+dela)?(?:[,. ;]+(?:daqui\s+a\s+(\d+)\s+anos))?/iu
  );
  if (!match || !/\b(quantos?\s+anos|idade)\b/i.test(raw)) return null;
  const [, younger, rawAge, older, rawFuture] = match;
  const age = Number(rawAge);
  const future = Number(rawFuture || 0);
  if (!Number.isSafeInteger(age) || !Number.isSafeInteger(future) || age < 0 || future < 0) return null;
  return answer(
    "Hoje, " + older + " tem o dobro de " + younger + ": 2 × " + age +
    " = " + (age * 2) + " anos. Daqui a " + future + " anos, terá " +
    (age * 2 + future) + " anos.",
    "relacao_de_idade"
  );
}

function solveLogic(text) {
  const raw = String(text);
  const all = [...raw.matchAll(/\bTodos?\s+(?:os|as)\s+([\p{L}\s-]+?)\s+s[aã]o\s+([\p{L}\s-]+?)[.!?]/giu)];
  const some = raw.match(/\b(?:alguns?|algumas?)\s+(?:os|as)?\s*([\p{L}\s-]+?)\s+s[aã]o\s+([\p{L}\s-]+?)[.!?]/iu);
  if (!/\b(concluir|conclus[aã]o|podemos|inferir|resulta|implica)\b/i.test(raw)) return null;

  if (all.length >= 2) {
    const firstRaw = all[0].slice(1);
    const secondRaw = all[1].slice(1);
    const first = firstRaw.slice(0, 2).map(normalize);
    const second = secondRaw.slice(0, 2).map(normalize);
    const subset = first[0].trim();
    const middle = first[1].trim();
    const secondSubject = second[0].trim();
    const conclusion = second[1].trim();
    const subsetDisplay = firstRaw[0].trim();
    const middleDisplay = firstRaw[1].trim();
    const conclusionDisplay = secondRaw[1].trim();
    if (subset && middle && secondSubject && conclusion &&
        (middle === secondSubject || middle.includes(secondSubject) || secondSubject.includes(middle))) {
      return answer(
        "Pelas duas premissas universais, todos os " + subsetDisplay + " pertencem ao grupo " +
        middleDisplay + ", e todos os " + middleDisplay + " pertencem ao grupo " + conclusionDisplay +
        ". Portanto, podemos concluir que todos os " + subsetDisplay + " são " + conclusionDisplay +
        ". Isso não afirma, por si só, que esse grupo exista.",
        "silogismo_universal"
      );
    }
  }

  const first = raw.match(/\bTodos?\s+(?:os|as)\s+([\p{L}\s-]+?)\s+s[aã]o\s+([\p{L}\s-]+?)[.!?]/iu);
  if (!first || !some) return null;
  const subset = normalize(first[1]).trim();
  const superset = normalize(first[2]).trim();
  const someGroup = normalize(some[1]).trim();
  const property = normalize(some[2]).trim();
  if (!subset || !superset || !someGroup || !property) return null;
  if (!superset.includes(someGroup) && !someGroup.includes(superset)) return null;
  return answer(
    "Não é possível concluir que alguns " + first[1].trim() + " tenham a propriedade " +
    some[2].trim() + ". A segunda premissa fala de parte do grupo " + first[2].trim() +
    ", mas não afirma que esses elementos pertencem ao subgrupo " + first[1].trim() + ".",
    "inferencia_logica"
  );
}

function solveDiscountOrIncrease(text) {
  const raw = String(text);
  const normalized = normalize(raw);
  const amount = findCurrency(raw);
  const percentage = raw.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (amount === null || !percentage) return null;
  const rate = parseNumber(percentage[1]);
  if (rate === null || rate < 0 || rate > 10000) return null;
  if (/\b(desconto|descontar|reducao|reduzir)\b/.test(normalized)) {
    if (rate > 100) return null;
    const discount = amount * rate / 100;
    const finalAmount = amount - discount;
    return answer(
      "O desconto é " + money(discount) + ". O preço final é " +
      money(finalAmount) + " (" + money(amount) + " − " + money(discount) + ").",
      "calculo_de_desconto"
    );
  }
  if (/\b(aumento|aumentar|reajuste|acrescimo)\b/.test(normalized)) {
    const increase = amount * rate / 100;
    const finalAmount = amount + increase;
    return answer(
      "O aumento é " + money(increase) + ". O novo preço é " +
      money(finalAmount) + " (" + money(amount) + " + " + money(increase) + ").",
      "calculo_de_aumento"
    );
  }
  return null;
}

function solveProgramming(text) {
  const raw = String(text);
  const fn = raw.match(/\b(?:fun[cç][aã]o|function)\s+(?:(?:javascript|chamada|chamado|called|named)\s+)*([A-Za-z_$][\w$]*)\b/i);
  if (fn && /\b(dois\s+n[uú]meros|dois\s+valores|two\s+numbers|two\s+values)\b/i.test(raw) &&
      /\b(?:som\w*|add\w*|sum|multiplic\w*|multiply|produto|product|subtra\w*|subtract|diferen[cç]a|difference)\b/i.test(raw)) {
    const n = normalize(raw);
    const operator = /\b(?:multiplic\w*|produto)\b/.test(n) ? "*" :
      /\b(?:subtra\w*|diferenca)\b/.test(n) ? "-" : "+";
    const name = fn[1];
    const a = 13, b = 5;
    const expected = operator === "*" ? a * b : operator === "-" ? a - b : a + b;
    const code = "function " + name + "(a, b) {\n  return a " + operator + " b;\n}\n\n" +
      "console.assert(" + name + "(" + a + ", " + b + ") === " + expected + ");";
    return answer(
      "Uma implementação possível:\n\n" + code +
      "\n\nA função recebe dois argumentos e o teste confere o resultado.",
      "geracao_de_codigo"
    );
  }
  const conditional = raw.match(/\bif\s*\(([^)]*)\)/i);
  if (conditional && /\b(erro|errado|problema|corrija|corrigir|comparar|comparacao)\b/i.test(raw)) {
    const condition = conditional[1];
    const assignment = condition.match(/(^|[^=!<>])([A-Za-z_$][\w$]*)\s*=\s*([^=][\s\S]*|$)/);
    if (!assignment) return null;
    const corrected = condition.replace(
      /(^|[^=!<>])([A-Za-z_$][\w$]*)\s*=\s*([^=][\s\S]*|$)/,
      "$1$2 === $3"
    );
    return answer(
      "O operador = realiza atribuição: grava um valor em uma variável. Para fazer uma comparação de igualdade sem alterar a variável, use === (igualdade estrita).\n\n" +
      "if (" + corrected + ") {\n  // bloco executado quando a condição for verdadeira\n}",
      "revisao_de_codigo"
    );
  }
  return null;
}

function solveContextMemory(text, context = {}) {
  const raw = String(text);
  const n = normalize(raw);
  if (!/\b(projeto|contexto)\b/.test(n) ||
      !/\b(nome|chama|idioma|lingua|responder)\b/.test(n)) return null;
  const history = Array.isArray(context.history) ? context.history : [];
  const messages = history.filter(item => item && item.type === "user")
    .map(item => String(item.text || item.content || ""));
  const source = messages.join("\n");
  const projectPattern = /\bprojeto\s+(?:se chama|chamado|nome e)\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][\p{L}\d_-]{1,40})/iu;
  const languagePattern = /\b(?:(?:responder|respostas?)\s+em|respostas?\s+devem\s+ser\s+em|deve\s+responder\s+em)\s+(portugues(?: brasileiro| do brasil)?|pt[- ]?br|ingles|espanhol|frances|italiano)\b/i;
  const project = source.match(projectPattern);
  const language = normalize(source).match(languagePattern);
  const currentProject = raw.match(projectPattern);
  const currentLanguage = normalize(raw).match(languagePattern);
  const projectName = currentProject?.[1] || project?.[1];
  const languageCode = currentLanguage?.[1] || language?.[1];
  const languageLabels = {
    "portugues brasileiro": "português brasileiro (pt-BR)",
    "portugues do brasil": "português brasileiro (pt-BR)",
    "portugues": "português",
    "pt-br": "português brasileiro (pt-BR)",
    "pt br": "português brasileiro (pt-BR)",
    "ingles": "inglês",
    "espanhol": "espanhol",
    "frances": "francês",
    "italiano": "italiano"
  };
  if (!projectName && !languageCode) return null;
  const details = [];
  if (projectName) details.push("Projeto: **" + projectName + "**");
  if (languageCode) details.push("Idioma de resposta: **" + (languageLabels[languageCode] || languageCode) + "**");
  return answer(details.join(". ") + ".", "recuperacao_de_contexto");
}

function solveGrammar(text) {
  const n = normalize(text);
  if (!/\b(corrija|corrigir|concordancia|gramatica)\b/.test(n)) return null;
  const quoted = String(text).match(/['“"]([^'”"]{8,240})['”"]/);
  if (!quoted) return null;
  const match = quoted[1].match(/^\s*(as|os)\s+([\p{L}-]+)\s+([\p{L}]+)([\s\S]*)$/iu);
  if (!match) return null;
  const article = match[1].toLowerCase();
  let noun = match[2];
  const verb = match[3].toLowerCase();
  const pluralVerbs = new Map([
    ["brinca","brincam"],["vai","vão"],["tem","têm"],["vem","vêm"],
    ["é","são"],["faz","fazem"],["diz","dizem"],["está","estão"],
    ["pode","podem"],["quer","querem"],["fica","ficam"],["corre","correm"]
  ]);
  const pluralVerb = pluralVerbs.get(verb) ||
    (/a$/.test(verb) ? verb.slice(0, -1) + "am" :
      /e$/.test(verb) ? verb.slice(0, -1) + "em" : null);
  if (!pluralVerb) return null;
  if (!/(s|es|is)$/.test(noun)) noun += /[r-z]$/i.test(noun) ? "es" : "s";
  const corrected = article.charAt(0).toUpperCase() + article.slice(1) + " " + noun + " " + pluralVerb + match[4];
  return answer(
    "Correção: **" + corrected.trim() + "**. O sujeito está no plural, por isso o verbo também deve concordar no plural.",
    "correcao_gramatical"
  );
}

function respond(text, context = {}) {
  const raw = String(text ?? "").trim();
  if (!raw || raw.length > 4000 || raw.startsWith("/")) return null;
  const handlers = [
    solveContextMemory,
    solveProgramming,
    solveMetricConversion,
    solveDiscountOrIncrease,
    solveGroupedQuantity,
    solveFractionOf,
    solveAgeRelation,
    solveLogic,
    solveOrderRelation,
    solveGrammar,
  ];
  for (const handler of handlers) {
    try {
      const value = handler(raw, context);
      if (value?.texto && value.texto.trim()) return value;
    } catch {
      // Um solucionador falho nunca deve interromper o roteador do chat.
    }
  }
  return null;
}

export const SolucionadorTarefas = { responder: respond };
