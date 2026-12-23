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
const ACTION = /\b(?:corrija|corrige|conserte|conserta|arrume|arruma|melhore|melhora|aperfeicoe|aperfeicoa|implemente|implementa|adicione|adiciona|remova|remove|crie|cria|desenvolva|desenvolve|construa|faca|faz|prepare|prepara|organize|organiza|revise|revisa|analise|analisa|compare|compara|pesquise|pesquisa|investigue|investiga|explique|explica|resuma|resume|traduza|traduz|preserve|mantenha|teste|valide|verifique|documente|separe|amplie|reduza|reescreva|configure|otimize|ensine|mostre|gere|liste|calcule|responda|escreva|escreve|produza|retorne|forneca|fale|diga|altere|modifique|use|utilize|inclua|publique|execute|descreva)\b/i;
const IMPERATIVE_START = /^(?:(?:por favor|bach|primeiro|primeira etapa|depois|em seguida|na sequencia|por fim|finalmente)\s*[,.:;-]?\s*)?(?:(?:voce|vc)\s+)?(?:nao\s+(?:use|utilize|inclua|adicione|altere|modifique|apague|exclua|publique|treine|invente)|(?:corrija|corrige|conserte|conserta|arrume|arruma|melhore|melhora|aperfeicoe|aperfeicoa|implemente|implementa|adicione|adiciona|remova|remove|crie|cria|desenvolva|desenvolve|construa|faca|faz|prepare|prepara|organize|organiza|revise|revisa|analise|analisa|compare|compara|pesquise|pesquisa|investigue|investiga|explique|explica|resuma|resume|traduza|traduz|preserve|mantenha|teste|valide|verifique|documente|separe|amplie|reduza|reescreva|configure|otimize|ensine|mostre|gere|liste|calcule|responda|escreva|escreve|produza|retorne|forneca|fale|diga|altere|modifique|use|utilize|inclua|publique|execute))\b/i;
const TASK_LINE = /^(?:(?:[^:\n]{2,48}):\s*)?(?:interpretar|fortalecer|melhorar|aprimorar|ampliar|diversificar|provar|testar|auditar|avaliar|validar|medir|construir|expandir|corrigir|resolver|solucionar|separar|preservar|organizar|documentar|executar|revisar|conferir|manter|continuar|identificar|classificar|detectar|extrair|compreender|entender|desenvolver|criar|implementar|reforcar|planejar|comparar|calcular|verificar|comprovar|demonstrar|ensinar|treinar|analisar|garantir|reduzir|aumentar|acrescentar|adicionar|remover|retirar|listar|explicar|escrever|gerar|integrar|unificar|reconciliar|concluir|preparar|estudar|selecionar|estruturar|descrever|definir)\b/i;
const REQUEST_FRAME = /\b(?:quero que (?:voce )?|preciso que (?:voce )?|gostaria que (?:voce )?|pode (?:por favor )?(?:me )?(?:ajudar|ajude|corrigir|arrumar|melhorar|criar|implementar|pesquisar|analisar|explicar|organizar|revisar|desenvolver|mostrar|listar|responder|fazer|faca|escrever|escreva|resumir|calcular|comparar)|poderia (?:me )?(?:ajudar|ajude|corrigir|arrumar|melhorar|criar|implementar|pesquisar|analisar|explicar|organizar|revisar|desenvolver|mostrar|listar|responder)|me ajude a |ajuda a |ajude-me a |preciso de ajuda para )\b/i;

function stripCodeAndNoise(value) {
  return String(value || "")
    .replace(/\x60{3}[\s\S]*?\x60{3}/g, " ")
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
  const cleaned = normalize(cleanTask(value));
  return IMPERATIVE_START.test(cleaned) || TASK_LINE.test(cleaned);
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
    { kind: "preserve", re: /\b(?:preserve|mantenha|nao altere|nao modifique|sem alterar|sem modificar|sem mudar|sem substituir|mantenha intact[oa]s?|continue usando)\b/i },
    { kind: "exclude", re: /\b(?:nao use|nao utilize|nao inclua|nao adicione|nao treine|nao publique|nao invente|nao apague|nao exclua|sem usar|sem utilizar|sem incluir|sem treinar|sem publicar|sem\s+(?:apis?(?:\s+externas?)?|gemini|modelos?\s+externos?|outros?\s+modelos?)|fora do treinamento|evite usar)\b/i },
    { kind: "scope", re: /\b(?:somente|apenas|exclusivamente|limite-se|restrinja|dentro do escopo|fontes autorizadas|dados autorizados)\b/i },
    { kind: "requirement", re: /\b(?:obrigatorio|deve|precisa|tem que|inclua|incluindo|comprove|confirme|garanta|exija)\b/i }
  ];
  for (const sentence of extractSentences(text)) {
    const normalized = normalize(sentence);
    for (const pattern of patterns) {
      if (!pattern.re.test(normalized)) continue;
      const item = { kind: pattern.kind, text: sentence.replace(/\s+/g, " ").trim().slice(0, 240) };
      if (!result.some(existing => existing.kind === item.kind && normalize(existing.text) === normalize(item.text))) result.push(item);
    }
  }
  return result.slice(0, 12);
}
function detectFormats(text) {
  const value = normalize(text);
  const rules = [
    ["table", /\b(?:em uma tabela|em tabela|formato de tabela|tabela comparativa|organize em colunas)\b/],
    ["json", /\b(?:formato json|em json|objeto json|retorne json)\b/],
    ["checklist", /\b(?:checklist|lista de verificacao|lista para marcar|caixas de selecao)\b/],
    ["steps", /\b(?:passo a passo|etapa por etapa|em etapas|sequencia numerada)\b/],
    ["numbered_list", /\b(?:lista numerada|itens numerados|topicos numerados|numerados)\b/],
    ["bullets", /\b(?:em topicos|por topicos|lista de topicos|em marcadores|topicos|marcadores)\b/],
    ["code", /\b(?:codigo completo|arquivo completo|codigo pronto|codigo para copiar|bloco de codigo)\b/],
    ["summary", /\b(?:resumo|resumidamente|em poucas palavras|resposta curta)\b/],
    ["report", /\b(?:relatorio|parecer tecnico|documentacao tecnica)\b/]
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
function detectLength(text) {
  const value = normalize(text);
  let match = value.match(/\b(?:ate|no maximo|limite de)\s+(\d{1,4}|[a-z]+)\s+palavras?\b/);
  if (match) return { unit: "words", max: toNumber(match[1]) };
  match = value.match(/\b(?:ate|no maximo|limite de)\s+(\d{1,5}|[a-z]+)\s+caracteres?\b/);
  if (match) return { unit: "characters", max: toNumber(match[1]) };
  match = value.match(/\b(?:no maximo|ate|limite de)\s+(\d{1,2}|[a-z]+)\s+paragrafos?\b/);
  if (match) return { unit: "paragraphs", max: toNumber(match[1]) };
  match = value.match(/\b(?:no maximo|ate|limite de)\s+(\d{1,2}|[a-z]+)\s+(?:frases|sentencas)\b/);
  if (match) return { unit: "sentences", max: toNumber(match[1]) };
  match = value.match(/\bexatamente\s+(\d{1,2})\s+(?:itens?|topicos?|exemplos?|passos?|perguntas?|opcoes?)\b/);
  if (match) return { unit: "items", exact: Number(match[1]) };
  match = value.match(/\b(?:exatamente\s+)?(\d{1,2}|[a-z]+)\s+(?:itens?|topicos?|exemplos?|passos?|perguntas?|opcoes?)\b/);
  if (match && !/\b(?:no maximo|ate|limite de)\s+\S+\s+(?:itens?|topicos?|exemplos?|passos?|perguntas?|opcoes?)\b/.test(value)) {
    return { unit: "items", exact: toNumber(match[1]) };
  }
  match = value.match(/\b(?:escreva\s+)?exatamente\s+(\d{1,2}|[a-z]+)\s+paragrafos?\b/);
  if (match) return { unit: "paragraphs", exact: toNumber(match[1]) };
  match = value.match(/\b(?:escreva\s+)?exatamente\s+(\d{1,2}|[a-z]+)\s+(?:frases|sentencas)\b/);
  if (match) return { unit: "sentences", exact: toNumber(match[1]) };
  return null;
}
function findReference(text, history, dialogState) {
  const value = normalize(text);
  const hasReference = /^(?:faz isso|faca isso|melhore isso|corrija isso|arrume isso|continue|continua|siga|e depois|e o resto|essa parte|essa etapa|aquilo|isso mesmo)\b/.test(value);
  if (!hasReference) return { detected: false, resolved: false, source: "" };
  if (dialogState && (dialogState.assunto || dialogState.ultimaInstrucao?.objective)) {
    return { detected: true, resolved: true, source: String(dialogState.ultimaInstrucao?.objective || dialogState.assunto || "").slice(0, 180) };
  }
  const rows = Array.isArray(history) ? history : [];
  for (let index = rows.length - 1; index >= 0; index--) {
    const row = rows[index];
    if (!row || row.type !== "user") continue;
    const previous = String(row.text || row.content || "").trim();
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
  const hasImperative = parseable.split(/\r?\n/).some(line => isActionLine(line)) ||
    sentences.some(sentence => isActionLine(sentence));
  const hasRequestFrame = REQUEST_FRAME.test(normalized);
  const hasDirectiveFrame = /\b(?:faca o seguinte|siga estas etapas|execute as etapas|preciso destas alteracoes|quero estas mudancas)\b/i.test(normalized);
  const isQuestion = startsWithQuestion && /[?]\s*$/.test(parseable);
  const questionStart = parseable.match(/^(como|o que|qual|quais|quem|quando|onde|porque|por que|quanto|quantos|quantas)\b/i);
  const isInstruction = hasImperative || hasRequestFrame || hasDirectiveFrame ||
    (!isQuestion && constraints.some(item => item.kind === "exclude" || item.kind === "preserve" || item.kind === "scope"));
  const tasks = isInstruction ? extractTasks(parseable) : [];
  const formats = isInstruction ? detectFormats(parseable) : [];
  const tone = isInstruction ? detectTone(parseable) : "";
  const language = isInstruction ? detectLanguage(parseable) : "";
  const length = isInstruction ? detectLength(parseable) : null;
  const reference = findReference(parseable, context.history, context.dialogState);
  const unresolvedReference = reference.detected && !reference.resolved;
  const taskList = tasks.length ? tasks : (isInstruction ? [{ order: 1, text: parseable.slice(0, 500) }] : []);
  return {
    version: 2,
    isInstruction,
    messageType: isInstruction ? "instruction" : isQuestion ? "question" : "statement",
    questionType: isQuestion ? normalize(questionStart?.[1] || "") : "",
    confidence: isInstruction ? (unresolvedReference ? 0.55 : 0.9) : 0.25,
    objective: isInstruction ? String(taskList[0]?.text || parseable).slice(0, 240) : "",
    tasks: taskList,
    needsCoverage: taskList.length > 1 || constraints.length > 0 || Boolean(formats.length || tone || language || length),
    sequenceRequired: taskList.length > 1 && (/\b(?:primeiro|depois|em seguida|na sequencia|por fim|finalmente)\b/i.test(normalized) || /^\s*\d{1,2}[.)]\s+/m.test(parseable)),
    constraints,
    exclusions: constraints.filter(item => item.kind === "exclude"),
    outputFormat: formats[0] || "",
    outputFormats: formats,
    tone,
    language,
    length,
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
  if (plan.length) lines.push("Limite/tamanho solicitado: " + JSON.stringify(plan.length) + ".");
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
  interpretar: interpret, buildPolicyBlock, detectFormat, detectFormats, detectLength, extractTasks
};
