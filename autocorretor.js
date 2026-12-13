/* BACH AI 7.9 — AUTOCORRETOR NATURAL & REPROCESSAMENTO
 * Registros locais protegidos contra sobrescrita de JSON inválido e falhas de quota.
 * Dados de erro são reduzidos/redigidos antes de serem enviados à central ADM.
 *
 * - /auditar agora detecta todos os fallbacks (ConstrutorRespostas, Prog.desconhecido e NLUNeural).
 * - Não confunde perguntas sobre erros em código/texto do usuário com reclamação contra a IA.
 * - Sem segredos em texto claro no código.
 */

import { RizikBrain } from "./brain.js?v=78";

let errosAdmMod = null;
import("./erros_adm.js?v=78").then(m => { errosAdmMod = m?.ErrosADM || null; }).catch(() => {});

const K_CORR = "bach_autocorrecoes_v1";
const K_FAIL = "bach_failures_v1";

const giro = Object.create(null);
const girar = (k, arr) => { giro[k] = ((giro[k] ?? -1) + 1) % arr.length; return arr[giro[k]]; };

function redigirSegredos(texto) {
  let s = String(texto || "");
  s = s.replace(/(\/(?:adm|admsenha|gerarhash|ghconfig|chave)\b)[^\n]*/gi, "$1 [OCULTO]");
  s = s.replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}\b/g, "[TOKEN_GH]");
  s = s.replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[TOKEN_GH]");
  s = s.replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,})\b/g, "[CHAVE_API]");
  s = s.replace(/\bBearer\s+[A-Za-z0-9._\-]{12,}/gi, "Bearer [OCULTO]");
  return s;
}

function ehEntradaSensivel(texto) {
  const s = String(texto || "").trim();
  return /^\/?(?:adm|admsenha|gerarhash|ghconfig|chave)\b/i.test(s) ||
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/.test(s);
}

const norm = t => String(t || "").slice(0, 600).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\bqm\b/g, "quem")
  .replace(/\b(vc|vce|vv|oc|oce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\b/g, "porque")
  .replace(/\b(pra|oara|praa)\b/g, "para")
  .replace(/\b(msm)\b/g, "mesmo")
  .replace(/\b(hj)\b/g, "hoje")
  .replace(/\b(tip)\b/g, "tipo")
  .replace(/\b(mn)\b/g, "mano")
  .replace(/\b(tbm|tb|tmb)\b/g, "tambem")
  .replace(/\bcvs\b/g, "conversar")
  .replace(/\bpse\b/g, "pois e")
  .replace(/\bentt\b/g, "entao")
  .replace(/\b(ahamn|ahamm)\b/g, "aham")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const reduzirRepetidas = t => String(t || "").slice(0, 600).toLowerCase().replace(/([a-zà-ÿ])\1{2,}/g, "$1");

function distSimples(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function aplicarCorrecaoNaFraseAnterior(fraseAnt, correcao) {
  const corrNorm = norm(correcao);
  const palavrasCorr = corrNorm.split(" ").filter(Boolean);
  if (palavrasCorr.length !== 1) return correcao;
  const alvoCorr = palavrasCorr[0];
  const tokensOrig = String(fraseAnt || "").trim().split(/\s+/);
  if (tokensOrig.length <= 1) return correcao;

  let melhorIdx = -1, melhorDist = 99;
  for (let i = 0; i < tokensOrig.length; i++) {
    const tkNorm = norm(tokensOrig[i]);
    if (!tkNorm) continue;
    const d = distSimples(tkNorm, alvoCorr);
    const lim = Math.max(2, Math.floor(Math.max(tkNorm.length, alvoCorr.length) * 0.45));
    if (d > 0 && d <= lim && d < melhorDist) {
      melhorDist = d;
      melhorIdx = i;
    }
  }
  if (melhorIdx >= 0) {
    tokensOrig[melhorIdx] = correcao;
    return tokensOrig.join(" ");
  }
  return null;
}

const RE_RECLAMACAO = /^(?:erro|errou|errado|errada|falso|incorreto|viajou)$|^(?:outro erro|mais um erro|outro bug|deu erro|so erro)(?:\s+tambem)?$|\b(voce errou|errou de novo|errou dnv|continua errando|outro erro|mais um erro|e errou ainda|para de errar|esses erros|nesses erros|erros atrais|erros atras|tudo errado|tudo esta errado|tudo ta errado|ta erra(?:do)?\s+(?:voce)?\s*todo|erra(?:ndo)?\s+(?:tudo|todo|toda)|voce\s+(?:todo|tudo)\s+errad[oa]|(?:voce|tu)\s+piorou|piorou\s+(?:muito|agora|demais)|(?:tu|voce)\s+buga|bugando|perde(?:u)?\s+o\s+foco|nao foi isso|nao era isso|falei uma coisa e (?:voce|tu) (?:falou |respondeu )?outra|fugiu do assunto|saiu do assunto|mudou de assunto|nada a ver|nada aver|nada haver|nao entende|nao entendeu|nunca entende|nao capta|respondeu errado|respondeu outra coisa|falou errado|disse errado|ta errado|esta errado|nao mandei pesquisar|nao pedi pesquisa|nao pedi para pesquisar|nao era para pesquisar|nao mandei voce falar|nao mandei falar|nao pedi para voce falar|nao te mandei falar|nao pedi isso|nem disse isso|texto do nada|isso ta errado|fazendo pesquisa|fazer pesquisa agora|para de pesquisar|so pesquisa|o que (?:voce )?nao entendeu|senha bosta|chatao|pqp bach|o droga|voce e burro|voce e burra)\b/;

const RE_REACAO_RUIDO = /^(?:erro|errou|errado|errada|outro erro|outro erro tambem|exatamente|oush+|oxe+|oxente|ue+|uai+|eita+|vixi+|vish+|ave+|nossa+|caramba+|aff+|mds+|aiai+|ai+|pqp|crlh|vsf|kct|porra|merda|burr[oa](?:\s+ate\s+d\+?)?|idiota|inutil|meu deus+|o deus+|meu ovo|meu obo|aham|uhum|ok|okay|claro|dnv isso|de novo isso|se voce diz ne|so segue a cvs|viu entende nada|combinado oq|o que|oque|nao oush|ruim de voce|reacao ruim de voce|sentiu o que|nao quero|so foca em melhorar|pois e entao nao fala bosta|mas eu marquei a palavra|larga de ser burra|seja certo|tudo|piorou|nao mandei voce falar|ta respondendo|sim mas falei uma coisa e voce outra|resolva|analiza oq vc disse|analisa o que voce disse|ela nao sabe ter dialogos)$/;

const RE_FALLBACK_BOT = /Entendi que você está falando sobre|Não captei bem|Não entendi direito|Não entendi o sentido|Não captei como|Não peguei bem|Não peguei direito|Fiquei na dúvida|não ficou claro|Não ficou claro|Faltou contexto|Faltou um pouco de contexto|Pode me dar só mais um detalhe|Não captei toda a ideia ainda|Me diga mais detalhes do que você precisa|Não peguei o assunto completo|Não achei novos resultados confiáveis|Deu um erro inesperado|me diga um pouquinho mais do que você quer ver sobre essa parte|o que você quer saber ou ajustar exatamente a partir dela|Ainda estamos (?:decidindo )?entre|Seguindo no assunto de|Estamos em \*\*[^*]+\*\*|Sobre \*\*[^*]+\*\*: você quer que eu explique|Percebi várias teclas soltas|Essa resposta não acertou/i;

function ehReclamacao(texto) {
  const s = String(texto || "");
  if (!s || s.length > 300) return false;
  const t = norm(reduzirRepetidas(s));
  if (!t || t.split(" ").length > 16) return false;
  if (/\b(nesse|neste|no meu|nesse meu|desse|deste)\s+(codigo|script|texto|arquivo|site|html|css|js|python|frase)\b/.test(t) ||
      /\b(veja|revisa|revise|confere|corrige|corrija|qual|onde)\b.*\berro\b/.test(t)) {
    return false;
  }
  return RE_RECLAMACAO.test(t);
}

function ehRisada(t) {
  const s = String(t || "").slice(0, 120).replace(/\s+/g, "");
  return /(?:[ai]*k{3,}[ais]*|h[aei]+h[aei]+|r+s+r+s+|(?:k+s+){2,}|(?:s+k+){2,}|(?:a+k+){2,}|(?:h+a+){2,})/i.test(s);
}

function ehRuidoParaAlvo(txt) {
  const n = norm(reduzirRepetidas(txt));
  if (!n) return true;
  if (ehReclamacao(txt) || RE_REACAO_RUIDO.test(n) || ehRisada(n)) return true;
  if (/^(?:ah+|oh+|eh+|ih+|uh+|uai+|eita+|nossa+|vixi+|vish+|ave+|aiai+|meu deus+|o deus+|mds+|pqp|crlh)\b/.test(n) && n.split(" ").length <= 3) return true;
  return false;
}

function usuarioEstaIrritadoOuSerio(history = [], textoAtual = "") {
  const moodInfo = RizikBrain.getMood?.() || { mood: "neutro", score: 0 };
  const tomAtual = RizikBrain.detectTone?.(textoAtual) || "neutro";
  if (tomAtual === "frustrado" || tomAtual === "triste" || tomAtual === "serio") return true;
  if (moodInfo.mood === "frustrado" || moodInfo.mood === "serio" || moodInfo.score <= -0.8) return true;

  const ultimasUser = (Array.isArray(history) ? history : [])
    .filter(m => m && m.type === "user" && m.text).slice(-4).map(m => String(m.text));

  for (const u of ultimasUser) {
    const t = RizikBrain.detectTone?.(u);
    if (t === "frustrado" || t === "triste" || ehReclamacao(u)) return true;
  }
  return false;
}

function lerListaSegura(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    if (bruto == null || bruto === "") return [];
    const valor = JSON.parse(bruto);
    // Nunca substitui automaticamente um registro corrompido: preserva os dados.
    return Array.isArray(valor) ? valor : null;
  } catch {
    return null;
  }
}

function gravarListaSegura(chave, lista, limite) {
  try {
    if (!Array.isArray(lista)) return false;
    const conteudo = JSON.stringify(lista.slice(-limite));
    localStorage.setItem(chave, conteudo);
    return true;
  } catch (e) {
    // Falha de quota/permissão não deve apagar nem limpar dados existentes.
    console.warn("[BACH AutoCorretor] Não foi possível salvar", chave, e);
    return false;
  }
}

function registrarFalhaPublica({ tipo = "nao-entendeu", entrada = "", resposta = "", motivo = "" }) {
  if (ehEntradaSensivel(entrada)) return;
  const registro = {
    tipo: redigirSegredos(tipo).slice(0, 40),
    entrada: redigirSegredos(entrada).slice(0, 300),
    resposta: redigirSegredos(resposta).slice(0, 240),
    motivo: redigirSegredos(motivo).slice(0, 140)
  };
  if (errosAdmMod?.registrar) {
    try { errosAdmMod.registrar(registro); return; }
    catch (e) { console.warn("[BACH AutoCorretor] Central ADM indisponível; tentando registro local.", e); }
  }
  const K = "bach_adm_erros_v1";
  const arr = lerListaSegura(K);
  if (arr === null) {
    console.warn("[BACH AutoCorretor] Registro existente inválido; preservado sem sobrescrever.");
    return;
  }
  arr.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    at: Date.now(),
    ...registro
  });
  gravarListaSegura(K, arr, 250);
}

function tratarExclamacao(texto, history = []) {
  const raw = String(texto || "").trim();
  if (!raw || raw.length > 260) return null;

  const serioOuBravo = usuarioEstaIrritadoOuSerio(history, raw);

  if (/^[;:.,\-_^~><()'`´=]+$/.test(raw) && raw.length >= 2) {
    if (/[;:].*[-_]/.test(raw) || raw.includes(":(")) {
      return "Percebi a carinha triste. Fui eu que errei ou aconteceu algo? Se quiser me explicar, estou aqui.";
    }
    return "Estou por aqui. Pode mandar o que você precisa agora.";
  }

  if (ehReclamacao(raw)) return null;

  const limpo = norm(reduzirRepetidas(raw));
  if (!limpo) return null;

  const semGiria = limpo.replace(/\b(uai|mano|aff|nossa|eita|oxi|oxe|nada a ver)\b/g, "").trim();
  if (semGiria && ehRisada(semGiria) && limpo.split(" ").length <= 5) {
    return serioOuBravo
      ? "Entendi. Me diga como posso te ajudar agora."
      : girar("ris-ok", ["Haha, boa! Manda a próxima.", "Rindo junto 😄 Pode mandar a próxima."]);
  }

  if (/^(?:a+h+|o+h+|e+h+|i+h+|u+h+|h+u+m+|h+m+|uai+|eita+|nossa+|vixi+|vish+|socorro+|meu deus+|o deus+|deus+|caramba+|misericordia+|aff+s?|mds+|ave+|aiai+|ai+|oxi+|oxe+)(?:\s+(?:a+h+|o+h+|deus+|meu deus+|o deus+|nossa+|eita+|senhor+|socorro+|ave+|mds+))*$/.test(limpo)) {
    return serioOuBravo
      ? girar("exc-serio", [
          "Desculpa, saí fora do que você queria ali — me diga direto o que precisa que eu ajusto na hora!",
          "Percebi que não respondeu bem à sua expectativa. Qual pergunta ou assunto quer tentar agora?"
        ])
      : girar("exc-leve", [
          "O que foi? Se quiser perguntar algo ou mudar de assunto, é só falar.",
          "Uai, o que aconteceu? Pode mandar direto o que você queria."
        ]);
  }

  if (/\b(tem|possui|existe|voce tem)\b/.test(limpo) && /\b(consciencia|sentimentos|emocoes|alma)\b/.test(limpo) && limpo.split(" ").length <= 10) {
    return "Não tenho consciência humana, mas acompanho o contexto da conversa para responder de forma natural.";
  }

  if (/^(?:eu que pergunto|tipo o que|o que voce quer fazer|fazer o que agora)/.test(limpo) && limpo.split(" ").length <= 8) {
    return "Você escolhe: podemos conversar sobre seu dia, debater algum tema ou pesquisar algo se você quiser.";
  }
  if (/^(?:desde quando (?:voce )?entende|sabe o que exatamente|nah sabe o que)/.test(limpo)) {
    return "Trabalho bem com programação, Termux, apps (`/app`), ortografia (`/revisar`), avaliação de sites (`/site`), YouTube, GitHub, traduções, clima, contas e pesquisa na web.";
  }
  if (/^(?:acertei mesmo|acertei|ganhei)$/.test(limpo)) {
    return "Acertou sim! Quer jogar outro (`forca`, `quiz`, `velha`, `adivinhe` ou `piada`) ou mudar de assunto?";
  }

  return null;
}

function registrarCorrecao(pergunta, motivo, acao) {
  if (ehEntradaSensivel(pergunta)) return;
  const pergSegura = redigirSegredos(pergunta).slice(0, 120);
  const motSeguro = redigirSegredos(motivo).slice(0, 80);
  const acaoSegura = redigirSegredos(acao).slice(0, 80);
  const lista = lerListaSegura(K_CORR);
  if (lista !== null) {
    lista.push({ at: Date.now(), pergunta: pergSegura, motivo: motSeguro, acao: acaoSegura });
    gravarListaSegura(K_CORR, lista, 30);
  } else {
    console.warn("[BACH AutoCorretor] Histórico de correções inválido; preservado sem sobrescrever.");
  }
  registrarFalhaPublica({ tipo: "autocorrecao", entrada: pergSegura, motivo: motSeguro + " → " + acaoSegura });
}

function ehMensagemDeDesculpaBot(txt) {
  return /O que não saiu certo\?|Percebi que algo falhou|Desculpa por ter fugido|Me diga em uma frase direta|Me diga em poucas palavras|Realmente não acertei|Essa resposta saiu fora|Parece que algo não saiu|Você tem razão — saí do alvo|Desculpa, saí fora/i.test(String(txt || ""));
}

function encontrarAlvoMarcado(history, textoMarcado) {
  if (!textoMarcado || !Array.isArray(history)) return null;
  const trecho = String(textoMarcado).trim().slice(0, 90);
  if (!trecho) return null;
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m && m.type !== "user" && m.text && String(m.text).includes(trecho)) {
      for (let j = i - 1; j >= 0; j--) {
        const u = history[j];
        if (u && u.type === "user" && u.text) {
          if (ehRuidoParaAlvo(u.text)) continue;
          let respBotReal = String(m.text);
          if (ehMensagemDeDesculpaBot(respBotReal)) {
            for (let k = j + 1; k < history.length; k++) {
              if (history[k] && history[k].type !== "user" && history[k].text) { respBotReal = String(history[k].text); break; }
            }
          }
          return { pergunta: String(u.text), cit: u.cit || "", respostaBot: respBotReal };
        }
      }
      return { pergunta: "(mensagem marcada)", cit: "", respostaBot: String(m.text) };
    }
  }
  return { pergunta: "(mensagem marcada)", cit: "", respostaBot: String(textoMarcado) };
}

function encontrarPerguntaAnterior(history) {
  if (!Array.isArray(history) || !history.length) return null;
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (!m || m.type !== "user" || !m.text) continue;
    const txt = String(m.text).trim();
    if (!txt || txt.length > 260 || ehRuidoParaAlvo(txt)) continue;
    let respBot = "";
    for (let j = i + 1; j < history.length; j++) {
      if (history[j] && history[j].type !== "user" && history[j].text) { respBot = String(history[j].text); break; }
    }
    return { pergunta: txt, cit: m.cit || "", respostaBot: respBot };
  }
  return null;
}

function botPediuExplicacaoPosErro(history = []) {
  const ultBot = [...(Array.isArray(history) ? history : [])].reverse().find(m => m && m.type !== "user" && m.text)?.text || "";
  return /esperava dessa mensagem|esperava para|Me diga o que estava errado|Me diga em poucas palavras|o que você queria saber de fato/i.test(ultBot);
}

function ehPerguntaMuitoGenericaParaSalvar(perg) {
  const np = norm(perg);
  if (!np || np === "mensagem marcada") return true;
  if (/^(?:e |mas )?(?:isso|isto|aquilo|ele|ela|tudo|esta bem|como anda|oq eu poderia|o que eu poderia)\b/.test(np) && np.split(" ").length <= 6) return true;
  return false;
}

function processarSeguimentoDeCorrecao(texto, history = []) {
  const raw = String(texto || "").trim();
  if (!raw || ehEntradaSensivel(raw)) return null;

  const mAst = raw.match(/^(?:\*([^*]+)|([^*]+)\*)$/);
  if (mAst && raw.length <= 60) {
    const limpoAst = (mAst[1] || mAst[2] || "").trim();
    const ultUser = [...(Array.isArray(history) ? history : [])].reverse().find(m => m && m.type === "user" && m.text !== raw && !ehEntradaSensivel(m.text) && String(m.text).length <= 300);
    if (ultUser && limpoAst) {
      const a = norm(ultUser.text).split(" ");
      const b = norm(limpoAst).split(" ");
      if (a.length === 1 && b.length === 1 && a[0] !== b[0] && a[0].length >= 2 && b[0].length >= 2) {
        RizikBrain.learnSynonym?.(a[0], b[0]);
      }
      const novaQuery = aplicarCorrecaoNaFraseAnterior(ultUser.text, limpoAst);
      if (novaQuery && norm(novaQuery) !== norm(ultUser.text)) {
        return {
          tipo: "reprocessar",
          query: novaQuery,
          aviso: "🔄 Entendi a correção para **“" + novaQuery + "”** — respondendo agora:"
        };
      }
    }
    return { tipo: "direto", texto: "Entendi a correção (“" + limpoAst + "”). Pode continuar." };
  }

  const pend = RizikBrain.getPendingError?.();
  const aguardandoPosErro = Boolean(pend) || botPediuExplicacaoPosErro(history);
  if (!aguardandoPosErro) return null;

  const n = norm(raw);

  const ehExplicacaoContextual = /\b(referente|respondendo|sua resposta|sua pergunta|o que (?:voce) perguntou|o que (?:voce) falou|quando (?:eu )?digo|quando disse|eu disse isso|tava respondendo|estava respondendo|era resposta|foi resposta|eu respondi)\b/.test(n);
  if (ehExplicacaoContextual) {
    const pergOriginal = pend?.question || "";
    RizikBrain.clearPendingError?.();
    return { tipo: "direto", texto: "Entendi agora — você estava respondendo à minha fala anterior" + (pergOriginal ? " com **“" + pergOriginal + "”**" : "") + " e eu perdi o fio. Pode continuar daqui." };
  }

  const mFala = raw.match(/^(?:eu\s+)?(?:queria|esperava|gostaria)\s+(?:que\s+(?:vc|voce|você)\s+)?(?:falasse|dissesse|respondesse|fizesse|fosse)\s+([\s\S]+)$/i) ||
    raw.match(/^(?:era\s+(?:para|pra)\s+(?:vc|voce|você)\s+(?:falar|dizer|responder)|pode\s+responder)\s+([\s\S]+)$/i);

  if (mFala) {
    const esperado = mFala[1].trim().replace(/^["“']|["”']$/g, "");
    const pergOriginal = pend?.question || "";
    RizikBrain.clearPendingError?.();
    if (pergOriginal && !ehPerguntaMuitoGenericaParaSalvar(pergOriginal) && esperado.length >= 2) {
      RizikBrain.learn?.(pergOriginal, esperado);
      return { tipo: "direto", texto: "Anotado! Da próxima vez que mandarem **“" + pergOriginal + "”**, eu já respondo: **“" + esperado + "”**." };
    }
    return { tipo: "direto", texto: "Entendi — você esperava uma resposta direta tipo **“" + esperado + "”**." };
  }

  const mExp = n.match(/^(?:o que eu queria|eu queria|era para|era pra|eu quis dizer|quis dizer|eu estava falando de|eu falei sobre|eu falei de)\s+(?:que\s+(?:voce\s+)?)?(.+)$/);
  if (mExp) {
    const intencao = mExp[1].trim();
    if (/\b(dialogo bom|conversa boa|conversar)\b/.test(intencao)) return null;
    RizikBrain.clearPendingError?.();
    if (/^(?:pesquis|procur|busc)/.test(intencao)) {
      const temaLimpo = intencao.replace(/^(?:voce\s+)?(?:pesquis\w*|procur\w*|busc\w*)\s*(?:sobre)?\s*/, "").trim();
      const query = temaLimpo.length >= 3 ? temaLimpo : (pend?.question || "");
      if (query) return { tipo: "pesquisar", query, aviso: "Entendi! Vou pesquisar sobre **“" + query + "”**:" };
    }
    if (intencao.length >= 3 && !/^(?:isso|aquilo|nada)$/.test(intencao)) {
      if (pend?.question && !ehPerguntaMuitoGenericaParaSalvar(pend.question)) RizikBrain.learn?.(pend.question, intencao);
      return { tipo: "direto", texto: "Entendi! Guardei o que você esperava para não repetir esse erro." };
    }
  }
  return null;
}

function extrairTemaCitacaoOuUltimo(cit, ultimoTema) {
  const m = String(cit || "").match(/An[áa]lise (?:Equilibrada|Concreta)\s*[—:-]\s*([^\n*]+)/i);
  if (m) return m[1].replace(/\*\*/g, "").trim();
  return ultimoTema || "";
}

function analisarEPreparar(history, ctx = {}) {
  const alvoAnt = (ctx.alvo ? encontrarAlvoMarcado(history, ctx.alvo) : null) || encontrarPerguntaAnterior(history);
  if (!alvoAnt) {
    registrarCorrecao("(sem pergunta anterior)", "reclamacao-sem-alvo", "pediu-clareza");
    return { tipo: "direto", texto: "Você tem razão — saí fora do ponto ali. Me diga direto o que queria saber ou conversar agora." };
  }

  const orig = alvoAnt.pergunta;
  const t = norm(reduzirRepetidas(orig));
  const botErr = String(alvoAnt.respostaBot || "");
  RizikBrain.setPendingError?.(orig, botErr);

  if (/^(?:(?:certo|ok|blz|beleza|sim|entao|pode)\s+)?(?:pesquis\w*|procur\w*|busc\w*)(?:\s+(?:sobre\s+)?(?:isso|isto|ai|aqui))?$/.test(t)) {
    const temaReal = extrairTemaCitacaoOuUltimo(alvoAnt.cit, ctx.ultimoTema);
    if (temaReal) {
      registrarCorrecao(orig, "pesquisa-curta-nao-disparada", "reencaminhar-pesquisa");
      return { tipo: "pesquisar", query: temaReal, aviso: "Entendi! Pesquisando agora sobre **“" + temaReal + "”**:" };
    }
  }

  if (/\bresum/.test(t) && /\bcodig/.test(t) && ctx.ultimoArquivo?.texto) {
    registrarCorrecao(orig, "faltou-resumo-com-codigo", "entregou-resumo-e-codigo");
    const linhas = ctx.ultimoArquivo.texto.split(/\n+/).map(x => x.trim()).filter(Boolean);
    return { tipo: "direto", texto: "Desculpa! Faltou o resumo:\n\n📝 **Resumo de " + ctx.ultimoArquivo.nome + ":**\n" + linhas.slice(0, 5).map(l => "• " + l.slice(0, 110)).join("\n") };
  }

  if (/\b(clima|tempo|chuva|chover|chovendo|previsao|calor|frio)\b/.test(t) && !/\b(tempo de|linha do tempo|passatempo|o que e tempo)\b/.test(t)) {
    registrarCorrecao(orig, "clima-nao-detectado", "reencaminhar-clima");
    return { tipo: "clima", pergunta: orig, aviso: "Vi que antes você perguntou sobre o tempo (**“" + orig + "”**). Consultando agora:" };
  }

  if (/\b(traduz|traduza|traduzir|traducao|em portugues)\b/.test(t) && (alvoAnt.cit || ctx.ultimoArquivo?.texto)) {
    registrarCorrecao(orig, "traducao-alvo", "reencaminhar-traducao");
    return { tipo: "traducao", pergunta: orig, cit: alvoAnt.cit, aviso: "Entendi que você queria traduzir **“" + orig.slice(0, 60) + "”**:" };
  }

  if (/Sobre “|Aqui está o resumo sobre|Pesquisei “|Já pesquisei isso|Fontes:/i.test(botErr)) {
    const pediuPesquisa = /\b(pesquis|procur|busc|quem foi|quem e|o que e|me explica|me fala|me fale)\b/.test(t);
    if (pediuPesquisa) {
      registrarCorrecao(orig, "pesquisa-resultado-ruim", "pediu-especificacao");
      return { tipo: "direto", texto: "Entendi que o resultado sobre **“" + orig + "”** não ficou bom. O que exatamente estava faltando?" };
    }
    registrarCorrecao(orig, "pesquisa-indevida", "pediu-acao-direta");
    return { tipo: "direto", texto: "Desculpa por ter puxado pesquisa fora de hora para **“" + orig + "”**. O que você queria saber de fato?" };
  }

  if (RE_FALLBACK_BOT.test(botErr)) {
    if (/^(o que e|o que sao|quem foi|quem e|onde fica|como funciona|me explica)\b/.test(t) || /\bdistancia\b/.test(t)) {
      registrarCorrecao(orig, "nao-entendeu-pergunta", "pesquisar-pergunta");
      return { tipo: "pesquisar", query: orig, aviso: "Entendi — buscando a resposta para **“" + orig + "”**:" };
    }
    registrarCorrecao(orig, "nao-entendeu-conversa", "explicou-motivo");
    return { tipo: "direto", texto: "Fugiu do ponto em **“" + orig + "”** porque interpretei fora do contexto. Pode mandar direto o que queria ali." };
  }

  registrarCorrecao(orig, "desvio-geral", "confirmou-contexto");
  return { tipo: "direto", texto: "Você tem razão — essa resposta saiu fora do ponto. Me diga direto o que você queria saber ou conversar agora." };
}

function formatarChat(history) {
  if (!Array.isArray(history) || !history.length) return "Conversa vazia.";
  const linhas = ["=== CONVERSA BACH AI (" + new Date().toLocaleString("pt-BR") + ") ===", ""];
  for (const m of history) {
    if (!m || !m.text) continue;
    const quem = m.type === "user" ? "👤 Você" : "🧠 BACH";
    const cit = m.cit ? "\n   [Em resposta a: " + m.cit + "]" : "";
    linhas.push(quem + ":" + cit + "\n" + String(m.text).trim() + "\n");
  }
  return linhas.join("\n");
}

function auditarChat(history, isAdm = false) {
  const erros = [];
  const lista = Array.isArray(history) ? history : [];
  let ultimaBot = "";

  for (let i = 0; i < lista.length; i++) {
    const m = lista[i];
    if (!m || !m.text) continue;
    const txt = String(m.text);
    const num = "#" + (i + 1);
    const antUser = lista[i - 1]?.type === "user" ? String(lista[i - 1].text) : "";

    if (m.type !== "user") {
      if (RE_FALLBACK_BOT.test(txt)) {
        erros.push("• [" + num + "] Fallback ou erro de compreensão: “" + antUser.slice(0, 65) + "”");
      }
      if (ultimaBot && txt === ultimaBot && txt.length > 25 && !/Nova conversa|Alguns módulos não carregaram/i.test(txt)) {
        erros.push("• [" + num + "] Resposta repetida para: “" + antUser.slice(0, 50) + "”");
      }
      ultimaBot = txt;
    } else if (ehReclamacao(txt)) {
      const alvoU = lista[i - 2]?.type === "user" ? String(lista[i - 2].text) : "(anterior)";
      erros.push("• [" + num + "] Usuário reclamou (“" + txt.slice(0, 40) + "”) após: “" + alvoU.slice(0, 55) + "”");
    }
  }

  const failsLidos = lerListaSegura(K_FAIL);
  const corrsLidas = lerListaSegura(K_CORR);
  const admLidos = isAdm ? lerListaSegura("bach_adm_erros_v1") : [];
  const fails = Array.isArray(failsLidos) ? failsLidos : [];
  const corrs = Array.isArray(corrsLidas) ? corrsLidas : [];
  const admCount = Array.isArray(admLidos) ? admLidos.length : 0;

  const out = [
    "🩺 **AUDITORIA FIEL DE ERROS DA BACH AI**",
    "• Mensagens analisadas: " + lista.length,
    "• Erros detectados no chat: " + erros.length
  ];
  if (isAdm) out.push("• Registros históricos na Central ADM: " + admCount);
  out.push("• Auto-correções: " + corrs.length + " • Técnicos: " + fails.length, "");
  if (erros.length) out.push("❌ **Erros encontrados:**", ...erros.slice(-30), "");
  if (!erros.length && !fails.length && (!isAdm || !admCount)) out.push("✅ Nenhum fallback ou erro técnico foi identificado no trecho atual da conversa.");
  else if (!erros.length && !fails.length && isAdm && admCount) out.push("⚠️ Nenhum fallback foi identificado no trecho atual, mas a Central ADM mantém " + admCount + " registro(s) histórico(s) que precisam ser revisados. Esta auditoria não declara o sistema inteiro livre de falhas.");
  return out.join("\n");
}

export const AutoCorretor = {
  ehReclamacao,
  tratarExclamacao,
  processarSeguimentoDeCorrecao,
  usuarioEstaIrritadoOuSerio,
  registrarFalhaPublica,
  analisarEPreparar,
  formatarChat,
  auditarChat
};
