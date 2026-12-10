/* BACH AI 7.2 — ESTILO UNIFICADO DA BACH AI (100% Nativo)
 * Une estrutura prática, clareza objetiva, tom humano e análises concretas sem respostas vagas.
 * Sem exibição ou dependência de outras IAs.
 */

const K_STYLE = "bach_fusion_style_v1";
const ESTILOS_VALIDOS = new Set(["equilibrado", "estruturado", "direto"]);

const SUGESTOES_INICIAIS = [
  { icon: "✈️", titulo: "Plano de viagem", prompt: "Faz um plano completo para viajar para Campos do Jordão" },
  { icon: "💻", titulo: "Criar um app", prompt: "/app pomodoro" },
  { icon: "🔧", titulo: "Resolver problema", prompt: "Pneu da moto furou, o que fazer?" },
  { icon: "🧠", titulo: "Analisar escolha", prompt: "Prós e contras de estudar programação pelo celular" }
];

const norm = t => String(t || "").slice(0, 800).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq|pk\b/g, "porque")
  .replace(/\b(pra|oara)\b/g, "para")
  .replace(/\b(cel|celukar)\b/g, "celular")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function mapearEstilo(v) {
  const e = String(v || "").toLowerCase().trim();
  if (e === "fusion" || e === "fusao" || e === "hibrido" || e === "equilibrado" || e === "padrao") return "equilibrado";
  if (e === "estruturado" || e === "pratico" || e === "chatgpt" || e === "gpt") return "estruturado";
  if (e === "direto" || e === "natural" || e === "claude") return "direto";
  return null;
}

function getEstilo() {
  try {
    const mapped = mapearEstilo(localStorage.getItem(K_STYLE) || "equilibrado");
    return ESTILOS_VALIDOS.has(mapped) ? mapped : "equilibrado";
  } catch {
    return "equilibrado";
  }
}

function setEstilo(estilo) {
  const alvo = mapearEstilo(estilo);
  if (!alvo) return null;
  try { localStorage.setItem(K_STYLE, alvo); } catch {}
  return alvo;
}

function labelEstilo(e = getEstilo()) {
  const m = mapearEstilo(e) || "equilibrado";
  if (m === "estruturado") return "BACH Estruturado (Listas & Passos)";
  if (m === "direto") return "BACH Natural (Direto & Fluido)";
  return "BACH Equilibrado (Completo)";
}

function comando(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^\/estilo(?:\s+(\S+))?$/i);
  if (!m) return null;

  const arg = (m[1] || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!arg || arg === "status") {
    return "✨ **ESTILO DA BACH AI (100% MOTOR PRÓPRIO)**\n\n" +
      "• Estilo ativo: **" + labelEstilo() + "**\n\n" +
      "**Ajustar forma de responder:**\n" +
      "• `/estilo equilibrado` — estrutura prática + tom humano e análise equilibrada\n" +
      "• `/estilo estruturado` — foco em listas, passos objetivos e próximos passos\n" +
      "• `/estilo direto` — texto fluido, direto e empático";
  }

  const novo = setEstilo(arg);
  if (!novo) return "Escolha um estilo válido: `/estilo equilibrado`, `/estilo estruturado` ou `/estilo direto`.";
  return "✅ Estilo alterado para **" + labelEstilo(novo) + "**!";
}

function separarBlocosCodigo(texto) {
  const linhas = String(texto || "").split(/\r?\n/);
  const partes = [];
  let buf = [], emCod = false, fenceLen = 3;

  for (const ln of linhas) {
    const tr = ln.trim();
    if (!emCod) {
      const abre = tr.match(/^(`{3,})([\w+-]*)$/);
      if (abre) {
        if (buf.length) { partes.push({ tipo: "txt", val: buf.join("\n") }); buf = []; }
        emCod = true; fenceLen = abre[1].length; buf.push(ln);
      } else buf.push(ln);
    } else {
      buf.push(ln);
      const fecha = tr.match(/^(`{3,})$/);
      if (fecha && fecha[1].length >= fenceLen) {
        partes.push({ tipo: "cod", val: buf.join("\n") }); buf = []; emCod = false;
      }
    }
  }
  if (buf.length) partes.push({ tipo: emCod ? "cod" : "txt", val: buf.join("\n") });
  return partes;
}

function limparExcessoRobotico(txt) {
  return String(txt || "")
    .replace(/^(?:Com certeza!|Claro!|Entendido!|Excelente pergunta!)\s+/i, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function modelarTexto(texto, opts = {}) {
  const estilo = mapearEstilo(opts.estilo) || getEstilo();
  const mood = opts.mood || "neutro";
  const origem = String(opts.origem || "");
  const serio = mood === "frustrado" || mood === "triste" || mood === "serio";

  if (!texto || /^\/|^(?:===|📦|🩺|🛡️|⌨️|🚨)/.test(String(texto).trim()) || /adm|auditoria|sandbox|cópia/i.test(origem)) {
    return String(texto || "");
  }

  const partes = separarBlocosCodigo(texto);
  const temCodigo = partes.some(p => p.tipo === "cod");
  let out = partes.map(p => {
    if (p.tipo === "cod") return p.val;
    let t = p.val;
    if (estilo === "direto" || estilo === "equilibrado") t = limparExcessoRobotico(t);
    if (!temCodigo && t.length > 380 && !/\n\s*[•\-\d*]/.test(t) && !/\n\n/.test(t)) {
      const frases = t.match(/[^.!?]+[.!?]+/g);
      if (frases && frases.length >= 3) {
        const meio = Math.ceil(frases.length / 2);
        t = frases.slice(0, meio).join(" ").trim() + "\n\n" + frases.slice(meio).join(" ").trim();
      }
    }
    return t;
  }).join("\n");

  if (estilo === "estruturado" && !serio && !temCodigo && out.length > 160 && !/[?!]\s*$/.test(out) && !/Fontes:/i.test(out)) {
    out += "\n\nSe quiser que eu aprofunde algum ponto ou dê exemplos práticos, é só pedir.";
  }
  return out;
}

const ANALISES_CONCRETAS = [
  {
    re: /\b(programac[aã]o|programar|codigo|codar)\b.*\bcelular\b|\bcelular\b.*\b(programac[aã]o|programar|codigo|codar)\b/,
    titulo: "estudar programação pelo celular",
    texto:
      "⚖️ **Análise Concreta — Estudar programação pelo celular**\n\n" +
      "**✅ Pontos fortes (Prós):**\n" +
      "• **Custo zero para começar:** você já pratica lógica, HTML, CSS, JavaScript e Python sem precisar esperar ter um notebook (usando **Termux**, **Acode**, **Spck Editor** ou o próprio `/executar` aqui).\n" +
      "• **Constância em qualquer lugar:** dá para ler código, testar scripts rápidos e estudar nos intervalos do trabalho ou ônibus.\n" +
      "• **Base real de Git/Linux:** com o **Termux**, você aprende terminal Linux, Python, Node.js e Git de verdade.\n\n" +
      "**⚠️ Limitações reais (Contras):**\n" +
      "• **Digitação e tela pequena:** símbolos como `{ } [ ] => ;` cansam no teclado virtual e dificultam ler arquivos grandes lado a lado.\n" +
      "• **Limites em projetos pesados:** rodar Android Studio, Docker ou jogos 3D não funciona bem no celular.\n" +
      "• **Gerenciamento de abas:** alternar entre documentação, código e navegador exige mais paciência.\n\n" +
      "**🧭 Veredito prático:**\n" +
      "> Para aprender **lógica, Python, JavaScript, HTML/CSS e scripts**, o celular resolve muito bem (um teclado Bluetooth barato já dobra sua velocidade). Quando for entrar em projetos pesados ou back-end complexo, aí vale migrar para um PC.\n\n" +
      "Você já está tentando programar algo no celular (como Termux ou HTML/JS) ou está escolhendo por qual linguagem começar?"
  },
  {
    re: /\b(trabalh\w*|turno)\b.*\b(noite|noturno|dia|diurno)\b/,
    titulo: "turno da noite vs turno do dia",
    texto:
      "⚖️ **Análise Concreta — Turno da noite vs Turno do dia**\n\n" +
      "**🌙 Turno da noite — Prós e Contras:**\n" +
      "• **Prós:** adicional noturno no salário, ambiente geralmente mais calmo/menos chefia em cima e menos trânsito.\n" +
      "• **Contras:** desregula o ciclo circadiano (dormir de dia rende menos por luz e barulho) e reduz o tempo livre nos horários em que amigos/família estão acordados.\n\n" +
      "**☀️ Turno do dia — Prós e Contras:**\n" +
      "• **Prós:** sono alinhado ao ciclo natural, mais facilidade para resolver banco/médico/faculdade e vida social normal à noite.\n" +
      "• **Contras:** perda do adicional noturno, ritmo mais corrido e mais cobrança/movimento.\n\n" +
      "No seu caso, o que mais pesou nessa mudança: o horário de sono, a rotina fora do serviço ou a diferença no salário?"
  },
  {
    re: /\b(faculdade|universidade)\b.*\b(sozinho|autodidata|curso)\b|\b(autodidata|sozinho)\b.*\bfaculdade\b/,
    titulo: "faculdade vs estudar por conta própria",
    texto:
      "⚖️ **Análise Concreta — Faculdade vs Estudar por conta própria**\n\n" +
      "**🎓 Faculdade:** dá diploma (ainda exigido em concursos e vagas de estágio), rede de contatos e base teórica — mas é mais lenta e nem sempre acompanha o mercado.\n" +
      "**💻 Autodidata / Cursos práticos:** muito mais rápido para montar portfólio e aprender ferramentas atuais — mas exige disciplina e não abre portas de estágio formal.\n\n" +
      "Você está olhando para área de tecnologia ou outra profissão?"
  }
];

function analisarComparacaoOuProsContras(raw) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 350) return null;
  const t = norm(s);
  if (!t) return null;

  for (const item of ANALISES_CONCRETAS) {
    if (item.re.test(t) && /\b(pros|contras|vantagens|desvantagens|vale a pena|diferenca|compar|melhor|vs)\b/.test(t)) {
      return { texto: item.texto, origem: "⚖️ análise concreta", ultimoTema: item.titulo };
    }
  }

  const mPros = s.match(/^(?:quais\s+(?:sao\s+)?(?:os\s+|as\s+)?)?(?:pr[oó]s\s+e\s+contras|vantagens\s+e\s+desvantagens|pontos\s+positivos\s+e\s+negativos)\s+(?:de|do|da|em)\s+(.+?)[?!.]*$/i);
  if (mPros) {
    const tema = mPros[1].trim();
    return {
      pesquisarTema: "vantagens e desvantagens de " + tema,
      ultimoTema: tema
    };
  }

  return null;
}

function configAnimacao() {
  const e = getEstilo();
  return {
    ativo: true,
    estilo: e,
    chunkChars: e === "direto" ? 10 : 14,
    intervalMs: 14,
    limiteAnimar: 2600
  };
}

export const FusaoEstilo = {
  SUGESTOES_INICIAIS,
  getEstilo,
  setEstilo,
  labelEstilo,
  comando,
  modelarTexto,
  analisarComparacaoOuProsContras,
  configAnimacao
};
