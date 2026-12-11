/* BACH AI 7.9 — MÓDULO #52: EVOLUCAO_ADM.JS (Auto-Evolução Controlada 100% Motor Próprio)
 * - ZERO IAs externas: usa apenas ErrosADM, AutoReparo, pesquisa web da BACH e GitHub API do ADM.
 * - Analisa erros reais do público, pesquisa na web o que faltou, audita os módulos e
 *   SEMPRE pede permissão ao ADM antes de alterar ou publicar qualquer arquivo no GitHub.
 * - Preserva 100% do conteúdo existente (apenas acrescenta, sem trava curta de 3000 itens).
 */

import { ErrosADM } from "./erros_adm.js?v=78";
import { RizikBrain } from "./brain.js?v=78";
import { AutoReparo } from "./auto_reparo.js?v=78";
import { MODULOS_SITE } from "./editor_adm.js?v=78";

const K_EVOL = "bach_evolucao_adm_v1";
const MAX_ARQUIVO_BYTES = 480000; // margem segura abaixo de 500 KB por arquivo no GitHub

let propostaPendente = null;

function norm(t) {
  return String(t || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function loadState() {
  try {
    const o = JSON.parse(localStorage.getItem(K_EVOL) || "null");
    if (o && typeof o === "object" && !Array.isArray(o)) {
      return {
        processados: Array.isArray(o.processados) ? o.processados.slice(-400) : [],
        historico: Array.isArray(o.historico) ? o.historico.slice(-50) : [],
        totalEvolucoes: Number.isFinite(o.totalEvolucoes) ? o.totalEvolucoes : 0
      };
    }
  } catch {}
  return { processados: [], historico: [], totalEvolucoes: 0 };
}

function saveState(st) {
  try {
    localStorage.setItem(K_EVOL, JSON.stringify({
      processados: (st.processados || []).slice(-400),
      historico: (st.historico || []).slice(-50),
      totalEvolucoes: Number(st.totalEvolucoes || 0)
    }));
  } catch {}
}

function ehEntradaAproveitavel(txt) {
  const s = String(txt || "").trim();
  const n = norm(s);
  if (!n || s.startsWith("/") || s.length < 5 || s.length > 160) return false;
  if (/^\[monitor|^===|👤 Você:|🧠 BACH:/i.test(s)) return false;
  if (/^(?:oi|ola|ok|sim|nao|oxe|ue|uai|entendi|nah|saor|sair|erros?|deu erros?|cola la|guarda na memoria|mas ja falei|to te respondendo|extrair conversa)\b/.test(n)) return false;
  if (/\b(burr[oa]|idiota|pqp|crlh|merda|porra|errou|errado|errada|nada a ver)\b/.test(n)) return false;
  return n.split(" ").length >= 2;
}

function ehPerguntaConhecimento(txt) {
  const n = norm(txt);
  return /^(?:o que|oque|quem|qual|quais|como|onde|quando|porque|por que|quanto|quantos|me fala|fala sobre|explica|explique|busque|pesquise|procure)\b/.test(n) ||
    /\?$/.test(String(txt || "").trim());
}

function limparChaveFato(pergunta) {
  return norm(pergunta)
    .replace(/^(?:me\s+)?(?:pesquise|pesquisa|busque|busca|procure|procura|fale|fala|explique|explica|diga|diz)\s+(?:na internet\s+)?(?:sobre\s+)?/, "")
    .replace(/^(?:o que e|o que sao|quem foi|quem e|quais sao|qual e|como funciona|como fazer|como)\s+/, "")
    .trim()
    .slice(0, 70);
}

function resumirParaFato(textoWeb) {
  const limpo = String(textoWeb || "")
    .replace(/\*Fontes consultadas:[\s\S]*$/i, "")
    .replace(/Se quiser que eu aprofunde[\s\S]*$/i, "")
    .replace(/Quer explorar algum detalhe[\s\S]*$/i, "")
    .replace(/Posso detalhar qualquer[\s\S]*$/i, "")
    .replace(/\*\*Pontos principais:\*\*/g, "")
    .replace(/\s+\n/g, "\n")
    .trim();
  const linhas = limpo.split(/\n+/).map(l => l.trim()).filter(Boolean);
  return linhas.slice(0, 4).join("\n").slice(0, 700);
}

async function auditarModulosLocais(passo = () => {}, validarFn = null) {
  const alertas = [];
  let lidos = 0;

  for (let i = 0; i < MODULOS_SITE.length; i++) {
    const arq = MODULOS_SITE[i];
    if (i % 10 === 0) passo("🔍 Auditando módulos (" + (i + 1) + "/" + MODULOS_SITE.length + ")...");
    try {
      const r = await fetch("./" + arq + "?v=" + Date.now());
      if (!r.ok) {
        alertas.push("• `" + arq + "`: não encontrado (HTTP " + r.status + ")");
        continue;
      }
      const cod = await r.text();
      lidos++;
      if (validarFn && /\.(js|json|html)$/i.test(arq)) {
        const err = validarFn(arq, cod);
        if (err) alertas.push("• `" + arq + "`: " + err);
      }
      const bytes = new Blob([cod]).size;
      if (bytes > MAX_ARQUIVO_BYTES) {
        alertas.push("• `" + arq + "`: perto do limite do GitHub (" + Math.round(bytes / 1024) + " KB)");
      }
    } catch {
      alertas.push("• `" + arq + "`: erro ao ler arquivo local");
    }
  }
  return { total: MODULOS_SITE.length, lidos, alertas };
}

async function gerarProposta(deps = {}) {
  const passo = deps.passo || (() => {});
  const st = loadState();
  const jaProc = new Set(st.processados);
  const todosErros = ErrosADM.listar("");
  const novosErros = todosErros.filter(e => !jaProc.has(e.id) && ehEntradaAproveitavel(e.entrada));

  const auditoria = await auditarModulosLocais(passo, deps.validarFn);

  const candidatosPergunta = [];
  const vistos = new Set();
  for (const e of novosErros) {
    const ch = norm(e.entrada);
    if (!ch || vistos.has(ch)) continue;
    if (ehPerguntaConhecimento(e.entrada)) {
      vistos.add(ch);
      candidatosPergunta.push(e);
    }
    if (candidatosPergunta.length >= 4) break;
  }

  const novosSaberes = [];
  const novosEnsinos = [];
  const idsAnalisados = novosErros.map(e => e.id);

  if (candidatosPergunta.length && deps.pesquisarFn) {
    for (const item of candidatosPergunta) {
      passo("🌐 Pesquisando para evoluir saber sobre: “" + item.entrada.slice(0, 45) + "”...");
      try {
        const res = await deps.pesquisarFn(item.entrada, passo, true, {});
        if (res?.texto && res.conf !== "baixa") {
          const chave = limparChaveFato(item.entrada) || norm(item.entrada);
          const resumo = resumirParaFato(res.texto);
          if (chave.length >= 4 && resumo.length >= 35) {
            novosSaberes.push({
              chave,
              perguntaOriginal: item.entrada,
              resposta: "📘 " + resumo,
              conf: res.conf
            });
            novosEnsinos.push({ q: item.entrada, a: resumo });
          }
        }
      } catch {}
    }
  }

  let codigoSaberesAtualizado = null;
  let avisoSaberes = "";
  if (novosSaberes.length) {
    try {
      const r = await fetch("./saberes.js?v=" + Date.now());
      if (r.ok) {
        const orig = await r.text();
        const adicionaveis = novosSaberes.filter(s => !orig.includes('"' + s.chave + '"'));
        if (adicionaveis.length) {
          const idxFim = orig.lastIndexOf("];");
          if (idxFim > 0) {
            const blocos = adicionaveis.map(s =>
              "  [" + JSON.stringify(s.chave) + ",\n   " + JSON.stringify(s.resposta) + "]"
            );
            const antes = orig.slice(0, idxFim).trimEnd();
            const precisaVirgula = !antes.endsWith(",") && !antes.endsWith("[");
            const novoCodigo = antes + (precisaVirgula ? "," : "") + "\n" + blocos.join(",\n") + "\n" + orig.slice(idxFim);
            if (new Blob([novoCodigo]).size <= MAX_ARQUIVO_BYTES) {
              if (!deps.validarFn || !deps.validarFn("saberes.js", novoCodigo)) {
                codigoSaberesAtualizado = novoCodigo;
              } else {
                avisoSaberes = "Falhou na validação de sintaxe ao montar `saberes.js`.";
              }
            } else {
              avisoSaberes = "`saberes.js` atingiu o tamanho máximo seguro do GitHub.";
            }
          }
        }
      }
    } catch {
      avisoSaberes = "Não consegui ler `./saberes.js` agora.";
    }
  }

  if (!novosErros.length && !auditoria.alertas.length) {
    propostaPendente = null;
    return {
      texto:
        "🧬 **AUTO-EVOLUÇÃO ADM (100% Motor Próprio):**\n\n" +
        "• **Módulos verificados:** " + auditoria.lidos + "/" + auditoria.total + " sem nenhum erro de sintaxe!\n" +
        "• **Erros novos pendentes:** 0\n" +
        "• **Auto-Reparo 24h:** " + (AutoReparo.getStats?.().aprendidos || 0) + " conhecimento(s) local(is) aprendido(s)\n\n" +
        "✅ Tudo saudável! Quando acumularem novas dúvidas ou falhas de visitantes, rode `/evoluir` novamente."
    };
  }

  propostaPendente = {
    criadoEm: Date.now(),
    idsAnalisados,
    novosSaberes,
    novosEnsinos,
    codigoSaberesAtualizado,
    auditoria
  };

  const linhas = [
    "🧬 **PROPOSTA DE AUTO-EVOLUÇÃO ADM (Sem outras IAs)**\n",
    "• **Módulos auditados:** " + auditoria.lidos + "/" + auditoria.total +
      (auditoria.alertas.length ? " (" + auditoria.alertas.length + " aviso(s))" : " (todos válidos!)"),
    "• **Novos erros analisados:** " + novosErros.length
  ];

  if (auditoria.alertas.length) {
    linhas.push("\n⚠️ **Alertas encontrados nos módulos:**\n" + auditoria.alertas.slice(0, 8).join("\n"));
  }

  if (novosSaberes.length) {
    linhas.push("\n🌐 **Novos conhecimentos pesquisados na web para `saberes.js` (" + novosSaberes.length + "):**");
    novosSaberes.forEach((s, i) => {
      linhas.push((i + 1) + ". `" + s.chave + "` ← *“" + s.perguntaOriginal + "”*");
    });
  } else if (novosErros.length) {
    linhas.push("\n🧾 **Falhas recentes listadas (sem pesquisa aplicável):**\n" +
      novosErros.slice(0, 5).map(e => "• [" + e.tipo + "] “" + e.entrada + "”").join("\n"));
  }

  if (avisoSaberes) linhas.push("\n⚠️ " + avisoSaberes);

  const temAlteracaoArquivo = Boolean(codigoSaberesAtualizado);
  if (temAlteracaoArquivo || novosEnsinos.length) {
    linhas.push(
      "\n🔐 **Posso aplicar essas melhorias" +
      (temAlteracaoArquivo ? (deps.hasGHFn?.() ? " e publicar `saberes.js` no GitHub" : " e gerar o novo `saberes.js` pronto") : "") +
      "?**\nResponda **`sim`** (ou `/evoluir aprovar`) para confirmar, ou **`não`** para cancelar."
    );
  } else {
    propostaPendente = null;
    linhas.push("\nℹ️ Nenhuma alteração automática segura foi necessária agora. Os erros continuam disponíveis no painel 🚨 Erros do Público.");
  }

  return { texto: linhas.join("\n") };
}

async function aplicarProposta(deps = {}) {
  const p = propostaPendente;
  propostaPendente = null;
  if (!p) return { texto: "ℹ️ Não há nenhuma proposta pendente. Use `/evoluir` primeiro." };

  let ensinosSalvos = 0;
  for (const e of (p.novosEnsinos || [])) {
    if (RizikBrain.learn?.(e.q, e.a)) ensinosSalvos++;
    AutoReparo.aprenderSemRemover?.(e.q, e.a, "evolucao-adm");
  }

  const st = loadState();
  const procSet = new Set(st.processados);
  for (const id of (p.idsAnalisados || [])) procSet.add(id);
  st.processados = [...procSet].slice(-400);
  st.totalEvolucoes++;
  st.historico.push({
    at: Date.now(),
    saberes: p.novosSaberes?.length || 0,
    ensinos: ensinosSalvos,
    errosLidos: p.idsAnalisados?.length || 0
  });
  saveState(st);

  if (p.codigoSaberesAtualizado) {
    if (deps.hasGHFn?.() && deps.publicarFn) {
      deps.passo?.("🚀 Publicando melhoria em `saberes.js` no GitHub...");
      const res = await deps.publicarFn("saberes.js", p.codigoSaberesAtualizado, "Auto-evolução ADM: +" + p.novosSaberes.length + " conhecimento(s)", true);
      if (res?.ok) {
        return {
          texto:
            "✅ **Auto-evolução aprovada e publicada no GitHub!**\n" +
            "• Arquivo atualizado: `saberes.js` (+" + p.novosSaberes.length + " fato(s) preservando todos os anteriores)\n" +
            "• Ensinamentos locais gravados: " + ensinosSalvos + "\n" +
            "• Erros marcados como analisados: " + (p.idsAnalisados?.length || 0) + "\n\n" +
            "♻️ Se quiser reverter depois, use `/desfazer_edicao`.",
          arquivo: "saberes.js",
          codigo: p.codigoSaberesAtualizado
        };
      }
      return {
        texto:
          "⚠️ Aprendi localmente (" + ensinosSalvos + " item(ns)), mas o envio direto para o GitHub falhou (" + (res?.motivo || "erro") + ").\n" +
          "Deixei o arquivo `saberes.js` completo abaixo para você copiar ou baixar:",
        arquivo: "saberes.js",
        codigo: p.codigoSaberesAtualizado
      };
    }

    return {
      texto:
        "✅ **Auto-evolução gerada!** (" + ensinosSalvos + " aprendizado(s) salvo(s) neste aparelho).\n" +
        "Como o `/ghconfig` não está conectado aqui, copie ou baixe o `saberes.js` atualizado no cartão abaixo:",
      arquivo: "saberes.js",
      codigo: p.codigoSaberesAtualizado
    };
  }

  return {
    texto: "✅ **Evolução aplicada na memória local!**\n• Ensinos salvos: " + ensinosSalvos + "\n• Erros processados: " + (p.idsAnalisados?.length || 0)
  };
}

function ativo(isAdm) {
  return Boolean(isAdm && propostaPendente);
}

async function comando(raw, isAdm, deps = {}) {
  const s = String(raw || "").trim();

  if (propostaPendente && isAdm) {
    if (/^(?:\/evoluir\s+)?(?:sim|s|aprovar|aprovo|pode|pode publicar|confirmar|confirmo)$/i.test(s)) {
      return await aplicarProposta(deps);
    }
    if (/^(?:\/evoluir\s+)?(?:nao|não|n|recusar|recuso|cancelar|cancela)$/i.test(s)) {
      propostaPendente = null;
      return { texto: "❌ Proposta de evolução cancelada. Nada foi alterado no GitHub." };
    }
    if (!/^\/evoluir\b/i.test(s)) {
      propostaPendente = null;
      return null;
    }
  }

  if (!/^\/evoluir\b/i.test(s)) return null;
  if (!isAdm) return { texto: "🔒 O comando `/evoluir` é exclusivo do modo administrador." };

  const arg = s.replace(/^\/evoluir\s*/i, "").trim().toLowerCase();
  if (arg === "status") {
    const st = loadState();
    const pendentes = ErrosADM.listar("").filter(e => !st.processados.includes(e.id) && ehEntradaAproveitavel(e.entrada)).length;
    return {
      texto:
        "🧬 **STATUS DA AUTO-EVOLUÇÃO ADM (#52):**\n\n" +
        "• Evoluções aprovadas: **" + st.totalEvolucoes + "**\n" +
        "• Erros já processados: **" + st.processados.length + "**\n" +
        "• Novos erros prontos para análise: **" + pendentes + "**\n" +
        "• GitHub automático (`/ghconfig`): " + (deps.hasGHFn?.() ? "🟢 Conectado" : "🟡 Não conectado (gera arquivo para baixar)") + "\n\n" +
        "Digite `/evoluir` para auditar os módulos, pesquisar lacunas e gerar uma proposta!"
    };
  }

  if (arg === "aprovar") return await aplicarProposta(deps);
  if (arg === "recusar" || arg === "cancelar") {
    propostaPendente = null;
    return { texto: "❌ Proposta de evolução cancelada." };
  }

  return await gerarProposta(deps);
}

export const EvolucaoADM = {
  ativo,
  comando
};
