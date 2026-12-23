/*
 * BACH AI — IA 1: COMPREENSÃO, INTERPRETAÇÃO E INSTRUÇÕES
 * Parser conservador de instruções em pt-BR.
 * Não treina pesos, não consulta rede e não transforma avaliações em dados.
 */
const normalize = value => String(value || "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();


const ACTION_WORDS = "(?:corrija|corrige|conserte|conserta|arrume|arruma|melhore|melhora|aperfeicoe|aperfeicoa|implemente|implementa|adicione|adiciona|remova|remove|crie|cria|desenvolva|desenvolve|construa|faca|faz|prepare|prepara|organize|organiza|revise|revisa|analise|analisa|compare|compara|pesquise|pesquisa|investigue|investiga|explique|explica|resuma|resume|traduza|traduz|preserve|mantenha|teste|testa|valide|valida|verifique|verifica|documente|documenta|separe|separa|amplie|amplia|reduza|reduz|reescreva|reescreve|configure|configura|otimize|otimiza|ensine|ensina|entenda|entende|compreenda|compreende|interprete|interpreta|aprenda|aprende|mostre|mostra|gere|gera|liste|lista|calcule|calcula|responda|responde|identifique|identifica|descreva|descreve|demonstre|demonstra|justifique|justifica|diferencie|diferencia|recomende|recomenda|priorize|prioriza|avalie|avalia|selecione|seleciona|extraia|extrai|classifique|classifica|resolva|resolve|estime|estima|determine|determina|forneca|fornece|ajuste|ajusta|mapeie|mapeia|explore|explora|apresente|apresenta|entregue|entrega|retorne|retorna|use|utilize|inclua|inclui|exclua|exclui|evite|evita|proponha|propoe|escolha|escolhe)";
const ACTION = new RegExp("\\b" + ACTION_WORDS + "\\b", "i");
const ACTION_START = new RegExp("^(?:(?:por favor|primeiro|primeira etapa|depois|em seguida|na sequencia|por fim|finalmente)\\s*[,.:;-]?\\s*)?(?:(?:voce|vc)\\s+)?"+ACTION_WORDS+"\\b","i");
const ACTION_CLAUSE = new RegExp("\\b"+ACTION_WORDS+"\\b","gi");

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
    .replace(/^\s*(?:[-*•]|\d{1,2}[.)]|[a-z][.)])\s*/i, "")
    .replace(/^\s*(?:primeiro|depois|em seguida|na sequencia|por fim|finalmente)\s*[,.:;-]?\s*/i, "")
    .replace(/\s+\b(?:e|tambem|alem disso|mas)\s*$/i, "")
    .replace(/\s+/g, " ").replace(/^[,;:\s]+|[,;:\s]+$/g, "").trim();
}
function splitActionClauses(body) {
  const compact = String(body || "").replace(/\s+/g, " ").trim();
  const normalized = normalize(compact);
  // Um verbo só inicia uma nova tarefa quando há uma fronteira explícita
  // de coordenação/sequência. Assim, infinitivos ou verbos dentro do objeto
  // ("analise a proposta para desenvolver...") não viram tarefas extras.
  const matches = [...normalized.matchAll(ACTION_CLAUSE)].filter(match => {
    const prefix = normalized.slice(0, match.index);
    return match.index === 0 ||
      /(?:[,;:]\s*|\b(?:e|tambem|alem disso|depois|em seguida|na sequencia|por fim|finalmente|voce|vc)\s*)$/i.test(prefix);
  });
  if (matches.length < 2) return null;
  const clauses = [];
  for (let i = 0; i < matches.length && clauses.length < 12; i++) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : compact.length;
    const candidate = cleanTask(compact.slice(start, end));
    if (candidate.length >= 8) clauses.push(candidate);
  }
  return clauses.length >= 2 ? clauses : null;
}
function extractTasks(text) {
  const lines = String(text || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const structured = lines.filter(line =>
    /^(?:[-*•]|\d{1,2}[.)]|[a-z][.)])\s+/i.test(line) || ACTION_START.test(normalize(line))
  );
  let candidates = [];
  if (structured.length >= 2) candidates = structured;
  else {
    const body = lines.join(" ");
    const actionClauses = splitActionClauses(body);
    if (actionClauses) candidates = actionClauses;
    else {
      const withoutOpeningMarker = body.replace(/^(?:primeiro|primeira etapa)\s*[,.:;-]?\s*/i, "");
      const parts = withoutOpeningMarker.split(/\s*;\s*|\s+\b(?:depois|em seguida|na sequencia|por fim|finalmente)\b\s*[,.:;-]?\s*/)
        .map(cleanTask).filter(part => part.length >= 8);
      candidates = parts.length >= 2 ? parts : [body];
    }
  }
  const tasks = [];
  for (const candidate of candidates) {
    const normalized = cleanTask(candidate);
    if (!normalized || tasks.some(task => normalize(task.text) === normalize(normalized))) continue;
    tasks.push({ order: tasks.length + 1, text: normalized });
    if (tasks.length >= 12) break;
  }
  if (!tasks.length && ACTION.test(normalize(text))) {
    tasks.push({ order: 1, text: String(text).replace(/\s+/g, " ").trim().slice(0, 500) });
  }
  return tasks;
}
function extractSentences(text) {
  return String(text || "").split(/(?<=[.!?])\s+|\n+/).map(value => value.trim()).filter(Boolean);
}
function extractConstraints(text) {
  const result = [];
  const patterns = [
    { kind: "preserve", re: /\b(?:preserve|mantenha|nao altere|nao modifique|sem mudar|sem substituir)\b/i },
    { kind: "exclude", re: /\b(?:nao use|nao utilize|nao inclua|nao adicione|nao treine|nao publique|nao invente|sem usar|sem incluir|sem treinar|sem publicar|nao apague|nao exclua)\b/i },
    { kind: "scope", re: /\b(?:somente|apenas|exclusivamente|limite-se|restrinja|dentro do escopo)\b/i },
    { kind: "requirement", re: /\b(?:obrigatorio|deve|precisa|tem que|inclua|incluindo|comprove|confirme|garanta)\b/i }
  ];
  for (const sentence of extractSentences(text)) {
    const normalized = normalize(sentence);
    for (const pattern of patterns) {
      if (pattern.re.test(normalized)) {
        result.push({ kind: pattern.kind, text: sentence.replace(/\s+/g, " ").trim().slice(0, 240) });
      }
    }
  }
  return result.slice(0, 12);
}
function detectFormat(text) {
  const value = normalize(text);
  const rules = [
    ["table", /\b(?:em uma tabela|em tabela|formato de tabela|tabela comparativa)\b/],
    ["steps", /\b(?:passo a passo|etapa por etapa|em etapas|sequencia numerada)\b/],
    ["checklist", /\b(?:checklist|lista de verificacao|lista para marcar)\b/],
    ["bullets", /\b(?:em topicos|por topicos|lista de topicos|em marcadores)\b/],
    ["code", /\b(?:codigo completo|arquivo completo|codigo pronto|codigo para copiar)\b/],
    ["summary", /\b(?:resumo|resumidamente|em poucas palavras|resposta curta)\b/],
    ["report", /\b(?:relatorio|parecer tecnico|documentacao tecnica)\b/],
    ["json", /\b(?:formato json|em json|objeto json)\b/]
  ];
  for (const [format, regex] of rules) if (regex.test(value)) return format;
  return "";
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
function detectLength(text) {
  const value = normalize(text);
  const constraints = [];
  const perItem = value.match(/\bcada(?:\s+(?:item|um))?\s+(?:com\s+)?(?:no maximo|ate|limite de)\s+(\d{1,3}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+palavras?\b/);
  const withoutPerItem = perItem ? value.replace(perItem[0], " ") : value;
  const words = withoutPerItem.match(/\b(?:ate|no maximo|limite de|com ate|e ate|com no maximo)\s+(\d{1,4})\s+palavras?\b/);
  if (words) constraints.push({ unit: "words", max: Number(words[1]) });
  const chars = value.match(/\b(?:ate|no maximo|limite de|com ate|e ate|com no maximo)\s+(\d{1,5})\s+caracteres?\b/);
  if (chars) constraints.push({ unit: "characters", max: Number(chars[1]) });
  const count = value.match(/\b(?:(?:liste|gere|apresente|mostre|crie|responda|entregue|retorne|escreva|forneca)\s+)?(?:com\s+)?(?:exatamente|apenas|somente)?\s*(\d{1,2})\s+(itens?|opcoes?|exemplos?|passos?|perguntas?)\b/);
  if (count) {
    constraints.push({
      unit: "items",
      exact: Number(count[1]),
      numbered: /\b(?:itens?|opcoes?|exemplos?|passos?|perguntas?)\s+numerad[oa]s?\b/.test(value)
    });
  }
  if (perItem) {
    const numberWords = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
    const raw = perItem[1];
    constraints.push({ unit: "words_per_item", max: Number(numberWords[raw] || raw) });
  }
  if (constraints.length === 1) return constraints[0];
  if (constraints.length > 1) return { unit: "multiple", limits: constraints };
  return null;
}
function findReference(text, history, dialogState) {
  const value = normalize(text);
  const hasReference = /^(?:faz isso|faca isso|melhore isso|corrija isso|arrume isso|continue|continua|siga|e depois|e o resto|essa parte|essa etapa|aquilo|isso mesmo)\b/.test(value);
  if (!hasReference) return { detected: false, resolved: false, source: "" };
  if (dialogState && (dialogState.assunto || dialogState.ultimaInstrucao?.objective)) {
    return { detected: true, resolved: true,
      source: String(dialogState.ultimaInstrucao?.objective || dialogState.assunto || "").slice(0, 180) };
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
  const tasks = extractTasks(parseable);
  const constraints = extractConstraints(parseable);
  const format = detectFormat(parseable);
  const tone = detectTone(parseable);
  const language = detectLanguage(parseable);
  const length = detectLength(parseable);
  const reference = findReference(parseable, context.history, context.dialogState);
  const normalizedParseable = normalize(parseable);
  const hasImperative = ACTION.test(normalizedParseable) &&
    !/^(?:como|o que|qual|quais|quem|quando|onde|porque|por que)\b/i.test(parseable);
  const hasExplicitFrame = /\b(?:quero que voce|quero que vc|preciso que voce|preciso que vc|pode (?:por favor )?(?:corrigir|arrumar|melhorar|criar|implementar|pesquisar|analisar)|me ajude a|vamos (?:corrigir|melhorar|criar|implementar|organizar|revisar))\b/i.test(normalizedParseable);
  const isInstruction = hasImperative || hasExplicitFrame || constraints.length > 0;
  const taskList = isInstruction ? tasks : [];
  const unresolvedReference = reference.detected && !reference.resolved;
  return {
    version: 1, isInstruction,
    confidence: isInstruction ? (unresolvedReference ? 0.55 : 0.9) : 0.25,
    objective: isInstruction ? (taskList[0]?.text || parseable).slice(0, 240) : "",
    tasks: taskList,
    needsCoverage: taskList.length > 1 || constraints.length > 0 || Boolean(format || tone || language || length),
    sequenceRequired: taskList.length > 1 && /\b(?:primeiro|depois|em seguida|na sequencia|por fim|finalmente)\b/i.test(parseable),
    constraints, exclusions: constraints.filter(item => item.kind === "exclude"),
    outputFormat: format, tone, language, length,
    contextReference: reference, unresolvedReference,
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
  if (plan.outputFormat) lines.push("Formato de saída solicitado: " + plan.outputFormat + ".");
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

function countListItems(answer) {
  return String(answer || "").split(/\r?\n/)
    .filter(line => /^\s*(?:\d{1,2}[.)]|[-*•])\s+\S/.test(line)).length;
}
function validateResponse(answer, plan) {
  const text = String(answer || "").trim();
  const failures = [];
  const checks = [];
  if (!plan || plan.isInstruction !== true) return { passed: true, checks, failures };
  const add = (name, passed, detail = "") => {
    checks.push({ name, passed: Boolean(passed), ...(detail ? { detail } : {}) });
    if (!passed) failures.push(name);
  };
  const length = plan.length;
  const limits = length && length.unit === "multiple"
    ? (Array.isArray(length.limits) ? length.limits : [])
    : (length ? [length] : []);
  for (const limit of limits) {
    if (limit.unit === "words" && Number.isFinite(Number(limit.max))) {
      const words = (text.match(/\S+/g) || []).length;
      add("max_words", words <= Number(limit.max), words + "/" + limit.max);
    } else if (limit.unit === "characters" && Number.isFinite(Number(limit.max))) {
      add("max_characters", text.length <= Number(limit.max), text.length + "/" + limit.max);
    } else if (limit.unit === "items" && Number.isFinite(Number(limit.exact))) {
      const numbered = text.split(/\r?\n/).filter(line => /^\s*\d{1,2}[.)]\s+\S/.test(line)).length;
      const items = limit.numbered ? numbered : countListItems(text);
      add(limit.numbered ? "exact_numbered_items" : "exact_item_count", items === Number(limit.exact), items + "/" + limit.exact);
    } else if (limit.unit === "words_per_item" && Number.isFinite(Number(limit.max))) {
      const numberedOnly = limits.some(item => item.unit === "items" && item.numbered === true);
      const itemLines = text.split(/\r?\n/).filter(line =>
        numberedOnly ? /^\s*\d{1,2}[.)]\s+\S/.test(line) : /^\s*(?:\d{1,2}[.)]|[-*•])\s+\S/.test(line)
      );
      const counts = itemLines.map(line => {
        const body = line.replace(/^\s*(?:\d{1,2}[.)]|[-*•])\s+/, "");
        return (body.match(/\S+/g) || []).length;
      });
      const passed = counts.length > 0 && counts.every(count => count <= Number(limit.max));
      add("max_words_per_item", passed, counts.join(",") + "/" + limit.max);
    }
  }
  if (plan.outputFormat === "table") {
    const lines = text.split(/\r?\n/).filter(line => /^\s*\|.*\|\s*$/.test(line));
    const hasSeparator = lines.some(line => /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line));
    add("markdown_table", lines.length >= 3 && hasSeparator);
  } else if (plan.outputFormat === "steps") {
    add("numbered_steps", countListItems(text) >= 1 && /^\s*1[.)]\s+/m.test(text));
  } else if (plan.outputFormat === "checklist") {
    add("checklist_items", /^\s*[-*•]\s+\[[ xX]\]\s+\S/m.test(text));
  } else if (plan.outputFormat === "bullets") {
    add("bullet_items", /^\s*[-*•]\s+\S/m.test(text));
  } else if (plan.outputFormat === "code") {
    const fence = String.fromCharCode(96).repeat(3);
    add("fenced_code_block", text.includes(fence) && text.indexOf(fence) !== text.lastIndexOf(fence));
  } else if (plan.outputFormat === "json") {
    const fence = String.fromCharCode(96).repeat(3);
    let candidate = text;
    if (candidate.startsWith(fence)) candidate = candidate.slice(fence.length).replace(/^json\s*/i, "");
    if (candidate.endsWith(fence)) candidate = candidate.slice(0, -fence.length);
    let validJson = false;
    try { JSON.parse(candidate.trim()); validJson = true; } catch {}
    add("valid_json", validJson);
  }
  return { passed: failures.length === 0, checks, failures };
}

export const CompreensaoInstrucoes = {
  interpretar: interpret, buildPolicyBlock, detectFormat, extractTasks, validateResponse
};
