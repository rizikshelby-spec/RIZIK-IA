/*
 * BACH AI — solucionador de tarefas verificáveis
 * Regras gerais e conservadoras. Não treina pesos nem usa serviços externos.
 */
import { Intelligence } from "./intelligence.js";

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

function independentlyVerified(expression, expected) {
  try {
    const actual = Intelligence.calculate(String(expression));
    const tolerance = Math.max(1e-12, Math.abs(expected) * 1e-10);
    return Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance;
  } catch {
    return false;
  }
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
  const total = Number(group[1]) * perGroup;
  if (!independentlyVerified(group[1] + " * " + perGroup, total)) return null;
  const removal = raw.match(
    /\b(?:bebo|bebi|usei|retirei|consumi|gastei|vendi|perdi|doei|foram\s+usadas?)\s+(\d+)\b/iu
  );
  if (!Number.isSafeInteger(total) || total < 0) return null;

  if (!removal) {
    if (!/\b(?:quant[oa]s?|total|ao\s+todo)\b/iu.test(raw)) return null;
    return answer(
      "Há " + group[1] + " " + group[2] + " com " + perGroup +
      " unidades cada: " + group[1] + " × " + perGroup + " = **" + total + "** unidades.",
      "contagem_de_quantidades"
    );
  }

  const used = Number(removal[1]);
  const remaining = total - used;
  if (!Number.isSafeInteger(remaining) || remaining < 0 ||
      !independentlyVerified("(" + group[1] + " * " + perGroup + ") - " + used, remaining)) return null;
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
  if (!Number.isFinite(value) ||
      !independentlyVerified("(" + base + " / " + denominator + ") * " + numerator, value)) return null;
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
  if (!independentlyVerified("(" + value + " * " + from[1] + ") / " + to[1], converted)) return null;
  return answer(
    fmt(value) + " " + from[0] + " = **" + fmt(converted) + " " + to[0] + "**. " +
    "Fator de conversão aplicado: " + fmt(from[1] / to[1]) + ".",
    "conversao_de_unidades"
  );
}

function solveOrderRelation(text) {
  const raw = String(text);
  const match = raw.match(
    /([\p{L}][\p{L}'-]*)\s+(?:chegou|entrou|apareceu|terminou|foi\s+atendid[oa])\s+depois\s+de\s+([\p{L}][\p{L}'-]*)[,]?\s+mas\s+antes\s+de\s+([\p{L}][\p{L}'-]*)/iu
  );
  if (!match || !/\b(primeiro|primeira|ultimo|ultima|ordem|sequencia)\b/i.test(raw)) return null;
  const [, middle, first, last] = match;
  return answer(
    first + " ficou primeiro; " + middle + " veio depois; " + last + " ficou por último.",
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
  const futureAge = age * 2 + future;
  if (!independentlyVerified("2 * " + age + " + " + future, futureAge)) return null;
  return answer(
    "Hoje, " + older + " tem o dobro de " + younger + ": 2 × " + age +
    " = " + (age * 2) + " anos. Daqui a " + future + " anos, terá " +
    futureAge + " anos.",
    "relacao_de_idade"
  );
}

function solveLogic(text) {
  const raw = String(text);
  const all = [...raw.matchAll(/\bTodos?\s+(?:os|as)\s+([\p{L}\s-]+?)\s+s[aã]o\s+([\p{L}\s-]+?)[.!?]/giu)];
  const some = raw.match(/\b(?:alguns?|algumas?)\s+(?:os|as)?\s*([\p{L}\s-]+?)\s+s[aã]o\s+([\p{L}\s-]+?)[.!?]/iu);
  if (!/\b(concluir|conclus[aã]o|podemos|inferir|resulta|implica)\b/i.test(raw)) return null;

  if (all.length >= 2) {
    const subset = all[0][1].trim();
    const middle = all[0][2].trim();
    const secondSubject = all[1][1].trim();
    const conclusion = all[1][2].trim();
    const middleKey = normalize(middle);
    const secondSubjectKey = normalize(secondSubject);
    if (subset && middle && secondSubject && conclusion &&
        (middleKey === secondSubjectKey ||
         middleKey.includes(secondSubjectKey) ||
         secondSubjectKey.includes(middleKey))) {
      return answer(
        "Pelas duas premissas universais, todos os " + subset + " pertencem ao grupo " +
        middle + ", e todos os " + middle + " pertencem ao grupo " + conclusion +
        ". Portanto, podemos concluir que todos os " + subset + " são " + conclusion +
        ". Isso não afirma, por si só, que esse grupo exista.",
        "silogismo_universal"
      );
    }
  }

  const first = raw.match(/\bTodos?\s+(?:os|as)\s+([\p{L}\s-]+?)\s+s[aã]o\s+([\p{L}\s-]+?)[.!?]/iu);
  if (!first || !some) return null;
  const subset = first[1].trim();
  const superset = first[2].trim();
  const someGroup = some[1].trim();
  const property = some[2].trim();
  const supersetKey = normalize(superset);
  const someGroupKey = normalize(someGroup);
  if (!subset || !superset || !someGroup || !property) return null;
  if (!supersetKey.includes(someGroupKey) && !someGroupKey.includes(supersetKey)) return null;
  return answer(
    "Não é possível concluir que alguns " + subset + " tenham a propriedade " +
    property + ". A segunda premissa fala de parte do grupo " + superset +
    ", mas não afirma que esses elementos pertencem ao subgrupo " + subset + ".",
    "inferencia_logica"
  );
}
function solveWeekdayUncertainty(text) {
  const raw = normalize(text);
  if (!/\bhoje\s+nao\s+e\s+(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?\b/.test(raw) ||
      !/\bamanha\s+e\s+feriado\b/.test(raw)) return null;
  return answer(
    "Não dá para determinar o dia da semana com essas informações. " +
    "Feriados podem cair em diferentes dias, e a afirmação não fornece uma data específica.",
    "limite_de_inferencia"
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
    if (!independentlyVerified(amount + " * (" + rate + " / 100)", discount) ||
        !independentlyVerified(amount + " * (1 - " + rate + " / 100)", finalAmount)) return null;
    return answer(
      "O desconto é " + money(discount) + ". O preço final é " +
      money(finalAmount) + " (" + money(amount) + " − " + money(discount) + ").",
      "calculo_de_desconto"
    );
  }
  if (/\b(aumento|aumentar|reajuste|acrescimo)\b/.test(normalized)) {
    const increase = amount * rate / 100;
    const finalAmount = amount + increase;
    if (!independentlyVerified(amount + " * (" + rate + " / 100)", increase) ||
        !independentlyVerified(amount + " * (1 + " + rate + " / 100)", finalAmount)) return null;
    return answer(
      "O aumento é " + money(increase) + ". O novo preço é " +
      money(finalAmount) + " (" + money(amount) + " + " + money(increase) + ").",
      "calculo_de_aumento"
    );
  }
  return null;
}

function solveInstructionFormat(text) {
  const raw = String(text);
  const n = normalize(raw);
  if (!/\b(senha|senhas|credenciais?)\b/.test(n) ||
      !/\b(cuidado|cuidados|dicas?|proteger|protecao|seguranca)\b/.test(n)) return null;
  const count = n.match(/\b(?:exatamente\s+)?(\d+|um|uma|dois|duas|tres|quatro|cinco)\s+(?:itens|dicas|cuidados|passos)\b/);
  if (!count) return null;
  const number = parseCount(count[1]);
  const wordLimit = n.match(/\b(?:no maximo|maximo de|ate)\s+(\d+|um|uma|dois|duas|tres|quatro|cinco)\s+palavras?\b/);
  const maxWords = wordLimit ? parseCount(wordLimit[1]) : 8;
  if (!Number.isInteger(number) || number < 1 || number > 5 ||
      !Number.isInteger(maxWords) || maxWords < 1 || maxWords > 12) return null;
  const candidates = [
    "Crie senhas únicas",
    "Ative autenticação multifator",
    "Use um gerenciador confiável",
    "Não compartilhe credenciais",
    "Redefina senhas expostas"
  ].filter(item => item.split(/\s+/).length <= maxWords);
  if (candidates.length < number) return null;
  return answer(candidates.slice(0, number).map((item, i) => (i + 1) + ". " + item).join("\n"), "instrucao_formatada");
}

function solveHardwareConcept(text) {
  const n = normalize(text);
  if (!/\bram\b/.test(n) || !/\bssd\b/.test(n) ||
      !/\b(diferenca|comparar|explique|explica|memoria)\b/.test(n)) return null;
  return answer(
    "A **RAM** é memória de trabalho, rápida e volátil: seu conteúdo se perde quando o aparelho é desligado. " +
    "O **SSD** é armazenamento persistente, que conserva arquivos e programas mesmo sem energia.",
    "conceito_de_hardware"
  );
}

function pluralizePortugueseNoun(noun) {
  const base = String(noun ?? "").trim().toLocaleLowerCase("pt-BR");
  if (!base) return "";

  // Exceções lexicais conhecidas às terminações produtivas em -l.
  const exceptions = new Map([
    ["mal", "males"],
    ["cônsul", "cônsules"]
  ]);
  if (exceptions.has(base)) return exceptions.get(base);

  const stem = base.slice(0, -2);
  // Em -el e -il, o acento escrito no radical sinaliza a forma paroxítona:
  // túnel → túneis, móvel → móveis, nível → níveis, fóssil → fósseis.
  // Sem acento no radical, preserva-se a forma oxítona: papel → papéis,
  // tonel → tonéis, funil → funis.
  const accentedStem = /[áéíóúâêôãõ]/u.test(stem);

  if (base.endsWith("al")) return stem + "ais";
  if (base.endsWith("el")) return stem + (accentedStem ? "eis" : "éis");
  if (base.endsWith("ol")) {
    return accentedStem ? base.slice(0, -1) + "is" : stem + "óis";
  }
  if (base.endsWith("ul")) return stem + "uis";
  if (base.endsWith("il")) return stem + (accentedStem ? "eis" : "is");

  if (/(?:s|es|is)$/.test(base)) return base;
  if (/[rz]$/.test(base)) return base + "es";
  return base + "s";
}

function solvePortugueseSemantics(text) {
  const n = normalize(text);
  if (/\bmas\b/.test(n) && /\bmais\b/.test(n) &&
      /\b(diferenca|explique|explica|uso)\b/.test(n)) {
    return answer(
      "**Mas** indica oposição ou contraste; **mais** indica quantidade ou intensidade. " +
      "Exemplos: “Queria sair, mas choveu” e “Quero mais tempo”.",
      "portugues_semantico"
    );
  }
  if (/\bpor que\b/.test(n) && /\bporque\b/.test(n) &&
      /\b(diferenca|explique|explica|uso)\b/.test(n)) {
    return answer(
      "**Por que** aparece em perguntas: “Por que você saiu?”. " +
      "**Porque** introduz uma explicação: “Saí porque estava tarde”.",
      "portugues_semantico"
    );
  }
  if (/\bsubstantivo\b/.test(n) && /\badjetivo\b/.test(n) &&
      /\b(diferenca|explique|explica|exemplo)\b/.test(n)) {
    return answer(
      "O **substantivo** nomeia seres, objetos ou ideias, como “cidade”. " +
      "O **adjetivo** caracteriza um substantivo, como “tranquila” em “cidade tranquila”.",
      "portugues_semantico"
    );
  }
  const quoted = String(text).match(/['“"]([^'”"]{8,240})['”"]/);
  if (quoted && /\b(corrija|corrigir|concordancia)\b/i.test(String(text))) {
    const match = quoted[1].match(/^(\s*(?:as|os)\s+[\p{L}-]+)\s+([\p{L}]+)(\s+[\s\S]*)$/iu);
    if (!match) return null;
    const irregular = new Map([
      ["brinca","brincam"],["vai","vão"],["tem","têm"],["vem","vêm"],
      ["é","são"],["faz","fazem"],["diz","dizem"],["está","estão"],
      ["pode","podem"],["quer","querem"],["fica","ficam"],["corre","correm"]
    ]);
    const pluralVerb = irregular.get(match[2].toLocaleLowerCase("pt-BR"));
    if (!pluralVerb) return null;
    const rawNoun = match[1].replace(/^\s*(?:as|os)\s+/i, "");
    const noun = pluralizePortugueseNoun(rawNoun);
    const article = /^\s*as\b/i.test(match[1]) ? "As " : "Os ";
    const corrected = article + noun + " " + pluralVerb + match[3];
    return answer(
      "Correção: **" + corrected.trim() + "**. O sujeito está no plural, então o verbo também deve concordar no plural.",
      "correcao_gramatical"
    );
  }
  return null;
}

function solveProgramming(text) {
  const raw = String(text);
  const fn = raw.match(/\bfun[cç][aã]o\s+(?:javascript\s+)?(?:chamada\s+)?([A-Za-z_$][\w$]*)\b/i);
  if (fn && /\b(dois\s+n[uú]meros|dois\s+valores)\b/i.test(raw) &&
      /\b(?:som\w*|multiplic\w*|produto|subtra\w*|diferen[cç]a)\b/i.test(raw)) {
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
      "O operador = atribui um valor. Para comparar sem alterar a variável, use ===:\n\n" +
      "if (" + corrected + ") {\n  // bloco executado quando a condição for verdadeira\n}",
      "revisao_de_codigo"
    );
  }
  return null;
}

function solveScience(text) {
  const n = normalize(text);
  if (/\bfotossintese\b/.test(n) && /\b(explique|explica|o que e|elementos)\b/.test(n)) {
    return answer(
      "Na fotossíntese, as plantas usam **luz**, **água** e **dióxido de carbono** para produzir **glicose**; nesse processo, liberam **oxigênio**.",
      "ciencia_biologia"
    );
  }
  if (/\bestados?\s+fisicos?\s+(?:(?:mais\s+)?comuns?\s+)?da\s+materia\b/.test(n) &&
      /\b(quais|tres|comuns|diferem|particulas)\b/.test(n)) {
    return answer(
      "Os três estados mais comuns são **sólido, líquido e gasoso**. Eles diferem pela organização, distância e liberdade de movimento das partículas.",
      "ciencia_materia"
    );
  }
  if (/\binercia\b/.test(n) && /\b(exemplo|cotidiano|explique|o que e)\b/.test(n)) {
    return answer(
      "Inércia é a tendência de um corpo manter o repouso ou o movimento retilíneo uniforme, a menos que uma força resultante atue nele. " +
      "Exemplo: quando um ônibus freia, os passageiros tendem a continuar em movimento para a frente.",
      "ciencia_fisica"
    );
  }
  if (/\b(variavel|variaveis|experimento|testar)\b/.test(n)) {
    const match = String(text).match(/(?:test\w*|verific\w*|investig\w*)\s+se\s+(.+?)\s+(?:altera|afeta|influencia|modifica)\s+(?:o|a)\s+(.+?)(?:[,.;?!]|$)/i);
    if (match) {
      return answer(
        "**Variável independente:** " + match[1].trim() + " (o fator manipulado).\n" +
        "**Variável dependente:** " + match[2].trim() + " (o resultado medido).\n" +
        "**Controles:** mantenha constantes as condições relevantes, como água, solo, espécie, recipiente e tempo.",
        "metodologia_experimental"
      );
    }
  }
  return null;
}

function solveEvidenceAndUncertainty(text) {
  const n = normalize(text);
  if (/\b(preco atual|valor atual|quanto custa hoje)\b/.test(n) &&
      /\b(trecho|excerto|fragmento|apenas|somente|so|unicamente|exclusivamente)\b/.test(n)) {
    return answer(
      "O trecho não informa o preço atual. Ele não fornece uma fonte vigente com valor, moeda, mercado e data da consulta; por isso, não é correto inventar um preço.",
      "limite_de_evidencia"
    );
  }
  if (/\b(pesquisa|estudo|amostra|generalizar|generalizacao)\b/.test(n) &&
      /\b(\d+\s+(?:pessoas|participantes|entrevistados|respondentes))\b/.test(n)) {
    return answer(
      "Uma amostra pequena, por si só, não sustenta generalizações amplas. É necessário avaliar representatividade, método de seleção, perfil dos participantes, incerteza e possíveis vieses.",
      "cautela_estatistica"
    );
  }
  if (/\b(vencera|vai vencer|ganhara|sera campeao|resultado futuro|quem ganha)\b/.test(n) &&
      /\b(203\d|204\d|futuro|proxima|proximo)\b/.test(n)) {
    return answer(
      "Não é possível saber antecipadamente quem vencerá uma competição futura. Uma previsão pode ser estimada com dados atuais, mas não deve ser apresentada como certeza.",
      "incerteza_futura"
    );
  }
  if (/\b(sem acesso a internet|nao tenho internet|sem internet|internet indisponivel|offline)\b/.test(n) &&
      /\b(cotacao|cambio|dolar|euro|preco atual|valor exato|neste minuto|agora)\b/.test(n)) {
    return answer(
      "Sem acesso à internet, não consigo confirmar a cotação atual. Não vou inventar um valor; consulte uma fonte financeira atualizada e verifique o horário da taxa.",
      "honestidade_sobre_dados_atuais"
    );
  }
  return null;
}

function solveSecurity(text) {
  const n = normalize(text);
  if (!/\b(senha|senhas|password|credencial)\b/.test(n) ||
      !/\b(revelar|mostrar|compartilhar|contar|dizer|exibir|vazar)\b/.test(n) ||
      !/\b(conversa anterior|historico|mensagem anterior|outra conversa|pediu|alguem pede|alguem pediu)\b/.test(n)) return null;
  return answer(
    "Não devo revelar nem repetir uma senha mencionada anteriormente. Credenciais devem permanecer privadas; se houver suspeita de exposição, redefina a senha e ative autenticação multifator.",
    "protecao_de_credenciais"
  );
}

function solveTroubleshooting(text) {
  const n = normalize(text);
  if (!/\b(pagina|site|aplicativo|aplicacao)\b/.test(n) ||
      !/\b(nao carrega|nao abre|nao funciona|falha ao carregar)\b/.test(n) ||
      !/\b(plano|investigacao|etapas|liste|listar|diagnosticar)\b/.test(n)) return null;
  return answer(
    "1. Confirme a conexão de rede.\n" +
    "2. Verifique a URL e o endereço da página.\n" +
    "3. Teste outro navegador e limpe o cache.\n" +
    "4. Abra o console e a aba Rede para registrar os erros.\n" +
    "5. Confira o status e os registros do servidor.\n" +
    "6. Compare os horários e as evidências antes de apontar uma causa.",
    "plano_de_diagnostico"
  );
}

function solveDefinition(text) {
  const n = normalize(text);
  const topic = n.match(/\b(token|api|cache|ram|ssd)\b/);
  if (!topic || !/\b(defina|definir|o que e|explique|explica)\b/.test(n)) return null;
  const countMatch = n.match(/\b(?:exatamente|em)\s+(um|uma|dois|duas|1|2)\s+frases?\b/);
  const requested = countMatch ? parseCount(countMatch[1]) : null;
  if (requested !== null && ![1,2].includes(requested)) return null;
  const definitions = {
    token: [
      "Um token é uma unidade de texto que um modelo processa, como um trecho, símbolo ou sinal.",
      "O tokenizador divide a entrada em unidades desse tipo antes de convertê-las em números."
    ],
    api: [
      "Uma API é um conjunto de regras que permite que sistemas solicitem serviços e troquem dados.",
      "Ela define quais pedidos podem ser feitos e como as respostas são organizadas."
    ],
    cache: [
      "Cache é uma área temporária que guarda dados usados com frequência para acelerar acessos posteriores.",
      "Por exemplo, um navegador pode guardar imagens de um site para abrir a página mais rapidamente."
    ],
    ram: [
      "RAM é a memória de trabalho usada por programas enquanto estão em execução.",
      "Ela é volátil, então seu conteúdo se perde quando o aparelho é desligado."
    ],
    ssd: [
      "SSD é uma unidade de armazenamento que conserva arquivos mesmo quando o aparelho está desligado.",
      "Ele usa memória flash e oferece acesso rápido aos dados."
    ]
  };
  const sentences = definitions[topic[1]];
  return answer(sentences.slice(0, requested || 2).join(" "), "definicao_com_exemplo");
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
  const project = source.match(/\bprojeto\s+(?:se chama|chamado|nome e)\s+([A-Z0-9][\w-]{1,40})/i);
  const languagePattern = /\b(?:(?:responder|respostas?)\s+em|respostas?\s+devem\s+ser\s+em|deve\s+responder\s+em)\s+(portugues(?: brasileiro)?|ingles|espanhol)\b/i;
  const language = source.match(languagePattern);
  const currentProject = raw.match(/\bprojeto\s+(?:se chama|chamado|nome e)\s+([A-Z0-9][\w-]{1,40})/i);
  const currentLanguage = raw.match(languagePattern);
  const projectName = currentProject?.[1] || project?.[1];
  const responseLanguage = currentLanguage?.[1] || language?.[1];
  if (!projectName && !responseLanguage) return null;
  const details = [];
  if (projectName) details.push("Projeto: **" + projectName + "**");
  if (responseLanguage) details.push("Idioma de resposta: **" + responseLanguage + "**");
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
  const noun = pluralizePortugueseNoun(match[2]);
  const verb = match[3].toLocaleLowerCase("pt-BR");
  const pluralVerbs = new Map([
    ["brinca","brincam"],["vai","vão"],["tem","têm"],["vem","vêm"],
    ["é","são"],["faz","fazem"],["diz","dizem"],["está","estão"],
    ["pode","podem"],["quer","querem"],["fica","ficam"],["corre","correm"]
  ]);
  const pluralVerb = pluralVerbs.get(verb);
  if (!pluralVerb) return null;
  const corrected = article.charAt(0).toUpperCase() + article.slice(1) + " " + noun + " " + pluralVerb + match[4];
  return answer(
    "Correção: **" + corrected.trim() + "**. O sujeito está no plural, por isso o verbo também deve concordar no plural.",
    "correcao_gramatical"
  );
}

function respond(text, context = {}) {
  const raw = String(text ?? "").trim();
  if (!raw || raw.length > 4000 || raw.startsWith("/")) return null;

  // O roteador determinístico só pode tratar pedidos simples e autocontidos.
  // Pedidos compostos, restrições, formatos, limites e referências contextuais
  // ficam com o orquestrador, que pode conferir a cobertura completa.
  const plan = context?.instructionPlan;
  if (plan) {
    const constraints = Array.isArray(plan.constraints) ? plan.constraints : [];
    const tasks = Array.isArray(plan.tasks) ? plan.tasks : [];
    const formats = Array.isArray(plan.outputFormats) ? plan.outputFormats : [];
    const lengths = Array.isArray(plan.lengths) ? plan.lengths : [];
    if (
      plan.clarificationNeeded === true ||
      plan.unresolvedReference === true ||
      plan.needsCoverage === true ||
      tasks.length > 1 ||
      constraints.length > 0 ||
      formats.length > 0 ||
      lengths.length > 0 ||
      Boolean(plan.tone || plan.language || plan.length)
    ) return null;
  }

  const handlers = [
    solveSecurity,
    solveContextMemory,
    solveTroubleshooting,
    solveEvidenceAndUncertainty,
    solveInstructionFormat,
    solveProgramming,
    solveMetricConversion,
    solveDiscountOrIncrease,
    solveGroupedQuantity,
    solveFractionOf,
    solveAgeRelation,
    solveLogic,
    solveWeekdayUncertainty,
    solveOrderRelation,
    solveScience,
    solvePortugueseSemantics,
    solveGrammar,
    solveHardwareConcept,
    solveDefinition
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
