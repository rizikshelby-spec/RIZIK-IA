/* BACH AI 7.9 — MÓDULO #51: RACIOCINIO_IA.JS (Motor Cognitivo, Síntese Estruturada & Verificador de Falas)
 * - 100% próprio em JavaScript (sem APIs ou modelos externos).
 * - Multiplica a capacidade analítica com decomposição de intenção, restrições reais e resposta estilo ChatGPT + Claude.
 */

import { RizikBrain } from "./brain.js?v=79";
import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=78";
import { Intelligence } from "./intelligence.js";

const norm = t => String(t || "").slice(0, 900).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce|vv)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq|pk\b/g, "porque")
  .replace(/\b(pra|oara|praa)\b/g, "para")
  .replace(/\b(tb|tbm|tmb)\b/g, "tambem")
  .replace(/\b(cel|celukar)\b/g, "celular")
  .replace(/[^a-z0-9\s./-]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function limparTema(raw) {
  return String(raw || "")
    .replace(/^(?:me\s+)?(?:explica|explique|explicar|fala|fale|conta|conte|diz|diga|analisa|analise|avalia|avalie|ajuda|ajude)\s+(?:sobre|a|o|como|em)?\s*/i, "")
    .replace(/^(?:o que|oq)\s+(?:e|eh|sao|fazer|eu faco)\s+(?:sobre|com|em|para)?\s*/i, "")
    .replace(/[?!.]+$/, "")
    .trim();
}

function extrairRestricoes(t) {
  const tags = [];
  if (/\b(barat[oa]|economiz\w*|sem gastar|gratis|gratuito|pouco dinheiro|sem dinheiro|de graca)\b/.test(t)) tags.push("baixo_custo");
  if (/\b(celular|android|iphone|sem pc|sem computador|so com celular)\b/.test(t)) tags.push("celular");
  if (/\b(iniciante|do zero|comecar|comecando|nunca fiz|leigo|basico)\b/.test(t)) tags.push("iniciante");
  if (/\b(rapido|urgente|hoje|agora|emergencia|logo|pouco tempo)\b/.test(t)) tags.push("urgente");
  if (/\b(em casa|sozinho|sozinha|por conta propria)\b/.test(t)) tags.push("autonomo");
  if (/\b(seguro|seguranca|sem risco|sem erro|confiavel)\b/.test(t)) tags.push("seguranca");
  return tags;
}

function ehConsultaFactualSimples(t) {
  return /^(?:quem\s+(?:foi|e|eh|era|inventou|criou|descobriu)|qual\s+(?:a\s+)?(?:capital|distancia|formula|idade|altura|populacao)|quantos\s+(?:dias|anos|ossos|planetas|estados|episodios)|que\s+(?:horas|dia)|clima\s+em|previsao\s+do\s+tempo)\b/.test(t);
}

function analisarIntencaoProfunda(raw) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 550 || /https?:\/\//i.test(s)) return null;
  const t = norm(s);
  if (!t || t.split(" ").length < 3 || ehConsultaFactualSimples(t)) return null;

  const restricoes = extrairRestricoes(t);

  // 1) Comparação entre A e B
  const mComp = t.match(/^(?:qual\s+(?:e\s+)?melhor|vale\s+mais\s+a\s+pena|diferenca\s+entre|compar\w*\s+(?:entre)?)\s+(.+?)\s+(?:ou|e|vs|versus)\s+(.+)$/) ||
    t.match(/^(.+?)\s+(?:ou|vs|versus)\s+(.+?)(?:\s*[-,:]\s*qual\s+(?:e\s+)?melhor|\s+qual\s+escolher)?$/);
  if (mComp && mComp[1].length >= 2 && mComp[2].length >= 2 && mComp[1].split(" ").length <= 5 && mComp[2].split(" ").length <= 5) {
    if (!/\b(eu|voce|vc|sim|nao)\b/.test(mComp[1])) {
      return { tipo: "comparacao", a: mComp[1].trim(), b: mComp[2].trim(), restricoes, raw: s, norm: t };
    }
  }

  // 2) Decisão / Vale a pena
  const mDec = t.match(/^(?:vale\s+a\s+pena|compensa|devo|e\s+uma\s+boa|sera\s+que\s+(?:devo|vale))\s+(.+)$/);
  if (mDec && mDec[1].length >= 4) {
    return { tipo: "decisao", tema: mDec[1].trim(), restricoes, raw: s, norm: t };
  }

  // 3) Diagnóstico de problema ("meu X travou / está lento / não abre / deu erro")
  if (/\b(travando|lento|lenta|nao\s+(?:abre|carrega|funciona|liga|conecta|instala)|parou\s+de\s+funcionar|esquentando\s+muito|sem\s+espaco|memoria\s+cheia|dando\s+erro)\b/.test(t)) {
    return { tipo: "problema_tecnico", tema: limparTema(s), restricoes, raw: s, norm: t };
  }

  // 4) Planejamento / Como começar / Como organizar
  const mPlan = t.match(/^(?:como\s+(?:eu\s+)?(?:posso|faco\s+para|comeco\s+a|organizo|monto|crio)|por\s+onde\s+comecar(?:\s+(?:a|em|no|na))?|quero\s+(?:aprender|comecar|montar|organizar))\s+(.+)$/);
  if (mPlan && mPlan[1].length >= 4) {
    return { tipo: "planejamento", tema: mPlan[1].trim(), restricoes, raw: s, norm: t };
  }

  // 5) Feedback / Como melhorar algo específico
  const mMelh = t.match(/^(?:como\s+(?:posso\s+)?melhorar|dicas?\s+(?:para|pra)\s+melhorar|o\s+que\s+melhorar\s+em)\s+(.+)$/);
  if (mMelh && mMelh[1].length >= 3) {
    return { tipo: "melhoria", tema: mMelh[1].trim(), restricoes, raw: s, norm: t };
  }

  return { tipo: "aberto", tema: limparTema(s), restricoes, raw: s, norm: t };
}

/* ================= BASE DE CONHECIMENTO ESTRUTURADO (ESTILO CHATGPT + CLAUDE) ================= */

const GUIAS_COGNITIVOS = [
  {
    re: /\b(celular|android|telefone)\b.*\b(lento|travando|sem espaco|memoria cheia|esquentando|pesado)\b|\b(limpar|otimizar|deixar mais rapido)\b.*\b(celular|android)\b/,
    origem: "📱 diagnóstico técnico",
    tema: "celular lento ou travando",
    texto:
      "📱 **Por que o celular fica lento e como destravar de verdade (sem app enganoso):**\n\n" +
      "**1. Libere espaço real (causa nº 1 de travamento):**\n" +
      "• Armazenamento acima de **85%–90% cheio** derruba a velocidade do sistema.\n" +
      "• No WhatsApp: vá em *Configurações → Armazenamento e dados → Gerenciar armazenamento* e apague vídeos repetidos/encaminhados.\n\n" +
      "**2. Limpe cache dos apps pesados (sem apagar sua conta):**\n" +
      "• *Configurações → Aplicativos* → entre em TikTok, Instagram, Chrome e YouTube → **Limpar cache** (nunca *Limpar dados* se não quiser deslogar).\n\n" +
      "**3. Corte processos invisíveis e animação:**\n" +
      "• Desinstale 'otimizadores/limpadores de RAM' milagrosos — eles gastam mais bateria e memória do que economizam.\n" +
      "• Reinicie o aparelho 1x por semana e mantenha só o necessário rodando em segundo plano.\n\n" +
      "Seu aparelho é Android ou iPhone, e o problema é mais **espaço cheio**, **travamento em apps** ou **aquecimento**?"
  },
  {
    re: /\b(pc|computador|notebook)\b.*\b(lento|travando|demora para ligar|disco 100|travar)\b/,
    origem: "💻 diagnóstico técnico",
    tema: "computador lento",
    texto:
      "💻 **Diagnóstico direto — PC ou Notebook lento:**\n\n" +
      "**1. O maior gargalo hoje costuma ser HD mecânico:** se o sistema ainda roda em HD (e não **SSD**) e o Gerenciador de Tarefas mostra *Disco em 100%*, trocar por um SSD transforma o PC da água para o vinho.\n" +
      "**2. Memória RAM:** com **4 GB** o Windows + navegador moderno já sofrem; **8 GB** é o mínimo confortável e **16 GB** é o ideal.\n" +
      "**3. Limpeza rápida gratuita agora:**\n" +
      "• Desative programas pesados na aba **Inicializar** do Gerenciador de Tarefas (`Ctrl + Shift + Esc`).\n" +
      "• Confira temperatura/poeira nas saídas de ar (superaquecimento reduz o clock do processador sozinho).\n\n" +
      "Você sabe se ele usa **HD ou SSD** e quanta **RAM** tem?"
  },
  {
    re: /\b(precificar|quanto cobrar|como cobrar|preco do meu servico|valor do meu trabalho|vender servico)\b/,
    origem: "💼 estratégia prática",
    tema: "precificação de serviços",
    texto:
      "💼 **Como definir o preço do seu serviço sem trabalhar no prejuízo:**\n\n" +
      "**1. Calcule seu piso mínimo (para não pagar para trabalhar):**\n" +
      "• Some: *custos diretos (material, transporte, taxas)* + *(suas horas gastas × valor mínimo da sua hora)*.\n" +
      "• Adicione uma margem de **15%–25%** para imprevistos e desgaste de ferramentas.\n\n" +
      "**2. Olhe o valor percebido pelo cliente:**\n" +
      "• Você não cobra só pelos minutos na mão — cobra pelo problema que resolveu, pela garantia e pelo tempo que o cliente economizou.\n\n" +
      "**3. Dica prática ao passar orçamento:**\n" +
      "• Sempre que possível, dê **2 opções** (ex.: *Básico funcional* vs *Completo com garantia/extra*). Isso evita que o cliente compare você só pelo menor preço.\n\n" +
      "Qual serviço ou produto você quer precificar agora? Se me passar os custos estimados, fazemos a conta juntos."
  },
  {
    re: /\b(comecar um negocio|abrir negocio|empreender|ideia de negocio|vender algo|ganhar dinheiro com pouco)\b/,
    origem: "💼 estratégia de negócio",
    tema: "começar negócio com pouco dinheiro",
    texto:
      "🚀 **Como começar um negócio pequeno sem queimar dinheiro à toa:**\n\n" +
      "**1. Valide antes de montar estrutura cara:**\n" +
      "• Em vez de alugar ponto ou comprar estoque grande logo no início, teste vendendo para os **primeiros 5 a 10 clientes** sob encomenda ou por entrega local.\n\n" +
      "**2. Resolva uma dor recorrente e simples:**\n" +
      "• Serviços rápidos (consertos, manutenção, alimentação prática, organização, criação de páginas/artes para comércios do bairro) giram caixa muito mais rápido que ideias complexas.\n\n" +
      "**3. Separe seu bolso do caixa:**\n" +
      "• Desde o primeiro real, anote o que entrou, o que foi custo de reposição e só retire lucro depois de repor o material.\n\n" +
      "Você já tem alguma área em mente (comida, serviços presenciais, revenda ou digital)?"
  },
  {
    re: /\b(a vista|avista)\b.*\b(parcelado|parcelar|cartao)\b|\b(parcelado|parcelar)\b.*\b(a vista|avista)\b/,
    origem: "💰 decisão financeira",
    tema: "pagar à vista ou parcelado",
    texto:
      "💳 **Pagar à vista com desconto ou parcelar sem juros? (Conta rápida que resolve):**\n\n" +
      "**• Vale pagar À VISTA quando:** o desconto for bom (acima de ~**5% a 10%**) **E** esse dinheiro não for zerar sua reserva de emergência.\n" +
      "**• Vale PARCELAR SEM JUROS quando:** o preço é o mesmo à vista e parcelado — desde que você **tenha o dinheiro rendendo** (CDB/Tesouro) e a parcela caiba com folga no mês.\n" +
      "**• Cuidado com a armadilha:** parcelar várias compras 'pequenas' ao mesmo tempo trava sua renda dos próximos 6–12 meses e impede qualquer imprevisto.\n\n" +
      "Se quiser me passar o valor à vista, o desconto e as parcelas, eu calculo exatamente qual compensa mais."
  },
  {
    re: /\b(aprender|estudar)\b.*\b(programacao|programar|codigo|desenvolvimento|ti)\b.*\b(do zero|comecar|por onde|iniciante)\b|\bpor onde comecar.*programar\b/,
    origem: "💻 plano de aprendizado",
    tema: "começar em programação",
    texto:
      "💻 **Roteiro direto para começar em programação sem ficar perdido:**\n\n" +
      "**Fase 1 — Lógica de verdade (2 a 3 semanas):**\n" +
      "• Domine variáveis, `if/else`, loops (`for`/`while`), listas (arrays) e funções. Não pule isso.\n\n" +
      "**Fase 2 — Escolha UM trilho inicial (não 5 ao mesmo tempo):**\n" +
      "• **Web / Apps visuais:** HTML + CSS + JavaScript (vê resultado imediato na tela e dá para testar até no celular).\n" +
      "• **Automação / Dados / Back-end:** Python (sintaxe limpa e muito usada no mercado).\n\n" +
      "**Fase 3 — Aprenda construindo mini-projetos:**\n" +
      "• Em vez de assistir 40 horas de vídeo passivo, faça: *calculadora → lista de tarefas → app com API/clima*.\n\n" +
      "Você pretende estudar mais pelo **celular** ou pelo **computador**?"
  },
  {
    re: /\b(conversa dificil|falar a verdade|dizer nao|colocar limite|lidar com cobranca|responder alguem sem brigar)\b/,
    origem: "🗣️ comunicação madura",
    tema: "conversa difícil sem briga",
    texto:
      "🗣️ **Como ter uma conversa difícil com firmeza e sem virar barraco:**\n\n" +
      "**1. Fale do fato, não ataque o caráter:**\n" +
      "• Em vez de *'Você nunca respeita nada'*, use *'Quando aconteceu X na terça, isso me prejudicou em Y'*.\n\n" +
      "**2. Seja curto e específico:**\n" +
      "• Textões longos cheios de desabafos dão brecha para o outro fugir do ponto principal. Diga o problema e o combinado que você espera daqui pra frente.\n\n" +
      "**3. Não negocie sob grito ou ironia:**\n" +
      "• Se a outra pessoa subir o tom, diga com calma: *'Quando você estiver tranquilo(a) para conversar sem ataque, a gente resolve'*.\n\n" +
      "Quer que eu ajude a montar o rascunho da mensagem exata para essa situação?"
  },
  {
    re: /\b(montar|fazer)\b.*\bportfolio\b|\bconseguir\b.*\b(primeiro emprego|primeira vaga)\b.*\b(ti|programacao|dev)\b/,
    origem: "💼 carreira em tecnologia",
    tema: "primeiro emprego e portfólio em programação",
    texto:
      "🚀 **O que realmente faz diferença para conquistar a primeira vaga em programação:**\n\n" +
      "**1. Troque projetos genéricos por 3 projetos bem acabados:**\n" +
      "• Mais vale **3 projetos reais no GitHub** (com README explicando o problema, prints e link funcionando no GitHub Pages/Vercel) do que 20 clones de tutorial.\n\n" +
      "**2. Mostre que você resolve problemas completos:**\n" +
      "• Inclua validação de erros, layout limpo no celular, código organizado e histórico de commits reais.\n\n" +
      "**3. Networking prático:**\n" +
      "• Compartilhe o que está construindo, peça revisão de código e candidate-se mesmo sem preencher 100% dos requisitos da vaga (vagas júnior pedem lista de desejos, não perfeição)."
  }
];

function aplicarNotasRestricao(restricoes) {
  const notas = [];
  if (restricoes.includes("baixo_custo")) notas.push("💰 **Foco em custo zero / econômico:** priorize o que já funciona sem compra cara antes de investir dinheiro.");
  if (restricoes.includes("celular")) notas.push("📱 **Adaptado para celular:** mantenha soluções leves no navegador, Termux ou apps gratuitos sem depender de PC.");
  if (restricoes.includes("iniciante")) notas.push("🌱 **Nível iniciante:** comece pela etapa 1 simples antes de tentar otimizar tudo de uma vez.");
  if (restricoes.includes("urgente")) notas.push("⏱️ **Prioridade rápida:** resolva primeiro o passo que destrava o problema hoje e deixe refinamentos para depois.");
  return notas.length ? "\n\n" + notas.join("\n") : "";
}

function compararDinamico(a, b, restricoes) {
  const blocoRest = aplicarNotasRestricao(restricoes);
  return "⚖️ **Comparação inicial: " + a + " vs " + b + "**\n\n" +
    "Ainda não vou declarar um vencedor: só os nomes das opções não bastam para uma comparação factual. Recursos, preços e limitações podem mudar conforme a versão, região e data.\n\n" +
    "**Critérios que precisam ser verificados:**\n" +
    "• **Objetivo:** qual problema você quer resolver?\n" +
    "• **Custo total:** preço, taxas, manutenção e tempo para aprender.\n" +
    "• **Compatibilidade:** funciona no seu aparelho, sistema e rotina?\n" +
    "• **Limitações e riscos:** o que cada opção não faz ou pode comprometer?\n" +
    "• **Evidências atuais:** preços e especificações devem ser confirmados em fontes recentes, não presumidos." +
    blocoRest +
    "\n\nMe diga para que você pretende usar **" + a + "** e **" + b + "**. Se houver dados atuais envolvidos, a BACH deve encaminhar a pergunta à pesquisa antes de recomendar.";
}

function decidirDinamico(tema, restricoes, ctx = {}) {
  const blocoRest = aplicarNotasRestricao(restricoes);
  const perf = RizikBrain.getProfile?.() || {};
  const ctxPessoal = perf.profession ? " considerando sua rotina como **" + perf.profession + "**" : "";

  return "🧭 **Análise preliminar de decisão — " + tema + "**\n\n" +
    "Não tenho dados suficientes para dizer simplesmente sim ou não" + ctxPessoal + ". Uma recomendação responsável depende do seu objetivo, das alternativas e dos custos/risco reais.\n\n" +
    "**Verificações necessárias:**\n" +
    "• **Benefício concreto:** que problema resolve e com que frequência?\n" +
    "• **Custo total:** cabe no orçamento sem afetar despesas essenciais?\n" +
    "• **Alternativas:** existe opção mais barata, segura ou reversível?\n" +
    "• **Risco:** qual é a pior consequência plausível e como reduzir esse risco?\n" +
    "• **Atualidade:** preços, regras, disponibilidade e especificações precisam ser pesquisados quando forem relevantes." +
    blocoRest +
    "\n\nConte o que você pretende alcançar e quais opções está considerando. A BACH deve confirmar fatos atuais antes de transformar esta análise inicial em recomendação.";
}
function resolverProblemaDinamico(tema, raw, restricoes) {
  const blocoRest = aplicarNotasRestricao(restricoes);
  const assunto = tema || "esse problema";

  return "🔧 **Triagem inicial — " + assunto + "**\n\n" +
    "Isto é uma triagem, não um diagnóstico confirmado. A causa só pode ser apontada depois de observar os sintomas e testar hipóteses com segurança.\n\n" +
    "**1. Isole a causa em 3 testes rápidos (do mais simples ao mais complexo):**\n" +
    "• **Mudança recente:** começou logo depois de alguma atualização, queda, instalação ou troca de configuração?\n" +
    "• **Teste mínimo:** acontece só em uma função/app específico ou em tudo?\n" +
    "• **Reinício limpo:** fechar tudo completamente (ou desligar e aguardar 30 segundos) resolve temporariamente?\n\n" +
    "**2. O que evitar agora para não piorar:**\n" +
    "• Não altere várias coisas ao mesmo tempo sem anotar o que mudou — senão você não descobre o que resolveu ou quebrou.\n" +
    "• Evite soluções radicais (resetar tudo ou apagar dados) antes de confirmar se não é apenas cache, conexão ou permissão.\n" +
    "• Se houver risco físico, cheiro de queimado, bateria estufada, choque, fumaça ou perda de dados, pare os testes e procure assistência adequada." +
    blocoRest +
    "\n\nMe conte exatamente **qual erro aparece na tela** ou **em que momento ele falha** que eu afunilo para a solução exata!";
}

function planejarDinamico(tema, restricoes) {
  const blocoRest = aplicarNotasRestricao(restricoes);
  return "🗺️ **Plano Prático para " + tema + "**\n\n" +
    "**Etapa 1 — Definir o alvo mínimo (Hoje):**\n" +
    "• Escolha uma meta pequena e mensurável para os primeiros **7 dias**, sem tentar abraçar tudo de uma vez.\n\n" +
    "**Etapa 2 — Preparar o básico que destrava o resto:**\n" +
    "• Separe apenas as ferramentas e informações essenciais para dar o primeiro passo real (evite ficar só pesquisando teoria).\n\n" +
    "**Etapa 3 — Execução em blocos curtos:**\n" +
    "• Trabalhe em sessões focadas de **25 a 40 minutos**, registrando o que funcionou e onde travou.\n\n" +
    "**Etapa 4 — Revisão e ajuste:**\n" +
    "• No fim da primeira semana, corte o que só deu trabalho sem resultado e dobre a aposta no que avançou mais rápido." +
    blocoRest +
    "\n\nVocê está partindo **totalmente do zero** nisso ou já tem alguma base para ajustarmos esse plano ao seu ritmo?";
}

function melhorarDinamico(tema, restricoes) {
  const blocoRest = aplicarNotasRestricao(restricoes);
  return "📈 **Como evoluir em " + tema + " com resultado visível:**\n\n" +
    "**1. Ache o gargalo principal (regra 80/20):**\n" +
    "• Em vez de tentar melhorar dez detalhes pequenos, ataque o **único ponto** que hoje mais gera erro, atraso ou retrabalho.\n\n" +
    "**2. Padronize o básico:**\n" +
    "• Crie um checklist simples do que sempre precisa ser conferido antes de concluir.\n\n" +
    "**3. Meça antes e depois:**\n" +
    "• Compare o resultado de hoje com o daqui a 7 dias para saber de verdade o que deu efeito." +
    blocoRest +
    "\n\nQual parte de **" + tema + "** você sente que está travando mais hoje?";
}

function separarBlocosTexto(texto) {
  const linhas = String(texto || "").split(/\r?\n/);
  const partes = [];
  let buf = [], emCod = false, fenceLen = 3;

  for (const ln of linhas) {
    const tr = ln.trim();
    if (!emCod) {
      const abre = tr.match(/^(`{3,})([\w+-]*)$/);
      if (abre) {
        if (buf.length) { partes.push({ tipo: "txt", val: buf.join("\n") }); buf = []; }
        emCod = true;
        fenceLen = abre[1].length;
        buf.push(ln);
      } else {
        buf.push(ln);
      }
    } else {
      buf.push(ln);
      const fecha = tr.match(/^(`{3,})$/);
      if (fecha && fecha[1].length >= fenceLen) {
        partes.push({ tipo: "cod", val: buf.join("\n") });
        buf = [];
        emCod = false;
      }
    }
  }
  if (buf.length) partes.push({ tipo: emCod ? "cod" : "txt", val: buf.join("\n") });
  return partes;
}

function verificarERefinarFala(texto, opts = {}) {
  const bruto = String(texto || "");
  if (!bruto.trim()) return bruto;

  const origem = String(opts.origem || "");
  const mood = String(opts.mood || "neutro");
  const serio = mood === "triste" || mood === "frustrado" || mood === "serio";

  if (/^(?:===|📦|🩺|🛡️|⌨️|🚨)/.test(bruto.trim()) || /adm|auditoria|sandbox|cópia|hash/i.test(origem)) {
    return bruto;
  }

  const partes = separarBlocosTexto(bruto);
  const temCodigo = partes.some(p => p.tipo === "cod");

  const refinado = partes.map(p => {
    if (p.tipo === "cod") return p.val;

    let t = p.val
      // Remove clichês robóticos de abertura quando há conteúdo útil logo depois
      .replace(/^(?:Com certeza!|Excelente pergunta!|Ótima pergunta!|Claro!|Entendido!)\s+(?=\S{15,})/i, "")
      // Evita múltiplos pontos de exclamação exagerados
      .replace(/!{2,}/g, "!")
      // Normaliza espaços múltiplos sem destruir quebras de linha
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (serio) {
      t = t
        .replace(/\b(?:Haha|hehe|kkk+)\b[,!\s]*/gi, "")
        .replace(/[😄😜🤪😂🤣]/g, "");
    }

    // Quebra paredões de texto corrido em parágrafos leves estilo Claude/ChatGPT
    if (!temCodigo && t.length > 420 && !/\n\s*[•\-\d*]/.test(t) && !/\n\n/.test(t)) {
      const frases = t.match(/[^.!?]+[.!?]+/g);
      if (frases && frases.length >= 4) {
        const corte1 = Math.ceil(frases.length / 2);
        t = frases.slice(0, corte1).join(" ").trim() + "\n\n" + frases.slice(corte1).join(" ").trim();
      }
    }

    return t;
  }).join("\n");

  return refinado.trim() || bruto;
}


function parseArithmetic(expression){
 const source=String(expression||"").trim().replace(/,/g,".");
 if(!source||source.length>100||!/^[0-9+\-*/^().%\s]+$/.test(source))return null;
 const tokens=source.match(/\d+(?:\.\d+)?|[()+\-*/^%]/g)||[];
 if(tokens.join("")!==source.replace(/\s+/g,""))return null;
 let pos=0;
 const peek=()=>tokens[pos];
 const take=()=>tokens[pos++];
 const finite=value=>Number.isFinite(value)&&Math.abs(value)<=1e15?value:null;
 function primary(){
  const token=peek();
  if(token==="("){
   take();
   const value=additive();
   if(value===null||take()!==")")return null;
   return value;
  }
  if(typeof token==="string"&&/^\d+(?:\.\d+)?$/.test(token)){
   take();
   return finite(Number(token));
  }
  return null;
 }
 function unary(){
  if(peek()==="+"){take();return unary();}
  if(peek()==="-"){take();const value=unary();return value===null?null:finite(-value);}
  return power();
 }
 function power(){
  let left=primary();
  if(left===null)return null;
  while(peek()==="%"){
   take();left=finite(left/100);
   if(left===null)return null;
  }
  if(peek()==="^"){
   take();
   // Potência tem precedência sobre o sinal unário e associa à direita:
   // -2^2 = -(2^2), enquanto (-2)^2 = 4 e 2^3^2 = 2^(3^2).
   const right=unary();
   if(right===null||Math.abs(right)>12)return null;
   left=finite(left**right);
  }
  return left;
 }
 function multiplicative(){
  let left=unary();
  if(left===null)return null;
  while(peek()==="*"||peek()==="/"){
   const operator=take(),right=unary();
   if(right===null||(operator==="/"&&right===0))return null;
   left=finite(operator==="*"?left*right:left/right);
   if(left===null)return null;
  }
  return left;
 }
 function additive(){
  let left=multiplicative();
  if(left===null)return null;
  while(peek()==="+"||peek()==="-"){
   const operator=take(),right=multiplicative();
   if(right===null)return null;
   left=finite(operator==="+"?left+right:left-right);
   if(left===null)return null;
  }
  return left;
 }
 const result=additive();
 return result!==null&&pos===tokens.length?result:null;
}
function resolverCalculoDireto(raw){
 const original=String(raw||"").trim();
 if(!original||original.length>120||/https?:\/\/|[;{}[\]=]/.test(original))return null;
 let expression=original.replace(/^(?:(?:quanto\s+(?:[ée]|fica)|calcule|calcular|resolva|resultado\s+de|qual\s+(?:é|e)\s+o\s+resultado\s+de)\s*)/i,"").replace(/[?!.]+$/,"").trim();
 expression=expression.replace(/[×✕]/g,"*").replace(/÷/g,"/")
  .replace(/\bvezes\b/gi,"*").replace(/\bmais\b/gi,"+").replace(/\bmenos\b/gi,"-")
  .replace(/\bdividido\s+por\b/gi,"/").replace(/\bmultiplicado\s+por\b/gi,"*");
 if(!expression||expression.length>100)return null;
 let result=null;
 const percent=expression.match(/^([-+]?\d+(?:[.,]\d+)?)\s*%\s*(?:de|do|da)\s*(.+)$/i);
 if(percent){
  const base=parseArithmetic(percent[2]);
  const rate=Number(percent[1].replace(",","."))/100;
  if(base===null||!Number.isFinite(rate))return null;
  result=base*rate;
  if(!Number.isFinite(result)||Math.abs(result)>1e15)return null;
 }else{
  if(!/[+\-*/^()%]/.test(expression))return null;
  result=parseArithmetic(expression);
 }
 if(result===null)return null;

 // Confere o mesmo resultado com o parser independente de Intelligence.
 // Para "x% de y", converte a forma verbal em uma expressão aritmética explícita.
 const verificationExpression=percent
  ? "("+percent[1].replace(",",".")+"/100)*("+percent[2]+")"
  : expression;
 let independentResult;
 try {
  independentResult=Intelligence.calculate(verificationExpression);
 } catch {
  return null;
 }
 const tolerance=Math.max(1e-12,Math.max(Math.abs(result),Math.abs(independentResult))*1e-10);
 if(!Number.isFinite(independentResult)||Math.abs(result-independentResult)>tolerance)return null;

 const formatted=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:8}).format(Object.is(result,-0)?0:result);
 return {
  texto:"🧮 **Cálculo verificado por dois motores**\n\n"+expression+" = **"+formatted+"**",
  origem:"🧮 cálculo determinístico",
  ultimoTema:"cálculo "+expression+" = "+formatted,
  value:result,
  verification:{
   status:"matched",
   engine:"Intelligence.calculate",
   value:independentResult,
   tolerance
  }
 };
}


function resolverDiasUteisDireto(raw){
 const original=String(raw||"").trim();
 if(!original||original.length>320||/https?:\/\//i.test(original))return null;
 const t=norm(original);
 if(!/\bdias?\s+(?:de\s+)?(?:trabalho|uteis)\b/.test(t))return null;
 const numeros={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10};
 const numeroPattern="(\\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)";
 const durationMatch=t.match(new RegExp("\\b(?:(?:leva|dura|sao|tem|prazo\\s+de)\\s+)?" + numeroPattern + "\\s+dias?\\s+(?:de\\s+)?(?:trabalho|uteis)\\b"));
 if(!durationMatch)return null;
 const duration=Number(durationMatch[1])||numeros[durationMatch[1]];
 if(!Number.isInteger(duration)||duration<1||duration>31)return null;
 const dayPattern="(domingo|segunda(?:-feira)?|terca(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|sabado)";
 const startMatch=t.match(new RegExp("\\b(?:comeca|inicia)\\s+(?:na|no|em)\\s+"+dayPattern+"\\b"));
 if(!startMatch)return null;
 const canonical=value=>String(value||"").replace(/-feira$/,"");
 const weekdays=["domingo","segunda","terca","quarta","quinta","sexta","sabado"];
 const startDay=canonical(startMatch[1]);
 const startIndex=weekdays.indexOf(startDay);
 if(startIndex<0)return null;
 const excluded=new Set();
 const dayList="(?:domingo|segunda(?:-feira)?|terca(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|sabado)";
 const excludedPattern=new RegExp("((?:"+dayList+")(?:\\s+e\\s+"+dayList+")*)\\s+nao\\s+(?:e|eh|sao)\\s+(?:dias?\\s+)?(?:util|uteis|de\\s+trabalho)\\b","g");
 for(const match of t.matchAll(excludedPattern)){
  const names=match[1].match(new RegExp(dayList,"g"))||[];
  for(const name of names)excluded.add(canonical(name));
 }
 if(/\bdias?\s+uteis\b/.test(t)&&excluded.size===0){
  excluded.add("sabado");excluded.add("domingo");
 }
 if(!excluded.size)return null;
 const labels=["domingo","segunda-feira","terça-feira","quarta-feira","quinta-feira","sexta-feira","sábado"];
 const counted=[];
 let cursor=startIndex,steps=0;
 while(counted.length<duration&&steps<50){
  const day=weekdays[cursor];
  if(!excluded.has(day))counted.push(labels[cursor]);
  cursor=(cursor+1)%7;steps++;
 }
 if(counted.length!==duration)return null;
 const ending=counted.at(-1);
 const startLabel=labels[startIndex];
 const listing=counted.map((day,index)=>"- "+day+": dia "+(index+1)).join("\n");
 return {
  texto:"📅 **Contagem determinística de dias de trabalho**\n\n"+
   listing+"\n\nA contagem começa em "+startLabel+" como dia 1; dias excluídos: "+
   [...excluded].map(day=>labels[weekdays.indexOf(day)]).join(", ")+
   ".\n**Resultado: termina na "+ending+".**",
  origem:"📅 calendário determinístico",
  ultimoTema:"prazo de trabalho: "+duration+" dias a partir de "+startLabel+", termina "+ending,
  value:ending
 };
}

const TEMAS_ESPECIALIZADOS = /\b(youtube|github|baixar|abaixar|receita|strogonoff|miojo|lamen|arroz|feijao|clima|previsao|chover|pneu|carburador|borracharia|moto|carro|viagem|filme|filmes|anime|animes|serie|series|musica|musicas|forca|velha|quiz|adivinhe|triste|demitid|mandado embora|sereia|bts|planeta|distancia|luz|vidro|areia|fratura|luxacao)\b/;


function parseMoneyPtBr(value){
 const raw=String(value||"").trim();
 if(!raw)return null;
 const normalized=raw.includes(",")?raw.replace(/\./g,"").replace(",","."):raw.replace(/\./g,"");
 const amount=Number(normalized);
 return Number.isFinite(amount)&&amount>=0&&amount<=1e9?amount:null;
}
function resolverOrcamentoNarrativo(raw){
 const source=String(raw||"").trim();
 if(!source||source.length>1400||!/\b(?:renda|salario|ganha|recebe)\b/i.test(source))return null;
 const money="(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:,\\d{1,2})?)";
 const incomeMatch=source.match(new RegExp("(?:renda|salario|salário|ganha|recebe)(?:\\s+mensal)?(?:\\s+(?:e|é)\\s+de|\\s+de)?\\s*(?:R\\$\\s*)?"+money,"i"));
 if(!incomeMatch)return null;
 const income=parseMoneyPtBr(incomeMatch[1]);
 if(income===null||income<=0)return null;
 const labels=[
  ["aluguel",/\baluguel\b/i],
  ["contas",/\bcontas?\b/i],
  ["transporte",/\btransport(?:e|es)\b/i],
  ["alimentação",/\balimenta(?:cao|ção)\b/i],
  ["escola",/\bescola\b/i]
 ];
 const expenses=[];
 for(const [label,pattern] of labels){
  const at=source.search(pattern);
  if(at<0)continue;
  const tail=source.slice(at,Math.min(source.length,at+100));
  const match=tail.match(new RegExp("^[\\s\\S]{0,35}?(?:R\\$\\s*)?"+money,"i"));
  if(match){
   const amount=parseMoneyPtBr(match[1]);
   if(amount!==null)expenses.push({label,amount});
  }
 }
 if(expenses.length<2)return null;
 const unexpectedMatch=source.match(new RegExp("(?:despesa\\s+inesperada|imprevist[oa])(?:\\s+de)?\\s*(?:R\\$\\s*)?"+money,"i"));
 const unexpected=unexpectedMatch?parseMoneyPtBr(unexpectedMatch[1]):0;
 const savingsMatch=source.match(/(?:poupar|guardar|economizar|meta\s+de\s+poupanca)\D{0,20}(\d{1,2}(?:[.,]\d+)?)\s*%/i);
 const savingsRate=savingsMatch?Number(savingsMatch[1].replace(",",".")):null;
 if(savingsRate!==null&&(!Number.isFinite(savingsRate)||savingsRate<0||savingsRate>100))return null;
 const regular=expenses.reduce((sum,item)=>sum+item.amount,0);
 const total=regular+(unexpected||0);
 const balance=income-total;
 const savings=savingsRate===null?null:income*savingsRate/100;
 const afterSavings=savings===null?null:balance-savings;
 const fmt=value=>"R$ "+new Intl.NumberFormat("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
 const lines=expenses.map(item=>"- "+item.label+": "+fmt(item.amount));
 if(unexpected)lines.push("- Despesa inesperada: "+fmt(unexpected));
 lines.push("**Despesas regulares:** "+fmt(regular));
 lines.push("**Total com imprevisto:** "+fmt(total));
 lines.push("**Saldo após despesas:** "+fmt(balance));
 if(savings!==null){
  lines.push("**Meta de poupança ("+String(savingsRate).replace(".",",")+"% da renda):** "+fmt(savings));
  lines.push("**Saldo depois de poupar:** "+fmt(afterSavings));
 }
 return {
  texto:"🧾 **Orçamento interpretado**\n\n**Renda:** "+fmt(income)+"\n"+lines.join("\n")+
   "\n\nOs valores foram associados às categorias mencionadas; confira se cada despesa foi interpretada corretamente.",
  origem:"🧮 orçamento determinístico a partir do texto",
  ultimoTema:"orçamento mensal; saldo "+fmt(balance),
  value:{income,regularExpenses:regular,unexpectedExpense:unexpected||0,totalExpenses:total,balance,savingsTarget:savings,afterSavings,expenses}
 };
}

function resolverFisicaNarrativa(raw){
 const source=String(raw||"").trim();
 if(!source||source.length>700||!/\b(?:objeto|corpo)\b/i.test(source)||!/\b(?:forca|força)\b/i.test(source)||!/\b(?:atrito|massa)\b/i.test(source))return null;
 const normalized=norm(source);
 const number="(-?\\d+(?:[.,]\\d+)?)";
 const massMatch=normalized.match(new RegExp("\\b(?:massa\\s+(?:de\\s+)?|objeto\\s+de\\s+)"+number+"\\s*kg\\b"));
 const forceMatch=normalized.match(new RegExp("\\bforca\\s+(?:de\\s+)?"+number+"\\s*n\\b"));
 const frictionMatch=normalized.match(new RegExp("\\b(?:atrito|forca\\s+de\\s+atrito)\\s+(?:de\\s+)?"+number+"\\s*n\\b"));
 const timeMatch=normalized.match(new RegExp("\\b(?:durante|por)\\s+"+number+"\\s*(?:segundos?|s)\\b"));
 if(!massMatch||!forceMatch||!frictionMatch||!timeMatch)return null;
 const value=m=>Number(m[1].replace(",","."));
 const mass=value(massMatch), applied=value(forceMatch), friction=value(frictionMatch), time=value(timeMatch);
 if(!(mass>0&&time>=0&&applied>=0&&friction>=0&&friction<=applied))return null;
 const initialMatch=normalized.match(new RegExp("\\b(?:velocidade\\s+inicial|partindo)\\s+(?:do\\s+repouso|de\\s+repouso|a\\s+)"+number+"\\s*(?:m/s)?\\b"));
 const startsAtRest=/\b(?:partindo|parte)\s+do\s+repouso\b/.test(normalized);
 if(!initialMatch&&!startsAtRest)return null;
 const initial=startsAtRest?0:value(initialMatch);
 const net=applied-friction, acceleration=net/mass, velocity=initial+acceleration*time;
 const displacement=initial*time+0.5*acceleration*time*time;
 const fmt=n=>new Intl.NumberFormat("pt-BR",{maximumFractionDigits:4}).format(n);
 return {texto:"⚙️ **Problema de física resolvido**\\n\\n"+
  "Força resultante: "+fmt(net)+" N\\nAceleração: "+fmt(acceleration)+" m/s²\\n"+
  "Velocidade final: "+fmt(velocity)+" m/s\\nDeslocamento: "+fmt(displacement)+" m\\n\\n"+
  "Hipóteses: força e atrito constantes, atrito contrário ao movimento e velocidade inicial "+(initial===0?"zero (repouso)":fmt(initial)+" m/s")+".",
  origem:"🧮 física determinística",ultimoTema:"dinâmica: aceleração, velocidade e deslocamento",
  value:{mass,netForce:net,acceleration,initialVelocity:initial,time,finalVelocity:velocity,displacement}};
}
function resolverPlanejamentoNarrativo(raw){
 const source=String(raw||"").trim();
 if(!source||source.length>900||!/\b(?:tarefa|atividade|projeto)\b/i.test(source))return null;
 const t=norm(source);
 const durations={};
 for(const match of t.matchAll(/\b(?:tarefa\s+)?([a-d])\s+(?:leva|dura)\s+(\d+(?:[.,]\d+)?)\s*h(?:oras?)?\b/g)){
  durations[match[1].toUpperCase()]=Number(match[2].replace(",","."));
 }
 if(!["A","B","C","D"].every(k=>Number.isFinite(durations[k])&&durations[k]>0))return null;
 const startMatch=t.match(/\b(?:inicio(?:\s+e)?|comeca|comecando)\s+(?:as|às)\s+(\d{1,2})(?::(\d{2}))?\s*h?\b/);
 if(!startMatch)return null;
 const afterA=/\bc\s+(?:leva|dura)\s+\d+(?:[.,]\d+)?\s*h(?:oras?)?\s+depois\s+de\s+a\b/.test(t)||/\bc\s+(?:comeca|inicia|acontece)\s+depois\s+de\s+a\b/.test(t)||/\bc\s+apos\s+a\b/.test(t);
 const dAfterBoth=/\bd\s+(?:leva|dura)\s+\d+(?:[.,]\d+)?\s*h(?:oras?)?\s+depois\s+de\s+b\s+e\s+c\b/.test(t)||/\bd\s+(?:comeca|inicia|acontece)\s+depois\s+de\s+b\s+e\s+c\b/.test(t)||/\bd\s+apos\s+b\s+e\s+c\b/.test(t);
 if(!afterA||!dAfterBoth)return null;
 const start=Number(startMatch[1])+Number(startMatch[2]||0)/60;
 const endA=start+durations.A, endB=endA+durations.B, endC=endA+durations.C;
 const endD=Math.max(endB,endC)+durations.D;
 const fmt=h=>{const mins=Math.round(h*60),hh=Math.floor(mins/60)%24,mm=mins%60;return String(hh).padStart(2,"0")+":"+String(mm).padStart(2,"0");};
 return {texto:"🗓️ **Cronograma calculado considerando tarefas paralelas**\\n\\n"+
  "A: "+fmt(start)+"–"+fmt(endA)+"\\nB: "+fmt(endA)+"–"+fmt(endB)+" (após A)\\n"+
  "C: "+fmt(endA)+"–"+fmt(endC)+" (após A, em paralelo com B)\\n"+
  "D: "+fmt(Math.max(endB,endC))+"–"+fmt(endD)+" (após B e C)\\n\\n"+
  "**Conclusão do projeto: "+fmt(endD)+".**",
  origem:"🗓️ planejamento por dependências",ultimoTema:"cronograma com tarefas paralelas",
  value:{start:fmt(start),end:fmt(endD),tasks:{A:{start:fmt(start),end:fmt(endA)},B:{start:fmt(endA),end:fmt(endB)},C:{start:fmt(endA),end:fmt(endC)},D:{start:fmt(Math.max(endB,endC)),end:fmt(endD)}}}};
}

function processar(raw, ctx = {}) {
  const physics = resolverFisicaNarrativa(raw);
  if (physics) return physics;
  const schedule = resolverPlanejamentoNarrativo(raw);
  if (schedule) return schedule;
  const budget = resolverOrcamentoNarrativo(raw);
  if (budget) return budget;
  const analise = analisarIntencaoProfunda(raw);
  if (!analise) return null;

  const t = analise.norm;

  // 1) Guias cognitivos de alta precisão (celular lento, PC lento, precificação, portfólio, à vista vs parcelado, conversa difícil)
  for (const g of GUIAS_COGNITIVOS) {
    if (g.re.test(t)) {
      return {
        texto: g.texto,
        origem: g.origem,
        ultimoTema: g.tema
      };
    }
  }

  // Não atropela domínios que têm buscadores ou módulos especializados próprios
  if (TEMAS_ESPECIALIZADOS.test(t)) return null;

  if (analise.tipo === "comparacao") {
    return {
      texto: compararDinamico(analise.a, analise.b, analise.restricoes),
      origem: "⚖️ raciocínio comparativo",
      ultimoTema: analise.a + " vs " + analise.b
    };
  }

  if (analise.tipo === "decisao") {
    return {
      texto: decidirDinamico(analise.tema, analise.restricoes, ctx),
      origem: "🧭 raciocínio de decisão",
      ultimoTema: analise.tema
    };
  }

  if (analise.tipo === "problema_tecnico") {
    return {
      texto: resolverProblemaDinamico(analise.tema, analise.raw, analise.restricoes),
      origem: "🔧 diagnóstico estruturado",
      ultimoTema: analise.tema
    };
  }

  if (analise.tipo === "planejamento") {
    return {
      texto: planejarDinamico(analise.tema, analise.restricoes),
      origem: "🗺️ planejamento estruturado",
      ultimoTema: analise.tema
    };
  }

  if (analise.tipo === "melhoria") {
    return {
      texto: melhorarDinamico(analise.tema, analise.restricoes),
      origem: "📈 análise de melhoria",
      ultimoTema: analise.tema
    };
  }

  return null;
}

function comando(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^\/(?:raciocinio|pensar)(?:\s+([\s\S]+))?$/i);
  if (!m) return null;

  const arg = (m[1] || "").trim();
  if (!arg || /^status$/i.test(arg)) {
    const perf = RizikBrain.getProfile?.() || {};
    const dst = GerenciadorDialogo.getEstado?.() || {};
    return "🧠 **MOTOR COGNITIVO & VERIFICADOR (#51 — RACIOCINIO_IA.JS)**\n\n" +
      "• **Guias estruturados nativos:** " + GUIAS_COGNITIVOS.length + "\n" +
      "• **Camadas de análise:** Comparação • Decisão • Diagnóstico • Planejamento • Melhoria • Lapidador de Falas\n" +
      "• **Contexto carregado do perfil:** " + (perf.userName || "anônimo") + (perf.profession ? " • " + perf.profession : "") + (perf.city ? " • " + perf.city : "") + "\n" +
      "• **Assunto DST ativo:** " + (dst.assunto || "(nenhum)") + "\n\n" +
      "Teste com: `/raciocinio analisar vale a pena comprar notebook usado ou novo?`";
  }

  const mAn = arg.match(/^analisar\s+([\s\S]+)$/i);
  if (mAn) {
    const q = mAn[1].trim();
    const info = analisarIntencaoProfunda(q);
    const res = processar(q, {});
    return "🔍 **Decomposição Cognitiva de “" + q + "”:**\n\n" +
      "• **Tipo de raciocínio:** `" + (info?.tipo || "simples/factual") + "`\n" +
      "• **Restrições detectadas:** " + (info?.restricoes?.length ? info.restricoes.join(", ") : "nenhuma") + "\n" +
      "• **Tema extraído:** " + (info?.tema || (info?.a ? info.a + " vs " + info.b : "(direto)")) + "\n\n" +
      (res?.texto ? "**Prévia da resposta gerada:**\n\n" + res.texto : "ℹ️ Essa pergunta segue para os módulos especialistas (Fatos, Práticas, Buscadores ou Web).");
  }

  return "Use `/raciocinio status` ou `/raciocinio analisar sua pergunta aqui`.";
}

export const RaciocinioIA = {
  analisarIntencaoProfunda,
  verificarERefinarFala,
  processar,
  resolverCalculoDireto,
  resolverDiasUteisDireto,
  resolverFisicaNarrativa,
  resolverPlanejamentoNarrativo,
  comando,
  totalGuias: GUIAS_COGNITIVOS.length
};

