/* BACH AI 7.13 — base de dados, backup completo e exportador .txt alinhado (ADM Blindado).
 * Exporta memórias, conversas, arquivos e o código de todos os 68 módulos.
 * Segurança: chaves secretas, hashes ADM e configurações sensíveis nunca são exportadas
 * nem podem ser sobrescritas na importação; proteção contra Prototype Pollution.
 */

export const ARQUIVOS = [
  ["index.html", "Interface limpa, temas BACH, esfera animada, painel de erros ADM e chat"],
  ["bach_explorar.html", "Área de exploração BACH: vídeos, jogos, TikTok, conhecimento, tecnologia e programação"],
  ["brain.js", "Cérebro, memória de longo prazo, estado situacional da conversa, humor e aprendizado"],
  ["mente.js", "Contexto, jogos, inspeção de módulos, criação de apps e pastas"],
  ["cerebro_avancado.js", "NLU, citação inteligente, respostas sem marcação, comparação de sites e escrita"],
  ["praticas.js", "Mecânica moto/carro, saúde & emergências, onde fica + mapas, planos de viagem e comidas diferentes"],
  ["sabedoria_universal.js", "Sabedoria universal, preços médios, segurança elétrica, biologia e tutoriais cotidianos"],
  ["buscador_midia_github.js", "YouTube (3 métodos), buscador/leitor GitHub e músicas/fotos livres (Openverse/Archive/Wikimedia)"],
  ["gerenciador_dialogo.js", "Gerenciador de Diálogo (DST + slots de conversa e pilha de assuntos)"],
  ["resolvedor_contexto.js", "Resolvedor de co-referência e respostas curtas antes do roteamento"],
  ["construtor_respostas.js", "Construtor natural de respostas ancorado no contexto ativo (NLG)"],
  ["fusao_estilo.js", "Estilo unificado BACH AI: estrutura clara, tom natural, análise equilibrada e escrita fluida"],
  ["rede_neural.js", "Rede Neural MLP própria (384->64->12) com backpropagation e pesos da nuvem"],
  ["neural_core.mjs", "Núcleo compartilhado de vetorização, normalização e classes da rede neural"],
  ["calibracao_neural.mjs", "Temperature scaling e métricas ECE/Brier para confiança da MLP própria"],
  ["avaliacao_rag.mjs", "Avaliação offline RAG: Recall@k, Precision@k, MRR e nDCG"],
  ["promocao_neural.mjs", "Portão de promoção de checkpoints com comparação pareada e regressões por classe"],
  ["auditoria_cadeia.mjs", "Execução rastreável de cadeias com diagnóstico por etapa e redação de dados"],
  ["handler_sincrono.mjs", "Valida retorno síncrono, rejeita Promise inesperada e observa exceções dos handlers"],
  ["reconhecimento_voz.mjs", "Controla ciclo de vida do SpeechRecognition, permissões, resultados e eventos atrasados"],
  ["dataset_intencoes.mjs", "Dataset curado de intenções para treino e inferência da rede neural"],
  ["aprendizado.js", "Aprendizado e atualização de exemplos da BACH"],
  ["nlu_neural.js", "Roteamento neural, autoaprendizado por reformulação e sincronização com Cloudflare D1"],
  ["autocorretor.js", "Autocorreção pelo histórico, auditoria /auditar e envio à Central ADM"],
  ["erros_adm.js", "Central de erros do público para o ADM com busca, seleção, exclusão e envio remoto"],
  ["voz.js", "Motor de voz natural (TTS) corrigido para iOS/Android/PC"],
  ["revisor.js", "Revisor fiel de português, sílabas, código e avaliação de sites"],
  ["editor_adm.js", "Editor interativo ADM (/editar), /tudotxt e central /ajuda"],
  ["saber.js", "Leitura de textos, código, links e pesquisa PT-BR multi-motores (Bing, Yahoo BR, Wikidata, DDG)"],
  ["fatos.js", "Base de fatos e distâncias"],
  ["saberes.js", "Conhecimento adicional"],
  ["saberes_pro.js", "Sabedoria geral avançada (web, ciência, direito, economia, filosofia)"],
  ["conversa.js", "Personalidade adaptativa, consciência situacional/emocional e conversação natural"],
  ["dicionario.js", "Dicionário, definições e tradução"],
  ["programacao.js", "Programação, detector de digitação solta e humor existente"],
  ["conhecimento.js", "Conhecimento de programação"],
  ["programacao_termux.js", "Termux, criador de apps, revisão estática, estudo de código, geração de exemplos e protótipo de IA local"],
  ["devstudio.js", "Inventário de projetos, limites de arquivos, análise estática, caminhos seguros, imports e alertas de risco"],
  ["executor_sandbox.js", "Executor experimental em iframe; sem isolamento de sistema operacional e sem proteção contra loops síncronos infinitos"],
  ["arquivos.js", "Arquivos, IndexedDB, RAG BM25 e leitura de mídia/OCR"],
  ["previews.js", "Gerenciador de referências de URLs blob para previews e player modal"],
  ["historico.js", "Histórico de conversas organizado por data"],
  ["base.js", "Exportação, importação de backup e pacote .txt"],
  ["autoguard.js", "Monitoramento, Watchdog, Failure Memory, Self-Healing e Rollback"],
  ["registry.js", "Catálogo, instruções e roteador de habilidades"],
  ["utilidades.js", "Senhas, dados, moeda, sorteios, datas, CPF de teste e contador"],
  ["conversor_texto.js", "Link WhatsApp, maiúsculo/minúsculo, sem acento, inverter, slug e Base64"],
  ["saude_bemestar.js", "IMC, meta de água, calorias, respiração 4-7-8 e pausa ativa"],
  ["estudos.js", "Flashcards, simulado com pontuação e técnicas de estudo"],
  ["dev_ferramentas.js", "Conversor HEX/RGB/HSL, CSS vidro transparente, meta tags SEO e paletas"],
  ["intelligence.js", "Cálculo local e raciocínio aritmético"],
  ["personality.js", "Piadas interativas que aguardam a resposta do usuário"],
  ["creativity.js", "Ideias, personagens e histórias offline"],
  ["planning.js", "Planejamento de etapas"],
  ["security.js", "Triagem de sinais de golpes"],
  ["units.js", "Conversão de unidades"],
  ["finance.js", "Juros simples e compostos"],
  ["science.js", "Fórmulas introdutórias de física"],
  ["education.js", "Quiz educativo offline"],
  ["automation.js", "Roteiros seguros de automação"],
  ["llm.js", "Motor nativo próprio da BACH AI (100% independente de IAs externas)"],
  ["auto_reparo.js", "Sentinela 24h, aprendizado autônomo pós-erro, reparo de storage/JSON/DST e blindagem de saída"],
  ["raciocinio_ia.js", "Motor cognitivo local, decomposição de intenção e lapidação estilo ChatGPT + Claude"],
  ["evolucao_adm.js", "Auto-evolução ADM: analisa todos os erros do sistema, audita módulos e propõe melhorias"],
  ["leitor_video_web.js", "Leitor real de vídeos via oEmbed/API/Web e filtro de fidelidade exata"],
  ["clones_bach.js", "Pool paralelo com 8 Clones da Bach para ler até 100 sites rapidamente"],
  ["buscador_100_sites.js", "Coletor multi-motores de até 100 links de vídeos na web"],
  ["motor_videos_bach.js", "Motor orquestrador de vídeos fiéis (100 sites + 8 clones)"]
];

export const COMANDOS = [
  "/ajuda", "/estado_dialogo", "/estilo equilibrado", "/autoreparo", "/reparo24h", "/reparar",
  "/raciocinio", "/pensar", "/evoluir", "/evoluir status", "/evoluir erros",
  "/neural status", "/neural testar", "/neural treinar", "/nuvem status",
  "/termux", "/app pomodoro", "/codigo fibonacci", "/revisar-codigo", "/estudar-codigo", "/criar-ia tema", "/executar codigo", "/preview html",
  "/youtube tema", "/github script",
  "/calc (2+3)*4", "/converter 10 km para m",
  "/juros simples 1000 2 12", "/fisica velocidade 100 2",
  "/golpe mensagem suspeita", "/quiz", "/resposta A",
  "/flashcard", "/virar", "/simulado", "/alt A", "/tecnica",
  "/imc 70 1.75", "/agua 70", "/calorias 70 1.75 25 m leve", "/respiracao", "/pausa",
  "/linkzap 11999999999", "/slug titulo", "/base64 texto", "/debase64 codigo",
  "/maiusculo texto", "/minusculo texto", "/semacento texto", "/inverter texto",
  "/cor #8266ff", "/vidro", "/meta Titulo | Descricao", "/paleta oceano",
  "/senha 16", "/dado 20", "/moeda", "/sortear A, B, C", "/cpf 000.000.000-00", "/contar texto",
  "/revisar texto", "/silabas palavra", "/site https://...",
  "/voz normal", "/voz rapida", "/voz lenta", "/voz teste",
  "/ideia assunto", "/historia tema", "/personagem tema",
  "/plano objetivo", "/automacao tarefa", "/humor",
  "/auditar", "/copiar", "/diagnostico", "/rollback",
  "/modulos", "/modulo ID on|off", "/editar", "/desfazer_edicao", "/tudotxt", "/erroremoto URL",
  "/admsenha SENHA", "/adm SENHA",
  "/ia status", "/historico", "/nova", "/arquivos",
  "/abrir nome", "/buscar palavra", "/apagar nome",
  "/pasta Nome/Sub", "/pastas", "/mover nome para Pasta",
  "/palavra gíria = significado", "/palavras", "/profundo assunto",
  "/clear", "sobre"
];

const CHAVES_OCULTAS = new Set([
  "bach_gemini_key",
  "bach_creator_v1",
  "bach_adm_hash_v1",
  "gh_adm_token_v1",
  "bach_adm_erro_remote_v1",
  "bach_adm_erros_v1",
  "bach_cloud_url_v1"
]);

const CHAVES_PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);

const CONHECIDAS = {
  rizik_brain_v1: "memoria",
  bach_arquivos_v1: "arquivos",
  bach_conhecimento_v2: "pesquisas",
  bach_conhecimento_v1: "pesquisasAntigas",
  bach_mente_v1: "mente",
  bach_sessoes_v1: "conversas",
  bach_chat_history_v1: "conversaAberta",
  bach_neural_local_v3: "redeNeural",
  bach_neural_local_v2: "redeNeuralAntiga",
  bach_autoreparo_v1: "autoReparo",
  bach_autoreparo_24h_v1: "autoReparo24h",
  bach_evolucao_adm_v1: "evolucaoAdm"
};

const ehChaveSegura = key => {
  const k = String(key || "");
  if (!k || CHAVES_PROIBIDAS.has(k) || CHAVES_OCULTAS.has(k)) return false;
  if (/^(?:bach_adm_|bach_creator|gh_adm)/i.test(k)) return false;
  return /^(bach|rizik)_[a-z0-9_]+$/i.test(k);
};

const ehObjetoSimples = v => Boolean(v && typeof v === "object" && !Array.isArray(v));

function limparObjeto(val, profundidade = 0) {
  if (profundidade > 5) return null;
  if (Array.isArray(val)) return val.map(item => limparObjeto(item, profundidade + 1));
  if (!val || typeof val !== "object") return val;
  const out = {};
  for (const k of Object.keys(val)) {
    if (CHAVES_PROIBIDAS.has(k)) continue;
    out[k] = limparObjeto(val[k], profundidade + 1);
  }
  return out;
}

const analisar = value => {
  try { return JSON.parse(value); }
  catch { return value; }
};

const tamanhoKB = value => +(new Blob([value]).size / 1024).toFixed(1);
const quantidade = value => Array.isArray(value) ? value.length : Object.keys(value || {}).length;
const pad = (value, size) => String(value).padEnd(size);

function lerArmazenamento() {
  const dados = {};
  const outros = {};

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || CHAVES_OCULTAS.has(key) || CHAVES_PROIBIDAS.has(key)) continue;
      if (/^(?:bach_adm_|bach_creator|gh_adm)/i.test(key)) continue;

      const value = analisar(localStorage.getItem(key));
      if (Object.hasOwn(CONHECIDAS, key)) dados[CONHECIDAS[key]] = value;
      else if (ehChaveSegura(key)) outros[key] = value;
    }
  } catch (error) {
    console.warn("Não foi possível ler todo o armazenamento:", error);
  }

  return { dados, outros };
}

async function lerFonte(path) {
  try {
    const response = await fetch("./" + path + "?v=" + Date.now());
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.text();
  } catch (error) {
    console.warn("Não foi possível incluir:", path, error);
    return null;
  }
}

function nomeTxt(path) {
  return String(path).replace(/\.(js|html)$/i, "") + ".txt";
}

async function gerarTudoTxt(progresso = () => {}) {
  const linhasIndice = [];
  const blocos = [];
  let lidos = 0;

  for (let i = 0; i < ARQUIVOS.length; i++) {
    const [path, funcao] = ARQUIVOS[i];
    const arqTxt = nomeTxt(path);
    progresso("📦 Lendo (" + (i + 1) + "/" + ARQUIVOS.length + "): " + path + " → " + arqTxt);
    let source = await lerFonte(path);
    if (source === null && path === "index.html") {
      source = "<!DOCTYPE html>\n" + document.documentElement.outerHTML;
    }

    const ok = source !== null;
    if (ok) lidos++;
    const qtdLinhas = ok ? source.split("\n").length : 0;
    const kb = ok ? tamanhoKB(source) + " KB" : "FALHOU";

    linhasIndice.push(
      pad((i + 1) + ".", 4) +
      pad(path, 28) + " -> " +
      pad(arqTxt, 28) +
      pad(ok ? qtdLinhas + " linhas" : "NÃO LIDO", 14) +
      pad(kb, 11) +
      funcao
    );

    if (ok) {
      blocos.push(
        "--- START OF FILE " + arqTxt + " ---\n\n" +
        source.trimEnd() + "\n\n" +
        "--- END OF FILE " + arqTxt + " ---"
      );
    } else {
      blocos.push(
        "--- START OF FILE " + arqTxt + " ---\n" +
        "[AVISO: arquivo " + path + " não encontrado ou falhou ao carregar]\n" +
        "--- END OF FILE " + arqTxt + " ---"
      );
    }
  }

  const cabecalho =
    "====================================================================================\n" +
    "BACH AI 7.13 — PACOTE COMPLETO DE MÓDULOS E CÓDIGOS EM .TXT (MODO ADM)\n" +
    "Gerado em: " + new Date().toLocaleString("pt-BR") + "\n" +
    "Arquivos lidos: " + lidos + " de " + ARQUIVOS.length + "\n" +
    "====================================================================================\n\n" +
    pad("N°", 4) + pad("ORIGEM", 28) + "    " + pad("DESTINO .TXT", 28) + pad("TAMANHO", 14) + pad("KB", 11) + "FUNÇÃO\n" +
    "-".repeat(116) + "\n" +
    linhasIndice.join("\n") + "\n" +
    "-".repeat(116) + "\n\n";

  const conteudo = cabecalho + blocos.join("\n\n");
  const date = new Date().toISOString().slice(0, 10);

  return {
    nome: "bach-todos-modulos-" + date + ".txt",
    conteudo,
    lidos,
    total: ARQUIVOS.length,
    kb: tamanhoKB(conteudo)
  };
}

async function montar(context = {}) {
  const fontes = {};
  const modulos = [];

  for (const [path, funcao] of ARQUIVOS) {
    const source = await lerFonte(path);
    if (source !== null) fontes[path] = source;

    modulos.push({
      arquivo: path,
      linhas: source !== null ? source.split("\n").length : "não lido",
      kb: source !== null ? tamanhoKB(source) : "não lido",
      funcao
    });
  }

  if (!fontes["index.html"]) {
    fontes["index.html"] = "<!DOCTYPE html>\n" + document.documentElement.outerHTML;
  }

  const { dados: memoria, outros } = lerArmazenamento();
  const cerebro = memoria.memoria || {};
  const arquivos = Array.isArray(memoria.arquivos) ? memoria.arquivos : [];
  const pesquisas = Array.isArray(memoria.pesquisas) ? memoria.pesquisas : [];
  const mente = memoria.mente || {};
  const sessoes = Array.isArray(memoria.conversas) ? memoria.conversas : [];

  const totalMensagens = sessoes.reduce(
    (sum, session) => sum + (session.msgs || []).length,
    0
  );

  const stats = context.statsMente || {};

  const contagens = [
    ["Respostas ensinadas", quantidade(cerebro.examples)],
    ["Sinônimos ensinados", quantidade(cerebro.synonyms)],
    ["Fatos e notas", quantidade(cerebro.facts) + quantidade(cerebro.notes)],
    ["Arquivos", arquivos.length],
    ["Pastas", new Set(arquivos.map(item => item.pasta)).size],
    ["Pesquisas salvas", pesquisas.length],
    ["Conversas no histórico", sessoes.length],
    ["Mensagens no histórico", totalMensagens],
    ["Mensagens na conversa aberta", (context.history || []).length],
    ["Gírias base", stats.girias ?? "?"],
    ["Palavras aprendidas", quantidade(mente.lex)],
    ["Assuntos lembrados", quantidade(mente.assuntos)],
    ["Fatos cadastrados", context.totalFatos ?? "?"],
    ["Departamentos no catálogo", 42],
    ["Arquivos de código listados", ARQUIVOS.length]
  ];

  const width = Math.max(...contagens.map(item => item[0].length)) + 2;

  const tabelaModulos =
    pad("ARQUIVO", 32) + pad("LINHAS", 14) + pad("KB", 12) + "FUNÇÃO\n" +
    modulos.map(item =>
      pad(item.arquivo, 32) + pad(item.linhas, 14) + pad(item.kb, 12) + item.funcao
    ).join("\n");

  const tabelaDados =
    pad("DADO", width) + "QTD\n" +
    contagens.map(item => pad(item[0], width) + item[1]).join("\n");

  const css = (fontes["index.html"].match(/<style>([\s\S]*?)<\/style>/) || [])[1] || "";

  const backup = {
    bach: {
      versao: "7.13",
      geradoEm: new Date().toISOString()
    },
    tabelas: {
      modulos,
      contagens: Object.fromEntries(contagens),
      comandos: COMANDOS
    },
    interface: {
      arquivo: "index.html",
      linhas: fontes["index.html"].split("\n").length,
      estilos: css.trim(),
      menu: context.menu || [],
      status: context.status || "",
      estado: context.estado || {},
      tela: {
        largura: window.innerWidth,
        altura: window.innerHeight,
        idioma: navigator.language
      }
    },
    conversas: {
      aberta: context.history || [],
      historico: sessoes,
      idAtual: context.idAtual || null
    },
    memoria: cerebro,
    arquivos,
    pesquisas,
    pesquisasAntigas: memoria.pesquisasAntigas || [],
    mente,
    autoReparo: memoria.autoReparo || null,
    autoReparo24h: memoria.autoReparo24h || null,
    evolucaoAdm: memoria.evolucaoAdm || null,
    outrosDados: outros,
    codigo: fontes,
    aviso: "Chaves secretas, hashes ADM e logs internos foram excluídos deste backup por segurança."
  };

  const json = JSON.stringify(backup, null, 1);
  const date = new Date().toISOString().slice(0, 10);

  return {
    json,
    nome: "bach-basedados-" + date + ".json",
    tabelaModulos,
    tabelaDados,
    tamanhoKb: tamanhoKB(json),
    conversas: sessoes.length
  };
}

function importar(obj) {
  if (!ehObjetoSimples(obj) || !ehObjetoSimples(obj.bach)) {
    throw new Error("Esse arquivo não é um backup válido da BACH.");
  }

  const mapa = [
    ["memoria", "rizik_brain_v1", ehObjetoSimples],
    ["arquivos", "bach_arquivos_v1", Array.isArray],
    ["pesquisas", "bach_conhecimento_v2", Array.isArray],
    ["mente", "bach_mente_v1", ehObjetoSimples],
    ["autoReparo", "bach_autoreparo_v1", ehObjetoSimples],
    ["autoReparo24h", "bach_autoreparo_24h_v1", ehObjetoSimples],
    ["evolucaoAdm", "bach_evolucao_adm_v1", ehObjetoSimples]
  ];

  let feitos = 0;

  for (const [campo, key, validar] of mapa) {
    if (obj[campo] != null && validar(obj[campo])) {
      const serial = JSON.stringify(limparObjeto(obj[campo]));
      if (serial.length <= 1500000) {
        localStorage.setItem(key, serial);
        feitos++;
      }
    }
  }

  if (Array.isArray(obj.conversas?.historico)) {
    const serial = JSON.stringify(limparObjeto(obj.conversas.historico.slice(0, 100)));
    if (serial.length <= 1500000) {
      localStorage.setItem("bach_sessoes_v1", serial);
      feitos++;
    }
  }

  if (Array.isArray(obj.conversas?.aberta)) {
    const serial = JSON.stringify(limparObjeto(obj.conversas.aberta.slice(-100)));
    if (serial.length <= 800000) {
      localStorage.setItem("bach_chat_history_v1", serial);
      feitos++;
    }
  }

  if (ehObjetoSimples(obj.outrosDados)) {
    for (const key of Object.keys(obj.outrosDados)) {
      if (!ehChaveSegura(key)) continue;
      const serial = JSON.stringify(limparObjeto(obj.outrosDados[key]));
      if (serial && serial.length <= 512000) {
        localStorage.setItem(key, serial);
        feitos++;
      }
    }
  }

  return feitos;
}

export const Base = {
  montar,
  gerarTudoTxt,
  importar,
  ARQUIVOS,
  COMANDOS
};
