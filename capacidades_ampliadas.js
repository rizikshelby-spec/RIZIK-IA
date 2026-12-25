/* BACH — capacidades ampliadas (módulo isolado, sem dependências).
 *
 * Expande, de forma determinística e testável, sete frentes pedidas pelo
 * mantenedor: raciocínio, código, conhecimento, uso de ferramentas, memória
 * de conversas, imagem e voz.
 *
 * Fronteiras honestas:
 * - Não toca em mente.js nem em nenhum módulo de "consciência"; foi feito para
 *   conviver com o trabalho paralelo de outra IA sem gerar conflito.
 * - Análise de imagem aqui mede pixels (paleta, brilho, bordas, nitidez);
 *   não reconhece objetos, pessoas nem texto.
 * - Voz prepara texto para fala e interpreta comandos; reconhecimento de fala
 *   depende do adaptador injetado (ex.: Web Speech API do navegador).
 * - Nada é enviado para a rede por este módulo. Ferramentas registradas pelo
 *   chamador é que decidem o que fazem, com permissão e auditoria.
 */

const STOPWORDS = new Set((
  "a o e de do da dos das em no na nos nas um uma uns umas que com por para " +
  "se ao aos as os é ser foi são como mais mas ou quando muito já eu você ele ela " +
  "isso isto esse essa este esta meu minha seu sua lhe me te nos vos lhes " +
  "the and of to in is are was were for on with as by at from an be this that it"
).split(/\s+/));

const PADRAO_SEGREDO =
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b|\bsk-[A-Za-z0-9_-]{16,}\b|\bAIza[0-9A-Za-z\-_]{20,}\b|\b(?:senha|password|api[_ -]?key|token|secret)\s*[:=]\s*\S+/gi;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const agoraPadrao = () => Date.now();

export function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function redigirSegredos(texto) {
  return String(texto ?? "").replace(PADRAO_SEGREDO, "[segredo removido]");
}

export function tokenizar(texto, { manterStopwords = false } = {}) {
  const tokens = normalizarTexto(texto).match(/[a-z0-9][a-z0-9_-]*/g) || [];
  return manterStopwords ? tokens : tokens.filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function frequencias(tokens) {
  const mapa = new Map();
  for (const t of tokens) mapa.set(t, (mapa.get(t) || 0) + 1);
  return mapa;
}

export function similaridadeCosseno(textoA, textoB) {
  const a = frequencias(tokenizar(textoA));
  const b = frequencias(tokenizar(textoB));
  if (!a.size || !b.size) return 0;
  let produto = 0;
  let normaA = 0;
  let normaB = 0;
  for (const v of a.values()) normaA += v * v;
  for (const v of b.values()) normaB += v * v;
  for (const [termo, v] of a) produto += v * (b.get(termo) || 0);
  return produto / (Math.sqrt(normaA) * Math.sqrt(normaB) || 1);
}

/* ------------------------------------------------------------------ */
/* Raciocínio: decomposição, dependências, evidências e verificação    */
/* ------------------------------------------------------------------ */

const DOMINIOS = [
  ["codigo", /\b(codigo|programa|funcao|bug|script|api|teste|refator)/],
  ["imagem", /\b(imagem|foto|figura|desenho|ocr|visao)\b/],
  ["voz", /\b(voz|audio|fala|transcrev|ouvir|microfone)\b/],
  ["memoria", /\b(memoria|lembrar|conversa anterior|historico)\b/],
  ["conhecimento", /\b(pesquis|conhecimento|fonte|documento|biblioteca|rag)\b/],
  ["ferramenta", /\b(ferramenta|executar|automatiz|integrar|conectar)\b/],
];

export function detectarDominios(objetivo) {
  const texto = normalizarTexto(objetivo);
  return DOMINIOS.filter(([, re]) => re.test(texto)).map(([nome]) => nome);
}

/**
 * Decompõe um objetivo em passos ordenáveis, cada um com critério de
 * verificação próprio — para a IA saber quando um passo realmente terminou,
 * em vez de apenas declarar que terminou.
 */
export function decomporObjetivo(objetivo, { maxPassos = 12 } = {}) {
  const texto = String(objetivo ?? "").trim();
  if (!texto) return { objetivo: texto, dominios: [], passos: [], complexidade: "vazia" };

  const partes = texto
    .split(/\s*(?:;|\be depois\b|\bdepois\b|\bem seguida\b|\bpor fim\b)\s*/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 3);

  const dominios = detectarDominios(texto);
  const nucleos = partes.length > 1 ? partes : [texto];
  const passos = [];
  const adicionar = (titulo, tipo, verificacao, risco = "baixo") => {
    const id = `p${passos.length + 1}`;
    passos.push({
      id,
      titulo,
      tipo,
      dependeDe: passos.length ? [passos[passos.length - 1].id] : [],
      verificacao,
      risco,
    });
  };

  adicionar(
    `Entender o objetivo e suas restrições: ${nucleos[0].slice(0, 120)}`,
    "compreensao",
    "Restrições e resultado esperado estão explícitos antes de agir."
  );
  if (dominios.includes("conhecimento") || texto.length > 160) {
    adicionar(
      "Coletar evidências e fontes relevantes",
      "evidencia",
      "Cada afirmação importante tem fonte identificável ou é marcada como incerteza."
    );
  }
  for (const nucleo of nucleos.slice(0, Math.max(1, maxPassos - 3))) {
    adicionar(
      nucleo.charAt(0).toUpperCase() + nucleo.slice(1),
      dominios[0] || "execucao",
      "Resultado do passo conferido contra o objetivo, não apenas produzido.",
      /\b(apagar|excluir|deletar|enviar|publicar|pagar|comprar)\b/i.test(nucleo) ? "alto" : "baixo"
    );
  }
  adicionar(
    "Verificar o resultado completo e relatar limites",
    "verificacao",
    "Requisitos atendidos, falhas e incertezas declarados sem exagero."
  );

  return {
    objetivo: texto,
    dominios,
    passos: passos.slice(0, maxPassos),
    complexidade: passos.length <= 4 ? "simples" : passos.length <= 7 ? "media" : "alta",
  };
}

/** Ordenação topológica com detecção de ciclo (dependência circular). */
export function ordenarPorDependencias(passos) {
  const porId = new Map((passos || []).map((p) => [p.id, p]));
  const estado = new Map(); // 1 = visitando, 2 = pronto
  const ordem = [];
  const visitar = (passo, caminho) => {
    if (estado.get(passo.id) === 2) return;
    if (estado.get(passo.id) === 1) {
      throw new Error(`Dependência circular: ${[...caminho, passo.id].join(" -> ")}`);
    }
    estado.set(passo.id, 1);
    for (const dep of passo.dependeDe || []) {
      const alvo = porId.get(dep);
      if (!alvo) throw new Error(`Dependência desconhecida: ${dep}`);
      visitar(alvo, [...caminho, passo.id]);
    }
    estado.set(passo.id, 2);
    ordem.push(passo);
  };
  for (const passo of passos || []) visitar(passo, []);
  return ordem;
}

const NEGACOES = /\b(nao|nunca|jamais|nenhum|nenhuma|sem|impossivel|falso|errado)\b/;

/**
 * Pesa fontes por confiabilidade declarada e concordância entre si, e aponta
 * contradições prováveis (mesmo assunto, polaridade oposta) em vez de fingir
 * consenso. Confiança final é calibrada: pouca evidência => confiança baixa.
 */
export function avaliarEvidencias(fontes = []) {
  const itens = (Array.isArray(fontes) ? fontes : [])
    .filter((f) => f && String(f.texto ?? "").trim())
    .map((f, i) => ({
      indice: i,
      titulo: String(f.titulo ?? `Fonte ${i + 1}`),
      texto: String(f.texto),
      confiabilidade: clamp(Number(f.confiabilidade ?? 0.5), 0, 1),
    }));
  if (!itens.length) {
    return { confianca: 0, nivel: "sem-evidencia", fontes: [], contradicoes: [] };
  }

  for (const item of itens) {
    const outras = itens.filter((o) => o !== item);
    item.concordancia = outras.length
      ? outras.reduce((soma, o) => soma + similaridadeCosseno(item.texto, o.texto), 0) / outras.length
      : 0.5;
    item.peso = Number((0.65 * item.confiabilidade + 0.35 * item.concordancia).toFixed(3));
  }

  const contradicoes = [];
  for (let i = 0; i < itens.length; i++) {
    for (let j = i + 1; j < itens.length; j++) {
      const a = itens[i];
      const b = itens[j];
      const semelhanca = similaridadeCosseno(a.texto, b.texto);
      const polaridadeA = NEGACOES.test(normalizarTexto(a.texto));
      const polaridadeB = NEGACOES.test(normalizarTexto(b.texto));
      if (semelhanca >= 0.35 && polaridadeA !== polaridadeB) {
        contradicoes.push({
          fontes: [a.titulo, b.titulo],
          semelhanca: Number(semelhanca.toFixed(3)),
          motivo: "Mesmo assunto com polaridade oposta; conferir antes de afirmar.",
        });
      }
    }
  }

  const pesoMedio = itens.reduce((s, i) => s + i.peso, 0) / itens.length;
  const fatorQuantidade = clamp(itens.length / 3, 0.4, 1);
  const penalidade = contradicoes.length ? 0.75 : 1;
  const confianca = Number(clamp(pesoMedio * fatorQuantidade * penalidade, 0, 0.98).toFixed(3));
  return {
    confianca,
    nivel: confianca >= 0.75 ? "alta" : confianca >= 0.5 ? "media" : "baixa",
    fontes: itens.sort((a, b) => b.peso - a.peso),
    contradicoes,
  };
}

/** Confere uma resposta contra requisitos explícitos antes de entregá-la. */
export function verificarResposta(resposta, requisitos = {}) {
  const texto = String(resposta ?? "");
  const normalizado = normalizarTexto(texto);
  const problemas = [];
  for (const termo of requisitos.deveConter || []) {
    if (!normalizado.includes(normalizarTexto(termo))) {
      problemas.push(`Faltou mencionar: ${termo}`);
    }
  }
  for (const termo of requisitos.naoDeveConter || []) {
    if (normalizado.includes(normalizarTexto(termo))) {
      problemas.push(`Não deveria conter: ${termo}`);
    }
  }
  if (requisitos.maxCaracteres && texto.length > requisitos.maxCaracteres) {
    problemas.push(`Resposta com ${texto.length} caracteres; limite ${requisitos.maxCaracteres}.`);
  }
  if (requisitos.minCaracteres && texto.length < requisitos.minCaracteres) {
    problemas.push(`Resposta curta demais: ${texto.length} caracteres; mínimo ${requisitos.minCaracteres}.`);
  }
  if (PADRAO_SEGREDO.test(texto)) problemas.push("Resposta parece conter um segredo/credencial.");
  PADRAO_SEGREDO.lastIndex = 0;
  const total = Math.max(1, problemas.length + 4);
  return {
    ok: problemas.length === 0,
    problemas,
    pontuacao: Number(clamp(1 - problemas.length / total, 0, 1).toFixed(3)),
  };
}

/* ------------------------------------------------------------------ */
/* Código: análise estática local, sem executar nada                   */
/* ------------------------------------------------------------------ */

export function detectarLinguagem(codigo, nomeArquivo = "") {
  const nome = String(nomeArquivo).toLowerCase();
  if (/\.(m?js|cjs)$/.test(nome)) return "javascript";
  if (/\.py$/.test(nome)) return "python";
  if (/\.html?$/.test(nome)) return "html";
  if (/\.css$/.test(nome)) return "css";
  if (/\.json$/.test(nome)) return "json";
  const texto = String(codigo ?? "");
  if (/^\s*def\s+\w+\s*\(/m.test(texto) || /^\s*(import|from)\s+\w+/m.test(texto)) return "python";
  if (/\b(function|const|let|=>|console\.log)\b/.test(texto)) return "javascript";
  if (/<\/?[a-z][\s\S]*>/i.test(texto)) return "html";
  return "desconhecida";
}

export function extrairFuncoes(codigo, linguagem = detectarLinguagem(codigo)) {
  const texto = String(codigo ?? "");
  const nomes = new Set();
  const padroes = linguagem === "python"
    ? [/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/gm]
    : [
        /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g,
        /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/g,
        /^\s{0,4}(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm,
      ];
  for (const re of padroes) {
    for (const m of texto.matchAll(re)) {
      if (!["if", "for", "while", "switch", "catch", "return"].includes(m[1])) nomes.add(m[1]);
    }
  }
  return [...nomes];
}

const RISCOS_CODIGO = [
  [/\beval\s*\(/, "uso de eval() executa texto como código"],
  [/\.innerHTML\s*=/, "innerHTML com dados externos pode abrir XSS; prefira textContent"],
  [/\bchild_process\b|\bexecSync\b|\bos\.system\s*\(|\bsubprocess\b/, "execução de comandos do sistema; valide entradas"],
  [/\bTODO\b|\bFIXME\b/, "há TODO/FIXME pendente"],
  [/console\.log\s*\(/, "console.log de depuração esquecido"],
  [/\bcatch\s*\{\s*\}/, "catch vazio engole erros em silêncio"],
];

/**
 * Análise estática honesta: mede tamanho, funções, complexidade aproximada e
 * padrões de risco. Não executa o código nem promete que ele funciona.
 */
export function analisarCodigo(codigo, { nomeArquivo = "", linguagem } = {}) {
  const texto = String(codigo ?? "");
  const lang = linguagem || detectarLinguagem(texto, nomeArquivo);
  const linhas = texto ? texto.split(/\r?\n/) : [];
  const linhasCodigo = linhas.filter((l) => l.trim() && !/^\s*(\/\/|#|\/\*|\*)/.test(l));
  const funcoes = extrairFuncoes(texto, lang);
  const ramificacoes = (texto.match(/\b(if|else if|for|while|case|catch)\b|&&|\|\||\?[^:]/g) || []).length;
  const complexidade = 1 + ramificacoes;
  const riscos = RISCOS_CODIGO.filter(([re]) => re.test(texto)).map(([, msg]) => msg);
  if (PADRAO_SEGREDO.test(texto)) riscos.push("possível credencial escrita no código; remova e rotacione");
  PADRAO_SEGREDO.lastIndex = 0;

  const sugestoes = [];
  if (linhasCodigo.length > 400) sugestoes.push("Arquivo grande; considere dividir por responsabilidade.");
  if (complexidade > 30) sugestoes.push("Complexidade alta; extraia funções menores e teste cada uma.");
  if (funcoes.length && !/\b(test|describe|it|assert)\b/i.test(texto)) {
    sugestoes.push("Nenhum teste visível; cubra ao menos o caminho principal de cada função pública.");
  }
  if (!riscos.length && linhasCodigo.length) sugestoes.push("Nenhum padrão de risco conhecido encontrado nesta leitura estática.");

  return {
    linguagem: lang,
    linhas: linhas.length,
    linhasCodigo: linhasCodigo.length,
    funcoes,
    complexidadeAproximada: complexidade,
    riscos,
    sugestoes,
    testesSugeridos: funcoes.slice(0, 12).map((f) => `testar ${f}(): caminho principal, entrada vazia e entrada inválida`),
    escopo: "Leitura estática local; o código não foi executado.",
  };
}

/* ------------------------------------------------------------------ */
/* Conhecimento: índice TF-IDF local com trechos e fonte               */
/* ------------------------------------------------------------------ */

/**
 * Índice de conhecimento próprio (TF-IDF) sobre documentos fornecidos pelo
 * chamador. Cada resultado carrega título/fonte e o trecho que casou, para a
 * resposta poder citar de onde veio — sem inventar referência.
 */
export function criarIndiceConhecimento(documentos = []) {
  const docs = [];
  let idf = new Map();

  const recalcular = () => {
    const df = new Map();
    for (const doc of docs) {
      for (const termo of new Set(doc.tokens)) df.set(termo, (df.get(termo) || 0) + 1);
    }
    idf = new Map([...df].map(([termo, n]) => [termo, Math.log(1 + docs.length / n)]));
    for (const doc of docs) {
      doc.vetor = new Map();
      const freq = frequencias(doc.tokens);
      for (const [termo, n] of freq) {
        doc.vetor.set(termo, (1 + Math.log(n)) * (idf.get(termo) || 0));
      }
      doc.norma = Math.sqrt([...doc.vetor.values()].reduce((s, v) => s + v * v, 0)) || 1;
    }
  };

  const adicionar = (documento) => {
    const texto = String(documento?.texto ?? "").trim();
    if (!texto) return false;
    docs.push({
      id: String(documento.id ?? `doc-${docs.length + 1}`),
      titulo: String(documento.titulo ?? "Sem título"),
      fonte: String(documento.fonte ?? documento.titulo ?? "fonte local"),
      texto,
      tokens: tokenizar(`${documento.titulo ?? ""} ${texto}`),
    });
    recalcular();
    return true;
  };
  for (const doc of documentos) adicionar(doc);

  const trecho = (texto, termos) => {
    const frases = texto.split(/(?<=[.!?])\s+/).filter(Boolean);
    let melhor = frases[0] || texto.slice(0, 240);
    let melhorNota = -1;
    for (const frase of frases) {
      const nota = termos.filter((t) => normalizarTexto(frase).includes(t)).length;
      if (nota > melhorNota) { melhorNota = nota; melhor = frase; }
    }
    return melhor.slice(0, 320);
  };

  return {
    adicionar,
    total: () => docs.length,
    buscar(consulta, { limite = 5, notaMinima = 0.03 } = {}) {
      const termos = [...new Set(tokenizar(consulta))];
      if (!termos.length || !docs.length) return [];
      const vetorConsulta = new Map(termos.map((t) => [t, idf.get(t) || 0]));
      const normaConsulta = Math.sqrt([...vetorConsulta.values()].reduce((s, v) => s + v * v, 0)) || 1;
      return docs
        .map((doc) => {
          let produto = 0;
          const casados = [];
          for (const termo of termos) {
            const peso = doc.vetor.get(termo) || 0;
            if (peso) casados.push(termo);
            produto += peso * (vetorConsulta.get(termo) || 0);
          }
          return {
            id: doc.id,
            titulo: doc.titulo,
            fonte: doc.fonte,
            nota: Number((produto / (doc.norma * normaConsulta)).toFixed(4)),
            termosCasados: casados,
            trecho: trecho(doc.texto, termos),
          };
        })
        .filter((r) => r.nota >= notaMinima && r.termosCasados.length)
        .sort((a, b) => b.nota - a.nota)
        .slice(0, limite);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Ferramentas: registro com permissão, validação, timeout e auditoria */
/* ------------------------------------------------------------------ */

const TIPOS = {
  texto: (v) => typeof v === "string",
  numero: (v) => typeof v === "number" && Number.isFinite(v),
  booleano: (v) => typeof v === "boolean",
  lista: (v) => Array.isArray(v),
  objeto: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
  qualquer: () => true,
};

/**
 * Registro de ferramentas com freios: escrita e ação destrutiva exigem
 * confirmação explícita, parâmetros são validados antes de executar, toda
 * chamada tem timeout e fica registrada (com segredos redigidos) na auditoria.
 */
export function criarRegistroFerramentas({ agora = agoraPadrao } = {}) {
  const ferramentas = new Map();
  const auditoria = [];

  const registrar = (nome, definicao = {}) => {
    if (!nome || typeof definicao.executar !== "function") {
      throw new TypeError("Ferramenta precisa de nome e função executar.");
    }
    const permissao = definicao.permissao || "leitura";
    if (!["leitura", "escrita", "destrutiva"].includes(permissao)) {
      throw new TypeError(`Permissão desconhecida: ${permissao}`);
    }
    ferramentas.set(nome, {
      nome,
      descricao: String(definicao.descricao ?? ""),
      permissao,
      parametros: definicao.parametros || {},
      timeoutMs: clamp(Number(definicao.timeoutMs ?? 15000), 50, 300000),
      executar: definicao.executar,
    });
    return nome;
  };

  const validar = (ferramenta, args) => {
    const problemas = [];
    for (const [campo, regra] of Object.entries(ferramenta.parametros)) {
      const valor = args?.[campo];
      if (valor === undefined || valor === null) {
        if (regra.obrigatorio) problemas.push(`parâmetro obrigatório ausente: ${campo}`);
        continue;
      }
      const tipo = regra.tipo || "qualquer";
      if (TIPOS[tipo] && !TIPOS[tipo](valor)) problemas.push(`parâmetro ${campo} deveria ser ${tipo}`);
    }
    return problemas;
  };

  const executar = async (nome, args = {}, { confirmado = false } = {}) => {
    const ferramenta = ferramentas.get(nome);
    const inicio = agora();
    const registrarAuditoria = (status, detalhe = "") => {
      auditoria.push({
        ferramenta: nome,
        status,
        detalhe: redigirSegredos(detalhe).slice(0, 240),
        argumentos: redigirSegredos(JSON.stringify(args ?? {})).slice(0, 400),
        em: new Date(inicio).toISOString(),
        duracaoMs: Math.max(0, agora() - inicio),
      });
    };
    if (!ferramenta) {
      registrarAuditoria("recusada", "ferramenta não registrada");
      return { ok: false, erro: `Ferramenta não registrada: ${nome}` };
    }
    const problemas = validar(ferramenta, args);
    if (problemas.length) {
      registrarAuditoria("recusada", problemas.join("; "));
      return { ok: false, erro: problemas.join("; ") };
    }
    if (ferramenta.permissao !== "leitura" && !confirmado) {
      registrarAuditoria("aguardando-confirmacao", `permissão ${ferramenta.permissao}`);
      return {
        ok: false,
        precisaConfirmacao: true,
        erro: `A ferramenta ${nome} é de ${ferramenta.permissao} e exige confirmação explícita.`,
      };
    }
    let relogio = null;
    try {
      const resultado = await Promise.race([
        Promise.resolve().then(() => ferramenta.executar(args)),
        new Promise((_, rejeitar) => {
          relogio = setTimeout(
            () => rejeitar(new Error(`tempo limite de ${ferramenta.timeoutMs} ms excedido`)),
            ferramenta.timeoutMs
          );
        }),
      ]);
      registrarAuditoria("concluida");
      return { ok: true, resultado };
    } catch (erro) {
      registrarAuditoria("falhou", erro?.message || String(erro));
      return { ok: false, erro: erro?.message || String(erro) };
    } finally {
      if (relogio) clearTimeout(relogio);
    }
  };

  /** Executa chamadas respeitando `dependeDe` (nomes de chamadas anteriores). */
  const executarLote = async (chamadas = [], opcoes = {}) => {
    const passos = chamadas.map((c, i) => ({
      id: c.id || `c${i + 1}`,
      dependeDe: c.dependeDe || [],
      chamada: c,
    }));
    const ordem = ordenarPorDependencias(passos);
    const resultados = {};
    for (const passo of ordem) {
      const dependenciaFalhou = (passo.dependeDe || []).some((dep) => !resultados[dep]?.ok);
      resultados[passo.id] = dependenciaFalhou
        ? { ok: false, erro: "Dependência anterior falhou; chamada não executada." }
        : await executar(passo.chamada.ferramenta, passo.chamada.argumentos || {}, opcoes);
    }
    return resultados;
  };

  return {
    registrar,
    executar,
    executarLote,
    listar: () => [...ferramentas.values()].map(({ executar: _fn, ...resto }) => resto),
    auditoria: () => [...auditoria],
  };
}

/* ------------------------------------------------------------------ */
/* Memória de conversas: fatos, resumo, recuperação e esquecimento     */
/* ------------------------------------------------------------------ */

const EXTRATORES_FATO = [
  ["nome", /\bmeu nome (?:é|eh)\s+([A-Za-zÀ-ÿ][\wÀ-ÿ-]{1,40})/i],
  ["preferencia", /\b(?:eu\s+)?prefiro\s+([^.!?]{3,90})/i],
  ["projeto", /\bmeu projeto (?:é|eh|se chama)\s+([^.!?]{3,90})/i],
  ["decisao", /\b(?:decidimos|ficou definido|vamos usar)\s+([^.!?]{3,120})/i],
  ["tarefa-aberta", /\b(?:preciso|tenho que|lembrar de|não esquecer de|nao esquecer de)\s+([^.!?]{3,120})/i],
  ["objetivo", /\bmeu objetivo (?:é|eh)\s+([^.!?]{3,120})/i],
];

/**
 * Memória de conversa local e limitada: guarda mensagens recentes, extrai
 * fatos explícitos (nome, preferência, projeto, decisão, tarefa aberta),
 * resume por extração e recupera por relevância + recência. Segredos são
 * redigidos antes de guardar, e `esquecer` apaga de verdade.
 */
export function criarMemoriaConversa({ limiteMensagens = 200, agora = agoraPadrao } = {}) {
  let mensagens = [];
  let fatos = [];

  const registrar = (papel, texto) => {
    const limpo = redigirSegredos(String(texto ?? "")).trim().slice(0, 4000);
    if (!limpo) return null;
    const mensagem = { papel: String(papel || "usuario"), texto: limpo, em: agora() };
    mensagens.push(mensagem);
    if (mensagens.length > limiteMensagens) mensagens = mensagens.slice(-limiteMensagens);
    if (mensagem.papel === "usuario") {
      for (const [tipo, re] of EXTRATORES_FATO) {
        const m = limpo.match(re);
        if (!m) continue;
        const valor = m[1].trim().replace(/\s+/g, " ");
        const existente = fatos.findIndex((f) => f.tipo === tipo && normalizarTexto(f.valor) === normalizarTexto(valor));
        if (existente >= 0) fatos[existente].em = mensagem.em;
        else fatos.push({ tipo, valor, em: mensagem.em });
      }
      if (fatos.length > 120) fatos = fatos.slice(-120);
    }
    return mensagem;
  };

  const resumir = ({ maxFrases = 5 } = {}) => {
    const frases = mensagens.flatMap((m) =>
      m.texto.split(/(?<=[.!?])\s+/).filter((f) => f.trim().length > 12)
        .map((f) => ({ frase: f.trim(), em: m.em }))
    );
    if (!frases.length) return "";
    const freq = frequencias(frases.flatMap((f) => tokenizar(f.frase)));
    const pontuadas = frases.map((f, i) => ({
      ...f,
      ordem: i,
      nota: tokenizar(f.frase).reduce((s, t) => s + (freq.get(t) || 0), 0) / Math.max(4, tokenizar(f.frase).length),
    }));
    return pontuadas
      .sort((a, b) => b.nota - a.nota)
      .slice(0, maxFrases)
      .sort((a, b) => a.ordem - b.ordem)
      .map((f) => f.frase)
      .join(" ");
  };

  const recuperar = (consulta, { limite = 5 } = {}) => {
    const referencia = agora();
    return mensagens
      .map((m) => {
        const relevancia = similaridadeCosseno(consulta, m.texto);
        const idadeHoras = Math.max(0, (referencia - m.em) / 3600000);
        const recencia = 1 / (1 + idadeHoras / 24);
        return { ...m, nota: Number((0.8 * relevancia + 0.2 * recencia).toFixed(4)), relevancia };
      })
      .filter((m) => m.relevancia > 0.02)
      .sort((a, b) => b.nota - a.nota)
      .slice(0, limite);
  };

  return {
    registrar,
    resumir,
    recuperar,
    fatos: () => [...fatos],
    mensagens: () => [...mensagens],
    contextoParaPrompt(consulta, { maxCaracteres = 1600 } = {}) {
      const partes = [];
      if (fatos.length) {
        partes.push("Fatos lembrados: " + fatos.slice(-12).map((f) => `${f.tipo}: ${f.valor}`).join("; "));
      }
      const relevantes = recuperar(consulta, { limite: 6 });
      if (relevantes.length) {
        partes.push("Trechos relevantes da conversa:\n" +
          relevantes.map((m) => `- (${m.papel}) ${m.texto.slice(0, 240)}`).join("\n"));
      }
      return partes.join("\n").slice(0, maxCaracteres);
    },
    esquecer(termo) {
      const alvo = normalizarTexto(termo);
      if (!alvo) return 0;
      const antes = mensagens.length + fatos.length;
      mensagens = mensagens.filter((m) => !normalizarTexto(m.texto).includes(alvo));
      fatos = fatos.filter((f) => !normalizarTexto(f.valor).includes(alvo));
      return antes - (mensagens.length + fatos.length);
    },
    exportar: () => JSON.stringify({ versao: 1, mensagens, fatos }),
    importar(json) {
      const dados = JSON.parse(String(json));
      mensagens = Array.isArray(dados.mensagens) ? dados.mensagens.slice(-limiteMensagens) : [];
      fatos = Array.isArray(dados.fatos) ? dados.fatos.slice(-120) : [];
      return { mensagens: mensagens.length, fatos: fatos.length };
    },
    limpar() { mensagens = []; fatos = []; },
  };
}

/* ------------------------------------------------------------------ */
/* Imagem: medição de pixels (paleta, bordas, nitidez)                 */
/* ------------------------------------------------------------------ */

const nomeCor = (r, g, b) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 32) return "preto";
  if (min > 220) return "branco";
  if (max - min < 24) return "cinza";
  if (r === max && g > b + 40) return "amarelo/laranja";
  if (r === max) return "vermelho/rosa";
  if (g === max) return "verde";
  return "azul/roxo";
};

/**
 * Mede uma imagem a partir dos pixels RGBA (ex.: ImageData do canvas):
 * paleta dominante, brilho, contraste, saturação, densidade de bordas e
 * nitidez aproximada. Útil para decidir pré-processamento (ex.: OCR) e para
 * descrever a estrutura — sem fingir reconhecer o conteúdo.
 */
export function analisarPixels({ largura, altura, dados } = {}) {
  const w = Math.floor(Number(largura));
  const h = Math.floor(Number(altura));
  if (!w || !h || !dados || dados.length < w * h * 4) {
    throw new TypeError("Informe largura, altura e dados RGBA completos.");
  }
  const passo = Math.max(1, Math.floor(Math.sqrt((w * h) / 60000)));
  const paleta = new Map();
  let somaBrilho = 0;
  let somaBrilho2 = 0;
  let somaSaturacao = 0;
  let contados = 0;
  const luminancia = new Float32Array(Math.ceil(w / passo) * Math.ceil(h / passo));
  const amostraRgb = new Float32Array(luminancia.length * 3);
  let li = 0;
  for (let y = 0; y < h; y += passo) {
    for (let x = 0; x < w; x += passo) {
      const i = (y * w + x) * 4;
      const a = dados[i + 3] / 255;
      if (a === 0) { luminancia[li++] = 0; continue; }
      const r = dados[i];
      const g = dados[i + 1];
      const b = dados[i + 2];
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      amostraRgb[li * 3] = r / 255;
      amostraRgb[li * 3 + 1] = g / 255;
      amostraRgb[li * 3 + 2] = b / 255;
      luminancia[li++] = lum;
      somaBrilho += lum;
      somaBrilho2 += lum * lum;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      somaSaturacao += max ? (max - min) / max : 0;
      contados++;
      const chave = `${r >> 5},${g >> 5},${b >> 5}`;
      const atual = paleta.get(chave) || { r: 0, g: 0, b: 0, n: 0 };
      atual.r += r; atual.g += g; atual.b += b; atual.n++;
      paleta.set(chave, atual);
    }
  }
  const total = Math.max(1, contados);
  const brilho = somaBrilho / total;
  const contraste = Math.sqrt(Math.max(0, somaBrilho2 / total - brilho * brilho));

  const lw = Math.ceil(w / passo);
  let bordas = 0;
  let pares = 0;
  let somaLap = 0;
  let somaLap2 = 0;
  let lapN = 0;
  for (let y = 0; y < luminancia.length / lw; y++) {
    for (let x = 0; x < lw; x++) {
      const idx = y * lw + x;
      if (x + 1 < lw) {
        pares++;
        // Borda por luminância OU por cor: vermelho ao lado de azul tem
        // brilho parecido, mas é uma fronteira visual real.
        const dr = amostraRgb[idx * 3] - amostraRgb[(idx + 1) * 3];
        const dg = amostraRgb[idx * 3 + 1] - amostraRgb[(idx + 1) * 3 + 1];
        const db = amostraRgb[idx * 3 + 2] - amostraRgb[(idx + 1) * 3 + 2];
        const distanciaCor = Math.sqrt(dr * dr + dg * dg + db * db);
        if (Math.abs(luminancia[idx] - luminancia[idx + 1]) > 0.18 || distanciaCor > 0.45) bordas++;
      }
      if (x > 0 && y > 0 && x + 1 < lw && idx + lw < luminancia.length) {
        const lap = 4 * luminancia[idx] - luminancia[idx - 1] - luminancia[idx + 1] -
          luminancia[idx - lw] - luminancia[idx + lw];
        somaLap += lap;
        somaLap2 += lap * lap;
        lapN++;
      }
    }
  }
  const nitidez = lapN ? Math.max(0, somaLap2 / lapN - (somaLap / lapN) ** 2) : 0;
  const cores = [...paleta.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
    .map((c) => {
      const r = Math.round(c.r / c.n);
      const g = Math.round(c.g / c.n);
      const b = Math.round(c.b / c.n);
      return {
        rgb: [r, g, b],
        hex: "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join(""),
        nome: nomeCor(r, g, b),
        percentual: Number(((c.n / total) * 100).toFixed(1)),
      };
    });

  const recomendacoes = [];
  if (contraste < 0.08) recomendacoes.push("Contraste baixo: aumente contraste antes de OCR ou leitura de texto.");
  if (brilho < 0.18) recomendacoes.push("Imagem escura: clarear pode revelar detalhes.");
  if (brilho > 0.9) recomendacoes.push("Imagem muito clara/estourada: reduza exposição se houver detalhe perdido.");
  if (nitidez < 0.001) recomendacoes.push("Nitidez baixa (possível borrão): uma foto mais estável ajudaria.");
  if (!recomendacoes.length) recomendacoes.push("Qualidade de medição adequada para as próximas etapas.");

  return {
    largura: w,
    altura: h,
    proporcao: Number((w / h).toFixed(3)),
    orientacao: w > h ? "paisagem" : h > w ? "retrato" : "quadrada",
    brilho: Number(brilho.toFixed(3)),
    contraste: Number(contraste.toFixed(3)),
    saturacaoMedia: Number((somaSaturacao / total).toFixed(3)),
    densidadeBordas: Number((pares ? bordas / pares : 0).toFixed(3)),
    nitidezAproximada: Number(nitidez.toFixed(5)),
    coresDominantes: cores,
    recomendacoes,
    escopo: "Medição de pixels; não identifica objetos, pessoas, ações nem texto.",
  };
}

/* ------------------------------------------------------------------ */
/* Voz: preparação para fala, comandos e adaptador injetável           */
/* ------------------------------------------------------------------ */

const ABREVIACOES_FALA = [
  [/\bR\$\s*/g, "reais "],
  [/%/g, " por cento"],
  [/\bkm\b/gi, "quilômetros"],
  [/\bDr\.\s*/g, "Doutor "],
  [/\bDra\.\s*/g, "Doutora "],
  [/\bex\.\s*/gi, "exemplo: "],
  [/\betc\./gi, "etcétera"],
];

/** Limpa e quebra texto em trechos faláveis, com pausa sugerida por trecho. */
export function prepararFala(texto, { maxTrecho = 180 } = {}) {
  let limpo = String(texto ?? "")
    .replace(/```[\s\S]*?```/g, " (bloco de código na tela). ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/https?:\/\/\S+/g, " link ")
    .replace(/[*_#>|•]/g, " ");
  for (const [re, troca] of ABREVIACOES_FALA) limpo = limpo.replace(re, troca);
  limpo = limpo.replace(/\s+/g, " ").trim();
  if (!limpo) return [];

  const frases = limpo.match(/[^.!?;:]+[.!?;:]*/g) || [limpo];
  const trechos = [];
  let atual = "";
  const empurrar = () => {
    if (!atual.trim()) return;
    const t = atual.trim();
    trechos.push({
      texto: t,
      pausaDepoisMs: /[.!?]$/.test(t) ? 320 : /[;:]$/.test(t) ? 180 : 90,
      pergunta: t.endsWith("?"),
    });
    atual = "";
  };
  for (const frase of frases) {
    const f = frase.trim();
    if (!f) continue;
    if (f.length > maxTrecho) {
      empurrar();
      const palavras = f.split(/\s+/);
      let pedaco = "";
      for (const palavra of palavras) {
        if ((pedaco + " " + palavra).trim().length > maxTrecho) {
          atual = pedaco;
          empurrar();
          pedaco = palavra;
        } else pedaco = (pedaco + " " + palavra).trim();
      }
      atual = pedaco;
      empurrar();
    } else if ((atual + " " + f).trim().length > maxTrecho) {
      empurrar();
      atual = f;
    } else {
      atual = (atual + " " + f).trim();
    }
  }
  empurrar();
  return trechos;
}

const COMANDOS_VOZ = [
  ["parar", /\b(para|pare|parar|silencio|cala|chega)\b/],
  ["repetir", /\b(repete|repetir|de novo|outra vez)\b/],
  ["mais-devagar", /\b(mais devagar|devagar|diminui a velocidade)\b/],
  ["mais-rapido", /\b(mais rapido|acelera|aumenta a velocidade)\b/],
  ["resumir", /\b(resume|resumir|resumo|mais curto)\b/],
  ["continuar", /\b(continua|continuar|segue|proximo)\b/],
];

export function interpretarComandoVoz(transcricao) {
  const texto = normalizarTexto(transcricao).trim();
  if (!texto) return { comando: null, texto: "" };
  for (const [comando, re] of COMANDOS_VOZ) {
    if (re.test(texto) && texto.split(/\s+/).length <= 6) return { comando, texto };
  }
  return { comando: null, texto };
}

/**
 * Adaptador de voz com injeção de dependência: no navegador, passe
 * `speechSynthesis` e uma fábrica de SpeechRecognition; em teste, passe
 * dublês. Sem suporte, responde com erro claro em vez de travar.
 */
export function criarAdaptadorVoz({ sintese = null, criarReconhecimento = null, idioma = "pt-BR" } = {}) {
  return {
    suportaFala: () => Boolean(sintese && typeof sintese.speak === "function"),
    suportaEscuta: () => typeof criarReconhecimento === "function",
    falar(texto, { velocidade = 1, tom = 1 } = {}) {
      if (!this.suportaFala()) return { ok: false, erro: "Síntese de voz indisponível neste ambiente." };
      const trechos = prepararFala(texto);
      for (const trecho of trechos) {
        const fala = typeof SpeechSynthesisUtterance !== "undefined"
          ? new SpeechSynthesisUtterance(trecho.texto)
          : { text: trecho.texto };
        fala.lang = idioma;
        fala.rate = clamp(velocidade, 0.5, 2);
        fala.pitch = clamp(tom + (trecho.pergunta ? 0.08 : 0), 0.5, 2);
        sintese.speak(fala);
      }
      return { ok: true, trechos: trechos.length };
    },
    parar() {
      try { sintese?.cancel?.(); } catch { /* ambiente sem síntese */ }
      return { ok: true };
    },
    ouvir({ timeoutMs = 15000 } = {}) {
      if (!this.suportaEscuta()) {
        return Promise.resolve({ ok: false, erro: "Reconhecimento de fala indisponível neste ambiente." });
      }
      return new Promise((resolver) => {
        let encerrado = false;
        const concluir = (valor) => { if (!encerrado) { encerrado = true; resolver(valor); } };
        try {
          const reconhecimento = criarReconhecimento();
          reconhecimento.lang = idioma;
          reconhecimento.interimResults = false;
          const relogio = setTimeout(() => {
            try { reconhecimento.stop?.(); } catch { /* já parado */ }
            concluir({ ok: false, erro: "Tempo de escuta esgotado." });
          }, clamp(timeoutMs, 500, 120000));
          reconhecimento.onresult = (evento) => {
            clearTimeout(relogio);
            const transcricao = evento?.results?.[0]?.[0]?.transcript || "";
            concluir({ ok: true, transcricao, ...interpretarComandoVoz(transcricao) });
          };
          reconhecimento.onerror = (evento) => {
            clearTimeout(relogio);
            concluir({ ok: false, erro: `Erro de reconhecimento: ${evento?.error || "desconhecido"}` });
          };
          reconhecimento.start();
        } catch (erro) {
          concluir({ ok: false, erro: erro?.message || String(erro) });
        }
      });
    },
  };
}

/* ------------------------------------------------------------------ */
/* Orquestração: plano -> ferramentas -> verificação -> memória        */
/* ------------------------------------------------------------------ */

/**
 * Executa uma tarefa de ponta a ponta com trilha auditável: decompõe o
 * objetivo, roda as chamadas de ferramenta respeitando dependências e
 * permissões, verifica o rascunho de resposta e registra na memória.
 */
export async function executarTarefa({
  objetivo,
  registro = null,
  chamadas = [],
  memoria = null,
  rascunhoResposta = "",
  requisitos = {},
  confirmado = false,
} = {}) {
  const plano = decomporObjetivo(objetivo);
  memoria?.registrar?.("usuario", objetivo);
  let resultados = {};
  if (registro && chamadas.length) {
    resultados = await registro.executarLote(chamadas, { confirmado });
  }
  const verificacao = rascunhoResposta ? verificarResposta(rascunhoResposta, requisitos) : null;
  if (rascunhoResposta) memoria?.registrar?.("assistente", rascunhoResposta);
  const chamadasOk = Object.values(resultados).filter((r) => r.ok).length;
  return {
    plano,
    resultados,
    verificacao,
    resumo: {
      dominios: plano.dominios,
      passosPlanejados: plano.passos.length,
      chamadasExecutadas: Object.keys(resultados).length,
      chamadasOk,
      respostaAprovada: verificacao ? verificacao.ok : null,
    },
  };
}

export const BACHCapacidadesAmpliadas = {
  normalizarTexto,
  redigirSegredos,
  tokenizar,
  similaridadeCosseno,
  detectarDominios,
  decomporObjetivo,
  ordenarPorDependencias,
  avaliarEvidencias,
  verificarResposta,
  detectarLinguagem,
  extrairFuncoes,
  analisarCodigo,
  criarIndiceConhecimento,
  criarRegistroFerramentas,
  criarMemoriaConversa,
  analisarPixels,
  prepararFala,
  interpretarComandoVoz,
  criarAdaptadorVoz,
  executarTarefa,
};
