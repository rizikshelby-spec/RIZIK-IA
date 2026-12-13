/* BACH AI 7.9 — NLU NEURAL & AUTO-APRENDIZADO CONTÍNUO
 * Alinhado com rede_neural.js?v=84, brain.js?v=84, fatos.js?v=84 e saberes_pro.js?v=84.
 */

import { RedeNeural, INTENCOES } from "./rede_neural.js?v=84";
import { RizikBrain } from "./brain.js?v=84";
import { Fatos } from "./fatos.js?v=84";
import { SaberesPro } from "./saberes_pro.js?v=84";

const K_CLOUD = "bach_cloud_url_v1";
const K_CLOUD_CONSENT = "bach_cloud_consent_v1";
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
    if (u.protocol !== "https:") return "";
    if (hostPrivadoOuLocal(u.hostname)) return "";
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
  if (!s) return false;
  return /^\/(?:adm|admsenha|ghconfig|chave)\b/i.test(s) ||
    /@rizik2442/i.test(s) ||
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(s) ||
    /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s) ||
    /(?:\+?55\s*)?\(?\d{2}\)?\s*(?:9\d{4}|\d{4})[- ]?\d{4}\b/.test(s) ||
    /\b(?:senha|password|passcode|token|api[_ -]?key|secret|authorization)\s*[:=]\s*\S+/i.test(s) ||
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}\b/i.test(s) ||
    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/i.test(s);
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

let consentimentoFalhouNestaSessao = false;

function getCloudConsent() {
  if (consentimentoFalhouNestaSessao) return false;
  try { return localStorage.getItem(K_CLOUD_CONSENT) === "1"; }
  catch { return false; }
}

function setCloudConsent(ativo) {
  try {
    if (ativo) localStorage.setItem(K_CLOUD_CONSENT, "1");
    else localStorage.removeItem(K_CLOUD_CONSENT);
    consentimentoFalhouNestaSessao = false;
    return true;
  } catch {
    consentimentoFalhouNestaSessao = true;
    return false;
  }
}

function enviarParaNuvem({ tipo = "evento", entrada = "", intencao = "", motivo = "" }) {
  const base = getCloudUrl();
  if (!base || !getCloudConsent() || ehEntradaSensivel(entrada) || ehEntradaSensivel(intencao) || ehEntradaSensivel(motivo)) return;
  const agora = Date.now();
  if (agora - ultimoEnvioNuvem < 2000) return;
  ultimoEnvioNuvem = agora;

  try {
    fetch(base + "/evento", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo: String(tipo).slice(0, 40),
        entrada: redigirSegredos(entrada).slice(0, 300),
        intencao: String(intencao).slice(0, 40),
        motivo: redigirSegredos(motivo).slice(0, 140),
        at: agora
      })
    }).catch(() => {});
  } catch {}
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

  RedeNeural.reinforce(falhaTxt, intencaoCerta);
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

function avaliarPredicao(predicao, limiar = 0.78) {
  const minimo = Number.isFinite(limiar) && limiar >= 0 && limiar <= 1 ? limiar : 0.78;
  if (!predicao || typeof predicao !== "object" || Array.isArray(predicao)) {
    return { aceita: false, motivo: "predicao_invalida", confidence: null, intent: null, limiar: minimo };
  }

  const intent = typeof predicao.intent === "string" ? predicao.intent : "";
  if (!INTENCOES.includes(intent)) {
    return { aceita: false, motivo: "intencao_desconhecida", confidence: null, intent, limiar: minimo };
  }

  const confidence = predicao.confidence;
  if (typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return { aceita: false, motivo: "confianca_invalida", confidence: null, intent, limiar: minimo };
  }

  if (confidence < minimo) {
    return { aceita: false, motivo: "abaixo_do_limiar", confidence, intent, limiar: minimo };
  }

  return { aceita: true, motivo: "aceita", confidence, intent, limiar: minimo };
}

function decidir(texto, ctx = {}) {
  const raw = String(texto || "").trim();
  if (!raw || raw.startsWith("/") || ehRuidoOuTeclaSolta(raw) || ctx.alvo) return null;

  const tn = normBasico(raw);
  const palavras = tn.replace(/[^a-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  const pred = RedeNeural.predict(raw);
  const serio = ctx.mood === "frustrado" || ctx.mood === "serio" || ctx.mood === "triste";

  const localPro = SaberesPro?.handle?.(raw);
  if (localPro) return { intent: "pesquisa", confidence: 0.95, texto: localPro };

  const localFato = Fatos?.responder?.(raw);
  if (localFato) return { intent: "pesquisa", confidence: 0.95, texto: localFato };

  const gate = avaliarPredicao(pred, 0.78);
  if (!gate.aceita) return null;
  const conf = gate.confidence;
  const intent = gate.intent;

  switch (intent) {
    case "saudacao":
      if (palavras.length > 5 || /\?/.test(raw)) return null;
      return { intent, confidence: conf, texto: serio ? "Olá. Como você está agora?" : "Oi! Tudo certo por aí?" };

    case "habilidades":
      if (!/\b(sabe|faz|entende|serve|func|consegue|pode|capacidad|criou|criada|limite|neural|pesquisa|pesquisas)\b/.test(tn)) return null;
      return {
        intent,
        confidence: conf,
        texto: "Converso mantendo contexto, busco no YouTube, GitHub e músicas livres, crio apps (`/app`), executo JS (`/executar`), reviso textos/códigos (`/revisar`), traduzo idiomas, analiso fotos/vídeos e pesquiso na web. Digite `/ajuda` para ver tudo."
      };

    case "pesquisa":
      if (palavras.length >= 2 && parecePedidoInformacional(raw, tn)) return { intent, confidence: conf, pesquisar: raw };
      return null;

    case "criar_app":
      if (!/\b(app|aplicativo|painel|site|tela|jogo|calculadora|pomodoro|cobrinha)\b/.test(tn) ||
          !/\b(cria|crie|criar|monta|monte|gera|faz|faca|quero)\b/.test(tn)) return null;
      return { intent, confidence: conf, criarApp: raw };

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
    const consent = getCloudConsent();
    return "APRENDIZADO REMOTO OPCIONAL DA BACH AI:\n" +
      (u ? "• Endpoint HTTPS: configurado (" + u + ")\n" : "• Endpoint: não configurado neste aparelho.\n") +
      "• Envio de exemplos: " + (consent ? "AUTORIZADO neste aparelho." : "PAUSADO; nenhum texto é enviado.") +
      "\n\nAo autorizar, a BACH envia somente mensagens curtas que falharam no roteamento e reformulações que ajudaram a classificá-las. E-mail, CPF, telefone e credenciais detectáveis são descartados. O consentimento pode ser revogado a qualquer momento." +
      "\n\nComandos: /nuvem consentir, /nuvem revogar e, no modo ADM, /nuvem https://seu-worker.workers.dev.";
  }

  if (/^(?:revogar|cancelar-consentimento|off|desligar)$/i.test(arg)) {
    const revogado = setCloudConsent(false);
    if (/^(?:off|desligar)$/i.test(arg)) {
      setCloudUrl("");
      return revogado
        ? "Nuvem desligada neste aparelho; endpoint removido e consentimento revogado."
        : "Nuvem desligada nesta sessão. O navegador bloqueou a gravação da revogação; confira as permissões de armazenamento antes de sair da página.";
    }
    return revogado
      ? "Consentimento revogado neste aparelho. Nenhuma mensagem futura será enviada; a URL configurada foi mantida."
      : "Envio bloqueado nesta sessão, mas o navegador não permitiu salvar a revogação. Confira as permissões de armazenamento antes de sair da página.";
  }

  if (/^(?:consentir|autorizar|on|ativar)$/i.test(arg)) {
    if (!getCloudUrl()) return "Configure primeiro um endpoint HTTPS no modo ADM. Nenhum dado será enviado até você autorizar.";
    if (!setCloudConsent(true)) return "Não consegui salvar seu consentimento neste aparelho. O envio permanece bloqueado; verifique as permissões de armazenamento do navegador e tente novamente.";
    return "Consentimento ativado somente neste aparelho. A BACH poderá enviar ao endpoint configurado mensagens curtas de falhas de roteamento e exemplos corrigidos, junto da intenção/motivo e horário. E-mails, CPFs, telefones e credenciais detectáveis são descartados. Use /nuvem revogar para interromper os envios.";
  }

  if (!isAdm) return "Apenas o administrador pode configurar a URL do endpoint. Consultar status e autorizar/revogar envio continuam disponíveis para o usuário deste aparelho.";
  if (/seu-worker\.workers\.dev/i.test(arg)) {
    return "A URL de exemplo não é válida para conectar. Crie seu Worker e envie a URL real.";
  }

  const segura = urlNuvemSegura(arg);
  if (!segura) return "Envie uma URL HTTPS válida e pública.";
  if (segura !== getCloudUrl()) setCloudConsent(false);
  setCloudUrl(segura);
  return "Endpoint BACH configurado (" + getCloudUrl() + "). Nenhuma mensagem será enviada automaticamente. Cada aparelho precisa autorizar separadamente com /nuvem consentir.";
}

export const NLUNeural = {
  decidir,
  avaliarPredicao,
  marcarFalha,
  registrarSucessoAposFalha,
  enviarParaNuvem,
  comando,
  getCloudUrl,
  getCloudConsent
};
