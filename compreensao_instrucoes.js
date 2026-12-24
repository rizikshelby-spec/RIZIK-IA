/*
 * BACH AI — IA 1: COMPREENSÃO, INTERPRETAÇÃO E INSTRUÇÕES
 * Parser conservador de pt-BR. Não treina pesos nem consulta rede.
 */
const normalize = value => String(value || "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const NUMBER_WORDS = new Map([
  ["um",1],["uma",1],["dois",2],["duas",2],["tres",3],["quatro",4],
  ["cinco",5],["seis",6],["sete",7],["oito",8],["nove",9],["dez",10],
  ["onze",11],["doze",12],["treze",13],["quatorze",14],["catorze",14],
  ["quinze",15],["dezesseis",16],["dezessete",17],["dezoito",18],
  ["dezenove",19],["vinte",20]
]);
const ACTION = /\b(?:interpretar|fortalecer|melhorar|ampliar|provar|aprender|testar|avaliar|demonstrar|compreender|entender|identificar|medir|corrija|corrige|conserte|conserta|arrume|arruma|melhore|melhora|aperfeicoe|aperfeicoa|implemente|implementa|adicione|adiciona|remova|remove|crie|cria|desenvolva|desenvolve|construa|faca|faz|prepare|prepara|organize|organiza|revise|revisa|analise|analisa|compare|compara|pesquise|pesquisa|investigue|investiga|explique|explica|resuma|resume|traduza|traduz|preserve|mantenha|teste|valide|verifique|documente|separe|amplie|reduza|reescreva|configure|otimize|ensine|mostre|gere|liste|calcule|responda|escreva|escreve|produza|retorne|forneca|fale|diga|altere|modifique|use|utilize|inclua|publique|execute|descreva)\b/i;
const IMPERATIVE_START = /^(?:(?:por favor|bach|primeiro|primeira etapa|depois|em seguida|na sequencia|por fim|finalmente)\s*[,.:;-]?\s*)?(?:(?:voce|vc)\s+)?(?:nao\s+(?:use|utilize|inclua|adicione|altere|modifique|apague|exclua|publique|treine|invente)|(?:corrija|corrige|conserte|conserta|arrume|arruma|melhore|melhora|aperfeicoe|aperfeicoa|implemente|implementa|adicione|adiciona|remova|remove|crie|cria|desenvolva|desenvolve|construa|faca|faz|prepare|prepara|organize|organiza|revise|revisa|analise|analisa|compare|compara|pesquise|pesquisa|investigue|investiga|explique|explica|resuma|resume|traduza|traduz|preserve|mantenha|teste|valide|verifique|documente|separe|amplie|reduza|reescreva|configure|otimize|ensine|mostre|gere|liste|calcule|responda|escreva|escreve|produza|retorne|forneca|fale|diga|altere|modifique|use|utilize|inclua|publique|execute))\b/i;
const REQUEST_FRAME = /\b(?:(?:quero|preciso|gostaria)\s+que\s+(?:voce\s+)?(?:me\s+)?(?:ajude|ajudar|corrija|corrigir|arrume|arrumar|melhore|melhorar|crie|criar|implemente|implementar|pesquise|pesquisar|analise|analisar|explique|explicar|organize|organizar|revise|revisar|desenvolva|desenvolver|mostre|mostrar|liste|listar|responda|responder|escreva|escrever|calcule|calcular|compare|comparar|gere|gerar|produza|produzir)|(?:pode|poderia|consegue|conseguiria)\s+(?:por\s+favor\s+)?(?:me\s+)?(?:ajudar|ajude|corrigir|corrija|arrumar|arrume|melhorar|melhore|criar|crie|implementar|implemente|pesquisar|pesquise|analisar|analise|explicar|explique|organizar|organize|revisar|revise|desenvolver|desenvolva|mostrar|mostre|dizer|diga|listar|liste|responder|responda|escrever|escreva|calcular|calcule|comparar|compare|gerar|gere)|(?:tem\s+como|seria\s+possivel)\s+(?:voce\s+)?(?:me\s+)?(?:ajudar|explicar|mostrar|dizer|listar|responder|escrever|corrigir|arrumar|criar|implementar)|(?:me\s+ajude\s+a|me\s+ajuda\s+a|ajude-me\s+a|preciso\s+de\s+ajuda\s+para)|(?:me\s+(?:diga|mostre|explique|conte|liste|responda|ensine)|explique-me|diga-me|mostre-me)|(?:quero|preciso|gostaria)\s+(?:de\s+)?(?:uma?\s+)?(?:resposta|lista|tabela|explicacao|comparacao|resumo|relatorio|exemplos?))\b/i;

function stripCodeAndNoise(value) {
  return String(value || "")
    .replace(/\x60{3}[\s\S]*?\x60{3}/g, " ")
    .replace(/\x60[^\x60\n]*\x60/g, " ")
    .replace(/^\s*>.*$/gm, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]*/g, "\n")
    .trim();
}
function cleanTask(value) {
  return String(value || "")
    .replace(/^\s*(?:[-*•]|(?:\d{1,2}|[a-z])[.)])\s*/i, "")
    .replace(/^\s*(?:primeiro|depois|em seguida|na sequencia|por fim|finalmente)\s*[,.:;-]?\s*/i, "")
    .replace(/\s+/g, " ").replace(/^[,;:\s]+|[,;:\s]+$/g, "").trim();
}
function extractSentences(text) {
  return String(text || "").split(/(?<=[.!?])\s+|\s*;\s*|\n+/).map(value => value.trim()).filter(Boolean);
}
function isActionLine(value) {
  const normalized = normalize(cleanTask(value));
  const labelledAction = normalized.match(/^[^:\n]{2,80}:\s*(.+)$/);
  return IMPERATIVE_START.test(normalized) ||
    Boolean(labelledAction && ACTION.test(labelledAction[1]));
}
function splitCoordinatedActions(value) {
  return String(value || "").split(/\s+(?:e(?: tamb[eé]m)?|al[eé]m disso|em seguida)\s+(?=(?:corrija|conserte|arrume|melhore|implemente|adicione|remova|crie|desenvolva|fa[cç]a|organize|revise|analise|compare|pesquise|investigue|explique|resuma|traduza|preserve|mantenha|teste|valide|verifique|documente|amplie|reduza|reescreva|configure|otimize|ensine|mostre|gere|liste|calcule|responda|altere|modifique|use|utilize|inclua|publique|execute|n[aã]o\s+(?:use|altere|modifique|publique|treine)))\b/i);
}
function extractTasks(text) {
  const lines = String(text || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const numbered = lines.filter(line => /^(?:[-*•]|\d{1,2}[.)]|[a-z][.)])\s+/i.test(line));
  const structured = lines.filter(line => isActionLine(line));
  let candidates = [];
  if (numbered.length) {
    candidates = numbered;
  } else if (structured.length >= 2) {
    candidates = structured;
  } else {
    const units = extractSentences(lines.join(" "));
    candidates = units.flatMap(splitCoordinatedActions);
    if (!candidates.length) candidates = [lines.join(" ")];
  }
  const tasks = [];
  for (const candidate of candidates) {
    const normalized = cleanTask(candidate);
    if (!normalized || tasks.some(task => normalize(task.text) === normalize(normalized))) continue;
    tasks.push({ order: tasks.length + 1, text: normalized.slice(0, 500) });
    if (tasks.length >= 12) break;
  }
  if (!tasks.length && ACTION.test(normalize(text))) {
    tasks.push({ order: 1, text: String(text).replace(/\s+/g, " ").trim().slice(0, 500) });
  }
  return tasks;
}
function extractConstraints(text) {
  const result = [];
  const patterns = [
    { kind: "exclude", re: /\b(?:nao\s+(?:(?:quero|preciso|desejo)\s+que\s+(?:voce\s+)?)?(?:use|utilize|inclua|adicione|mencione|cite|treine|treinar|publique|publicar|invente|inventar|apague|exclua|altere|modifique|revele|repita|pesquise|pesquisar|buscar|busque|consulte|consultar|acesse|acessar|chame|execute|executar|recorra|aplique|importe|envie|compartilhe|calcule|calcular|resolva|resolver|responda|responder|explique|explicar|escreva|escrever|gere|gerar|corrija|corrigir|implemente|implementar|crie|criar|produza|produzir|mostre|mostrar|liste|listar)|sem\s+(?:usar|utilizar|incluir|mencionar|citar|treinar|publicar|inventar|alterar|modificar|pesquisar|buscar|consultar|acessar|calcular|resolver|responder|executar|escrever|gerar|corrigir)|evite\s+(?:usar|pesquisar|buscar|consultar|acessar|calcular|resolver|responder|executar|escrever|gerar|corrigir))\b/i },
    { kind: "preserve", re: /\b(?:preserve|preservar|mantenha|manter|nao altere|nao modifique|sem alterar|sem modificar|sem mudar|sem substituir|mantenha intact[oa]s?|continue usando|nao remova)\b/i },
    { kind: "scope", re: /\b(?:somente|apenas|exclusivamente|limite-se|restrinja|dentro do escopo|fontes autorizadas|dados autorizados|conhecimento geral|sem internet|sem web)\b/i },
    { kind: "requirement", re: /\b(?:obrigatorio|deve|devem|precisa|precisam|tem que|inclua|incluindo|comprove|confirme|garanta|exija|cite|mencione|apresente|forneca|adicione)\b/i }
  ];
  for (const sentence of extractSentences(text)) {
    const normalized = normalize(sentence);
    for (const pattern of patterns) {
      if (!pattern.re.test(normalized)) continue;
      const item = { kind: pattern.kind, text: sentence.replace(/\s+/g, " ").trim().slice(0, 240) };
      if (!result.some(existing => existing.kind === item.kind && normalize(existing.text) === normalize(item.text))) result.push(item);
    }
  }
  return result.slice(0, 16);
}
function detectFormats(text) {
  const value = normalize(text);
  const rules = [
    ["table", /\b(?:em uma tabela|em tabela|formato de tabela|tabela comparativa|organize em colunas|em formato tabular)\b/],
    ["json", /\b(?:formato json|em json|objeto json|retorne json|somente json|apenas json|json puro|json valido)\b/],
    ["checklist", /\b(?:checklist|lista de verificacao|lista para marcar|caixas de selecao|caixas para marcar)\b/],
    ["steps", /\b(?:passo a passo|etapa por etapa|em etapas|sequencia numerada|etapas numeradas)\b/],
    ["numbered_list", /\b(?:lista numerada|itens numerados|topicos numerados|numerados|numeracao obrigatoria)\b/],
    ["bullets", /\b(?:em topicos|por topicos|lista de topicos|em marcadores|topicos|marcadores|bullet points)\b/],
    ["code", /\b(?:codigo completo|arquivo completo|codigo pronto|codigo para copiar|bloco de codigo|somente o codigo|apenas o codigo)\b/],
    ["summary", /\b(?:resumo|resumidamente|em poucas palavras|resposta curta|sintese breve)\b/],
    ["report", /\b(?:relatorio|parecer tecnico|documentacao tecnica)\b/],
    ["markdown", /\b(?:em markdown|formato markdown|use markdown)\b/],
    ["plain_text", /\b(?:texto corrido|em texto simples|sem formatacao|sem markdown)\b/]
  ];
  return rules.filter(([, regex]) => regex.test(value)).map(([format]) => format);
}
function detectFormat(text) {
  return detectFormats(text)[0] || "";
}
function detectTone(text) {
  const value = normalize(text);
  if (/\b(?:tom formal|linguagem formal|formalmente)\b/.test(value)) return "formal";
  if (/\b(?:linguagem simples|explique simples|para iniciante|para leigo|sem jargoes)\b/.test(value)) return "simple";
  if (/\b(?:seja direto|bem direto|sem enrolacao|objetivo)\b/.test(value)) return "direct";
  if (/\b(?:tom amigavel|de forma amigavel|natural e descontraido)\b/.test(value)) return "friendly";
  return "";
}
function detectLanguage(text) {
  const value = normalize(text);
  if (/\b(?:em ingles|para ingles|no idioma ingles|english)\b/.test(value)) return "en";
  if (/\b(?:em espanhol|para espanhol|no idioma espanhol|espanol)\b/.test(value)) return "es";
  if (/\b(?:em portugues|portugues brasileiro|pt-br)\b/.test(value)) return "pt-BR";
  return "";
}
function toNumber(value) {
  if (/^\d+$/.test(String(value || ""))) return Number(value);
  return NUMBER_WORDS.get(normalize(value)) || null;
}
function detectLengths(text) {
  const value = normalize(text);
  const found = [];
  const count = "(\\d{1,4}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte)";
  const addMatches = (regex, unit, field, scope = "whole") => {
    for (const match of value.matchAll(regex)) {
      const amount = toNumber(match[1]);
      if (!Number.isFinite(amount)) continue;
      const item = { unit, [field]: amount, scope, _index: match.index };
      const key = unit + ":" + field + ":" + amount + ":" + scope;
      if (!found.some(entry => entry._key === key)) {
        item._key = key;
        found.push(item);
      }
    }
  };
  const max = "\\b(?:ate|no\\s+maximo|limite\\s+de|nao\\s+mais\\s+que|menos\\s+de)\\s+" + count + "\\s+";
  addMatches(new RegExp("\\b(?:cada\\s+(?:item|topico|ponto|exemplo)|por\\s+item|cada\\s+um)\\s+(?:com\\s+)?(?:no\\s+maximo|ate|limite\\s+de)\\s+" + count + "\\s+palavras?\\b", "g"), "words", "max", "per_item");
  addMatches(new RegExp("\\b(?:cada\\s+(?:item|topico|passo|ponto|exemplo)|por\\s+(?:item|topico|passo|ponto|exemplo))\\s+(?:com\\s+)?(?:no\\s+maximo|ate|limite\\s+de)\\s+" + count + "\\s+palavras?\\b", "g"), "words", "max", "per_item");
  addMatches(new RegExp(max + "palavras?\\s+por\\s+(?:item|topico|passo|ponto|exemplo)\\b", "g"), "words", "max", "per_item");
  addMatches(new RegExp(max + "palavras?\\b", "g"), "words", "max");
  addMatches(new RegExp(max + "caracteres?\\b", "g"), "characters", "max");
  addMatches(new RegExp(max + "paragrafos?\\b", "g"), "paragraphs", "max");
  addMatches(new RegExp(max + "(?:frases|sentencas)\\b", "g"), "sentences", "max");
  addMatches(new RegExp(max + "(?:itens?|topicos?|exemplos?|passos?|perguntas?|opcoes?|pontos?|cuidados?|regras?|motivos?|formas?|etapas?)\\b", "g"), "items", "max");
  addMatches(new RegExp("\\b(?:pelo\\s+menos|no\\s+minimo|a\\s+partir\\s+de)\\s+" + count + "\\s+(?:itens?|topicos?|exemplos?|passos?|perguntas?|opcoes?|pontos?|cuidados?|regras?|motivos?|formas?|etapas?)\\b", "g"), "items", "min");
  addMatches(new RegExp("\\b(?:exatamente\\s+)?" + count + "\\s+(?:itens?|topicos?|exemplos?|passos?|perguntas?|opcoes?|pontos?|cuidados?|regras?|motivos?|formas?|etapas?)\\b", "g"), "items", "exact");
  addMatches(new RegExp("\\b(?:escreva\\s+)?exatamente\\s+" + count + "\\s+paragrafos?\\b", "g"), "paragraphs", "exact");
  addMatches(new RegExp("\\b(?:escreva\\s+)?exatamente\\s+" + count + "\\s+(?:frases|sentencas)\\b", "g"), "sentences", "exact");
  const filtered = found.filter(item => {
    if (item.scope === "per_item") return true;
    const prefix = value.slice(Math.max(0, item._index - 24), item._index);
    const remaining = value.slice(item._index, item._index + 100);
    if (item.unit === "words" && /\bpalavras?\s+por\s+(?:item|topico|passo|ponto|exemplo)\b/.test(remaining)) return false;
    return !/\b(?:ate|no\s+maximo|limite\s+de|nao\s+mais\s+que|menos\s+de|pelo\s+menos|no\s+minimo|a\s+partir\s+de)\s*$/.test(prefix);
  });
  return filtered.sort((a, b) => a._index - b._index)
    .map(({ _index, _key, ...item }) => item);
}
function detectLength(text) {
  const item = detectLengths(text)[0];
  if (!item) return null;
  const result = { unit: item.unit };
  if (item.max !== undefined) result.max = item.max;
  if (item.exact !== undefined) result.exact = item.exact;
  if (item.min !== undefined) result.min = item.min;
  return result;
}
function findReference(text, history, dialogState) {
  const value = normalize(text);
  const hasReference = /^(?:faz isso|faca isso|melhore isso|corrija isso|arrume isso|continue|continua|siga|e depois|e o resto|essa parte|essa etapa|aquilo|isso mesmo)\b/.test(value);
  if (!hasReference) return { detected: false, resolved: false, source: "" };
  if (dialogState && (dialogState.assunto || dialogState.ultimaInstrucao?.objective)) {
    return { detected: true, resolved: true, source: String(dialogState.ultimaInstrucao?.objective || dialogState.assunto || "").slice(0, 180) };
  }
  const rows = Array.isArray(history) ? history : [];
  const genericFollowUp = /^(?:(?:ok|certo|beleza|isso|sim)[, ]*)?(?:continue|continua|siga|prossiga|pode continuar)(?: por favor)?[.!?]*$/i;
  for (let index = rows.length - 1; index >= 0; index--) {
    const row = rows[index];
    if (!row || row.type !== "user") continue;
    const previous = String(row.text || row.content || "").trim();
    const previousNormalized = normalize(previous);
    // O histórico pode já conter a mensagem atual ou uma confirmação curta.
    // Essas mensagens não identificam o assunto que deve continuar.
    if (!previous || previousNormalized === value || genericFollowUp.test(previousNormalized)) continue;
    if (previous.length >= 8 && previous.length <= 900 && !previous.startsWith("/")) {
      return { detected: true, resolved: true, source: previous.slice(0, 180) };
    }
  }
  return { detected: true, resolved: false, source: "" };
}
function interpret(text, context = {}) {
  const original = String(text || "").trim();
  const parseable = stripCodeAndNoise(original);
  const sentences = extractSentences(parseable);
  const normalized = normalize(parseable);
  const constraints = extractConstraints(parseable);
  const startsWithQuestion = /^(?:como|o que|qual|quais|quem|quando|onde|porque|por que|quanto|quantos|quantas)\b/i.test(parseable);
  const politeQuestionFrame = /^(?:voce\s+|vc\s+)?(?:pode|poderia|consegue|conseguiria|tem como|seria possivel|gostaria de saber|queria saber)\b/i.test(normalized);
  const hasImperative = parseable.split(/\r?\n/).some(line => isActionLine(line)) ||
    sentences.some(sentence => isActionLine(sentence));
  const hasRequestFrame = REQUEST_FRAME.test(normalized);
  const hasDirectiveFrame = /\b(?:faca o seguinte|siga estas etapas|execute as etapas|preciso destas alteracoes|quero estas mudancas)\b/i.test(normalized);
  const isQuestion = (startsWithQuestion || politeQuestionFrame) && /[?]\s*$/.test(parseable);
  const isInstruction = hasImperative || hasRequestFrame || hasDirectiveFrame ||
    (!isQuestion && constraints.some(item => item.kind === "exclude" || item.kind === "preserve" || item.kind === "scope"));
  const tasks = isInstruction ? extractTasks(parseable) : [];
  const formats = isInstruction ? detectFormats(parseable) : [];
  const tone = isInstruction ? detectTone(parseable) : "";
  const language = isInstruction ? detectLanguage(parseable) : "";
  const lengths = isInstruction ? detectLengths(parseable) : [];
  const firstLength = lengths[0];
  const length = firstLength ? {
    unit: firstLength.unit,
    ...(firstLength.max !== undefined ? { max: firstLength.max } : {}),
    ...(firstLength.exact !== undefined ? { exact: firstLength.exact } : {}),
    ...(firstLength.min !== undefined ? { min: firstLength.min } : {})
  } : null;
  const reference = findReference(parseable, context.history, context.dialogState);
  const unresolvedReference = reference.detected && !reference.resolved;
  const taskList = tasks.length ? tasks : (isInstruction ? [{ order: 1, text: parseable.slice(0, 500) }] : []);
  return {
    version: 2,
    isInstruction,
    confidence: isInstruction ? (unresolvedReference ? 0.55 : 0.9) : 0.25,
    objective: isInstruction ? String(taskList[0]?.text || parseable).slice(0, 240) : "",
    tasks: taskList,
    needsCoverage: taskList.length > 1 || constraints.length > 0 || Boolean(formats.length || tone || language || length),
    sequenceRequired: taskList.length > 1 && /\b(?:primeiro|depois|em seguida|na sequencia|por fim|finalmente)\b/i.test(normalized),
    constraints,
    exclusions: constraints.filter(item => item.kind === "exclude"),
    outputFormat: formats[0] || "",
    outputFormats: formats,
    tone,
    language,
    length,
    lengths,
    isQuestion,
    contextReference: reference,
    unresolvedReference,
    clarificationNeeded: unresolvedReference,
    ambiguities: unresolvedReference ? ["A referência a 'isso/essa parte' não tem um objeto anterior identificável no histórico disponível."] : [],
    checklist: taskList.map(task => task.order + ". " + task.text).slice(0, 12),
    originalText: original.slice(0, 6000)
  };
}
function buildPolicyBlock(plan) {
  if (!plan || plan.isInstruction !== true) return "";
  const lines = [
    "IA 1 — interpretação estruturada da instrução do usuário:",
    "Objetivo identificado: " + String(plan.objective || "seguir o pedido literal do usuário").slice(0, 240)
  ];
  if (Array.isArray(plan.tasks) && plan.tasks.length) {
    lines.push("Tarefas obrigatórias, na ordem apresentada:\n- " +
      plan.tasks.map(item => String(item.text || "").slice(0, 220)).join("\n- "));
  }
  if (Array.isArray(plan.constraints) && plan.constraints.length) {
    lines.push("Restrições explícitas que precisam ser respeitadas:\n- " +
      plan.constraints.map(item => String(item.text || "").slice(0, 220)).join("\n- "));
  }
  if (Array.isArray(plan.outputFormats) && plan.outputFormats.length) lines.push("Todos os formatos solicitados: " + plan.outputFormats.join(", ") + ".");
  else if (plan.outputFormat) lines.push("Formato de saída solicitado: " + plan.outputFormat + ".");
  if (plan.tone) lines.push("Tom solicitado: " + plan.tone + ".");
  if (plan.language) lines.push("Idioma solicitado: " + plan.language + ".");
  if (Array.isArray(plan.lengths) && plan.lengths.length) lines.push("Todos os limites de saída solicitados: " + JSON.stringify(plan.lengths) + ".");
  else if (plan.length) lines.push("Limite/tamanho solicitado: " + JSON.stringify(plan.length) + ".");
  if (plan.contextReference?.detected) {
    lines.push(plan.contextReference.resolved
      ? "Referência contextual resolvida a partir do histórico: " + String(plan.contextReference.source || "").slice(0, 180)
      : "Referência contextual não resolvida: não invente o objeto; faça uma única pergunta objetiva.");
  }
  lines.push("Cobertura obrigatória: confira cada tarefa, restrição, formato e proibição antes de responder.");
  lines.push("Não declare etapas, alterações, pesquisas ou testes como concluídos sem resultado verificável.");
  return lines.join("\n");
}
export const CompreensaoInstrucoes = {
  interpretar: interpret, buildPolicyBlock, detectFormat, detectFormats, detectLength, detectLengths, extractTasks
};
