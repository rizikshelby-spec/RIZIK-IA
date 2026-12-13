/* BACH AI 7.9 — NLU NEURAL & AUTO-APRENDIZADO CONTÍNUO
 * Alinhado com rede_neural.js?v=78, brain.js?v=78, fatos.js?v=78 e saberes_pro.js?v=78.
 */

import { RedeNeural, INTENCOES } from "./rede_neural.js?v=84";
import { RizikBrain } from "./brain.js?v=84";
import { Fatos } from "./fatos.js?v=84";
import { SaberesPro } from "./saberes_pro.js?v=84";

const K_CLOUD = "bach_cloud_url_v1";
const DEFAULT_CLOUD_URL = "";

let ultimaFalha = null;
let ultimoEnvioNuvem = 0;

function hostPrivadoOuLocal(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h === "::1" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^(?:127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function urlNuvemSegura(url) {
  const s = String(url || "").trim().replace(/\/+$/, "");
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || u.username || u.password) return "";
    if (u.port && u.port !== "443") return "";

    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    // A configuração deve apontar para um domínio DNS público, não para uma máquina local,
    // rede privada, IP literal ou nome especial/reservado.
    if (!host || host.includes(":") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return "";
    if (hostPrivadoOuLocal(host)) return "";
    if (/(?:^|\.)(?:localhost|test|invalid|home\.arpa|onion)$/.test(host)) return "";
    return u.origin + u.pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

function redigirSegredos(texto) {
  let s = String(texto || "");
  s = s.replace(/(\/(?:adm|admsenha|ghconfig|chave)\b)[^\n]*/gi, "$1 [OCULTO]");
  s = s.replace(/@rizik2442/gi, "[ADM]");
  s = s.replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}\b/g, "[TOKEN_GH]");
  s = s.replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[TOKEN_GH]");
  s = s.replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,})\b/g, "[CHAVE_API]");
  s = s.replace(/\bBearer\s+[A-Za-z0-9._\-]{12,}/gi, "Bearer [OCULTO]");
  return s;
}

function ehEntradaSensivel(texto) {
  const s = String(texto || "").trim();
  return /^\/(?:adm|admsenha|ghconfig|chave)\b/i.test(s) ||
    /@rizik2442/i.test(s) ||
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(s) ||
    /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s) ||
    /(?:\+?55\s*)?(?:\(?\d{2}\)?[ .-]?)9?\d{4}[ .-]?\d{4}\b/.test(s) ||
    /\b(?:\d[ -]?){13,19}\b/.test(s) ||
    /\b(?:senha|password|passcode|api[_ -]?key|chave privada|secret|token)\s*(?::|=)\s*\S{4,}/i.test(s) ||
    /\b(?:senha|password|passcode|api[_ -]?key|chave privada|secret|token)\s+(?:é|e)\s+\S{4,}/i.test(s) ||
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/i.test(s);
}

function getCloudUrl() {
  try { return urlNuvemSegura(localStorage.getItem(K_CLOUD) || DEFAULT_CLOUD_URL); }
  catch { return urlNuvemSegura(DEFAULT_CLOUD_URL); }
}

function setCloudUrl(url) {
  try {
    if (!url) localStorage.removeItem(K_CLOUD);
    else {
      const segura = urlNuvemSegura(url);
      if (segura) localStorage.setItem(K_CLOUD, segura);
    }
  } catch {}
}

function enviarParaNuvem({ tipo = "evento", entrada = "", intencao = "", motivo = "" }) {
  const base = getCloudUrl();
  // Nunca envia eventos que contenham PII ou credenciais em qualquer campo.
  const tipoSeguro = String(tipo).slice(0, 40);
  const intencaoSegura = String(intencao).slice(0, 40);
  if (!base || [entrada, motivo, tipoSeguro, intencaoSegura].some(ehEntradaSensivel)) return false;
  const agora = Date.now();
  if (agora - ultimoEnvioNuvem < 2000) return false;
  ultimoEnvioNuvem = agora;

  try {
    fetch(base + "/evento", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo: tipoSeguro,
        entrada: redigirSegredos(entrada).slice(0, 300),
        intencao: intencaoSegura,
        motivo: redigirSegredos(motivo).slice(0, 140),
        at: agora
      })
    }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

const CURTAS_VALIDAS = new Set(
  ("oi ok ei ue ai hi eu tu vc pq oq qm hj td nd ox e uai opa sim nao nah bom mal sol lua ss obg obgd obgda vlw vlws blz blza mto qro").split(" ")
);
const CLUSTERS_INI = new Set([
  "bl","br","ch","cl","cr","dr","fl","fr","gl","gr","gu","kn","ph","pl","pr",
  "ps","qu","sh","sk","sl","sm","sn","sp","st","sw","th","tr","vr","wh"
]);

function tokenRuido(w, hasWeirdPunct = false) {
  if (!w) return true;
  if (hasWeirdPunct && w.length <= 2) return true;
  if (CURTAS_VALIDAS.has(w)) return false;
  if (/^\d+$/.test(w) || w.length <= 2) return true;
  if (!/[aeiou]/i.test(w)) return true;
  if (/\d/.test(w) && /[a-z]/i.test(w) && w.length <= 7) return true;
  if (/[bcdfghjklmnpqrstvwxyz]{3,}/i.test(w) && !/(str|scr|spr|ntr|ndr|mbr|mpr|ngr|nch)/i.test(w)) return true;
  if (/^[bcdfghjklmnpqrstvwxyz]{2}/i.test(w) && !CLUSTERS_INI.has(w.slice(0, 2))) return true;
  if (/[bcdfghjklmnpqrstvwxyz]{2}$/i.test(w) && !/(ns|rs|ls|st|nt|nd|rd|ld|rk|ck|ng|sh|th|ch|pt)$/i.test(w)) return true;
  if (/[bcdfghjklmnpqrstvwxyz]$/i.test(w) && !/[lmnrsxz]$/i.test(w) && w.length <= 6) return true;
  if (/[kyw]/i.test(w) && w.length <= 6 && !/^(ok|okay|web|wifi|show|rock|punk|funk|byte|link|bike|play|kpop|wiki)$/i.test(w)) return true;
  if (w.length <= 4 && (/^(?:iu|uo|oiu|aei)/i.test(w) || (w.length <= 3 && /[bcdfghjklmnpqrstvwxyz]u$/i.test(w)))) return true;
  if (hasWeirdPunct && w.length <= 4) return true;
  return false;
}

function ehRuidoOuTeclaSolta(raw) {
  const s = String(raw || "").trim();
  if (!s) return true;
  const limpo = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (!limpo || /^[\d\s]+$/.test(limpo)) return true;
  const hasWeirdPunct = /[;[\]~´`\\/=_+*<>{}|]|\.{2,}|^\.|^[.,]|,[a-z]|[a-z],[.,;]?$/i.test(s);
  const toks = limpo.split(" ").filter(Boolean);
  if (toks.length === 1) return tokenRuido(toks[0], hasWeirdPunct);
  if (toks.length <= 3 && toks.every(tk => tokenRuido(tk, hasWeirdPunct))) return true;
  return false;
}

function marcarFalha(texto) {
  const s = String(texto || "").trim();
  if (!s || s.length < 3 || ehRuidoOuTeclaSolta(s) || ehEntradaSensivel(s)) return;
  ultimaFalha = { texto: s, at: Date.now() };
  enviarParaNuvem({ tipo: "falha", entrada: s, motivo: "nao-entendeu" });
}

function registrarSucessoAposFalha(textoAtual, intencaoCerta) {
  if (!ultimaFalha) return false;
  if ((Date.now() - ultimaFalha.at) > 3 * 60 * 1000) { ultimaFalha = null; return false; }
  const falhaTxt = ultimaFalha.texto;
  ultimaFalha = null;

  if (!intencaoCerta || !INTENCOES.includes(intencaoCerta)) return false;
  if (ehEntradaSensivel(falhaTxt) || ehEntradaSensivel(textoAtual)) return false;
  if (ehRuidoOuTeclaSolta(falhaTxt)) return false;
  if (falhaTxt.toLowerCase() === String(textoAtual || "").trim().toLowerCase()) return false;

  // Uma reformulação sugere uma amostra, mas não prova que ela está corretamente rotulada.
  // Armazenamos para treinamento explícito; não alteramos pesos neurais nesta etapa.
  if (!RedeNeural.registrarAmostra(falhaTxt, intencaoCerta)) return false;
  enviarParaNuvem({
    tipo: "aprendido",
    entrada: falhaTxt,
    intencao: intencaoCerta,
    motivo: "reformulado para: " + String(textoAtual).slice(0, 80)
  });
  return true;
}

function normBasico(t) {
  return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function pareceDesabafoOuConversa(tn) {
  return /\b(estou|to|tou|fui|estava|tava|trabalh\w*|turno|mandado|mandaram|demitid\w*|odio|raiva|triste|mal|cansad\w*|queria que|era pra|falasse|dissesse|respondesse|dialogo|dialogos|conversar|testar|nao quero|vc|voce|bach|meu dia|hoje eu|ontem eu|aconteceu|comprei|briguei|amig[oa]|namorad[oa]|familia|escola|prova|dinheiro|eu|digo|disse|falei|respondi|resposta|pergunta|referente|sua|seu|e ai|ss|poderia|mandar|mando|vaga|vagas|lembra|inicio|comeco|certo|legal|gostei|erros|resolva|analisa|analiza|errado)\b/.test(tn);
}

function parecePedidoInformacional(raw, tn) {
  if (pareceDesabafoOuConversa(tn)) return false;
  return /^(?:quem\s+(?:foi|e|eh|era|sao)|o\s+que\s+(?:e|eh|sao|foi|significa)|quais\s+(?:sao|os|as)|qual\s+(?:e|a|o)|onde\s+(?:fica|esta)|quantos|quantas|pesquis\w*|procur\w*|busc\w*|me\s+fala\s+sobre|fala\s+sobre|explica)\b/.test(tn) ||
    /\b(historia de|significa|origem de|distancia|formula de|quantos episodios|membros d[oa])\b/.test(tn);
}

export function avaliarConfiancaPredicao(pred) {
  const calibrated = pred?.calibrated === true;
  const confidence = Number.isFinite(pred?.effectiveConfidence)
    ? pred.effectiveConfidence
    : pred?.confidence;
  const top1 = Number.isFinite(pred?.top3?.[0]?.prob) ? pred.top3[0].prob : confidence;
  const top2 = Number.isFinite(pred?.top3?.[1]?.prob) ? pred.top3[1].prob : NaN;
  const margin = Number.isFinite(pred?.margin) ? pred.margin : top1 - top2;
  const minConfidence = calibrated ? 0.78 : 0.85;
  const minMargin = calibrated ? 0.12 : 0.18;

  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1 || !Number.isFinite(margin) || margin < 0) {
    return { accepted: false, reason: "invalid", confidence: null, margin: null, minConfidence, minMargin };
  }
  if (confidence < minConfidence) {
    return { accepted: false, reason: "low-confidence", confidence, margin, minConfidence, minMargin };
  }
  if (margin < minMargin) {
    return { accepted: false, reason: "ambiguous", confidence, margin, minConfidence, minMargin };
  }
  return { accepted: true, reason: "accepted", confidence, margin, minConfidence, minMargin };
}

function decidir(texto, ctx = {}) {
  const raw = String(texto || "").trim();
  if (!raw || raw.startsWith("/") || ehRuidoOuTeclaSolta(raw) || ctx.alvo) return null;

  const tn = normBasico(raw);
  const palavras = tn.replace(/[^a-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  const pred = RedeNeural.predict(raw);
  const gate = avaliarConfiancaPredicao(pred);
  const conf = gate.confidence ?? pred.confidence;
  const intent = pred.intent;
  const serio = ctx.mood === "frustrado" || ctx.mood === "serio" || ctx.mood === "triste";

  const localPro = SaberesPro?.handle?.(raw);
  if (localPro) return { intent: "pesquisa", confidence: 0.95, texto: localPro };

  const localFato = Fatos?.responder?.(raw);
  if (localFato) return { intent: "pesquisa", confidence: 0.95, texto: localFato };

  // Classificação seletiva: além da confiança, a classe vencedora precisa se separar da segunda.
  // Sem calibração vinculada aos pesos atuais, os limiares são ainda mais conservadores.
  if (!gate.accepted) return null;

  switch (intent) {
    case "saudacao":
      if (palavras.length > 5 || /\?/.test(raw)) return null;
      return { intent, confidence: conf, calibrated: Boolean(pred.calibrated), rawConfidence: pred.rawConfidence, texto: serio ? "Olá. Como você está agora?" : "Oi! Tudo certo por aí?" };

    case "habilidades":
      if (!/\b(sabe|faz|entende|serve|func|consegue|pode|capacidad|criou|criada|limite|neural|pesquisa|pesquisas)\b/.test(tn)) return null;
      return {
        intent,
        confidence: conf,
        texto: "Converso mantendo contexto, busco no YouTube, GitHub e músicas livres, crio apps (`/app`), executo JS (`/executar`), reviso textos/códigos (`/revisar`), traduzo idiomas, analiso fotos/vídeos e pesquiso na web. Digite `/ajuda` para ver tudo."
      };

    case "pesquisa":
      if (palavras.length >= 2 && parecePedidoInformacional(raw, tn)) return { intent, confidence: conf, calibrated: Boolean(pred.calibrated), rawConfidence: pred.rawConfidence, pesquisar: raw };
      return null;

    case "criar_app":
      if (!/\b(app|aplicativo|painel|site|tela|jogo|calculadora|pomodoro|cobrinha)\b/.test(tn) ||
          !/\b(cria|crie|criar|monta|monte|gera|faz|faca|quero)\b/.test(tn)) return null;
      return { intent, confidence: conf, calibrated: Boolean(pred.calibrated), rawConfidence: pred.rawConfidence, criarApp: raw };

    case "termux_dev":
      if (!/\b(termux|terminal|bash|script|pkg|apt|chmod|python|javascript|js|git|css|html|codigo)\b/.test(tn)) return null;
      return { intent, confidence: conf, texto: "Para Termux/Bash use `/termux`, ou cole o código/erro aqui que eu analiso." };

    case "reclamacao":
      if (palavras.length > 14) return null;
      RizikBrain.setPendingError?.(raw, ctx.ultimoBot || "");
      return { intent, confidence: conf, texto: "Essa resposta não acertou o que você queria. Me diga em uma frase direta o que você esperava (ou use **↩ Responder** na mensagem)." };

    case "humor_jogo":
      if (/\bnao\b/.test(tn) || !/\b(piada|forca|velha|quiz|charada|jogar|adivinhe|rir|engracado)\b/.test(tn)) return null;
      return { intent, confidence: conf, texto: "Quer jogar **forca**, **velha**, **adivinhe** ou **quiz**? É só mandar o nome do jogo (ou `piada`)." };

    case "utilidades":
      if (!/\b(senha|cpf|dado|moeda|sorte|clima|previsao|tempo|imc|agua|juros|converter|golpe)\b/.test(tn) || palavras.length > 7) return null;
      return { intent, confidence: conf, texto: "Ferramentas rápidas: `/senha 16`, `/cpf`, `/dado 20`, `/moeda`, `/sortear A, B`, `/imc 70 1.75` ou `clima em Cidade`." };

    case "traducao_texto":
      if (!/\b(traduz|significa|sinonimo|antonimo|revisa|silaba|ortografia|ingles|espanhol|frances|japones)\b/.test(tn)) return null;
      return { intent, confidence: conf, texto: "Para traduzir ou revisar: use `como se diz X em inglês`, `/revisar seu texto`, `/silabas palavra` ou responda (↩) a uma mensagem dizendo `traduz`." };

    case "recomendacao":
      if (!/\b(filme|serie|anime|musica|rock|rap|sertanejo|mpb|terror|acao|drama|comedia)\b/.test(tn) ||
          !/\b(recomend|indic|suger|bom|boas|assistir|ouvir|melhores)\b/.test(tn)) return null;
      return { intent, confidence: conf, texto: "Posso recomendar **filmes**, **séries**, **animes** ou **músicas**. Qual estilo prefere?" };

    case "memoria_eu":
      if (!/\b(meu nome|quem eu sou|quem e eu|me conhece|lembra|sobre mim|de mim|moro|anos|gosto|conversamos|falamos|aprendeu|aprendido|ensinei)\b/.test(tn)) return null;
      return { intent, confidence: conf, texto: RizikBrain.think("o que voce lembra de mim")?.text || "Ainda estou montando sua memória — pode me contar seu nome ou do que você gosta." };

    case "conversa_geral":
      if (palavras.length <= 6 && /\b(valeu|obrigado|obgd|tchau|aham|uhum)\b/.test(tn)) {
        return { intent, confidence: conf, texto: serio ? "Certo. Pode continuar." : "Por nada — estou por aqui!" };
      }
      return null;

    default:
      return null;
  }
}

function comando(raw, isAdm) {
  const s = String(raw || "").trim();
  const m = s.match(/^\/nuvem(?:\s+([\s\S]+))?$/i);
  if (!m) return null;

  const arg = (m[1] || "").trim();
  if (!arg || /^status$/i.test(arg)) {
    const u = getCloudUrl();
    return "☁️ **NUVEM DE APRENDIZADO BACH AI (Cloudflare D1):**\n" +
      (u ? "• Status: 🟢 Conectada (`" + u + "`)\n" : "• Status: ⚪ Ainda não configurada neste aparelho.\n") +
      "\nPara ativar (no modo ADM): `/nuvem https://bach-nuvem.seunome.workers.dev`";
  }

  if (!isAdm) return "🔒 Apenas o administrador pode configurar a URL da nuvem.";
  if (/^(off|desligar)$/i.test(arg)) { setCloudUrl(""); return "🔌 Conexão com a nuvem desligada neste aparelho."; }
  if (/seu-worker\.workers\.dev/i.test(arg)) {
    return "⚠️ `https://seu-worker.workers.dev` é apenas a URL de exemplo! Crie seu Worker gratuito no Cloudflare Workers e envie a sua URL real (ex.: `/nuvem https://bach-nuvem.seunome.workers.dev`).";
  }

  const segura = urlNuvemSegura(arg);
  if (!segura) return "Envie uma URL **HTTPS** válida e pública (ex.: `/nuvem https://bach-nuvem.seunome.workers.dev`).";

  setCloudUrl(segura);
  return "✅ Nuvem conectada (`" + getCloudUrl() + "`)! Para funcionar no celular de todos os visitantes, cole essa mesma URL em `DEFAULT_CLOUD_URL` dentro de `nlu_neural.js`.";
}

export const NLUNeural = {
  decidir,
  marcarFalha,
  registrarSucessoAposFalha,
  enviarParaNuvem,
  comando,
  getCloudUrl,
  validarUrlNuvem: urlNuvemSegura,
  avaliarConfiancaPredicao
};
