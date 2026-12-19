
/* BACH AI 7.9 — CÉREBRO AVANÇADO TURBINADO (Diálogo Contínuo, Raciocínio Cognitivo, Código, Mídias & GitHub)
 * - Integrado ao módulo #51 (raciocinio_ia.js) para análises profundas estilo ChatGPT + Claude.
 * - Multiplica receitas, fusos, comparações, escrita criativa e conhecimento prático sem remover nada da base.
 * - Senhas usam crypto.getRandomValues sem fallback inseguro.
 * - Dados externos e memória do exemplo passam por validação e limites.
 */

import { AutoGuard } from "./autoguard.js?v=78";
import { Praticas } from "./praticas.js?v=78";
import { FusaoEstilo } from "./fusao_estilo.js?v=78";
import { SabedoriaUniversal } from "./sabedoria_universal.js?v=78";
import { BuscadorMidiaGithub } from "./buscador_midia_github.js?v=78";
import { RaciocinioIA } from "./raciocinio_ia.js?v=78";
import { Fatos } from "./fatos.js?v=79";

const norm = t => String(t || "").slice(0, 1200).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\beo\b/g, "e o")
  .replace(/\beos\b/g, "e os")
  .replace(/\bqm\b/g, "quem")
  .replace(/\b(vc|vce|vv|oc|oce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\s+eu\s+faco\b/g, "o que eu faco")
  .replace(/\bpq|pk\b/g, "porque")
  .replace(/\b(oara|pra|praa)\b/g, "para")
  .replace(/\b(cmg)\b/g, "comigo")
  .replace(/\b(entt)\b/g, "entao")
  .replace(/\b(msc)\b/g, "musica")
  .replace(/\b(sla)\b/g, "sei la")
  .replace(/\b(rlx)\b/g, "relaxa")
  .replace(/\b(nmrl)\b/g, "na moral")
  .replace(/\b(jaja)\b/g, "ja ja")
  .replace(/\bhj\b/g, "hoje")
  .replace(/\bnd\b/g, "nada")
  .replace(/\bq\b/g, "que")
  .replace(/\b(tlvz)\b/g, "talvez")
  .replace(/\b(tbm|tb|tmb)\b/g, "tambem")
  .replace(/\b(msm)\b/g, "mesmo")
  .replace(/\b(cvs)\b/g, "conversar")
  .replace(/\b(dnv)\b/g, "de novo")
  .replace(/\b(cel|celukar|celula)\b/g, "celular")
  .replace(/\bcomorar\b/g, "comprar")
  .replace(/\bassuto\b/g, "assunto")
  .replace(/\bmelho\b/g, "melhor")
  .replace(/\batualisado\b/g, "atualizado")
  .replace(/\b(obgd|obg|obgda|obgdo)\b/g, "obrigado")
  .replace(/\b(entendii+|tendii+)\b/g, "entendi")
  .replace(/\bfletando\b/g, "flertando")
  .replace(/\bcaburador\b/g, "carburador")
  .replace(/\bpeneu\b/g, "pneu")
  .replace(/\beste[cç]ao\b/g, "extensao")
  .replace(/\b(levar|tomar|dar|sem)\s+chique\b/g, "$1 choque")
  .replace(/\bem cada\b/g, "em casa")
  .replace(/\bniva esperanca\b/g, "nova esperanca")
  .replace(/\b(da )?onda\b/g, "$1honda")
  .replace(/\bmdss+\b/g, "meu deus")
  .replace(/\bjkk+\b/g, "kkk")
  .replace(/\bss+\b/g, "sim")
  .replace(/\b(ben)\b/g, "bem")
  .replace(/\beai+\b/g, "e ai")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const giro = Object.create(null);
const girar = (k, arr) => { giro[k] = ((giro[k] ?? -1) + 1) % arr.length; return arr[giro[k]]; };

function semRepetir(k, arr, ctx = {}) {
  const ult = (Array.isArray(ctx.history) ? ctx.history : [])
    .filter(m => m && m.type !== "user" && m.text).slice(-14).map(m => String(m.text).trim());
  for (let i = 0; i < arr.length; i++) {
    const c = girar(k, arr);
    if (!ult.includes(c.trim())) return c;
  }
  return girar(k, arr);
}

function wrapCodeFence(code, lang = "txt") {
  const s = String(code || "");
  const runs = s.match(/`{3,}/g) || [];
  const f = "`".repeat(runs.reduce((m, r) => Math.max(m, r.length), 2) + 1);
  return f + (lang || "txt") + "\n" + s + "\n" + f;
}

function ehEntradaSensivel(texto) {
  const s = String(texto || "").trim();
  return (/^\/?(?:adm|admsenha|gerarhash|ghconfig|chave)\b/i).test(s) ||
    (/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/).test(s);
}

function senhaRapida(n = 14) {
  const tam = Math.min(64, Math.max(8, Number(n) || 14));
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-+=";
  // Não usa Math.random como fonte de entropia para senhas.
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
    return "⚠️ Este navegador não oferece geração criptograficamente segura. Atualize o navegador ou use um gerenciador de senhas confiável.";
  }
  let out = "";
  const limite = Math.floor(0x100000000 / chars.length) * chars.length;
  while (out.length < tam) {
    const lote = new Uint32Array(Math.max(16, tam - out.length));
    crypto.getRandomValues(lote);
    for (const valor of lote) {
      if (valor >= limite) continue;
      out += chars[valor % chars.length];
      if (out.length >= tam) break;
    }
  }
  return "🔐 **Senha forte gerada (" + tam + " caracteres):**\n\n`" + out + "`\n\nℹ️ Gerada localmente no seu aparelho. Não é armazenada pela BACH.";
}

async function fetchJson(url, ms = 9000) {
  const c = new AbortController(); const id = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); return r.ok ? await r.json() : null; }
  catch { return null; } finally { clearTimeout(id); }
}

/* ---------- Recuperação de Contexto Real & Avaliação ---------- */

const RE_RUIDO_HIST = /^(?:oi|ola|bom dia|boa tarde|boa noite|ue+|uai+|oxe+|oxente|ah+|oh+|eh+|mano|cara|vei|mas eu falei|eu ja falei|ja falei|mas ja escrevi|ja escrevi|me diga|me diz|diz ai|o que eu faco|e agora|vc que nao entende|voce que nao entende|vc nao entende|nao entende e|vc errando|voce errou|vc erra|errado|errada|outro erro|outro erro tambem|pesquisa errada|busca errada|pesquise|pesquisa|procure|procura|busque|busca|certo procure|ok pesquise|burr[oa]|idiota|copiar|sim|nao|nao quero|nada|sair|fechar|parar|mudar de assunto|mude de assunto|quero mudar de assunto|vamos mudar de assunto|nao mandei voce falar|to falando com voce|nem se vc procurar mais|eu to te respondendo.*|o deus+|mds|pqp|crlh|tabom|ok|certo|legal|erros|entendi|sei sei|so resumiu|ta respondendo|sim mas falei uma coisa e voce outra|nao foi isso.*|resolva|resolve|responda|responde|responde direito|responde isso|tenta de novo|refaz|analiza.*|analisa.*|ela nao sabe ter dialogos|isso e bom|e bom|e o preco|e os preco|e os valores|quanto custa|quanto custam|onde comprar|me mostre os precos|oq voce nao pegou|de forma direta ok|respondeu certo|voce falou o certo ou esta errado|raiada|liga leve|mostra a localizacao|sua mae|quero testar|vc fez a pesquisa nele|k+a*s*k*.*|h+a+h+a+.*|r+s+r+s+.*|dormir kkk)$/;

function ehTemaInvalido(s) {
  const str = String(s || "").trim();
  if (!str || str.length > 75 || /,/.test(str)) return true;
  const n = norm(str);
  return !n || RE_RUIDO_HIST.test(n) || (/<[a-z]|const\s+|function\s+|import\s+/i).test(str);
}

function recuperarUltimoAssuntoReal(history, atualRaw = "") {
  const h = Array.isArray(history) ? history : [];
  const atualNorm = norm(atualRaw);
  let pulouAtual = false;

  for (let i = h.length - 1; i >= 0; i--) {
    const m = h[i];
    if (!m || m.type !== "user" || !m.text) continue;
    const raw = String(m.text).trim();
    const n = norm(raw);
    if (!pulouAtual && i >= h.length - 2 && atualNorm && n === atualNorm) {
      pulouAtual = true;
      continue;
    }
    if (raw.length > 260 || /<[a-z]|const\s+|function\s+|import\s+|👤 Você:/i.test(raw) || /,.*etc/i.test(raw)) continue;
    if (!n || n.length <= 2 || RE_RUIDO_HIST.test(n) || ehEntradaSensivel(raw)) continue;
    let respBot = "";
    for (let j = i + 1; j < h.length; j++) {
      if (h[j] && h[j].type !== "user" && h[j].text) { respBot = String(h[j].text); break; }
    }
    return { pergunta: raw, normPerg: n, respostaBot: respBot, idx: i };
  }
  return null;
}

function encontrarContextoDaCitacao(history, alvo) {
  const h = Array.isArray(history) ? history : [];
  const alvoStr = String(alvo || "").trim();
  const alvoNorm = norm(alvoStr).slice(0, 120);
  if (!alvoStr || !h.length) return null;

  let idx = -1;
  for (let i = h.length - 1; i >= 0; i--) {
    const txt = String(h[i]?.text || "");
    if (!txt) continue;
    if (txt === alvoStr || txt.includes(alvoStr.slice(0, 90)) || (alvoNorm.length >= 12 && norm(txt).includes(alvoNorm.slice(0, 70)))) {
      idx = i;
      break;
    }
  }

  let perguntaQueGerou = "";
  let respostaLigada = "";
  let citouCodigoOuArquivo = (/Li o arquivo|Funções que encontrei|AUDITORIA DE CÓDIGO|Guardei em:\s*(?:Códigos|Textos)\//i).test(alvoStr);

  if (idx >= 0) {
    const marcada = h[idx];
    if (marcada.type !== "user") {
      for (let j = idx - 1; j >= 0; j--) {
        if (h[j]?.type === "user" && h[j]?.text && !ehEntradaSensivel(h[j].text)) {
          const bruto = String(h[j].text).trim();
          if (bruto.length > 260 || /<[a-z]|const\s+|function\s+|import\s+/i.test(bruto)) {
            citouCodigoOuArquivo = true;
            break;
          }
          const nj = norm(bruto);
          if (!RE_RUIDO_HIST.test(nj)) { perguntaQueGerou = bruto; break; }
        }
      }
    } else {
      for (let j = idx + 1; j < h.length; j++) {
        if (h[j]?.type !== "user" && h[j]?.text) { respostaLigada = String(h[j].text).trim(); break; }
      }
    }
  }

  const linhaTempo = [];
  for (let i = 0; i < h.length; i++) {
    const m = h[i];
    if (!m || m.type !== "user" || !m.text || ehEntradaSensivel(m.text)) continue;
    const raw = String(m.text).trim();
    if (raw.length > 260) continue;
    const nm = norm(raw);
    if (!nm || nm.length < 4 || RE_RUIDO_HIST.test(nm) || (/^\/[a-z]+/i).test(raw)) continue;
    if (!linhaTempo.includes(raw) && linhaTempo.length < 10) linhaTempo.push(raw.slice(0, 75));
  }

  return { idx, perguntaQueGerou, respostaLigada, linhaTempo, citouCodigoOuArquivo };
}

function extrairTemaDeResposta(texto) {
  const s = String(texto || "");
  if (/^===\s*(?:CONVERSA|CENTRAL)/i.test(s.trim()) || /👤 Você:[\s\S]*🧠 BACH:/i.test(s)) return "";
  const m1 = s.match(/An[áa]lise (?:Equilibrada|Concreta|de Decis[aã]o)\s*[—:-]\s*([^\n*]+)/i);
  if (m1) return m1[1].replace(/\*\*/g, "").trim();
  const m2 = s.match(/detalhes espec[íi]ficos de\s*\*\*([^*]+)\*\*/i);
  if (m2) return m2[1].trim();
  const m3 = s.match(/PLANO COMPLETO DE VIAGEM\s*[—:-]\s*([^\n(]+)/i);
  if (m3) return "viagem " + m3[1].trim();
  const m4 = s.match(/Animes (?:recomendados|encontrados)\s*(?:[—:-]|\()\s*([^\n*)]+)/i);
  if (m4) return "animes " + m4[1].replace(/\*\*/g, "").trim();
  const m5 = s.match(/Filmes (?:recomendados de|muito bem avaliados)\s*([^\n*:]*)/i);
  if (m5) return m5[1] ? "filmes de " + m5[1].replace(/\*\*/g, "").trim() : "filmes para assistir";
  const m6 = s.match(/COMO FAZER\s+([A-ZÀ-Ÿ0-9\s]+?)(?:\s*\(|—|\n|$)/i);
  if (m6) return m6[1].trim().toLowerCase();
  if (/borracharia/i.test(s)) return "borracharia";
  if (/geladeira/i.test(s)) return "geladeira";
  if (/Comidas|Receitas|Culinária/i.test(s)) return "receitas de comidas";
  return "";
}

function extrairItensDeTexto(texto) {
  return [...String(texto || "").matchAll(/^(?:•|\d+[.)])\s+\*{0,2}([^:\n*—–-]+(?:\([^)\n]+\))?)/gm)]
    .map(m => m[1].trim())
    .filter(x => x.length >= 2 && x.length <= 60)
    .slice(0, 10);
}

function recuperarUltimasMensagensUser(history, max = 5, atualRaw = "") {
  const h = Array.isArray(history) ? history : [];
  const atualNorm = norm(atualRaw);
  const out = [];
  let pulouAtual = false;

  for (let i = h.length - 1; i >= 0 && out.length < max; i--) {
    const m = h[i];
    if (!m || m.type !== "user" || !m.text || ehEntradaSensivel(m.text)) continue;
    const raw = String(m.text).trim();
    const n = norm(raw);
    if (!pulouAtual && i >= h.length - 2 && atualNorm && n === atualNorm) {
      pulouAtual = true;
      continue;
    }
    if (raw.length > 260) continue;
    if (!n || n.length <= 2 || RE_RUIDO_HIST.test(n)) continue;
    out.push(raw);
  }
  return out;
}

function extrairPrevisaoDoHistorico(history) {
  const h = Array.isArray(history) ? history : [];
  for (let i = h.length - 1; i >= 0; i--) {
    const m = h[i];
    if (m && m.type !== "user" && m.text && /CLIMA:|PREVISÃO \(7 DIAS\)/i.test(m.text)) {
      return String(m.text);
    }
  }
  return "";
}

function fotoRecenteNoChat(ctx) {
  if (ctx.ultimaMidiaInfo?.tipo === "imagem") return true;
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  return h.slice(-6).some(m => m && m.type !== "user" && (/🖼️ Imagem \d+×\d+|Guardei em: Imagens\//i).test(String(m.text || "")));
}

function arquivoFoiEnviadoRecentemente(ctx) {
  if (!ctx.ultimoArquivo?.texto) return false;
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  return h.slice(-6).some(m => m && m.type !== "user" && (/Li o arquivo|AUDITORIA DE CÓDIGO|Guardei em:\s*(?:Códigos|Textos)\//i).test(String(m.text || "")));
}

function avaliarArquivoRecente(ctx) {
  const arq = ctx.ultimoArquivo;
  if (!arq?.texto) return null;
  const txt = String(arq.texto);
  const linhas = txt.split("\n").length;
  const ehCod = /(\bconst\b|\bfunction\b|=>|<\/?[a-z]+>|\bimport\b|\bexport\b)/i.test(txt.slice(0, 8000));
  const funcs = [...txt.matchAll(/(?:function\s+|(?:const|let)\s+)([A-Za-z_$][\w$]*)\s*(?:=\s*(?:async\s*)?\([^)]*\)\s*=>|\()/g)].length;
  const audit = String(ctx.ultimoArquivoAudit || "");
  const semErros = !audit || /Nenhum erro estrutural/i.test(audit);

  if (ehCod) {
    const pontos = [];
    if (/\bexport\b/.test(txt)) pontos.push("estrutura modular (`export`/`import`) bem organizada");
    if (/try\s*\{/.test(txt)) pontos.push("tratamento de erro com `try/catch`");
    if (/AbortController|setTimeout/.test(txt)) pontos.push("controle de tempo limite em requisições");
    if (funcs > 5) pontos.push("funções separadas por responsabilidade (~" + funcs + " blocos)");

    return {
      texto:
        "💻 **Avaliação do código `" + (arq.nome || "arquivo") + "` (" + linhas + " linhas):**\n\n" +
        "**✅ Pontos positivos:**\n" +
        (pontos.length ? "• " + pontos.join("\n• ") : "• Código estruturado e legível.") + "\n\n" +
        "**🔍 O que observar:**\n" +
        (semErros
          ? "• Não há erros de sintaxe ou chaves/parênteses desbalanceados.\n• Por ter **" + linhas + " linhas**, vale manter funções longas divididas por responsabilidade para facilitar manutenção."
          : audit.replace(/^💻 \*\*AUDITORIA DE CÓDIGO[^:]*:\*\*\s*/i, "")) + "\n\n" +
        "No geral está **muito bom**! Quer que eu explique alguma função específica ou sugira melhorias nele?",
      origem: "💻 avaliação de código",
      ultimoTema: "código " + (arq.nome || "arquivo")
    };
  }

  return {
    texto: "📄 O texto **" + (arq.nome || "arquivo") + "** (" + linhas + " linhas) está salvo e legível aqui. Quer que eu faça um **resumo**, **revise o português** (`/revisar`) ou responda alguma pergunta sobre ele?",
    origem: "📄 avaliação de texto",
    ultimoTema: "texto " + (arq.nome || "arquivo")
  };
}

function avaliarRespostaCitada(alvo, origemLimpa, temaCit) {
  const txt = String(alvo || "");
  if (!txt) return null;
  if (/Não captei|Não peguei|Faltou um pouco|Não achei novos resultados|Fugiu do ponto|Ainda estamos (?:decidindo )?entre|Seguindo no assunto de/i.test(txt)) {
    return {
      texto: "Não — nessa resposta aí eu acabei falhando e caindo em mensagem genérica em vez de responder direto ao que você precisava. Me diz qual era a dúvida certa que eu respondo agora!",
      origem: "🔄 auto-avaliação",
      ultimoTema: ""
    };
  }
  const assunto = origemLimpa || temaCit || "essa resposta";
  return {
    texto:
      "✅ Sim! Olhando o que respondi sobre **" + assunto + "**, os pontos principais estão corretos e coerentes com o contexto.\n\n" +
      "Você discordou de alguma parte específica ou quer que eu aprofunde mais algum detalhe dela?",
    origem: "🔍 avaliação da resposta",
    ultimoTema: ehTemaInvalido(assunto) ? "" : assunto
  };
}

function analisarUltimaRespostaBot(ctx) {
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  let idxBot = -1;
  for (let i = h.length - 1; i >= 0; i--) {
    const m = h[i];
    if (m && m.type !== "user" && m.text) { idxBot = i; break; }
  }
  if (idxBot < 0) return null;

  const botTxt = String(h[idxBot].text);
  let userAnt = "";
  for (let j = idxBot - 1; j >= 0; j--) {
    if (h[j]?.type === "user" && h[j]?.text && !ehEntradaSensivel(h[j].text)) {
      userAnt = String(h[j].text).trim();
      break;
    }
  }

  if (/\*Fontes: Wikipédia\*|pode se referir a vários temas/i.test(botTxt)) {
    return {
      texto:
        "🔍 **Analisando minha resposta anterior" + (userAnt ? " para “" + userAnt.slice(0, 70) + "”" : "") + ":**\n\n" +
        "Eu cometi um erro ali: em vez de responder diretamente ao sentido da sua pergunta, peguei palavras soltas e puxei um **artigo da Wikipédia** fora de contexto.\n\n" +
        "Pode mandar `resolva` ou repetir a dúvida que eu respondo certinho!",
      origem: "🔄 auto-análise",
      ultimoTema: ""
    };
  }

  if (/Não captei|Não peguei|Faltou um pouco de contexto|Realmente não acertei|Fugiu do ponto|Ainda estamos (?:decidindo )?entre|Seguindo no assunto de/i.test(botTxt)) {
    return {
      texto:
        "🔍 **Analisando minha última resposta:**\n\n" +
        "Eu caí numa resposta automática de fallback porque perdi o contexto" + (userAnt ? " depois de **“" + userAnt.slice(0, 70) + "”**" : "") + ".\n\n" +
        "Me diga direto o que você quer ver agora que eu respondo sem enrolação.",
      origem: "🔄 auto-análise",
      ultimoTema: ""
    };
  }

  return {
    texto:
      "🔍 **Analisando minha resposta anterior" + (userAnt ? " (sobre “" + userAnt.slice(0, 65) + "”)" : "") + ":**\n\n" +
      "> “" + botTxt.replace(/\s+/g, " ").slice(0, 220) + (botTxt.length > 220 ? "..." : "") + "”\n\n" +
      "Qual parte dessa resposta ficou errada, incompleta ou fora do que você esperava?",
    origem: "🔄 auto-análise"
  };
}

function criarSiteIAChatStarter() {
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Minha IA Web</title>
<style>
*{box-sizing:border-box;font-family:Arial,sans-serif}
body{margin:0;height:100vh;display:flex;flex-direction:column;background:#12131a;color:#f4f4f5}
header{padding:12px 16px;background:#1c1d28;border-bottom:1px solid rgba(255,255,255,.1);font-weight:bold}
#chat{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:8px}
.msg{max-width:82%;padding:10px 14px;border-radius:16px;line-height:1.5;white-space:pre-wrap}
.u{align-self:flex-end;background:#6d5dfc}
.b{align-self:flex-start;background:#232533;border:1px solid rgba(255,255,255,.08)}
form{display:flex;gap:8px;padding:10px;background:#1c1d28;border-top:1px solid rgba(255,255,255,.1)}
input{flex:1;padding:10px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.15);background:#0f1017;color:#fff;font-size:15px}
button{padding:10px 16px;border:0;border-radius:20px;background:#8b7cf6;color:#fff;font-weight:bold;cursor:pointer}
</style>
</head>
<body>
<header>🤖 Minha IA Própria</header>
<main id="chat"></main>
<form id="f"><input id="i" placeholder="Pergunte ou ensine: ensine: oi => olá!" autocomplete="off"><button>Enviar</button></form>
<script>
const K = "minha_ia_mem_v1";
let aprendidas = [];
try {
  const salvo = JSON.parse(localStorage.getItem(K) || "[]");
  if (Array.isArray(salvo)) aprendidas = salvo.filter(x =>
    x && typeof x.q === "string" && x.q.trim() &&
    typeof x.a === "string" && x.a.trim()
  ).slice(-200);
} catch {
  // Não apaga o conteúdo inválido automaticamente.
  console.warn("Memória local inválida; conteúdo preservado.");
}
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").trim();
function responder(txt) {
  const m = txt.match(/^ensine:\\s*(.+?)\\s*=>\\s*(.+)$/i);
  if (m) {
    const pergunta = norm(m[1]);
    const resposta = m[2].trim().slice(0, 2000);
    if (!pergunta || !resposta) return "Não consegui salvar: pergunta e resposta precisam ter conteúdo.";
    const anterior = aprendidas.filter(x => x.q !== pergunta);
    const nova = [...anterior, { q: pergunta.slice(0, 180), a: resposta }].slice(-200);
    try {
      localStorage.setItem(K, JSON.stringify(nova));
      aprendidas = nova;
    } catch {
      return "Não consegui salvar na memória local (talvez falte espaço ou permissão). Não apaguei seus registros.";
    }
    return "Aprendi! Pode perguntar '" + m[1].trim() + "' agora.";
  }
  const n = norm(txt);
  const achou = aprendidas.find(x => x.q && (n === x.q || n.includes(x.q)));
  if (achou) return achou.a;
  if (/^(oi|ola|bom dia|boa tarde|boa noite)/.test(n)) return "Olá! Já estou funcionando. Me ensine algo com: ensine: pergunta => resposta";
  if (/horas?/.test(n)) return "Agora são " + new Date().toLocaleTimeString("pt-BR");
  return "Ainda estou aprendendo! Me ensine usando: ensine: " + txt + " => sua resposta";
}
function add(txt, cls) {
  const d = document.createElement("div"); d.className = "msg " + cls; d.textContent = txt;
  chat.appendChild(d); chat.scrollTop = chat.scrollHeight;
}
add("Olá! Sou sua IA inicial rodando no navegador. Me ensine algo com: ensine: oi => olá!", "b");
f.onsubmit = e => {
  e.preventDefault();
  const v = i.value.trim(); if (!v) return;
  i.value = ""; add(v, "u");
  setTimeout(() => add(responder(v), "b"), 180);
};
<\/script>
</body>
</html>`;
  return {
    texto:
      "🤖 **Código inicial completo de um site com IA própria (`minha-ia.html`):**\n\n" +
      wrapCodeFence(html, "html") +
      "\n\n▶️ Esse arquivo já tem tela de chat, memória local (`localStorage`) e comando `ensine: pergunta => resposta`. Diga **`quero testar`** ou **`/preview`** para testar ao vivo aqui!",
    origem: "🤖 criador de IA web",
    ultimoTema: "criar IA em site",
    previewHtml: html,
    previewTitle: "▶️ Preview ao vivo: minha-ia.html"
  };
}

/* ---------- Datas, Hora Mundial, Receitas & Escrita ---------- */

const DIAS_SEM = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
function responderDataRapida(t) {
  const agora = new Date();
  if (/^(?:que\s+dia\s+(?:e|eh)(?:\s+hoje)?|hoje\s+(?:e|eh)\s+(?:que|qual)\s+dia|qual\s+(?:a\s+)?data(?:\s+de\s+hoje)?)$/.test(t)) {
    return "📅 Hoje é **" + DIAS_SEM[agora.getDay()] + "**, **" + agora.toLocaleDateString("pt-BR") + "**.";
  }
  if (/^(?:amanha\s+(?:e|eh|sera)\s+(?:que|qual)\s+dia|que\s+dia\s+(?:e|eh|sera)\s+amanha)$/.test(t)) {
    const am = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
    return "📅 Amanhã será **" + DIAS_SEM[am.getDay()] + "**, **" + am.toLocaleDateString("pt-BR") + "**.";
  }
  if (/^(?:ontem\s+(?:foi|era)\s+(?:que|qual)\s+dia|que\s+dia\s+foi\s+ontem)$/.test(t)) {
    const on = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
    return "📅 Ontem foi **" + DIAS_SEM[on.getDay()] + "**, **" + on.toLocaleDateString("pt-BR") + "**.";
  }
  if (/^(?:em\s+que\s+ano\s+(?:nos\s+)?estamos|qual\s+(?:e\s+)?o\s+ano(?:\s+atual)?|que\s+ano\s+(?:e|eh)(?:\s+hoje)?)$/.test(t)) {
    return "📅 Estamos em **" + agora.getFullYear() + "** (hoje é " + agora.toLocaleDateString("pt-BR") + ").";
  }
  return null;
}

const FUSOS = {
  "brasil": ["Brasil (Brasília)", "America/Sao_Paulo"], "brasilia": ["Brasília", "America/Sao_Paulo"],
  "sao paulo": ["São Paulo", "America/Sao_Paulo"], "rio de janeiro": ["Rio de Janeiro", "America/Sao_Paulo"],
  "curitiba": ["Curitiba", "America/Sao_Paulo"], "belo horizonte": ["Belo Horizonte", "America/Sao_Paulo"],
  "salvador": ["Salvador", "America/Bahia"], "recife": ["Recife", "America/Recife"],
  "manaus": ["Manaus", "America/Manaus"], "cuiaba": ["Cuiabá", "America/Cuiaba"],
  "portugal": ["Portugal (Lisboa)", "Europe/Lisbon"], "lisboa": ["Lisboa", "Europe/Lisbon"],
  "londres": ["Londres", "Europe/London"], "inglaterra": ["Inglaterra (Londres)", "Europe/London"],
  "paris": ["Paris", "Europe/Paris"], "franca": ["França (Paris)", "Europe/Paris"],
  "madri": ["Madri", "Europe/Madrid"], "espanha": ["Espanha (Madri)", "Europe/Madrid"],
  "roma": ["Roma", "Europe/Rome"], "italia": ["Itália (Roma)", "Europe/Rome"],
  "berlim": ["Berlim", "Europe/Berlin"], "alemanha": ["Alemanha (Berlim)", "Europe/Berlin"],
  "nova york": ["Nova York", "America/New_York"], "miami": ["Miami", "America/New_York"],
  "estados unidos": ["EUA (Nova York)", "America/New_York"], "los angeles": ["Los Angeles", "America/Los_Angeles"],
  "toronto": ["Toronto", "America/Toronto"], "canada": ["Canadá (Toronto)", "America/Toronto"],
  "mexico": ["México (Cidade do México)", "America/Mexico_City"],
  "toquio": ["Tóquio", "Asia/Tokyo"], "japao": ["Japão (Tóquio)", "Asia/Tokyo"],
  "china": ["China (Pequim)", "Asia/Shanghai"], "coreia": ["Coreia do Sul (Seul)", "Asia/Seoul"],
  "dubai": ["Dubai", "Asia/Dubai"], "sydney": ["Sydney", "Australia/Sydney"],
  "argentina": ["Argentina (Buenos Aires)", "America/Argentina/Buenos_Aires"]
};
function horaMundial(t) {
  const m = t.match(/^(?:que horas sao|hora agora|horario)\s+(?:em|na|no|de)\s+(.+)$/);
  if (!m) return null;
  const entry = Object.entries(FUSOS).find(([k]) => m[1].includes(k));
  if (!entry) return null;
  const [nome, tz] = entry[1];
  try { return "🕒 Agora em **" + nome + "** são **" + new Intl.DateTimeFormat("pt-BR", { timeZone: tz, hour: "2-digit", minute: "2-digit", weekday: "long" }).format(new Date()) + "**."; }
  catch { return null; }
}

const RECEITAS = [
  [/\barroz\b/, "🍚 **Arroz soltinho completo:**\n• 1 xícara de arroz branco • 2 xícaras de água fervente • 2 dentes de alho • 1 colher (sopa) de óleo/azeite • 1 colher (chá) rasa de sal.\n\n1. Refogue o alho no óleo sem queimar.\n2. Junte o arroz e mexa 1–2 min.\n3. Despeje a água fervente e o sal, abaixe para fogo mínimo com a panela semi-tampada (~12–15 min) e deixe descansar 5 min tampado."],
  [/\bfeijao\b/, "🫘 **Feijão caseiro bem temperado:**\nDeixe 500 g de feijão de molho por 6–8h (descarte a água). Cozinhe na pressão com água nova (2 dedos acima) e 2 folhas de louro por ~20 min após pegar pressão. À parte, frite bacon/alho/cebola, amasse 1 concha de feijão no refogado e volte para apurar o caldo por 10 min."],
  [/\bbrigadeiro\b/, "🍫 **Brigadeiro tradicional:**\n• 1 lata de leite condensado • 1 colher (sopa) de manteiga • 3 colheres (sopa) de chocolate em pó 50%. Cozinhe em fogo baixo mexendo sem parar até soltar do fundo."],
  [/\bomelete\b/, "🍳 **Omelete cremoso:**\nBata 2–3 ovos com 1 colher de leite/água e sal. Cozinhe em fogo baixo, recheie com queijo/tomate/orégano e dobre ainda macio."],
  [/\bpanqueca\b/, "🥞 **Massa de panqueca:**\nBata 1 xícara de leite + 1 xícara de farinha + 1 ovo + 1 colher de óleo + pitada de sal no liquidificador e doure dos dois lados em frigideira untada."],
  [/\bbolo simples|bolo de chocolate\b/, "🍰 **Bolo fofinho:**\nBata 3 ovos, 1 xícara de açúcar, 1/2 xícara de óleo e 1 xícara de leite. Misture 2 xícaras de farinha e 1 colher de fermento. Asse a **180 °C por 35–40 min**."],
  [/\bpudim\b/, "🍮 **Pudim de leite condensado liso:**\nCaramelize 1 xícara de açúcar na forma. Bata no liquidificador 1 lata de leite condensado + 1 medida de leite + 3 ovos (sem espumar demais). Asse em banho-maria coberto com papel-alumínio a **180 °C por ~1h15** e gele bem antes de desenformar."],
  [/\bpao de queijo\b/, "🧀 **Pão de queijo prático (3 ingredientes):**\nMisture 1 caixinha de creme de leite (200 g) + 1 xícara de queijo muçarela/parmesão ralado + ~1,5 a 2 xícaras de polvilho doce/azedo até soltar das mãos. Faça bolinhas e asse a **200 °C por ~20–25 min**."],
  [/\bmacarrao|espaguete\b/, "🍝 **Macarrão prático de molho cremoso:**\nCozinhe 250 g de macarrão *al dente* (reserve 1 concha da água). Doure alho e cebola no azeite, junte molho de tomate temperado + 1/2 caixinha de creme de leite + 1/2 concha da água do cozimento e misture a massa."],
  [/\bfrango grelhado|peito de frango\b/, "🍗 **Peito de frango suculento:**\nCorte em filés médios, tempere com limão, alho, sal, páprica e azeite (15 min). Aqueça bem a frigideira, grelhe **sem mexer** por 3–4 min de cada lado até dourar e deixe descansar 2 min antes de cortar."],
  [/\bcarne moida\b/, "🥩 **Carne moída soltinha e saborosa:**\nAqueça bem a panela com fio de óleo, sele 500 g de carne moída em fogo alto até perder a água e dourar. Só depois entre com alho, cebola, sal, páprica/cominho, tomate picado e cheiro-verde."],
  [/\bchocolate quente\b/, "☕ **Chocolate quente cremoso:**\nDissolva 1 colher (chá) de amido de milho em 200 ml de leite frio. Leve ao fogo baixo com 2 colheres de chocolate em pó 50% (ou 60 g de chocolate em barra) + 1 colher de açúcar mexendo até engrossar."],
  [/\bvitamina|smoothie\b/, "🥤 **Vitamina energética rápida:**\nBata 250 ml de leite (ou bebida vegetal) + 1 banana madura congelada + 2 colheres de aveia + 1 pitada de canela (opcional: 1 colher de pasta de amendoim ou cacau)."],
  [/\bcafe gelado\b/, "🧊 **Café gelado cremoso:**\nMisture 50 ml de café forte passado na hora + 1 colher de açúcar/leite condensado, despeje sobre um copo cheio de gelo e complete com 150 ml de leite gelado."],
  [/\bguacamole\b/, "🥑 **Guacamole fresca:**\nAmasse 1 avocado/abacate firme, misture tomate picado sem sementes, cebola roxa bem picadinha, coentro, suco de 1 limão, sal e fio de azeite."],
  [/\bcuscuz\b/, "🌽 **Cuscuz nordestino fofinho:**\nHidrate 1 xícara de flocão de milho com 1/2 xícara de água e 1 pitada de sal por **10 minutos**. Coloque na cuscuzeira sem apertar e cozinhe por ~8–10 min após começar a sair vapor. Sirva com manteiga, ovo ou queijo coalho."],
  [/\bovo cozido|ovos cozidos\b/, "🥚 **Ponto exato do Ovo Cozido (a partir da água fervendo):**\n• **Gema cremosa:** 6 a 7 min\n• **Gema macia firme:** 8 a 9 min\n• **Gema totalmente cozida (sem ficar verde):** 10 a 11 min.\nDepois tire e mergulhe em água fria para descascar fácil."],
  [/\bpipoca\b/, "🍿 **Pipoca sequinha de panela:**\nColoque 2 col. de óleo/manteiga + 1/2 xícara de milho em panela funda tampada em fogo médio. Agite a panela de leve quando começar a estourar e desligue assim que os estouros espaçarem mais de 2 segundos para não queimar."],
  [/\blimonada suica\b/, "🍋 **Limonada suíça sem amargar:**\nLave 2 limões Taiti, corte as pontinhas, tire o miolo branco central (onde fica o amargo) e bata no liquidificador com 500 ml de água gelada e gelo por apenas **15 segundos** (modo pulsar). Coe na hora, adoce a gosto (ou com leite condensado) e sirva."],
  [/\bmolho branco\b/, "🥣 **Molho branco liso (sem empelotar):**\nDerreta 2 col. de manteiga, misture 2 col. de farinha de trigo por 1 min, vá jogando **500 ml de leite frio** aos poucos mexendo firme com fuê até engrossar. Tempere com sal, pimenta e noz-moscada."]
];

function gerarEscrita(t, raw) {
  const s = String(raw || "").slice(0, 800);
  const m = s.match(/(?:escrev[ae]|faz|faca|crie|cria|monte|monta|redija|conta|conte|gera|gere)\s+(?:um\s+|uma\s+)?(e-?mail|mensagem|carta|aviso|convite|texto(?:\s+legal)?|redacao|hist[oó]ria|conto|legenda|bio|poema|poesia|roteiro|discurso|parab[eé]ns|pedido de desculpas|desculpas|an[uú]ncio|propaganda|agradecimento|artigo|biografia)(?:\s+que\s+(?:vc|voc[eê])\s+criou|\s+sobre|\s+de|\s+para|\s+com\s+o\s+tema)?\s*(.*)$/i);
  if (!m) return null;
  const tipo = norm(m[1]);
  const assunto = (m[2] || "uma jornada marcante").replace(/^(?:de|do|da|sobre|para|pra)\s+/i, "").replace(/[?!.]+$/, "").trim().slice(0, 120) || "uma jornada marcante";

  if (/email|carta/.test(tipo)) return "✉️ **Rascunho de E-mail:**\n\n**Assunto:** " + assunto + "\n\nOlá, [Nome],\n\nEscrevo para tratar sobre **" + assunto + "**. Gostaria de alinhar os próximos passos e confirmar sua disponibilidade.\n\nAtenciosamente,\n[Seu Nome]";
  if (/mensagem|aviso|convite/.test(tipo)) return "💬 **Modelo de Mensagem:**\n\nOi, [Nome]! Tudo bem? Passando para falar sobre **" + assunto + "**. Quando puder, me retorna para combinarmos certinho!";
  if (/agradecimento/.test(tipo)) return "🙏 **Mensagem de Agradecimento (" + assunto + "):**\n\nQuero agradecer de verdade por **" + assunto + "**. Fez muita diferença no momento certo — conte comigo quando precisar!";
  if (/legenda|bio/.test(tipo)) return "✨ **Legendas sobre “" + assunto + "”:**\n\n1. \"Um passo de cada vez na direção certa. (" + assunto + ")\"\n2. \"Foco no processo, consistência no resultado.\"\n3. \"Construindo hoje o que vai fazer diferença amanhã.\"";
  if (/poema|poesia/.test(tipo)) return "🪶 **Poema — " + assunto + ":**\n\nNos dias lentos em que o vento muda,\nHá força calma no que não se vê,\nCada passo firme que o tempo ajuda,\nConstrói o chão onde nasce o porquê.\n\nSobre **" + assunto + "**, que o olhar atento,\nGuarde a clareza de cada momento.";
  if (/parabens/.test(tipo)) return "🎉 **Mensagem de Parabéns (" + assunto + "):**\n\nParabéns por **" + assunto + "**! Que essa conquista seja só o começo de uma fase com muita saúde, clareza e novas portas abertas. Você merece comemorar!";
  if (/desculpas/.test(tipo)) return "🤝 **Mensagem de Pedido de Desculpas:**\n\nOi, [Nome]. Estive pensando sobre **" + assunto + "** e queria pedir desculpas de forma sincera pela minha parte nisso. Reconheço que não conduzi bem na hora e quero alinhar para não repetir.";
  if (/anuncio|propaganda/.test(tipo)) return "📣 **Texto de Anúncio — " + assunto + ":**\n\n🔥 Chegou a hora de resolver **" + assunto + "** sem complicação!\n✅ Prático, direto e com excelente custo-benefício.\n📲 Chama no WhatsApp/Direct para saber mais!";
  if (/discurso/.test(tipo)) return "🎙️ **Roteiro de Discurso — " + assunto + ":**\n\n• **Abertura:** Agradeço a presença de todos. Hoje falamos de algo essencial: **" + assunto + "**.\n• **Ponto central:** Mais do que teoria, o que transforma resultados é consistência e respeito no dia a dia.\n• **Fechamento:** Obrigado — vamos colocar em prática a partir de hoje.";
  if (/redacao/.test(tipo)) return "📝 **Estrutura Completa de Redação (modelo ENEM):**\n\n• **Introdução:** Contextualização + problema + tese com 2 argumentos.\n• **Desenvolvimento 1 e 2:** Tópico frasal + explicação + repertório + consequência.\n• **Conclusão:** Agente + Ação + Meio/Modo + Finalidade + Detalhamento.";
  if (/biografia/.test(tipo)) return "👤 **Modelo de Bio Profissional — " + assunto + ":**\n\nTrabalho com **" + assunto + "**, focado em soluções práticas e resultado real no dia a dia. Sempre aprendendo e construindo projetos úteis.\n\nQuer adaptar para **Instagram**, **LinkedIn** ou **currículo**?";
  if (/artigo|texto/.test(tipo)) return "📝 **Texto sobre " + assunto + ":**\n\nQuando olhamos com atenção para **" + assunto + "**, percebemos que os pequenos detalhes do dia a dia fazem toda a diferença. É na constância e no cuidado com o que construímos que **" + assunto + "** ganha valor real.\n\nQuer que eu adapte para um tom mais formal, engraçado ou poético?";
  if (/historia|conto|roteiro/.test(tipo)) return "📖 **História original — " + assunto + ":**\n\nNaquela noite, as luzes da rua apagaram de repente, deixando só o brilho de uma lanterna antiga na varanda. Um som rítmico vinha do portão da esquina — alguém batendo código Morse no ferro. Ao abrir, a surpresa: havia um mapa dobrado apontando para um lugar que não existia em nenhum registro da cidade.\n\nQuer que eu continue a cena seguinte ou crie outra história?";
  return null;
}

const FILMES_GENERO = {
  drama: [
    "Um Sonho de Liberdade (1994)", "À Espera de um Milagre (1999)", "À Procura da Felicidade (2006)",
    "Central do Brasil (1998)", "Parasita (2019)", "A Lista de Schindler (1993)",
    "Clube da Luta (1999)", "O Pianista (2002)"
  ],
  aventura: [
    "Interestelar (2014)", "O Senhor dos Anéis: A Sociedade do Anel (2001)", "Piratas do Caribe (2003)",
    "Jurassic Park (1993)", "Duna: Parte Dois (2024)", "Indiana Jones e os Caçadores da Arca Perdida (1981)",
    "A Vida Secreta de Walter Mitty (2013)", "Náufrago (2000)"
  ],
  acao: [
    "Batman: O Cavaleiro das Trevas (2008)", "Mad Max: Estrada da Fúria (2015)", "John Wick (2014)",
    "Top Gun: Maverick (2022)", "Tropa de Elite (2007)", "Gladiador (2000)",
    "O Resgate do Soldado Ryan (1998)", "Missão: Impossível — Efeito Fallout (2018)"
  ],
  terror: [
    "Invocação do Mal (2013)", "Corra! (2017)", "O Iluminado (1980)",
    "Hereditário (2018)", "Fale Comigo (2022)", "O Exorcista (1973)",
    "Um Lugar Silencioso (2018)", "O Babadook (2014)"
  ],
  suspense: [
    "Seven: Os Sete Crimes Capitais (1995)", "Ilha do Medo (2010)", "Os Suspeitos (2013)",
    "Garota Exemplar (2014)", "O Silêncio dos Inocentes (1991)", "Zodíaco (2007)",
    "Onde os Fracos Não Têm Vez (2007)", "O Sexto Sentido (1999)"
  ],
  comedia: [
    "Se Beber, Não Case! (2009)", "As Branquelas (2004)", "O Auto da Compadecida (2000)",
    "Minha Mãe é uma Peça (2013)", "Superbad (2007)", "Click (2006)",
    "O Terminal (2004)", "Gente Grande (2010)"
  ],
  ficcao: [
    "A Origem (2010)", "Interestelar (2014)", "Blade Runner 2049 (2017)",
    "A Chegada (2016)", "Ex Machina (2014)", "Matrix (1999)",
    "Perdido em Marte (2015)", "Distrito 9 (2009)"
  ],
  romance: [
    "Questão de Tempo (2013)", "Brilho Eterno de uma Mente Sem Lembranças (2004)", "Orgulho e Preconceito (2005)",
    "La La Land (2016)", "Antes do Amanhecer (1995)", "Como Eu Era Antes de Você (2016)",
    "Diário de uma Paixão (2004)"
  ],
  animacao: [
    "Homem-Aranha no Aranhaverso (2018)", "A Viagem de Chihiro (2001)", "Divertida Mente (2015)",
    "Gato de Botas 2: O Último Pedido (2022)", "WALL-E (2008)", "Viva: A Vida é uma Festa (2017)",
    "Os Incríveis (2004)", "O Rei Leão (1994)"
  ],
  brasileiro: [
    "Cidade de Deus (2002)", "O Auto da Compadecida (2000)", "Central do Brasil (1998)",
    "Bacurau (2019)", "Tropa de Elite (2007)", "Que Horas Ela Volta? (2015)",
    "Estômago (2007)", "O Som ao Redor (2012)"
  ]
};

const ANIMES_GENERO = {
  adulto: [
    "**Berserk (1997)** — Fantasia sombria medieval, ação brutal e drama psicológico pesado.",
    "**Monster** — Suspense policial psicológico maduro, denso e realista.",
    "**Devilman Crybaby** — Ação intensa, horror e temas adultos extremos (Netflix).",
    "**Hellsing Ultimate** — Ação sobrenatural visceral com vampiros e combate pesado.",
    "**Cyberpunk: Edgerunners** — Ficção distópica, violência e drama adulto (Netflix).",
    "**Vinland Saga** — Drama histórico maduro sobre guerra, vingança e redenção.",
    "**Parasyte: The Maxim** — Terror sci-fi com tensão psicológica e ação.",
    "**Psycho-Pass (1ª temp.)** — Policial sci-fi sombrio sobre crime e controle social."
  ],
  acao: [
    "**Attack on Titan** — Ação épica e reviravoltas.", "**Jujutsu Kaisen** — Lutas coreografadas.",
    "**Demon Slayer** — Animação impecável.", "**Chainsaw Man** — Ação frenética.",
    "**Solo Leveling** — Masmorras e evolução.", "**Hunter x Hunter (2011)** — Estratégia e combate.",
    "**One Punch Man** — Ação explosiva com sátira."
  ],
  terror: [
    "**Another** — Terror escolar e mistério.", "**Parasyte: The Maxim** — Horror corporal.",
    "**Higurashi** — Terror psicológico.", "**Tokyo Ghoul (1ª temp.)** — Fantasia sombria.",
    "**Death Note** — Suspense psicológico.", "**Shiki** — Terror lento em vila isolada.",
    "**The Promised Neverland (1ª temp.)** — Tensão e fuga."
  ],
  romance: [
    "**Your Name** — Romance e fantasia.", "**Horimiya** — Romance escolar leve.",
    "**Kaguya-sama** — Comédia romântica.", "**Fruits Basket (2019)** — Drama e romance.",
    "**Toradora!** — Clássico de comédia romântica.", "**A Silent Voice** — Drama emocional profundo."
  ],
  comedia: [
    "**Spy x Family** — Espionagem e comédia.", "**One Punch Man** — Sátira de heróis.",
    "**Mob Psycho 100** — Ação, humor e coração.", "**KonoSuba** — Paródia isekai.",
    "**Saiki Kusuo** — Humor rápido de cotidiano.", "**Gintama** — Sátira e ação."
  ],
  isekai: [
    "**Frieren** — Fantasia contemplativa.", "**Fullmetal Alchemist: Brotherhood** — Clássico absoluto.",
    "**Re:Zero** — Isekai sombrio.", "**That Time I Got Reincarnated as a Slime** — Construção de mundo.",
    "**Mushoku Tensei** — Aventura de fantasia densa.", "**Overlord** — Estratégia com protagonista vilão."
  ],
  esporte: [
    "**Haikyuu!!** — Vôlei com energia contagiante.", "**Blue Lock** — Futebol competitivo intenso.",
    "**Hajime no Ippo** — Boxe clássico de superação.", "**Kuroko no Basket** — Basquete dinâmico."
  ]
};

const MUSICAS_GENERO = {
  sertanejo: ["Chitãozinho & Xororó — Evidências", "Marília Mendonça — Leão", "Jorge & Mateus — Sosseguei", "Ana Castela — Nosso Quadro", "Henrique & Juliano — Liberdade Provisória", "Zezé Di Camargo & Luciano — É o Amor"],
  mpb: ["Tim Maia — Gostava Tanto de Você", "Djavan — Oceano", "Chico Buarque — Construção", "Elis Regina & Tom Jobim — Águas de Março", "Marisa Monte — Ainda Bem", "Caetano Veloso — Sozinho"],
  rock: ["Legião Urbana — Tempo Perdido", "Charlie Brown Jr. — Dias de Luta, Dias de Glória", "Skank — Vou Deixar", "Linkin Park — Numb", "Nirvana — Smells Like Teen Spirit", "Queen — Bohemian Rhapsody"],
  rap: ["Racionais MC's — Vida Loka (Parte 1)", "Sabotage — Um Bom Lugar", "Emicida — AmarElo", "Matuê — Máquina do Tempo", "Criolo — Não Existe Amor em SP", "Djonga — Olho de Tigre"],
  samba: ["Cartola — As Rosas Não Falam", "Zeca Pagodinho — Deixa a Vida Me Levar", "Menos é Mais — Melhor Eu Ir", "Raça Negra — Cheia de Manias", "Jorge Aragão — Coisa de Pele"],
  funk: ["MC Kevinho — Olha a Explosão", "Ludmilla — Favela Chegou", "Anitta — Envolver", "MC Hariel — Maçã Verde", "MC Poze do Rodo — Vida Louca"],
  pop: ["Jão — Idiota", "Iza — Dona de Mim", "Anavitória — Trevo", "The Weeknd — Blinding Lights", "Dua Lipa — Levitating", "Bruno Mars — Locked Out of Heaven"],
  eletronica: ["Alok — Hear Me Now", "Vintage Culture — Hollywood", "Avicii — Wake Me Up", "Daft Punk — Get Lucky", "Calvin Harris — Summer"],
  lofi: ["Nujabes — Feather", "Lofi Girl — Beats to Relax/Study", "Jinsang — Affection", "Idealism — Controlla"]
};

const MUSICAS_GERAL = [
  "Tim Maia — Gostava Tanto de Você *(MPB)*",
  "Legião Urbana — Tempo Perdido *(Rock Nacional)*",
  "Racionais MC's — Vida Loka (Parte 1) *(Rap)*",
  "Jorge & Mateus — Sosseguei *(Sertanejo)*",
  "Zeca Pagodinho — Deixa a Vida Me Levar *(Samba)*",
  "The Weeknd — Blinding Lights *(Pop)*",
  "Linkin Park — Numb *(Rock)*",
  "Alok — Hear Me Now *(Eletrônica)*",
  "Djavan — Oceano *(MPB)*",
  "Nujabes — Feather *(Lo-Fi)*"
];

const SERIES_GERAL = [
  "Breaking Bad — drama e tensão impecáveis do início ao fim.",
  "Stranger Things — mistério, amizade e ficção dos anos 80.",
  "Dark — ficção científica complexa sobre viagem no tempo.",
  "The Last of Us — drama pós-apocalíptico focado em relações humanas.",
  "The Boys — sátira ácida sobre super-heróis.",
  "Better Call Saul — construção brilhante de personagem e suspense jurídico.",
  "Black Mirror — episódios independentes sobre tecnologia e sociedade.",
  "Peaky Blinders — drama criminal de época com estética forte."
];

const COMPARACOES = {
  "javascript|python": "⚖️ **JavaScript vs Python:**\n• **JavaScript:** roda no navegador, apps web e Node.js.\n• **Python:** excelente para dados, IA, automação e back-end.",
  "html|css": "⚖️ **HTML vs CSS:**\n• **HTML:** estrutura e conteúdo.\n• **CSS:** visual, cores e layout.",
  "ssd|hd": "⚖️ **SSD vs HD:** SSD usa memória flash (muito mais rápido e silencioso); HD é disco mecânico mais barato por TB para arquivamento.",
  "alcool|etanol|gasolina": "⚖️ **Etanol vs Gasolina:** divida o preço do etanol pelo da gasolina; até **0,70** costuma compensar financeiramente (varia conforme o rendimento do veículo).",
  "debito|credito": "⚖️ **Débito vs Crédito:** débito sai na hora da conta; crédito concentra na fatura e só vale a pena pagando 100% em dia.",
  "android|iphone|ios": "⚖️ **Android vs iPhone:** Android dá mais liberdade (Termux, arquivos, variedade de preços); iPhone tem sistema fechado, câmera consistente e ótima revenda.",
  "notebook|pc|computador": "⚖️ **Notebook vs PC de Mesa:** Notebook ganha em mobilidade e economia de espaço; PC de mesa entrega mais desempenho e facilidade de upgrade pelo mesmo preço.",
  "clt|pj": "⚖️ **CLT vs PJ:** CLT inclui FGTS, férias + 1/3, 13º, INSS e seguro-desemprego; PJ tem menos descontos imediatos, mas exige cobrar bem mais (geralmente +40% a +60%) para cobrir férias, impostos e reserva.",
  "aluguel|financiamento|financiar": "⚖️ **Alugar vs Financiar Imóvel:** Alugar preserva seu dinheiro investido e dá flexibilidade para mudar; financiar constrói patrimônio fixo, mas exige entrada e cuidado com os juros totais ao longo de décadas.",
  "inverter|comum": "⚖️ **Ar-condicionado Inverter vs Comum:** o Inverter mantém o compressor em rotação contínua suave (economiza até 40–60% de energia e faz menos barulho); o comum liga e desliga dando picos de consumo.",
  "wifi 2.4|5g|5ghz": "⚖️ **Wi-Fi 2.4 GHz vs 5 GHz:** 2.4 GHz alcança mais longe e atravessa paredes melhor; 5 GHz é bem mais rápido e estável perto do roteador com menos interferência.",
  "oled|lcd|ips|led": "⚖️ **Tela OLED/AMOLED vs LCD/IPS:** OLED entrega preto puro, contraste infinito e economia em tema escuro; IPS/LCD costuma durar sem risco de *burn-in* e tem ótimo custo-benefício.",
  "sql|nosql": "⚖️ **SQL vs NoSQL:** SQL organiza em tabelas rígidas com relações seguras (ótimo para financeiro/cadastros); NoSQL usa documentos/chave-valor flexíveis (ótimo para escala horizontal e dados variados).",
  "linux|windows": "⚖️ **Linux vs Windows:** Windows tem compatibilidade nativa com quase todos os jogos e softwares comerciais; Linux é leve, seguro, gratuito e domina servidores e programação.",
  "moto|carro": "⚖️ **Moto vs Carro:** Moto ganha de longe em economia de combustível, manutenção barata e fugir do trânsito; carro vence em conforto, chuva, bagagem e proteção passiva.",
  "poupanca|cdb": "⚖️ **Poupança vs CDB 100% CDI:** ambos são protegidos pelo FGC, mas um CDB 100% do CDI com liquidez diária costuma render bem mais que a poupança mesmo após o Imposto de Renda.",
  "automatico|manual": "⚖️ **Câmbio Automático vs Manual:** Automático oferece muito mais conforto no trânsito urbano; manual costuma ter manutenção mais barata e menor custo de compra em carros populares.",
  "airfryer|forno": "⚖️ **Airfryer vs Forno:** Airfryer aquece muito mais rápido para porções pequenas e deixa crocante sem óleo; forno elétrico/gás vence em assados grandes, bolos e várias assadeiras.",
  "sintetico|mineral": "⚖️ **Óleo Sintético vs Mineral:** Sintético aguenta melhor temperatura alta, protege mais na partida a frio e dura mais km; mineral é mais barato, mas exige trocas mais curtas e é usado em motores antigos.",
  "pix|ted|doc": "⚖️ **Pix vs TED:** Pix cai em segundos 24h por dia (inclusive fins de semana) e é gratuito para pessoa física; TED funciona só em horário bancário útil.",
  "bluetooth|cabo": "⚖️ **Fone Bluetooth vs Cabo:** Bluetooth traz praticidade sem fio para rua e academia; cabo não precisa carregar bateria, tem latência zero em jogos e custa menos pela mesma qualidade sonora."
};

const CONHECIMENTO_PRATICO = [
  [/\b(dicas? de produtividade|como vencer a procrastin|procrastinacao|estudar melhor|como estudar|dicas? de foco|como ter foco|como me concentrar)\b/,
   "🎯 **Foco e estudo (método prático):**\n• **Pomodoro (25/5 min)** para vencer a inércia.\n• **Estudo ativo:** explique em voz alta ou faça exercícios em vez de só reler.\n• **Regra dos 2 minutos:** se leva menos de 2 min, faça na hora.\n• **Ambiente limpo:** deixe o celular longe durante blocos de foco."],
  [/\b(50 30 20|organizar dinheiro|como economizar|orcamento pessoal|educacao financeira|como guardar dinheiro)\b/,
   "💰 **Regra 50-30-20:**\n• **50%** para essenciais (moradia, comida, luz, transporte).\n• **30%** para desejos e lazer.\n• **20%** para reserva de emergência, quitar dívidas ou investir.\n\n💡 Transfira os 20% assim que o pagamento cair, antes de gastar o resto."],
  [/\b(guardar dinheiro ganhando pouco|economizar ganhando pouco|juntar dinheiro salario minimo)\b/,
   "💰 **Como juntar dinheiro mesmo ganhando pouco:**\n1. **Comece pequeno e automático:** separe R$ 20, R$ 50 ou 5% no dia que receber, antes das pequenas compras do mês.\n2. **Corte vazamentos invisíveis:** assinaturas esquecidas, delivery frequente e taxas bancárias somam muito sem você perceber.\n3. **Regra das 48 horas:** para compras não essenciais, espere 2 dias antes de fechar — metade da vontade passa."],
  [/\b(sair das dividas|quitar dividas|estou endividado|to endividado|nome sujo|limpar nome)\b/,
   "📉 **Plano Prático para Sair das Dívidas:**\n1. **Liste tudo** (valor, parcela e taxa de juros).\n2. **Ataque os juros mais altos primeiro** (cartão rotativo e cheque especial).\n3. **Corte vazamentos temporários** por 60–90 dias para ganhar fôlego.\n4. **Negocie à vista ou com parcela que caiba no mês** (não feche acordo que vai atrasar de novo)."],
  [/\b(como fazer(?: uma)? redacao|estrutura(?: da)? redacao|dicas? de redacao)\b/,
   "✍️ **Estrutura da Redação (ENEM):**\n• **Introdução:** contextualização + problema + tese com 2 argumentos.\n• **Desenvolvimento 1 e 2:** tópico frasal + explicação + repertório + consequência.\n• **Conclusão:** Agente + Ação + Meio/Modo + Finalidade + Detalhamento."],
  [/\b(dicas? de curriculo|como fazer(?: um)? curriculo|dicas? de entrevista|conseguir(?: um)? emprego|arrumar emprego)\b/,
   "💼 **Currículo & Entrevista:**\n• Mantenha **1 a 2 páginas** limpas, sem foto desnecessária, destacando resultados reais e ferramentas que domina.\n• Na entrevista, use o método **STAR** (Situação, Tarefa, Ação e Resultado) para contar experiências de forma objetiva."],
  [/\b(negociar salario|pedir aumento|aumento de salario)\b/,
   "💼 **Como Pedir Aumento com Argumento:**\n1. Escolha um momento após entregar um resultado concreto (nunca no meio de crise pessoal).\n2. Traga **fatos e entregas** (o que você assumiu a mais, economizou ou resolveu) + faixa de mercado da função.\n3. Proponha plano claro caso o 'sim' venha condicionado a metas."],
  [/\b(direitos? do consumidor|procon|direito de arrependimento|prazo(?: de)? garantia)\b/,
   "⚖️ **CDC Brasil:**\n• Compras fora da loja física (internet/telefone) têm **7 dias corridos** do recebimento para arrependimento com reembolso total (inclusive frete).\n• Garantia legal: **30 dias** para não duráveis e **90 dias** para duráveis."],
  [/\b(fui demitido|mandado embora|direitos trabalhistas|acerto rescisao|seguro desemprego)\b.*\b(direito|direitos|receber|acerto|rescisao|fgts)\b/,
   "📋 **Demissão sem justa causa (CLT):** saldo de salário, aviso prévio (trabalhado ou indenizado), 13º proporcional, férias vencidas/proporcionais + 1/3, saque do FGTS + multa de 40% e guias do seguro-desemprego (se cumprir o tempo mínimo)."],
  [/\b(comprar carro usado|comprar moto usada|avaliar carro usado|avaliar moto usada|nao cair em golpe de carro)\b/,
   "🚗 **Checklist Antes de Comprar Carro/Moto Usada:**\n• **Nunca pague sinal adiantado** antes de ver o veículo pessoalmente e conferir documentos.\n• Consulte placa/chassi (histórico de leilão, sinistro, multas e bloqueio judicial).\n• Confira se o motor está frio na chegada (para ver se pega bem), olhe vazamentos, fumaça azul/branca e faça vistoria cautelar."],
  [/\b(alugar casa|alugar apartamento|alugar imovel|contrato de aluguel|cuidados ao alugar)\b/,
   "🏠 **Cuidados ao Alugar um Imóvel:**\n• Fotografe e filme **todos os detalhes** na vistoria inicial (torneiras, pintura, tomadas, rachaduras) e anexe ao contrato.\n• Confira valor total real (aluguel + condomínio + IPTU + seguro).\n• Leia a cláusula de multa por saída antecipada e prazos de aviso."],
  [/\b(seguranca digital|proteger contas|nao ser hackeado|evitar golpes|autenticacao em dois fatores|2fa|golpe do pix|golpe whatsapp)\b/,
   "🛡️ **Segurança Digital Essencial:**\n• Ative **2FA (autenticação em dois fatores)** por aplicativo autenticador no e-mail, banco e redes.\n• Nunca use a mesma senha em vários sites.\n• Desconfie de urgência, links encurtados e pedidos de código/Pix por WhatsApp — sempre confirme por ligação real."],
  [/\b(falar em publico|medo de apresentar|apresentacao de trabalho|travar falando)\b/,
   "🎤 **Como Falar em Público Sem Travar:**\n• Domine bem os **30 primeiros segundos** (abertura) — depois que começa, o nervosismo cai pela metade.\n• Use tópicos curtos em vez de decorar texto palavra por palavra.\n• Fale um pouco mais devagar do que acha normal e respire nas pausas."],
  [/\b(dormir melhor|higiene do sono|acordar descansado|melhorar o sono)\b/,
   "😴 **Higiene do Sono (O que realmente funciona):**\n• Horário fixo para acordar (mesmo no fim de semana).\n• Luz forte pela manhã; telas reduzidas e luz baixa 45 min antes de dormir.\n• Evite cafeína após o início da tarde e refeições pesadas logo antes de deitar."],
  [/\b(aprender ingles|estudar idiomas|aprender outro idioma|como aprender ingles)\b/,
   "🌍 **Como Aprender Idiomas na Prática:**\n• Combine **20 min de contato diário** (áudio/vídeo com legenda no idioma) + frases úteis do dia a dia.\n• Use repetição espaçada (flashcards) em vez de decorar listas soltas de palavras."],
  [/\b(fake news|noticia falsa|como saber se noticia e verdade|verificar noticia)\b/,
   "🔎 **Como Checar se uma Notícia é Verdadeira:**\n1. Confira **data** (muito conteúdo antigo volta como se fosse hoje).\n2. Veja se veículos jornalísticos sérios independentes publicaram o mesmo fato.\n3. Desconfie de títulos que apelam só para raiva, choque ou 'compartilhe antes que apaguem'."],
  [/\b(economizar energia|baixar conta de luz|gastar menos energia)\b/,
   "💡 **Como Reduzir a Conta de Luz Sem Sofrimento:**\n• **Chuveiro elétrico** no modo verão e banhos mais curtos (é um dos maiores vilões).\n• **Geladeira:** borracha da porta vedando bem e longe do fogão/sol.\n• **Ar-condicionado:** manter em **23–24 °C** com filtro limpo."],
  [/\b(como fazer um resumo|resumir livro|resumir texto|fichamento)\b/,
   "📝 **Como Fazer um Bom Resumo Rápido:**\n1. Leia um bloco inteiro sem grifar tudo.\n2. Identifique a **ideia central** de cada parágrafo em 1 frase.\n3. Reescreva com suas próprias palavras conectando causa → efeito → conclusão."]
];
function extrairSitesAvaliados(history) {
  const sites = [];
  for (const m of (Array.isArray(history) ? history : [])) {
    if (!m || m.type === "user" || !m.text) continue;
    const txt = String(m.text);
    if (!txt.includes("AVALIAÇÃO DO SITE:")) continue;
    const url = (txt.match(/AVALIAÇÃO DO SITE:\*\*\s*`([^`]+)`/) || [])[1];
    const nota = Number((txt.match(/\*\*Nota:\*\*\s*([\d.]+)\/10/) || [])[1] || 0);
    const ms = Number((txt.match(/\((\d+)\s*ms\)/) || [])[1] || 99999);
    if (url) sites.push({ url, nota, ms });
  }
  return sites;
}

function compararUltimosSites(history) {
  const sites = extrairSitesAvaliados(history);
  if (sites.length < 2) return null;
  const a = sites[sites.length - 2], b = sites[sites.length - 1];
  const nome = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u.slice(0, 30); } };
  const ver = a.nota !== b.nota ? "🏆 **" + nome(a.nota > b.nota ? a.url : b.url) + "** teve nota melhor (**" + Math.max(a.nota, b.nota) + "/10**)." : "⚖️ Empate (**" + a.nota + "/10**).";
  return "🔎 **Comparação:**\n1. " + nome(a.url) + " (" + a.nota + "/10 • " + a.ms + " ms)\n2. " + nome(b.url) + " (" + b.nota + "/10 • " + b.ms + " ms)\n\n" + ver;
}

function detectarAppRecente(history) {
  const h = Array.isArray(history) ? history : [];
  for (let i = h.length - 1; i >= Math.max(0, h.length - 12); i--) {
    const m = h[i];
    if (m && m.type !== "user" && m.text && /App criado completo \(`([^`]+)`\)/.test(m.text)) {
      return (m.text.match(/App criado completo \(`([^`]+)`\)/) || [])[1];
    }
  }
  return null;
}

function extrairUltimoCodigoDoHistorico(history) {
  const h = Array.isArray(history) ? history : [];
  for (let i = h.length - 1; i >= 0; i--) {
    const linhas = String(h[i]?.text || "").split(/\r?\n/);
    let inicio = -1, lang = "txt", fenceLen = 3;
    for (let j = 0; j < linhas.length; j++) {
      const m = linhas[j].trim().match(/^(`{3,})([\w+-]*)$/);
      if (m) { inicio = j; fenceLen = m[1].length; lang = m[2] || "txt"; break; }
    }
    if (inicio >= 0) {
      let fim = -1;
      for (let j = linhas.length - 1; j > inicio; j--) {
        const mf = linhas[j].trim().match(/^(`{3,})$/);
        if (mf && mf[1].length >= fenceLen) { fim = j; break; }
      }
      if (fim > inicio + 1) return { lang, code: linhas.slice(inicio + 1, fim).join("\n").trim() };
    }
  }
  return null;
}

async function buscarSeriesTVMaze(termo) {
  const consulta = String(termo || "").trim().slice(0, 100);
  if (consulta.length < 2) return null;
  const arr = await fetchJson("https://api.tvmaze.com/search/shows?q=" + encodeURIComponent(consulta), 8000);
  if (!Array.isArray(arr) || !arr.length) return null;
  const validos = arr.filter(x => x && x.show && typeof x.show.name === "string" && x.show.name.trim());
  if (!validos.length) return null;
  return { texto: "📺 **Séries encontradas para “" + consulta + "”:**\n\n" + validos.slice(0, 6).map((x, i) => (i + 1) + ". " + x.show.name.trim().slice(0, 120) + (typeof x.show.premiered === "string" && /^\d{4}/.test(x.show.premiered) ? " (" + x.show.premiered.slice(0, 4) + ")" : "")).join("\n"), origem: "📺 catálogo de séries" };
}

const TODOS_TEMAS = ["bach", "esmeralda", "terracota", "roxo", "vermelho", "azul", "verde", "rosa", "dourado", "neon"];
function detectarTemaPedido(t) {
  if (/^que tema o que$/.test(t)) return { ignora: true };
  if (/^(quais temas|temas|quais cores|mudar cor|trocar cor|mudar tema|trocar tema)$/.test(t)) return { listar: true };
  if (/^(?:muda|mudar|troca|trocar|escolhe|escolher)(?:\s+de)?\s+tema(?:\s+se\s+(?:voce\s+)?quiser|\s+aleatorio)?$/.test(t)) return girar("auto-tema", TODOS_TEMAS);
  if (/\b(significa|significado|por que|porque|qual e a cor|qual a cor|bandeira|arco iris|ceu|mar|sol|sangue|planta|redacao|conversa|poco|texto|assunto)\b/.test(t) &&
      !(/\b(tema do site|tema do app|tema da tela|aparencia|interface)\b/).test(t)) return null;
  const pedeTema = /\b(tema|aparencia|visual|interface)\b/.test(t) || (/\b(?:muda|mudar|troca|trocar|coloca|colocar|bota|botar|deixa|deixar|ativa|ativar)\b.*\b(tema|cor|fundo|visual|tela)\b/).test(t);
  if (!pedeTema) return null;
  if (/\b(bach|padrao|original|fusao|hibrido)\b/.test(t)) return "bach";
  if (/\besmeralda\b/.test(t)) return "esmeralda";
  if (/\bterracota\b/.test(t)) return "terracota";
  if (/\bvermelh[oa]\b/.test(t)) return "vermelho";
  if (/\brox[oa]\b/.test(t)) return "roxo";
  if (/\bazul\b/.test(t)) return "azul";
  if (/\bverd[ea]\b/.test(t)) return "verde";
  if (/\brosa\b/.test(t)) return "rosa";
  if (/\bdourad[oa]|amarel[oa]|laranja\b/.test(t)) return "dourado";
  if (/\bneon|cyberpunk|colorid[oa]\b/.test(t)) return "neon";
  return null;
}

function detectarGeneroFilme(t) {
  if (/drama|triste|emocion/.test(t)) return ["drama", "Drama"];
  if (/aventura|epico|viagem/.test(t)) return ["aventura", "Aventura"];
  if (/acao|luta|tiro|adrenalina/.test(t)) return ["acao", "Ação"];
  if (/terror|medo|susto|horror/.test(t)) return ["terror", "Terror"];
  if (/suspense|misterio|policial|investigacao/.test(t)) return ["suspense", "Suspense"];
  if (/comedia|engracado|humor|rir/.test(t)) return ["comedia", "Comédia"];
  if (/ficcao|espaco|futuro|sci fi/.test(t)) return ["ficcao", "Ficção Científica"];
  if (/romance|amor|casal/.test(t)) return ["romance", "Romance"];
  if (/animacao|desenho|infantil/.test(t)) return ["animacao", "Animação"];
  if (/brasileir|nacional/.test(t)) return ["brasileiro", "Cinema Brasileiro"];
  return null;
}

function detectarGeneroAnime(t, raw) {
  if (/\b(18|adulto|adultos|maduro|maduros|seinen|gore|violento|maiores|pesado|sombrio)\b/.test(t) || /\+18|18\+/.test(raw)) return ["adulto", "Adultos / Maduros (+18)"];
  if (/acao|luta|shonen|batalha|porrada/.test(t)) return ["acao", "Ação / Shonen"];
  if (/terror|horror|suspense|psicologico|misterio/.test(t)) return ["terror", "Terror & Suspense"];
  if (/romance|amor|casal/.test(t)) return ["romance", "Romance"];
  if (/comedia|engracado|humor/.test(t)) return ["comedia", "Comédia"];
  if (/isekai|fantasia|magia|outro mundo/.test(t)) return ["isekai", "Fantasia & Isekai"];
  if (/esporte|futebol|volei|basquete|boxe/.test(t)) return ["esporte", "Esportes"];
  return null;
}

function detectarGeneroMusica(t) {
  if (/sertanejo|modao|sofr/.test(t)) return ["sertanejo", "Sertanejo"];
  if (/mpb|classico brasileiro|bossa/.test(t)) return ["mpb", "MPB"];
  if (/rock/.test(t)) return ["rock", "Rock"];
  if (/rap|hip hop|trap/.test(t)) return ["rap", "Rap / Hip-Hop"];
  if (/samba|pagode/.test(t)) return ["samba", "Samba / Pagode"];
  if (/funk/.test(t)) return ["funk", "Funk"];
  if (/pop/.test(t)) return ["pop", "Pop"];
  if (/eletronica|dj|edm/.test(t)) return ["eletronica", "Eletrônica"];
  if (/lofi|lo fi|estudar|relaxar/.test(t)) return ["lofi", "Lo-Fi / Estudo"];
  return null;
}

function encontrarDiaNaPrevisao(textoPrev, diaAlvo) {
  const linhas = String(textoPrev || "").split("\n");
  const alvoMap = { sabado: "sáb", domingo: "dom", segunda: "seg", terca: "ter", quarta: "qua", quinta: "qui", sexta: "sex" };
  const sig = alvoMap[diaAlvo];
  if (!sig) return "";
  return linhas.find(l => l.toLowerCase().includes("(" + sig + ")")) || "";
}

function responderAvaliacaoOuEscolha(t, textoRef, itensRef, temaRef, ctx = {}) {
  const refN = norm(textoRef);
  const itens = Array.isArray(itensRef) && itensRef.length ? itensRef : extrairItensDeTexto(textoRef);
  const temaLimpo = ehTemaInvalido(temaRef) ? "" : String(temaRef || "").trim();

  const perguntaSeEhBom = /^(?:e\s+|mas\s+)?(?:isso|isto|ele|ela|esse|essa)\s+(?:e|eh|ta|esta|fica)\s+(?:muito\s+)?(?:bom|boa|gostoso|gostosa|legal|seguro|confiavel|interessante)(?:\s+mesmo)?$/.test(t) ||
    /^(?:e\s+bom|fica\s+bom|vale\s+a\s+pena|presta|e\s+gostoso|funciona\s+bem|compensa)(?:\s+mesmo)?$/.test(t);

  if (perguntaSeEhBom) {
    if (/li o arquivo|auditoria de codigo|funcoes encontradas|codigo /.test(refN + " " + norm(temaLimpo)) && ctx.ultimoArquivo?.texto) {
      return avaliarArquivoRecente(ctx);
    }
    if (/\bmiojo\b/.test(refN + " " + norm(temaLimpo))) {
      return {
        texto: "O clássico quebra um galho rápido em 3 minutos, mas o sachê pronto tem bastante sódio — já a **versão turbinada** (com ovo, queijo e alho na manteiga) fica bem mais cremosa e saborosa!\n\nVocê prefere fazer rápido como está ou quer ideias com o que tem na geladeira?",
        origem: "🍽️ culinária"
      };
    }
    if (/\b(receita|comida|strogonoff|lamen|shawarma|tacos|pad thai|baiao|arroz|omelete|brigadeiro|curry|pudim|feijao)\b/.test(refN + " " + norm(temaLimpo))) {
      return { texto: "Fica muito bom sim! O segredo é acertar o tempo de fogo e o tempero na hora de refogar. Você já tem os ingredientes aí ou quer adaptar com o que tiver em casa?", origem: "🍽️ culinária" };
    }
    if (/\b(filmes?|animes?|series?)\b/.test(refN + " " + norm(temaLimpo))) {
      return { texto: "Vale muito a pena sim — são títulos muito bem avaliados pelo roteiro e ritmo. Você prefere algo com mais **ação**, **suspense** ou **história emocionante**?", origem: "🎬 recomendações" };
    }
    if (/\b(programacao|programar|celular|termux)\b/.test(refN + " " + norm(temaLimpo))) {
      return { texto: "Para aprender lógica, HTML/CSS, JavaScript e Python, funciona muito bem — só cansa um pouco mais na digitação sem teclado físico. Quer que eu indique os melhores apps para começar no celular?", origem: "💻 análise prática" };
    }
    if (temaLimpo) {
      return { texto: "No geral vale a pena sim para **" + temaLimpo + "**, dependendo do que você busca agora (praticidade, custo ou resultado). Qual desses pesa mais para você?", origem: "🧠 análise" };
    }
  }

  const pedeMelhorOuRec = /\b(qual\s+(?:delas|deles|dessas|desses|uma)?\s*(?:e|eh)?\s*(?:a|o)?\s*(?:melhor|mais\s+(?:facil|rapida|rapido|legal|forte|top|indicado|indicada))|qual\s+(?:voce|vc)\s+(?:recomenda|indica|prefere|escolhe|acha melhor)|(?:o que|oque)\s+(?:voce|vc)\s+(?:me\s+)?(?:recomenda|indica|sugere))\b/.test(t);

  if (pedeMelhorOuRec) {
    if (/\b(comida|comidas|receita|receitas|strogonoff|shawarma|tacos|miojo|lamen)\b/.test(refN) || itens.some(x => /strogonoff|shawarma|miojo|lamen|tacos/i.test(x))) {
      return {
        texto: "Dessa lista, depende do seu tempo:\n• **Mais certeiro e rápido:** **Strogonoff** (~20 min) ou **Miojo Turbinado** (5 min).\n• **Mais diferente:** **Shawarma Árabe** ou **Lámen Caseiro**.\n\nPrefere algo **rápido** ou **mais caprichado**?",
        origem: "🍽️ escolha recomendada"
      };
    }
    if (/\b(filme|filmes)\b/.test(refN) || itens.some(x => /interestelar|origem|parasita|batman|sonho de liberdade/i.test(x))) {
      return {
        texto: "Dessa lista de filmes:\n• **Emoção e ficção épica:** **Interestelar (2014)**.\n• **Suspense inteligente:** **Parasita (2019)** ou **A Origem (2010)**.\n• **Drama clássico:** **Um Sonho de Liberdade (1994)**.\n\nQual estilo combina mais com você hoje?",
        origem: "🎬 escolha recomendada"
      };
    }
    if (/\b(anime|animes)\b/.test(refN) || itens.some(x => /berserk|monster|devilman|vinland|attack on titan|jujutsu/i.test(x))) {
      return {
        texto: "Dessa lista de animes:\n• **Suspense realista e psicológico:** **Monster** (ou **Death Note**).\n• **Ação pesada com história profunda:** **Vinland Saga** ou **Berserk (1997)**.\n\nPrefere mais tensão psicológica ou combate?",
        origem: "⛩️ escolha recomendada"
      };
    }
    if (itens.length >= 2) {
      return { texto: "Dessa lista, **" + itens[0] + "** e **" + itens[1] + "** são as escolhas mais fortes para começar. Prefere ir pelo lado mais prático ou mais completo?", origem: "🧠 recomendação" };
    }
    return { texto: "Posso te recomendar **filmes**, **séries**, **animes**, **músicas**, **comidas/receitas** ou **jogos**. Qual categoria você quer agora?", origem: "✨ recomendações" };
  }

  return null;
}

function autoRevisarErroAnterior(t, ctx) {
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  if (h.length < 2) return null;
  const ultBot = [...h].reverse().find(m => m && m.type !== "user" && m.text)?.text || "";
  const botErrouAntes = /Em dia de chuva dormir|Não captei|Não peguei|Faltou um pouco de contexto|Não achei novos resultados confiáveis|Avaliar uma escolha antiga|me diga um pouquinho mais do que você quer ver sobre essa parte|o que você quer saber ou ajustar|Ainda estamos (?:decidindo )?entre|Seguindo no assunto de|Estamos em \*\*[^*]+\*\*/i.test(ultBot);

  if (botErrouAntes && /^(?:oxe+|uai+|ue+|que\??|oi\??|como assim\??|nao entendi|viajou)$/.test(t)) {
    const ant = recuperarUltimoAssuntoReal(h, t);
    return {
      texto: "Perdão, minha resposta anterior saiu do ponto ali" +
        (ant ? " (depois de **“" + ant.pergunta + "”**)" : "") +
        ". Pode perguntar direto o que você quer agora que eu respondo certinho!",
      origem: "🔄 auto-revisão",
      ultimoTema: ""
    };
  }
  return null;
}

async function responderSobreCitacao(t, raw, ctx) {
  const alvo = String(ctx.alvo || "").trim();
  if (!alvo) return null;

  if (/^===\s*(?:CONVERSA|CENTRAL)/i.test(alvo) || /👤 Você:[\s\S]*🧠 BACH:/i.test(alvo)) {
    if (/\b(copia|copiar)\b/.test(t)) {
      return { texto: "Aqui está o registro citado completo:\n\n" + wrapCodeFence(alvo, "txt"), origem: "📋 cópia da citação" };
    }
    return {
      texto: "📋 Isso é um **registro exportado de conversa**.\n\nSe quiser **auditar os erros** dele digite `/auditar`, ou mande uma dessas perguntas aqui direto que eu respondo!",
      origem: "📄 log de conversa",
      ultimoTema: ""
    };
  }

  const ctxCitPraticas = {
    ...ctx,
    ultimoBot: alvo,
    session: { ...(ctx.session || {}), lastBotQuestion: alvo }
  };

  if (Praticas.extrairPedidoLocal?.(raw, ctxCitPraticas)) {
    const locCit = await Praticas.buscarLocal(raw, ctxCitPraticas);
    if (locCit) return locCit;
  }

  const alvoN = norm(alvo);
  const trecho = alvo.replace(/\s+/g, " ").slice(0, 120);
  const retic = alvo.length > 120 ? "..." : "";
  const citCtx = encontrarContextoDaCitacao(ctx.history, alvo);
  const origemUser = citCtx?.perguntaQueGerou || "";
  const ehSaudOuCurta = /^(?:oi|ola|e ai|bom dia|boa tarde|boa noite|opa|salve|raiada|liga leve|sim|nao)$/i.test(norm(origemUser));
  const ehGrandeOuCod = origemUser.length > 100 || (/<[a-z]|const\s+|function\s+|import\s+|👤 Você:|🧠 BACH:/i).test(origemUser);
  const origemLimpa = (!ehSaudOuCurta && !ehGrandeOuCod) ? origemUser : "";
  const itensCitados = extrairItensDeTexto(alvo);
  const candTema = extrairTemaDeResposta(alvo) || origemLimpa || ctx.ultimoTema || "";
  const temaCit = ehTemaInvalido(candTema) ? "" : candTema;

  if (/^(?:respondeu certo|ta certo|esta certo|voce falou o certo ou esta errado|falou o certo ou esta errado|certo ou errado|isso ta certo)$/.test(t)) {
    return avaliarRespostaCitada(alvo, origemLimpa, temaCit);
  }

  const prDireto = await Praticas.handleAsync(raw, ctxCitPraticas);
  if (prDireto) return prDireto;

  if (/usou\s+termux\s+ou\s+acode|travou em alguma parte/i.test(alvoN)) {
    if (/\btermux\b/.test(t)) {
      return {
        texto: "Boa! O **Termux** dá muita liberdade no celular (Python, Node, Git direto no terminal). Você já conseguiu rodar algum projeto nele ou travou em alguma parte — tipo permissão, pacotes ou digitação?",
        origem: "💻 conversa",
        ultimoTema: "programação no Termux"
      };
    }
    if (/\bacode\b/.test(t)) {
      return {
        texto: "Legal! O **Acode** é bem prático no celular para editar HTML/CSS/JS com destaque de sintaxe. Já tentou criar algum site ou app nele?",
        origem: "💻 conversa",
        ultimoTema: "programação no Acode"
      };
    }
  }

  const univCit = SabedoriaUniversal.handle(raw, { ultimoTema: temaCit || alvo.slice(0, 120), session: ctx.session, history: ctx.history });
  if (univCit) return univCit;

  if (/\b(copia|copiar|manda de novo|manda inteiro|codigo)\b/.test(t) && !(/\b(bom|ruim|erro|melhor)\b/).test(t)) {
    return { texto: "Aqui está o trecho citado completo para copiar:\n\n" + wrapCodeFence(alvo, "txt"), origem: "📋 cópia da citação" };
  }
  if (/^(?:sair|fechar|parar|nao quero|nao preciso|nada|deixa|deixa quieto|esquece|nenhum|nenhuma|nao obg|nao obrigado|ta bom)$/.test(t)) {
    return { texto: "Tranquilo! Fechamos esse assunto então. Qual outro tema ou dúvida você quer ver agora?", origem: "💬 conversa", ultimoTema: "" };
  }

  if (/\b(bom dia|boa tarde|boa noite|como esta seu dia|como voce esta|tudo certo por ai)\b/.test(alvoN)) {
    if (/\b(bem|otim|tranquil|de boa|suave|tudo)\b/.test(t)) {
      return {
        texto: /\be\s+(?:ai|por ai|voce|com voce|o seu|o teu|a sua)\b/.test(t)
          ? "O meu está ótimo também" + (ctx.nome ? ", " + ctx.nome : "") + "! Em que posso te ajudar hoje?"
          : "Que bom! Se precisar de alguma ajuda hoje, é só falar.",
        origem: "💬 conversa",
        ultimoTema: ""
      };
    }
  }

  if (citCtx?.citouCodigoOuArquivo && ctx.ultimoArquivo?.texto) {
    if (/\b(bom|boa|vale a pena|presta|qualidade|melhor|melhorar|acha|erros?)\b/.test(t)) {
      return avaliarArquivoRecente(ctx);
    }
    if (/\b(o que tem|tem o que|o que diz|resume|resuma|explica|sobre o que e)\b/.test(t)) {
      return { usarMenteTexto: true, ultimoTema: "código " + (ctx.ultimoArquivo.nome || "arquivo") };
    }
  }

  if (((/\b(recebi o registro|guardei em|textos\/|codigos\/)\b/i).test(alvo) || ctx.ultimoArquivo?.texto) &&
      (/\b(o que tem|tem o que|o que diz|resume|resuma|explica|sobre o que e)\b/).test(t) &&
      (/\b(texto|arquivo|ele|isso|aqui)\b/).test(t)) {
    return { usarMenteTexto: true, ultimoTema: "" };
  }

  const avEsc = responderAvaliacaoOuEscolha(t, alvo, itensCitados, temaCit, ctx);
  if (avEsc) return { ...avEsc, ultimoTema: temaCit };

  if (/\b(analis[ae]|analiz[ae]|olha|ve|veja)\b.*\b(oq|o que)\b.*\b(disse|falou|respondeu)\b/.test(t)) {
    return analisarUltimaRespostaBot(ctx);
  }

  if (/tentando programar|programar algo no celular|linguagem comecar/.test(alvoN)) {
    if (/\b(ja tentei|tentei|sim|ja)\b/.test(t) && !(/\b(nao|nunca)\b/).test(t)) {
      return { texto: "Que massa! E como foi tentando pelo celular — usou **Termux**, **Acode** ou algum editor online? Travou em alguma parte específica?", origem: "💻 conversa", ultimoTema: "programação no celular" };
    }
    if (/\b(ainda nao|nao tentei|nunca|nao|escolhendo)\b/.test(t)) {
      return { texto: "Para começar leve no celular sem dor de cabeça, **HTML/CSS + JavaScript** (testando direto aqui no `/executar` ou `/preview`) ou **Python no Termux** são os melhores caminhos. Qual te chama mais atenção?", origem: "💻 conversa", ultimoTema: "programação no celular" };
    }
    if (/\bcelular\b/.test(t)) {
      return { texto: "No celular dá para ir bem longe com **Acode** (para HTML/CSS/JS) e **Termux** (para Python/Node/Git). Quer que eu te passe um guia rápido de instalação ou um primeiro exercício?", origem: "💻 conversa", ultimoTema: "programação no celular" };
    }
  }

  if (/^(?:(?:certo|ok|blz|beleza|sim|entao|pode)\s+)?(?:pesquis\w*|procur\w*|busc\w*)(?:\s+(?:sobre\s+)?(?:isso|isto|esse assunto|esse tema|ai|aqui|por favor|pfv))?$/.test(t)) {
    const temaPesq = temaCit || recuperarUltimoAssuntoReal(ctx.history, raw)?.pergunta || "";
    if (temaPesq) return { pesquisarTema: temaPesq, ultimoTema: temaPesq };
  }

  if (/\b(lembra disso|lembra desse|o que (?:a gente|nos|voce) (?:falou|falamos|estava falando)|do que (?:estavamos|agente tava) falando|como chegamos|sobre o que era|qual era o assunto|resume o que falamos)\b/.test(t)) {
    const resumoLinha = citCtx?.linhaTempo?.length ? "\n\n**Fio da nossa conversa até aqui:**\n• " + citCtx.linhaTempo.join("\n• ") : "";
    return {
      texto: "🧠 **Lembro sim!** Naquela parte da conversa" + (origemLimpa ? ", você tinha falado/perguntado: **“" + origemLimpa + "”**" : "") + " e eu respondi sobre:\n> “" + trecho + retic + "”" + resumoLinha + "\n\nQuer retomar desse ponto ou aprofundar alguma parte?",
      origem: "🧠 memória da conversa",
      ultimoTema: temaCit
    };
  }

  if (/^(?:mas\s+)?(?:eu\s+)?(?:ja\s+)?(?:falei|disse|respondi|mandei|escrevi)\b/.test(t) || (/\b(nao leu|perdeu o fio|estava respondendo|to respondendo)\b/).test(t)) {
    const alvoReal = origemLimpa || recuperarUltimoAssuntoReal(ctx.history, raw)?.pergunta || "";
    if (alvoReal) {
      const pr = await Praticas.handleAsync(alvoReal, ctx);
      if (pr) return pr;
      return { texto: "Verdade — naquele ponto você tinha mandado: **“" + alvoReal + "”**. Quer que eu responda isso com mais detalhes agora?", origem: "🧠 retomada de contexto" };
    }
  }

  if (/\b(oq vc errou|o que voce errou|oque voce errou|qual erro|por que (?:voce|vc) (?:disse|falou|respondeu) isso)\b/.test(t)) {
    return { texto: (origemLimpa ? "Naquele momento, você mandou **“" + origemLimpa + "”** e minha resposta fugiu do que você queria." : "Minha resposta sobre **“" + trecho + retic + "”** acabou saindo fora do ponto.") + " Me diga em uma frase direta o ponto certo que eu ajusto na hora!", origem: "🔄 auto-revisão" };
  }

  if (/^(?:o que|oque)\s+(?:eu\s+)?(?:poderia|posso|devo|daria\s+para)\s+(?:mandar|perguntar|falar|pedir|testar)(?:\s+agora|\s+aqui)?$/.test(t)) {
    if (itensCitados.length) return { texto: "Você pode pedir detalhes de qualquer item dessa lista (ex.: `me fala sobre " + itensCitados[0] + "`), perguntar qual é o melhor ou puxar outro assunto!", origem: "💡 sugestões" };
    return { texto: "Você pode comentar o que achou, pedir para eu aprofundar sem resumir ou mandar outro tema (mecânica, YouTube, GitHub, músicas, receitas, viagens ou apps `/app`)!", origem: "💡 o que mandar" };
  }

  if (itensCitados.length && /^(?:fala sobre|me fala sobre|conta sobre|detalhes de|sinopse de|receita de|o que e|qual e)\s+(.+)$/i.test(t)) {
    const mEscolha = t.match(/^(?:fala sobre|me fala sobre|conta sobre|detalhes de|sinopse de|receita de|o que e|qual e)\s+(.+)$/i);
    const qItem = mEscolha ? mEscolha[1].trim() : "";
    const idxMap = { primeiro: 0, "1": 0, segundo: 1, "2": 1, terceiro: 2, "3": 2, quarto: 3, "4": 3, quinto: 4, "5": 4 };
    const escolhido = Object.hasOwn(idxMap, qItem) ? itensCitados[idxMap[qItem]] : itensCitados.find(x => norm(x).includes(qItem)) || qItem;
    if (escolhido) return { pesquisarTema: escolhido + (/anime|filme|serie/i.test(alvoN) ? " sinopse detalhes" : " detalhes"), ultimoTema: escolhido, aprofundarOpts: { semResumir: true } };
  }

  if (/\b(sem resumir|nao resum|fala completo|manda completo|explica melhor|explica isso|o que (?:voce|vc) (?:quis dizer|disse|falou)|detalha|detalhe|aprofunde|aprofunda|como assim)\b/.test(t) && t.split(" ").length <= 14) {
    if (/\b(clima|previsao|tempestade|chuva|nublado|temperatura)\b/.test(alvoN)) {
      return { texto: "🌤️ **Detalhes da previsão citada:**\n\n" + alvo + "\n\n• **Sensação térmica** considera umidade e vento.\n• **% de chuva** indica probabilidade de chuva naquele dia.", origem: "🌤️ explicação completa" };
    }
    if (temaCit) {
      const jaMostradas = alvo.split(/\n+/).map(l => l.replace(/^[•\-*\s]+/, "").trim()).filter(l => l.length > 20);
      return { pesquisarTema: temaCit, ultimoTema: temaCit, aprofundarOpts: { aprofundar: true, semResumir: true, excluirFrases: jaMostradas } };
    }
    return { texto: "📌 **Contexto daquela fala:**\n" + (origemLimpa ? "• Sua pergunta: **“" + origemLimpa + "”**\n" : "") + "• Resposta: “" + trecho + retic + "”\n\nQual parte específica dela você quer que eu explique melhor?", origem: "💬 explicação da citação" };
  }

  if (/\b(clima|previsao|tempestade|chuva|nublado|temperatura|sair de moto|plano)\b/.test(alvoN)) {
    const mDia = t.match(/\b(sabado|domingo|segunda|terca|quarta|quinta|sexta|hoje|amanha)\b/);
    const prevHist = extrairPrevisaoDoHistorico(ctx.history) || alvo;
    const linhaDia = mDia ? encontrarDiaNaPrevisao(prevHist, mDia[1]) : "";
    if (/\b(vou sair|sair|ir|viajar|passear|andar de moto|pegar estrada)\b/.test(t) || mDia) {
      const ehMoto = /\bmoto\b/.test(t + " " + alvoN);
      return {
        texto: (linhaDia ? "📅 **Para " + mDia[1] + ", a previsão marca:**\n" + linhaDia.replace(/^•\s*/, "") + "\n\n" : "") +
          (/\b(tempestade|chuva)\b/i.test(linhaDia || alvo)
            ? "⛈️ Como há chance de chuva/tempestade, leve capa/guarda-chuva" + (ehMoto ? " e redobre o cuidado na pista molhada de moto" : "") + "."
            : "🌤️ O tempo parece favorável para sair!"),
        origem: "🌤️ plano + clima"
      };
    }
    if (/\bdormir\b/.test(t) && /chuva|tempestade/.test(alvoN)) {
      return { texto: "Haha, justo demais 😂 Em dia de chuva dormir ganha de quase qualquer programa mesmo!", origem: "💬 conversa" };
    }
  }

  if (/^(?:serio|jura|mesmo|nao entendi|gostei|legal|daora|massa|show|top|bom|boa|interessante|nao concordo|discordo|verdade|concordo|sim|nao)(?:\s+ne)?$/.test(t)) {
    if (/animes|filmes|series|recomend/i.test(alvoN) && itensCitados.length) {
      return { texto: "Que bom que curtiu! Dessa lista" + (itensCitados.length >= 2 ? " (**" + itensCitados[0] + "**, **" + itensCitados[1] + "**...)" : "") + ", qual te chamou mais atenção?", origem: "💬 sobre a citação", ultimoTema: temaCit };
    }
    return { texto: (origemLimpa ? "Retomando sobre **“" + origemLimpa.slice(0, 60) + "”**: " : "") + "quer que eu aprofunde algum detalhe disso ou seguimos para outro ponto?", origem: "💬 sobre a citação", ultimoTema: temaCit };
  }

  if (t.split(" ").length <= 12 && !(/\b(pesquise|pesquisa|procure|quem foi|o que e)\b/).test(t)) {
    return { texto: (temaCit ? "Sobre **" + temaCit + "**: " : "Sobre essa mensagem: ") + "o que você quer saber ou ajustar exatamente a partir dela?", origem: "💬 contexto", ultimoTema: temaCit };
  }
  return null;
}

/* ---------- Contexto Vivo da Conversa (SEM precisar marcar ↩) ---------- */

async function responderContextoConversa(t, s, ctx) {
  const autoRev = autoRevisarErroAnterior(t, ctx);
  if (autoRev) return autoRev;

  if (/^(?:sair|fechar|encerrar|parar|voltar)$/.test(t) ||
      /^(?:(?:eu\s+)?(?:quero|queria|vamos|bora|pode|pode\s+ser)\s+)?(?:mudar|muda|mude|trocar|troca|troque)\s+(?:o\s+|de\s+)?assunto\??$/.test(t) ||
      /^(?:outro\s+assunto|esquece\s+esse\s+assunto|deixa\s+esse\s+assunto)$/.test(t)) {
    return { texto: "Fechado, saímos desse assunto! Sobre o que você quer falar ou fazer agora?", origem: "💬 conversa", ultimoTema: "" };
  }

  if (/^(?:(?:voce|vc)\s+)?(?:fez|realizou|fez\s+mesmo)?\s*(?:a\s+)?(?:pesquisa|busca)\s+(?:nele|nela|la|lá|nisso|no\s+github|no\s+youtube)?$/.test(t) ||
      /^(?:voce|vc)\s+(?:pesquisou|buscou|olhou|abriu)\s+(?:nele|nela|la|lá|isso|mesmo)$/.test(t)) {
    const ultBotTxt = String(ctx.ultimoBot || "");
    const topicNow = String(ctx.session?.lastTopic || ctx.ultimoTema || "");
    if (/^github\b/i.test(topicNow) || /Repositórios e scripts no GitHub|Arquivos encontrados:/i.test(ultBotTxt)) {
      return {
        texto: "Sim — consultei direto a **API oficial do GitHub** buscando repositórios reais com esse termo (ordenados por estrelas) e listei os arquivos da raiz do primeiro projeto.\n\nVocê pode dizer **`abrir README.md`** (ou `abrir 2`, `abrir 3`...) para eu ler os arquivos direto aqui!",
        origem: "🐙 confirmação GitHub",
        ultimoTema: topicNow
      };
    }
    if (/^youtube\b/i.test(topicNow) || /YouTube/i.test(ultBotTxt)) {
      return {
        texto: "Sim — disparei a busca para o **YouTube** com esse termo. Se quiser outro vídeo ou assunto, é só mandar `busca no youtube ...`!",
        origem: "📺 confirmação YouTube",
        ultimoTema: topicNow
      };
    }
    return {
      texto: "Sim — consultei as fontes online disponíveis para trazer essa resposta. Quer que eu busque outro termo ou aprofunde algum detalhe?",
      origem: "🌐 confirmação de pesquisa"
    };
  }

  const qPend = norm(ctx.session?.lastBotQuestion || "");
  if (/usou\s+termux\s+ou\s+acode|travou em alguma parte/.test(qPend)) {
    if (t === "termux" || /\busei (?:o )?termux\b/.test(t)) {
      return {
        texto: "Boa! O **Termux** dá muita liberdade no celular (Python, Node, Git direto no terminal). Você já conseguiu rodar algum projeto nele ou travou em alguma parte — tipo permissão, pacotes ou digitação?",
        origem: "💻 conversa",
        ultimoTema: "programação no Termux"
      };
    }
    if (t === "acode" || /\busei (?:o )?acode\b/.test(t)) {
      return {
        texto: "Legal! O **Acode** é bem prático no celular para editar HTML/CSS/JS com destaque de sintaxe. Já tentou criar algum site ou app nele?",
        origem: "💻 conversa",
        ultimoTema: "programação no Acode"
      };
    }
  }

  if (/\b(cria|crie|criar|faz|faca|gera|gere|manda|mandar)\b/.test(t) && (/\b(codigos?|site)\b/).test(t) &&
      ctx.history?.slice(-6).some(m => m && m.type !== "user" && (/Como fazer uma IA do zero|Passo \d+ —/i).test(String(m.text || "")))) {
    return criarSiteIAChatStarter();
  }

  const mFalando = t.match(/^(?:(?:nos|a gente)\s+)?(?:estamos|estavamos|to|estou)\s+falando\s+(?:sobre|de|do|da)\s+(.+)$/) ||
    t.match(/^o\s+assunto\s+(?:e|eh|era)\s+(.+)$/);
  if (mFalando) {
    const temaReal = mFalando[1].trim();
    const univM = SabedoriaUniversal.handle(temaReal, { ultimoTema: temaReal, session: ctx.session, history: ctx.history });
    if (univM) return univM;
    const prM = await Praticas.handleAsync(temaReal, ctx);
    if (prM) return prM;
    return { pesquisarTema: temaReal, ultimoTema: temaReal };
  }

  if (/^(?:mano|cara|vei|veio)$/.test(t)) {
    return { texto: "Tô aqui! Manda direto o que você quer saber ou conversar agora.", origem: "💬 conversa" };
  }
  if (/^(?:o\s+que|oq)\s+(?:voce|vc)\s+nao\s+(?:pegou|entendeu|captou)\??$|^de\s+forma\s+direta\s+ok$/.test(t)) {
    return { texto: "Acabei me perdendo na pergunta anterior — me manda só o tema ou pergunta direta aqui que eu respondo certinho!", origem: "🔄 ajuste de diálogo", ultimoTema: "" };
  }
  if (/^(?:respondeu certo|voce falou o certo ou esta errado|falou o certo ou esta errado)$/.test(t)) {
    const h = Array.isArray(ctx.history) ? ctx.history : [];
    const ultResp = [...h].reverse().find(m => m && m.type !== "user" && m.text && !(/Fugiu do ponto|Não peguei/i).test(m.text))?.text || ctx.ultimoBot;
    const avR = avaliarRespostaCitada(ultResp, "", ctx.ultimoTema);
    if (avR) return avR;
  }

  if (/^(?:ta|esta)\s+respondendo\b|\b(?:falei uma coisa e (?:voce|vc) (?:falou |respondeu )?outra|nao sabe ter dialogos?|sem dialogo|respondeu outra coisa|nada a ver com o que falei|vc respondeu nada a ver)\b/.test(t)) {
    return {
      texto: "Você tem razão — perdi o fio da sua fala ali e acabei respondendo outra coisa. Pode mandar direto em uma frase o que você quer ver agora que eu respondo no ponto!",
      origem: "🔄 ajuste de diálogo",
      ultimoTema: ""
    };
  }

  if (/^(?:analis[ae]|analiz[ae]|olha|ve|veja|rev[eê])\s+(?:o\s+que|oq)\s+(?:voce|vc)\s+(?:disse|falou|respondeu|mandou)$/.test(t) ||
      (/\b(?:analis[ae]|analiz[ae])\s+(?:a\s+)?(?:sua\s+)?(?:ultima\s+)?resposta\b/).test(t)) {
    const analise = analisarUltimaRespostaBot(ctx);
    if (analise) return analise;
  }

  if (/^(?:apagar|excluir|deletar)\s+(?:o\s+|um\s+)?(?:arquivo|arquivos|codigo|codigos)$/.test(t)) {
    return { texto: "🗑️ Para apagar um arquivo salvo, veja os nomes com `/arquivos` e depois digite **`/apagar nome_do_arquivo`**.", origem: "📁 arquivos" };
  }

  if (ctx.ultimoArquivo?.texto && (/\b(o que tem|tem o que|o que diz|resume|resuma|sobre o que e)\b/).test(t) && (/\b(texto|arquivo|ele|isso|aqui)\b/).test(t)) {
    return { usarMenteTexto: true, ultimoTema: "" };
  }

  if (/^(?:e\s+|mas\s+)?(?:isso|isto|ele|esse codigo|este codigo|esse arquivo)\s+(?:e|eh|ta|esta)\s+(?:muito\s+)?(?:bom|boa|bom mesmo|legal)(?:\s+mesmo)?$/.test(t) ||
      /^(?:e\s+bom|vale\s+a\s+pena|presta)(?:\s+mesmo)?$/.test(t)) {
    if (arquivoFoiEnviadoRecentemente(ctx)) {
      const avArq = avaliarArquivoRecente(ctx);
      if (avArq) return avArq;
    }
  }

  if (/\b(?:te mandei|mandei|enviei)\s+(?:um\s+)?(?:texto|codigo|log|historico)\b/.test(t) && (/\b(?:manda isso|respondeu isso|responde isso|errado)\b/).test(t)) {
    return {
      texto: "Verdade — agora textos longos e códigos ficam salvos certinho como arquivo e você já pode perguntar direto “isso é bom?”, “explica” ou “revisa”.",
      origem: "🔄 auto-revisão",
      ultimoTema: ""
    };
  }

  const ultBot = String(ctx.ultimoBot || "").trim();
  const itensUlt = ctx.session?.lastItems?.length ? ctx.session.lastItems : extrairItensDeTexto(ultBot);
  const rawTemaUlt = ctx.session?.lastTopic || ctx.ultimoTema || extrairTemaDeResposta(ultBot) || "";
  const temaUlt = ehTemaInvalido(rawTemaUlt) ? "" : rawTemaUlt;

  const avEsc = responderAvaliacaoOuEscolha(t, ultBot, itensUlt, temaUlt, ctx);
  if (avEsc) return avEsc;

  if (/^(?:isso|isto)\s+(?:e|eh)\s+(?:bom|boa)$|^e\s+bom$/.test(t)) {
    return {
      texto: "Depende do que você está avaliando — você está perguntando sobre algum código que mandou, um produto ou alguma ideia específica?",
      origem: "💬 clareza"
    };
  }

  const antReal = recuperarUltimoAssuntoReal(ctx.history, s);
  const temaFollowLimpo = temaUlt || (antReal && !ehTemaInvalido(antReal.pergunta) ? antReal.pergunta : "");

  const univCtx = SabedoriaUniversal.handle(s, { ultimoTema: temaFollowLimpo, session: ctx.session, history: ctx.history });
  if (univCtx) return univCtx;

  if (temaFollowLimpo && (
      /^(?:me\s+)?(?:mostr[ae]|fal[ae]|diz|diga|pass[ae]|manda)\s+(?:os\s+|as\s+|d[eo]s?\s+)?(precos?|valores?|modelos?|marcas?|nomes?|opcoes?|exemplos?|detalhes?)(?:\s+deles|\s+delas|\s+disso)?$/.test(t) ||
      /^(?:e\s+)?(?:o|os)?\s*(?:precos?|valores?)$|^quanto\s+(?:custa|custam|ta|esta)$|^onde\s+(?:comprar|achar|encontrar)$|^quais\s+(?:sao\s+)?(?:os\s+)?(?:precos?|valores?|modelos?|marcas?)$/.test(t))) {
    const foco = /\b(preco|precos|valor|valores|custa|custam)\b/.test(t) ? "preços e faixas de valor "
      : /\b(onde)\b/.test(t) ? "onde comprar "
      : /\b(modelo|modelos|marca|marcas)\b/.test(t) ? "melhores modelos e marcas "
      : "detalhes ";
    const baseLimpa = temaFollowLimpo.replace(/^(?:qual|quais|como|onde|me mostre|e preciso comprar)\s+/i, "").replace(/[?!.]+$/, "").trim();
    return {
      pesquisarTema: (foco + baseLimpa + " 2026").trim(),
      ultimoTema: baseLimpa,
      aprofundarOpts: { semResumir: true }
    };
  }

  if (temaFollowLimpo && /^(?:explica|fala|resume)\s+(?:mais\s+)?(?:simples|facil|de forma simples|resumido)$/.test(t)) {
    const temaSimples = String(temaFollowLimpo).trim().slice(0, 180);
    const respostaLocal = Fatos.responder(temaSimples);
    if (respostaLocal) {
      return {
        texto: respostaLocal,
        origem: "📘 explicação baseada na base local",
        ultimoTema: temaSimples
      };
    }
    return {
      pesquisarTema: "Explique de forma simples, com exemplo prático: " + temaSimples,
      ultimoTema: temaSimples,
      aprofundarOpts: { aprofundar: true, semResumir: true }
    };
  }

  if (/^(?:nao quero|nao preciso|deixa quieto|esquece|nao obg|nao obrigado)$/.test(t)) {
    return { texto: "Tranquilo! Fechamos esse assunto então. Se quiser perguntar ou conversar sobre outra coisa, é só mandar.", origem: "💬 conversa", ultimoTema: "" };
  }

  const mApr = t.match(/^(?:aprofund[ae]\w*|detalh[ae]\w*|foca|foque)\s+(?:no|na|nos|nas|em|sobre)\s+(.+)$/);
  if (mApr && temaUlt) {
    const foco = mApr[1].trim();
    if (norm(temaUlt).includes(foco) || foco.split(" ").length <= 2) {
      return {
        pesquisarTema: norm(temaUlt).includes(foco) ? temaUlt + " vantagens desafios dicas praticas" : temaUlt + " " + foco,
        ultimoTema: temaUlt,
        aprofundarOpts: { aprofundar: true, semResumir: true }
      };
    }
  }

  if (/^(?:o que|oque)\s+(?:voce|vc)\s+(?:disse|falou|respondeu|quis dizer)(?:\s+(?:antes|ai|agora))?$/.test(t) ||
      /^(?:explica|fala|manda|responde)\s+(?:completo|tudo|sem resumir|direito)$/.test(t) ||
      (/\b(?:sem resumir|nao resume|nao resuma|so resumiu|para de resumir)\b/).test(t)) {
    if (/\bso resumiu\b/.test(t) && temaUlt) {
      return {
        pesquisarTema: temaUlt,
        aprofundarOpts: { aprofundar: true, semResumir: true, excluirFrases: ultBot.split(/\n+/).map(l => l.replace(/^[•\-*\s]+/, "").trim()).filter(l => l.length > 20) }
      };
    }
    if (antReal) {
      const u1 = SabedoriaUniversal.handle(antReal.pergunta, { ultimoTema: temaUlt, session: ctx.session, history: ctx.history });
      if (u1) return u1;
      const pr = await Praticas.handleAsync(antReal.pergunta, ctx);
      if (pr) return pr;
    }
    if (ultBot) {
      return { texto: "📋 **Aqui está o que eu respondi por completo:**\n\n" + ultBot, origem: "💬 resposta completa" };
    }
  }

  if (/^(?:resolva|resolve|responda|responde|responde direito|responde isso|tenta de novo|refaz)$/.test(t)) {
    if (antReal) {
      const u1 = SabedoriaUniversal.handle(antReal.pergunta, { ultimoTema: temaUlt, session: ctx.session, history: ctx.history });
      if (u1) return u1;
      const pr = await Praticas.handleAsync(antReal.pergunta, ctx);
      if (pr) return pr;
      const racAnt = RaciocinioIA.processar?.(antReal.pergunta, ctx);
      if (racAnt) return racAnt;
      return { pesquisarTema: antReal.pergunta, ultimoTema: antReal.pergunta };
    }
    return { texto: "Pode mandar o problema ou pergunta que você quer que eu resolva agora!", origem: "💬 conversa" };
  }

  if (/^(?:o que eu faco(?:\s+bach)?|me diga|me diz|diz ai|e agora|como assim|mas ja escrevi|ja escrevi|ja falei|ajuda bach)$/.test(t)) {
    const recentes = recuperarUltimasMensagensUser(ctx.history, 4, s);
    if (recentes.length) {
      for (const msgAnt of recentes) {
        const u1 = SabedoriaUniversal.handle(msgAnt, { ultimoTema: temaUlt, session: ctx.session, history: ctx.history });
        if (u1) return u1;
        const pr1 = await Praticas.handleAsync(msgAnt, ctx);
        if (pr1) return pr1;
      }
      return { texto: "Sobre **“" + recentes[0] + "”** — me diga um detalhe a mais do que está acontecendo agora para eu te dar a solução exata!", origem: "🧠 retomada de contexto" };
    }
  }

  if (/^(?:pelo visto vai chover|vai chover mesmo|muita chuva|ta chovendo muito|ta chovendo aqui(?:\s+o que eu faco)?|chovendo aqui(?:\s+o que eu faco)?)$/.test(t) ||
      (/\bchovendo\b/.test(t) && /\bo que eu faco\b/.test(t))) {
    const prevHist = extrairPrevisaoDoHistorico(ctx.history);
    if (/\bo que eu faco\b/.test(t)) {
      return { texto: "🌧️ **Se está chovendo forte aí agora:**\n• **Se for sair de moto:** espere diminuir, use capa e redobre a atenção na frenagem.\n• **Em casa:** desconecte eletrônicos se houver raios.", origem: "🌧️ chuva & dicas" };
    }
    return { texto: prevHist ? "Pois é — a previsão marca chuva! Se tiver que sair, já deixe capa ou guarda-chuva à mão." : "Se fechou para chuva vale prevenir! Quer que eu veja a previsão de 7 dias para sua cidade?", origem: "🌦️ clima & conversa" };
  }

  if (/\b(flertando|cantada|tava dando em cima|dando em cima de vc|dando em cima de voce|gostando de vc|apaixonado por vc)\b/.test(t)) {
    return { texto: "Haha, agora eu saquei! 😄 Mandou bem no bom humor — como eu sou uma IA não consigo corresponder de verdade, mas sigo aqui pro papo!", origem: "😄 conversa" };
  }
  if (/^(?:entendi|entendi tudo|saquei|compreendi)$/.test(t)) {
    const foco = temaUlt;
    return { texto: foco ? "Ótimo — se quiser aprofundar mais em **" + foco + "** ou mudar de assunto, é só dizer." : "Perfeito! Sobre o que quer falar agora?", origem: "💬 conversa" };
  }
  if (/^dormir(?:\s+kkk+)?$/.test(t)) {
    return { texto: "Haha, descansar também é um ótimo plano! 😂 Se precisar de algo antes de dormir, é só chamar.", origem: "💬 conversa" };
  }

  return null;
}

function resolverEscolhaOuDilema(t, raw) {
  if (raw.startsWith("/") || (/\b(converter|km|metros|kg|gramas|celsius|fahrenheit|pesquise|codigo)\b/).test(t)) return null;
  const mDuv = t.match(/^(?:to|estou|tou)\s+em\s+duvida\s+(?:se|entre)\s+(.+)$/) ||
    t.match(/^(?:voce acha que )?(?:eu\s+)?(?:devo|vale a pena|e melhor)\s+(.+?)\s+ou\s+(.+)$/);
  if (mDuv && mDuv[2]) {
    return {
      texto: "⚖️ **Análise para decidir: " + mDuv[1].trim() + " vs " + mDuv[2].trim() + "**\n\n" +
        "**1. Custo de reversão:** qual opção é mais fácil de corrigir se não der certo?\n" +
        "**2. Retorno em 6 meses:** qual constrói resultado duradouro?\n" +
        "**3. Rotina atual:** qual cabe no seu tempo e orçamento hoje?\n\n" +
        "Me conta o contexto de cada uma que eu comparo os prós e contras exatos!",
      origem: "🧠 apoio à decisão"
    };
  }
  return null;
}

/* ---------- Follow-ups fundamentados em síntese de evidências ---------- */

function responderSobreSinteseEvidencia(raw,ctx={}){
  const evidence=ctx.evidenceSynthesis;
  if(!evidence||typeof evidence.formatted!=="string"||!evidence.formatted.trim())return null;
  const t=norm(raw);
  const asksAboutEvidence=/\b(fontes?|trechos?|cita[cç][oõ]es?|dados|valor|valores|n[uú]meros?|diferenc\w*|diverg\w*|contradi[cç][oõ]es?|corrobor\w*|confirma\w*|confirmou|qual das|qual deles|qual delas|de onde|por que|porque|certeza|verdade|correto|correta|certo|certa|inconsist\w*|discord\w*|mesmo dado|essa afirma[cç][aã]o|esse dado|esse valor)\b/.test(t);
  if(!asksAboutEvidence)return null;
  const conflictCount=Number(evidence.summary?.conflictCount)||0;
  const corroboratedCount=Number(evidence.summary?.corroboratedCount)||0;
  const caveat=conflictCount>0
    ?"\n\n**O que posso concluir:** há "+conflictCount+" divergência(s) possível(is). As fontes mostram versões diferentes; sem um documento primário ou uma verificação adicional, não é correto escolher uma como verdadeira."
    :corroboratedCount>0
    ?"\n\n**O que posso concluir:** há trechos semelhantes em domínios independentes. Isso fortalece a consistência textual, mas não substitui a avaliação da qualidade e da data de cada fonte."
    :"\n\n**O que posso concluir:** a evidência ainda não sustenta confirmação independente suficiente.";
  return {
    texto:"🧾 **Retomando a pesquisa sobre "+String(evidence.topic||"o assunto anterior").slice(0,140)+"**\n\n"+
      evidence.formatted.slice(0,6500)+caveat,
    origem:"🧾 síntese rastreável de evidências"
  };
}

/* ---------- Função Principal ---------- */

async function responder(raw, ctx = {}) {
  const s = String(raw || "");
  if (!s || s.length > 1500) return null;

  const cmdRac = RaciocinioIA.comando?.(s);
  if (cmdRac) return { texto: cmdRac, origem: "🧠 raciocínio cognitivo" };

  const t = norm(s);
  if (!t) return null;

  const retomadaEvidencia=responderSobreSinteseEvidencia(s,ctx);
  if(retomadaEvidencia)return retomadaEvidencia;

  const temPerguntaPendente = Boolean(ctx.session?.lastBotQuestion);

  if (ctx.alvo) {
    const respCit = await responderSobreCitacao(t, s, ctx);
    if (respCit) return respCit;
  }

  if (fotoRecenteNoChat(ctx) &&
      (/\b(qual|que)\s+(?:e\s+)?(?:o\s+)?(?:nome|marca|modelo|ano|cor|raca|especie|pessoa|lugar)\b/.test(t) ||
       (/\b(dessa|desta|essa|esta|na|da)\s+(?:moto|carro|bike|bicicleta|foto|imagem|pessoa|roupa|tenis|cachorro|gato|planta)\b/).test(t))) {
    return { texto: "Como rodo **100% localmente** no seu aparelho, consigo analisar **resolução, cores e ler textos escritos** na imagem (placas, etiquetas, prints) — mas ainda não identifico marcas ou modelos só pela aparência da foto.", origem: "👁️ limite visual local" };
  }

  const buscouMidiaOuGH = await BuscadorMidiaGithub.handle(s);
  if (buscouMidiaOuGH) return buscouMidiaOuGH;

  const ctxResp = await responderContextoConversa(t, s, ctx);
  if (ctxResp) return ctxResp;

  const prat = await Praticas.handleAsync(s, ctx);
  if (prat) return prat;

  if (ctx.session?.lastBotIntent === "recomendacao" && Array.isArray(ctx.session?.lastItems) && ctx.session.lastItems.length) {
    const mSel = t.match(/^(?:fala sobre|me fala sobre|conta sobre|detalhes de|sinopse de|sobre)\s+(.+)$/) || t.match(/^([1-7])$/);
    if (mSel) {
      const arg = mSel[1].trim();
      const idx = (/^[1-7]$/).test(arg) ? Number(arg) - 1 : -1;
      const item = idx >= 0 ? ctx.session.lastItems[idx] : ctx.session.lastItems.find(x => norm(x).includes(arg));
      if (item) return { pesquisarTema: item + " sinopse detalhes", ultimoTema: item, aprofundarOpts: { semResumir: true } };
    }
  }

  if (/^sha\s*256$/.test(t)) return { texto: "🔐 **SHA-256** protege sua senha de administrador. Gere seu hash com **`/gerarhash SUA_NOVA_SENHA`**!", origem: "🔐 ajuda adm" };
  if (/^admsenha\b/.test(t)) return { texto: "🔒 Use `/gerarhash SUA_NOVA_SENHA` e cole em `DEFAULT_ADM_HASH` no `index.html`, depois entre com **`/adm SUA_SENHA`**.", origem: "🔐 ajuda adm" };

  const ultPerg = ctx.session?.lastBotQuestion || ctx.ultimoBot || "";
  const candFollow = extrairTemaDeResposta(ultPerg) || extrairTemaDeResposta(ctx.ultimoBot) || ctx.session?.lastTopic || ctx.ultimoTema || recuperarUltimoAssuntoReal(ctx.history, s)?.pergunta || "";
  const temaFollow = ehTemaInvalido(candFollow) ? "" : candFollow;

  const ehPedidoPesquisaSolta = /^(?:(?:certo|ok|blz|beleza|sim|entao|pode)\s+)?(?:pesquis\w*|procur\w*|busc\w*)(?:\s+(?:sobre\s+)?(?:isso|isto|esse assunto|esse tema|ai|aqui|por favor|pfv))?$/.test(t);
  if (ehPedidoPesquisaSolta && temaFollow) return { pesquisarTema: temaFollow, ultimoTema: temaFollow };

  if (temaFollow && (/aprofunde|pesquise|detalhe melhor|quer que eu busque|detalhe algum ponto|mais detalhes/i).test(ultPerg)) {
    if (/^(?:sim|quero|pode|claro|manda|vai|bora|por favor|pfv)$/.test(t)) {
      if (/pesquise detalhes específicos/i.test(ultPerg)) return { pesquisarTema: temaFollow, ultimoTema: temaFollow };
      return {
        pesquisarTema: temaFollow, ultimoTema: temaFollow,
        aprofundarOpts: { aprofundar: true, semResumir: true, excluirFrases: String(ctx.ultimoBot || "").split(/\n+/).map(l => l.replace(/^[•\-*\s]+/, "").trim()).filter(l => l.length > 20) }
      };
    }
  }

  if (/^(?:pesquisa|busca)\s+(?:errada|ruim|horrivel|falsa|nada a ver|inutil|bosta)$/.test(t)) {
    const ant = recuperarUltimoAssuntoReal(ctx.history, s);
    return { texto: "Desculpa! Essa busca saiu fora do ponto" + (ant ? " em **“" + ant.pergunta + "”**" : "") + ". Me diga com outras palavras o que você queria saber!", origem: "🔄 autocorreção" };
  }
  if (/^(?:revisar|revisa|ver|mostrar|mostra)\s+(?:todos?\s+)?(?:os\s+|suas?\s+)?erros(?:\s+do\s+chat)?$/.test(t)) {
    return { texto: AutoGuard.diagnose() + "\n\n💡 Para auditar as falhas de conversa deste chat, digite `/auditar`.", origem: "🩺 diagnóstico" };
  }
  if (/^(?:copiar|copia|me da pra copiar)$/.test(t)) {
    const alvoCopiar = ctx.alvo || ctx.ultimoBot;
    if (alvoCopiar) return { texto: "📋 Última resposta pronta para copiar:\n\n" + wrapCodeFence(alvoCopiar, "txt"), origem: "📋 cópia" };
  }

  if (/^(?:nem\s+se\s+(?:voce|vc)\s+procurar(?:\s+mais)?|procura\s+(?:mais|direito)|tenta\s+procurar|busca\s+mesmo\s+assim)$/.test(t)) {
    const ant = recuperarUltimoAssuntoReal(ctx.history, s);
    if (/direitos autorais|comercial/i.test(String(ctx.ultimoBot || ""))) {
      return { texto: "Mesmo procurando mais, não busco downloads piratas protegidos — mas posso buscar **trailers, notícias ou onde assistir oficialmente** sobre **" + (ant?.pergunta || "esse tema") + "**.", origem: "⚖️ explicação" };
    }
    if (ant) return { pesquisarTema: ant.pergunta + " detalhes", aprofundarOpts: { aprofundar: true, semResumir: true } };
  }

  if (/^(?:mas\s+)?(?:eu\s+)?(?:ja\s+)?(?:falei|disse|respondi|mandei)(?:\s+isso|\s+ai)?$|\b(?:eu\s+te\s+respondi|fiz\s+uma\s+pergunta\s+ao\s+mesmo\s+tempo)\b/.test(t)) {
    const ant = recuperarUltimoAssuntoReal(ctx.history, s);
    if (ant) {
      const pr = await Praticas.handleAsync(ant.pergunta, ctx);
      if (pr) return pr;
      return { texto: "Verdade — o último assunto válido que você mandou foi **“" + ant.pergunta + "”**. Quer que eu responda isso com mais detalhes?", origem: "🧠 retomada de contexto" };
    }
  }

  if (/^\/?global$/.test(t) || (/\b(?:chat\s+global|sala\s+global)\b/).test(t)) {
    return { texto: "🌐 Como o site roda no GitHub Pages (100% estático), não existe servidor central entre usuários diferentes — para ter chat global real, conecte Firebase, Supabase ou Cloudflare Worker + D1.", origem: "🌐 chat global" };
  }

  const dtResp = responderDataRapida(t);
  if (dtResp) return { texto: dtResp, origem: "📅 calendário" };

  if (/^(?:por que|porque)\s+(?:voce\s+)?nao\s+(?:achou|encontrou|conseguiu)/.test(t)) {
    if (/Wikimedia Commons|Openverse/i.test(String(ctx.ultimoBot || ""))) return { texto: "Porque o **Wikimedia Commons / Openverse** só guarda fotos livres de acervo público, não artes de anime ou conteúdo comercial.", origem: "🧠 contexto" };
    return { texto: "Não encontrei uma fonte confiável que batesse exatamente com as palavras usadas. Tente reformular de forma direta!", origem: "🧠 contexto" };
  }

  if (/^(?:me\s+)?(?:respond[ae]|fal[ae]|escrev[ae]|convers[ae])\s+(?:so\s+)?em\s+portugues$/.test(t)) {
    return { texto: "Claro! Pode falar comigo em português. Em que posso ajudar?", origem: "💬 conversa" };
  }
  if (/^(?:voce\s+(?:e|eh)|vc\s+(?:e|eh))\s+(?:o\s+|a\s+)?(?:claude|chatgpt|gemini|gpt)\??$/.test(t)) {
    return { texto: "Não! Sou a **BACH AI** 🧠 — criada do zero pelo **Rizik**, com motor próprio, memória contínua e respostas naturais e objetivas.", origem: "🧠 identidade" };
  }
  if (/\b(?:e|eh)\s+basead[oa]\s+no\s+o\s*que\b|\bbasead[oa]\s+em\s+que\b|\bcomo\s+(?:voce|vc)\s+(?:funciona|foi feita)\b/.test(t)) {
    return { texto: "Rodo 100% com **motor próprio em JavaScript** criado pelo Rizik: memória em 3 camadas, Rede Neural MLP própria, auto-reparo 24h, raciocínio cognitivo, guias práticos e pesquisa web multi-motores.", origem: "🧠 arquitetura" };
  }
  if (/^(?:o\s+que\s+(?:mais\s+)?(?:voce|vc)\s+sabe\s+fazer|oq\s+mais\s+(?:voce|vc)\s+sabe\s+fazer)$/.test(t)) {
    return { texto: "Ajudo com YouTube, GitHub (scripts/módulos), músicas livres, mecânica de moto/carro, saúde, locais/mapas, planos de viagem, receitas, prós e contras, decisões, diagnóstico de problemas, sabedorias, apps (`/app`), código (`/executar`, `/revisar`), clima e pesquisa web.", origem: "🧠 habilidades" };
  }
  if (/^(?:qual|quem)\s+(?:e\s+)?(?:o\s+)?melhor\s+jogador\s+(?:de\s+futebol\s+)?do\s+mundo(?:\s+(?:hoje|atualmente|agora|2026))?$/.test(t)) {
    return { texto: "Depende do critério!\n• **Harry Kane** venceu a **Bola de Ouro 2026**, seguido por **Mbappé** e **Lamine Yamal**.\n• Historicamente, **Messi** e **Cristiano Ronaldo** marcaram quase duas décadas.\n\nVocê tem algum palpite ou time do coração?", origem: "⚽ futebol (2026)" };
  }

  if (/\bgta\b/.test(t) && (/\b(baixar|abaixar|abaixo|instalar|link|celular|pc|ios|android)\b/).test(t)) {
    return { pesquisarTema: "como baixar gta para celular " + t };
  }
  if (/\bpc\b.*\b(barato|vale a pena|compensa)\b.*\b(net|internet|online)\b/.test(t)) {
    return { texto: "💻 Comprar PC pela internet costuma ser mais barato que loja física (KaBuM!, Pichau, Terabyte). Exija **SSD**, fonte de marca confiável e desconfie de 'PC Gamer com monitor por R$ 900'. Quer pra jogos ou estudos?", origem: "💻 hardware" };
  }

  const mRec = t.match(/^(?:passa|manda|me da|quero|busca|pesquisa)?\s*(?:umas?\s+)?receitas?\s+(?:completa\s+)?de\s+(.+)$/);
  if (mRec) {
    const prato = mRec[1].trim();
    for (const [re, resp] of RECEITAS) if (re.test(prato)) return { texto: resp, origem: "🍳 receitas" };
    return { pesquisarTema: "receita completa ingredientes e modo de preparo de " + prato, aprofundarOpts: { semResumir: true } };
  }

  const escrita = gerarEscrita(t, s);
  if (escrita) return { texto: escrita, origem: "✍️ escrita criativa" };

  if (/^(?:vc|voce)\s+(?:tem\s+que\s+ir\s+alem|parece\s+um?\s+boot?|so\s+repete\s+as\s+palas|so\s+repete\s+as\s+falas|nao\s+le\s+as\s+proprias\s+palavras|nem\s+calcula\s+as\s+palavras|nao\s+sabe\s+o\s+que\s+responder)$/.test(t)) {
    return { texto: "Você tem razão em cobrar — quando eu caio em resposta genérica parece robô mesmo. Manda o assunto direto que eu respondo no ponto!", origem: "🔄 feedback" };
  }

  const hMundial = horaMundial(t);
  if (hMundial) return { texto: hMundial, origem: "🕒 fuso horário" };

  if (/\b(copia|copiar|manda|reenvia|me da|mostra)\b.*\b(codigo|codigos|script|html)\b/.test(t) &&
      !(/\.[a-z]{2,4}\b/i).test(s) && !(/\b(cria|crie|faz|faca|escrev|gerar|gera|explica|revisa|erro|como|github)\b/).test(t) && t.split(" ").length <= 12) {
    if (ctx.ultimoArquivo?.texto && ctx.ultimoArquivo.texto.length > 40) return { usarMenteTexto: true };
    const codHist = extrairUltimoCodigoDoHistorico(ctx.history);
    if (codHist) return { texto: "📋 Último código completo:\n\n" + wrapCodeFence(codHist.code, codHist.lang), origem: "📋 cópia de código" };
  }

  if (/^\/?(diagnostico|saude|relatorio de erros|autoavaliacao|monitoramento)$/i.test(t)) return { texto: AutoGuard.diagnose(), origem: "🛡️ autoguard" };
  if (/^\/?rollback$/i.test(t)) {
    if (ctx.modoCriador === false) return { texto: "🔒 `/rollback` é exclusivo do modo administrador.", origem: "🔒 adm" };
    const rb = AutoGuard.rollback();
    return { texto: rb.ok ? "♻️ Rollback concluído!" : "Erro no rollback: " + rb.msg, origem: "🛡️ rollback" };
  }

  if (/\b(entre essas duas|entre esses dois|qual e a melhor|qual das duas|qual dos dois)\b/.test(t)) {
    const compSites = compararUltimosSites(ctx.history);
    if (compSites) return { texto: compSites, origem: "⚖️ comparação" };
  }

  if (/^(?:pode\s+)?(?:parar|para|pausar|pausa|zerar|resetar)(?:\s+(?:o\s+)?(?:time|timer|tempo|cronometro|app|relogio))?$/.test(t)) {
    const appRec = detectarAppRecente(ctx.history);
    if (appRec) return { texto: "⏱️ O app **`" + appRec + "`** roda no preview acima — toque em **⏸ Pausar** dentro dele.", origem: "▶️ controle" };
  }

  const dilema = resolverEscolhaOuDilema(t, s);
  if (dilema) return dilema;

  if (/^(?:vamos\s+(?:de|se)\s+senha|senha|gera\w*\s+senha|manda\s+uma\s+senha|me\s+da\s+uma\s+senha|quero\s+uma\s+senha)$/.test(t) || /^\/senha(?:\s+(\d{1,2}))?$/i.test(s.trim())) {
    return { texto: senhaRapida((s.match(/\d{1,2}/) || [])[0] || 14), origem: "🔐 utilidades" };
  }

  const temaPedido = detectarTemaPedido(t);
  if (temaPedido) {
    if (temaPedido.ignora) return { texto: "Certo, mantenho o tema atual.", origem: "💬 conversa" };
    if (temaPedido.listar) return { texto: "🎨 **Temas:** 🧠 BACH AI (Padrão) • 🟢 Esmeralda • 🟠 Terracota • 💜 Roxo • ❤️ Vermelho • 💙 Azul • 💚 Verde • 🩷 Rosa • 💛 Dourado • ⚡ Neon. Peça ex.: `tema bach` ou `tema esmeralda`.", origem: "🎨 temas" };
    return { tema: temaPedido };
  }

  if (/\b(nao foi|nao era|falou errado|disse errado|respondeu errado|entendeu errado|errando|ta errado|esta errado|vc ainda erra|voce ainda erra|so erra|voce e burro|burro|burra|nada a ver|nada aver|nada haver|fez uma pesquisa atoa|pesquisa atoa|outro erro|mais um erro)\b/.test(t)) {
    if (!ehEntradaSensivel(s)) AutoGuard.recordFailure({ module: "conversa", type: "user-feedback", input: s, detail: ctx.ultimoBot ? ctx.ultimoBot.slice(0, 100) : "insatisfação" });
    const ant = recuperarUltimoAssuntoReal(ctx.history, s);
    return {
      texto: semRepetir("fb-err", [
        "Você tem razão — saí fora do ponto" + (ant ? " em **“" + ant.pergunta + "”**" : "") + ". Me diga direto o que você quer saber ou fazer agora!",
        "Realmente errei essa. Mande direto o que você esperava que eu sigo daqui."
      ], ctx),
      origem: "🔄 auto-revisão",
      ultimoTema: ""
    };
  }

  if (!temPerguntaPendente && (/^(?:aham|ahan|uhum|ok|okay|blz|beleza|ata|tendi|saquei|fechou|suave|de boa|firmeza|show|top)$/).test(t)) return null;

  if (/^(conversa comigo|vamos conversar|bora conversar|fala comigo|fale comigo)$/.test(t)) {
    return { texto: semRepetir("conv-solta", ["Claro! Sobre o que você quer trocar ideia hoje?", "Estou por aqui. Quer conversar sobre algum assunto do dia, ouvir uma sabedoria ou tirar alguma dúvida?"], ctx), origem: "💬 conversa" };
  }

  const pedeRec = /\b(recomenda\w*|indica\w*|suger\w*|lista\w*|melhores|bons|boas|quero assistir|quero ouvir|quero ver|para assistir|pra assistir|para ver|pra ver|para ouvir|pra ouvir)\b/.test(t) ||
    /^quero\s+(?:um|uma|uns|umas)?\s*(?:filme|filmes|serie|series|anime|animes|musica|musicas)\b/.test(t);
  const pedeAtual = /\b(atualizado|atualizados|recente|recentes|de agora|2025|2026|novo|novos|lancamento|lancamentos|temporada)\b/.test(t);
  const pedeRankMusica = /\b(rank|ranking|parada|paradas|mais\s+(?:tocadas|ouvidas)|spotify|billboard|deezer)\b/.test(t) && (/\b(musica|musicas|brasil|brasileira)\b/).test(t);

  if (pedeRankMusica) {
    return { pesquisarTema: s, ultimoTema: "ranking músicas Brasil" };
  }

  const genAnime = detectarGeneroAnime(t, s);
  if (/\b(anime|animes)\b/.test(t) && !(/\b(pesquis\w*|procur\w*|busc\w*|o que e|significa|historia)\b/).test(t) && (pedeRec || genAnime) && !pedeAtual && !(/\b(baixa|baixar|abaixa|abaixar)\b/).test(t)) {
    if (genAnime) {
      const [key, nome] = genAnime;
      const notaAdulto = key === "adulto" ? "\n\n*(Nota: títulos maduros/sombrios +18 disponíveis em streamings.)*" : "";
      return { texto: "⛩️ **Animes recomendados — " + nome + ":**\n\n" + ANIMES_GENERO[key].map((a, i) => (i + 1) + ". " + a).join("\n") + notaAdulto, origem: "⛩️ recomendações de animes", ultimoTema: "animes " + nome };
    }
    return { texto: "⛩️ **Animes muito bem avaliados:**\n\n• **Ação:** Attack on Titan, Jujutsu Kaisen, Demon Slayer\n• **Suspense:** Death Note, Monster, Vinland Saga\n• **Aventura:** Fullmetal Alchemist: Brotherhood, Frieren\n• **Comédia:** Spy x Family, One Punch Man", origem: "⛩️ recomendações de animes", ultimoTema: "animes para assistir" };
  }

  const genMusica = detectarGeneroMusica(t);
  if (/\b(musica|musicas|som|cancao|cancoes)\b/.test(t) && !(/\b(pesquis\w*|procur\w*|busc\w*|baixa|baixar|abaixa|abaixar|o que e|significa|historia)\b/).test(t) && (pedeRec || genMusica) && !pedeAtual) {
    if (genMusica) {
      const [key, nome] = genMusica;
      return { texto: "🎶 **Recomendações de " + nome + ":**\n\n" + MUSICAS_GENERO[key].map((m, i) => (i + 1) + ". " + m).join("\n"), origem: "🎵 recomendações", ultimoTema: "músicas de " + nome };
    }
    return {
      texto: "🎶 **Músicas boas para ouvir (vários estilos):**\n\n" + MUSICAS_GERAL.map((m, i) => (i + 1) + ". " + m).join("\n") +
        "\n\nQual estilo você prefere (`sertanejo`, `rock`, `rap`, `mpb`, `samba`, `funk`, `pop`, `lofi` ou `eletrônica`)?",
      origem: "🎵 recomendações",
      ultimoTema: "músicas recomendadas"
    };
  }
  if (genMusica && (pedeRec || t.split(" ").length <= 4) && !(/\b(baixa|baixar|abaixa|abaixar)\b/).test(t) && !pedeAtual) {
    const [key, nome] = genMusica;
    return { texto: "🎶 **Recomendações de " + nome + ":**\n\n" + MUSICAS_GENERO[key].map((m, i) => (i + 1) + ". " + m).join("\n"), origem: "🎵 recomendações", ultimoTema: "músicas de " + nome };
  }

  const genFilme = detectarGeneroFilme(t);
  if (/\b(filme|filmes)\b/.test(t) && (pedeRec || genFilme) && !pedeAtual && !(/\b(baixa|baixar|abaixa|abaixar)\b/).test(t)) {
    if (genFilme) {
      const [key, nome] = genFilme;
      return { texto: "🎬 **Filmes recomendados de " + nome + ":**\n\n" + FILMES_GENERO[key].map((f, i) => (i + 1) + ". " + f).join("\n"), origem: "🎬 recomendações" };
    }
    return { texto: "🎬 **Filmes muito bem avaliados:**\n\n1. Interestelar (2014)\n2. A Origem (2010)\n3. Parasita (2019)\n4. Batman: O Cavaleiro das Trevas (2008)\n5. Um Sonho de Liberdade (1994)", origem: "🎬 recomendações", ultimoTema: "filmes para assistir" };
  }

  if (/\b(serie|series)\b/.test(t) && pedeRec && !pedeAtual) {
    const termoLimpo = t.replace(/\b(me|recomenda\w*|indica\w*|suger\w*|uma|umas|serie|series|boas|bons|de|para|pra|assistir|ver)\b/g, "").trim();
    if (termoLimpo.length >= 3) { const tv = await buscarSeriesTVMaze(termoLimpo); if (tv) return tv; }
    return { texto: "📺 **Séries recomendadas:**\n\n" + SERIES_GERAL.map((s, i) => (i + 1) + ". " + s).join("\n"), origem: "📺 recomendações" };
  }

  const mComp = t.match(/(?:diferenca entre|compar\w* entre|pros e contras de)\s+(.+?)\s+e\s+(.+)/) || t.match(/^(.+?)\s+(?:vs|versus)\s+(.+)$/);
  if (mComp) {
    for (const [chaves, resp] of Object.entries(COMPARACOES)) {
      const partes = chaves.split("|");
      if (partes.some(p => mComp[1].includes(p)) && partes.some(p => mComp[2].includes(p))) return { texto: resp, origem: "⚖️ comparação" };
    }
  }

  const fusaoResp = FusaoEstilo.analisarComparacaoOuProsContras?.(s, ctx);
  if (fusaoResp) {
    const temaFusao = extrairTemaDeResposta(fusaoResp.texto);
    return temaFusao && !fusaoResp.ultimoTema ? { ...fusaoResp, ultimoTema: temaFusao } : fusaoResp;
  }

  for (const [re, resp] of CONHECIMENTO_PRATICO) if (re.test(t)) return { texto: resp, origem: "📚 conhecimento prático" };

  if (/\b(ganhar dinheiro|renda extra|como fazer renda extra|fazer dinheiro)\b/.test(t)) {
    return {
      texto:
        "💼 **Caminhos Práticos para Fazer Renda Extra com Pé no Chão:**\n\n" +
        "1. **Serviços locais rápidos:** manutenção, entregas, instalação, edição simples de vídeo/artes ou organização.\n" +
        "2. **Habilidades digitais:** criação de sites simples para comércios locais, gestão de WhatsApp/Instagram ou planilhas.\n" +
        "3. **Revenda sem estoque alto:** começar com encomenda ou itens que já giram rápido no bairro.\n\n" +
        "Você tem mais afinidade com serviço presencial, celular/computador ou vendas?",
      origem: "💼 renda prática",
      ultimoTema: "renda extra"
    };
  }

  const univAntes = SabedoriaUniversal.handle(s, {
    ultimoTema: ctx.ultimoTema, alvo: ctx.alvo, ultimoBot: ctx.ultimoBot,
    session: ctx.session, history: ctx.history
  });
  if (univAntes) return univAntes;

  const rac = RaciocinioIA.processar?.(s, ctx);
  if (rac) return rac;

  const mPlano = t.match(/^(?:cria|crie|faz|faca|monta|monte|me ajuda a)?\s*(?:um\s+)?(?:plano de estudos|roteiro de estudos|como aprender|passo a passo para aprender)\s+(?:de\s+|para\s+)?(.+)$/);
  if (mPlano) {
    const temaEstudo = mPlano[1].trim().slice(0, 120);
    return { texto: "🗺️ **Plano prático para aprender " + temaEstudo + ":**\n1. Base teórica (conceitos centrais)\n2. Prática diária (30 min)\n3. Mini-projeto real\n4. Revisão ativa com `/flashcard`", origem: "🗺️ planejamento" };
  }

  return null;
}

export const CerebroAvancado = { responder, wrapCodeFence };
