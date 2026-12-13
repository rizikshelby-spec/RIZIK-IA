/* BACH AI 7.9 — RESOLVEDOR DE CONTEXTO E CO-REFERÊNCIA TURBINADO
 * - Resolve respostas curtas como "Celular", "Computador", "Iniciante", "Do zero", "Queria comer".
 * - Evita falsos positivos de clima ("tempo para casa") e loops com "sim" após fallback.
 */

import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=84";

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\b/g, "porque")
  .replace(/\b(pra|oara)\b/g, "para")
  .replace(/\b(cel|celukar)\b/g, "celular")
  .replace(/\b(pc|note)\b/g, "computador")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function normalizarValorOpcao(opcao) {
  // O rótulo exibido pode conter uma preposição ("No celular").
  // O valor encaminhado ao roteador é canônico ("celular").
  return String(opcao || "").trim().replace(/^(?:no|na)\s+/i, "").trim();
}

function encontrarOpcaoPorNome(t, opcoes) {
  if (!t || t.length > 100 || t.split(" ").length > 4 || !Array.isArray(opcoes) || !opcoes.length) return null;

  const negativas = /\b(?:nao|nunca|sem|detesto|odeio|discordo|prefiro outra|nao quero|nao gosto|nao curto)\b/.test(t);
  const pergunta = /^(?:como|por que|porque|qual|quais|o que|oq|quem|quando|onde|quanto|quanto custa)\b/.test(t);
  if (negativas || pergunta) return null;

  const comparar = valor => {
    const alvo = norm(valor);
    const opcao = opcoes.find(op => norm(op) === alvo);
    return opcao ? normalizarValorOpcao(opcao) : null;
  };

  // A forma exata continua sendo a confirmação mais segura.
  const exata = comparar(t);
  if (exata) return exata;

  // Permite formas explícitas de seleção, sem inferir escolha por mera menção.
  const escolha = t.match(/^(?:opcao(?:\s+numero)?|a opcao|escolho|escolhi|quero|prefiro|vou de|fico com|pode ser|vai de|seleciono|escolhe)\s+(.+)$/);
  if (escolha) {
    const selecionada = comparar(escolha[1]);
    if (selecionada) return selecionada;
  }

  // Um único termo curto pode identificar uma opção com nome composto,
  // desde que pertença a somente uma opção e não seja frase de pergunta/negação.
  const palavrasUsuario = t.split(" ").filter(w => !["a", "o", "as", "os", "no", "na", "nos", "nas", "de", "do", "da", "em", "pelo", "pela"].includes(w));
  if (palavrasUsuario.length >= 1 && palavrasUsuario.length <= 2) {
    const candidatas = opcoes.filter(op => {
      const palavrasOpcao = norm(op).split(" ").filter(w => w.length >= 4);
      return palavrasUsuario.every(w => w.length >= 3 && palavrasOpcao.includes(w));
    });
    if (candidatas.length === 1) return candidatas[0];
  }
  return null;
}

function resolverRespostaCurtaProgramacaoOuEstudo(t, est) {
  // Se a resposta corresponde a uma opção apresentada na pergunta imediatamente anterior,
  // o seletor genérico deve tratá-la primeiro. Evita que "no celular" vire um guia longo
  // antes de a BACH registrar a escolha feita pelo usuário.
  if (est.opcoesOferecidas?.length >= 2 && encontrarOpcaoPorNome(t, est.opcoesOferecidas)) return null;

  const perg = norm(est.perguntaAberta || "");
  const ass = norm(est.assunto || "");
  const emCtxProg = /\b(programar|programacao|linguagem|codigo|estudar|aprender|app|termux|acode)\b/.test(perg + " " + ass);
  if (!emCtxProg) return null;

  if (/^(?:celular|no celular|pelo celular|so celular|so no celular)$/.test(t)) {
    return {
      respostaDireta:
        "📱 **Caminho prático para programar direto pelo celular:**\n\n" +
        "**1. Escolha seu ambiente conforme o que quer fazer:**\n" +
        "• **Sites & Apps Web (HTML + CSS + JavaScript):** use o **Acode** (editor leve com preview) ou teste seus scripts aqui no `/executar` e `/preview`.\n" +
        "• **Python, Node.js, Git & Linux de verdade:** instale o **Termux** (baixe pela F-Droid ou GitHub oficial, não a versão antiga da Play Store).\n\n" +
        "**2. Dica que muda o jogo:**\n" +
        "• Ative o teclado de programação (Hacker's Keyboard ou barra de símbolos `{ } ( ) ; =>` do Acode) para não sofrer digitando código.\n\n" +
        "Você já está tentando fazer algum projeto específico ou quer um **primeiro exercício guiado em JavaScript ou Python**?",
      origem: "📱 contexto celular & programação"
    };
  }

  if (/^(?:computador|no computador|pelo computador|pc|no pc|notebook|no notebook)$/.test(t)) {
    return {
      respostaDireta:
        "💻 **Caminho prático para programar pelo computador:**\n\n" +
        "**1. Ferramenta base:** instale o **VS Code** (gratuito, leve e padrão do mercado) + **Git**.\n" +
        "**2. Para começar rápido:**\n" +
        "• **Web (HTML/CSS/JS):** só criar um `index.html` e abrir no navegador (extensão *Live Server* no VS Code).\n" +
        "• **Python / Automação:** instale o Python oficial e rode direto no terminal do VS Code.\n\n" +
        "Quer começar por **Web (HTML/JS)** ou **Python**?",
      origem: "💻 contexto computador & programação"
    };
  }

  if (/^(?:do zero|totalmente do zero|iniciante|comecando agora|nunca programei|sou iniciante)$/.test(t)) {
    return {
      respostaDireta:
        "🌱 **Começando do zero sem ficar travado em teoria:**\n\n" +
        "**Semana 1:** variáveis, `if/else` (condições) e `for/while` (repetições).\n" +
        "**Semana 2:** funções e arrays (listas) criando 3 mini-desafios simples (calculadora de desconto, lista de tarefas e validador de senha).\n" +
        "**Regra de ouro:** não só assista aula — copie o exemplo, mude algo e quebre de propósito para ver como funciona.\n\n" +
        "Quer que eu te passe o **Desafio 1 (bem simples)** para resolver agora?",
      origem: "🌱 trilha iniciante"
    };
  }

  return null;
}

function resolver(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 180 || /https?:\/\//i.test(s) || ctx.alvo) {
    return null;
  }

  const t = norm(s);
  if (!t) return null;

  // Evita que frases como "tempo para casa" caiam na busca de cidade do clima (Casablanca!)
  if (/^(?:tempo|previsao)\s+(?:para|pra|de|em|no|na)\s+(?:casa|trabalho|mim|nos|voce|frio|calor|chuva|estudar|dormir|comer|pensar|resolver)$/.test(t)) {
    return {
      respostaDireta: "🌤️ Se você quer a previsão do tempo da sua região, me diga o nome da **cidade** (ex.: `clima em Curitiba` ou `tempo em São Paulo`).",
      origem: "🌤️ clareza de cidade"
    };
  }

  // Pedido curto de comida ("queria comer" / "to com fome")
  if (/^(?:eu\s+)?(?:queria|quero|preciso|tava com vontade de|to com vontade de)\s+comer(?:\s+algo|\s+alguma coisa)?$/.test(t)) {
    return { reescrever: "o que comer hoje" };
  }

  const est = GerenciadorDialogo.getEstado();

  // 1) Voltar para o assunto anterior na pilha
  if (/^(?:volta|voltar|retoma|retomar)\s+(?:no|pro|para\s+o|ao)?\s*assunto(?:\s+anterior)?$/.test(t) ||
      /^(?:e\s+)?aquilo\s+que\s+estavamos\s+falando$/.test(t)) {
    const ant = GerenciadorDialogo.voltarAssuntoAnterior();
    if (ant?.assunto) {
      return {
        respostaDireta: "🔄 Voltamos para **" + ant.assunto + "**" + (ant.entidade ? " (" + ant.entidade + ")" : "") + ". O que você quer ver ou continuar sobre isso?",
        origem: "🧠 retorno de assunto"
      };
    }
    return {
      respostaDireta: "Não há nenhum assunto anterior salvo na pilha desta conversa ainda. Sobre o que quer falar agora?",
      origem: "🧠 diálogo"
    };
  }

  // 2) Pedido curto de localização/mapa usando entidade/assunto do diálogo
  const pedeLocal = /^(?:mostra|mostre|cade|cadê|manda|envia|ver|qual\s+e|onde\s+fica)\s+(?:a\s+|o\s+)?(?:localizacao|endereco|mapa|rota|mais\s+proxim[oa]|mais\s+perto)(?:\s+dela|\s+dele|\s+disso|\s+aqui\s+perto)?$/.test(t) ||
    /^(?:localizacao|onde\s+fica\s+isso|aqui\s+perto|tem\s+algum[a]?\s+perto)$/.test(t);

  if (pedeLocal) {
    let lugar = est.entidade;
    if (!lugar && est.veiculo && /pneu|mecanica|borracharia|motor|carburador/.test(norm(est.assunto))) {
      lugar = /pneu/.test(norm(est.assunto)) ? "borracharia" : "mecanica";
    }
    if (lugar) {
      const cid = est.cidade ? " em " + est.cidade : "";
      return { reescrever: "onde fica " + lugar + cid };
    }
  }

  // 2.5) Se a BACH acabou de oferecer opções explícitas, resolva a escolha primeiro.
  // Assim, "no celular" seleciona o rótulo oferecido em vez de disparar uma resposta genérica.
  if (est.opcoesOferecidas?.length >= 2) {
    const optNome = encontrarOpcaoPorNome(t, est.opcoesOferecidas);
    if (optNome) {
      return { reescrever: optNome };
    }
    const ordMap = {
      "a primeira": 0, "o primeiro": 0, "primeira": 0, "primeiro": 0, "1": 0, "opcao 1": 0,
      "a segunda": 1, "o segundo": 1, "segunda": 1, "segundo": 1, "2": 1, "opcao 2": 1,
      "a terceira": 2, "o terceiro": 2, "terceira": 2, "terceiro": 2, "3": 2, "opcao 3": 2
    };
    if (Object.hasOwn(ordMap, t) && est.opcoesOferecidas[ordMap[t]]) {
      return { reescrever: normalizarValorOpcao(est.opcoesOferecidas[ordMap[t]]) };
    }
    if (/^(?:tanto faz|qualquer um|qualquer uma|escolhe voce|vc escolhe)$/.test(t)) {
      return { reescrever: est.opcoesOferecidas[0] };
    }
  }

  // 3) Sem opções explícitas pendentes, use respostas curtas especializadas.
  const respProg = resolverRespostaCurtaProgramacaoOuEstudo(t, est);
  if (respProg) return respProg;

  // 4) Seleção de item de lista numerada apenas para catálogos reais
  if (est.itensLista?.length >= 2 && /^(recomendacao|culinaria|github|youtube)$/.test(est.ultimaAcao)) {
    const mOrd = t.match(/^(?:o|a|fala\s+(?:sobre|do|da)|me\s+fala\s+(?:sobre|do|da)|detalhes\s+(?:do|da)|receita\s+(?:do|da)|escolho\s+(?:o|a)|quero\s+(?:o|a))?\s*(primeiro|primeira|segundo|segunda|terceiro|terceira|quarto|quarta|quinto|quinta|[1-8])$/);
    if (mOrd) {
      const mapa = {
        primeiro: 0, primeira: 0, "1": 0,
        segundo: 1, segunda: 1, "2": 1,
        terceiro: 2, terceira: 2, "3": 2,
        quarto: 3, quarta: 3, "4": 3,
        quinto: 4, quinta: 4, "5": 4,
        "6": 5, "7": 6, "8": 7
      };
      const idx = mapa[mOrd[1]];
      if (idx !== undefined && est.itensLista[idx]) {
        const item = est.itensLista[idx];
        if (est.ultimaAcao === "culinaria") return { reescrever: "receita de " + item };
        if (est.ultimaAcao === "github") return { reescrever: "abrir " + (idx + 1) };
        return { reescrever: "me explica detalhes sobre " + item };
      }
    }
  }

  // 5) Pergunta curta de preço/valor sobre o assunto ativo
  if (est.assunto && /^(?:e\s+)?(?:o|os)?\s*(?:precos?|valores?)$|^quanto\s+(?:custa|custam|ta|esta)$/.test(t)) {
    return { reescrever: "preço de " + est.assunto };
  }

  // 6) Perguntas curtas de continuação (sem prender "sim" após fallback/clima)
  if (est.assunto && t.split(" ").length <= 5 && !/\b(voce|vc|tu|bach)\b/.test(t)) {
    if (/^(?:pesquis\w*|procur\w*|busc\w*)(?:\s+(?:sobre|isso|mais))?$/.test(t)) {
      return { reescrever: "pesquise sobre " + est.assunto };
    }
    if (/^(?:raciocinio|pesquisa|analise|pros e contras|vantagens e desvantagens)$/.test(t)) {
      return { reescrever: t === "pros e contras" || t === "vantagens e desvantagens" ? "pros e contras de " + est.assunto : "aprofunde sobre " + est.assunto };
    }
    if (/^(?:por que|porque|como assim|nao entendi essa parte|explica isso|explica melhor|detalha isso|sem resumir)$/.test(t) &&
        /^(pesquisa|raciocinio)$/.test(est.ultimaAcao)) {
      return { reescrever: "aprofunde sobre " + est.assunto };
    }
    if (/^(?:e\s+depois|e\s+agora|proximo\s+passo|tem\s+mais|mais\s+detalhes|da\s+um\s+exemplo|me\s+da\s+um\s+exemplo)$/.test(t)) {
      if (est.ultimaAcao === "youtube") return { reescrever: "busca no youtube mais videos sobre " + est.assunto.replace(/^youtube\s+/i, "") };
      if (est.ultimaAcao === "github") return { reescrever: "procura no github " + est.assunto.replace(/^github\s+/i, "") };
      if (/^(pesquisa|raciocinio)$/.test(est.ultimaAcao)) return { reescrever: "aprofunde sobre " + est.assunto + " passo a passo" };
    }
  }

  return null;
}

export const ResolvedorContexto = { resolver };
