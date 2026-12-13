/* BACH AI 7.9 — MÓDULO #52: EVOLUCAO_ADM.JS (Auto-Diagnóstico Completo & Auto-Evolução ADM)
 * - ZERO IAs externas: usa ErrosADM, AutoGuard (bach_failures_v1), AutoCorretor (bach_autocorrecoes_v1),
 *   AutoReparo (#50), pesquisa web e GitHub API do ADM.
 * - Bloqueia perguntas pessoais/meta para não poluir saberes.js ("vc pode colar la", "vc lembra quem eu sou").
 * - Audita todos os 52 módulos (sintaxe, imports locais quebrados, tamanho, sincronia com base.js).
 * - Gera correções completas e validadas para saberes.js e base.js e pede permissão antes de publicar.
 */

import { ErrosADM } from "./erros_adm.js?v=84";
import { RizikBrain } from "./brain.js?v=84";
import { AutoReparo } from "./auto_reparo.js?v=84";
import { MODULOS_SITE } from "./editor_adm.js?v=84";

const K_EVOL = "bach_evolucao_adm_v1";
const K_FAIL = "bach_failures_v1";
const K_CORR = "bach_autocorrecoes_v1";
const K_ERROS_ADM = "bach_adm_erros_v1";
const TEMPO_CONFIRMACAO_LIMPEZA_MS = 60000;
const MAX_ARQUIVO_BYTES = 480000;

let propostaPendente = null;
let limpezaPendente = null;

function norm(t) {
  return String(t || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readLS(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    if (v === null || v === undefined) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(v)) return fallback;
    return v;
  } catch {
    return fallback;
  }
}

function loadState() {
  const o = readLS(K_EVOL, null);
  if (o && typeof o === "object" && !Array.isArray(o)) {
    return {
      processados: Array.isArray(o.processados) ? o.processados.slice(-400) : [],
      historico: Array.isArray(o.historico) ? o.historico.slice(-50) : [],
      totalEvolucoes: Number.isFinite(o.totalEvolucoes) ? o.totalEvolucoes : 0
    };
  }
  return { processados: [], historico: [], totalEvolucoes: 0 };
}

function saveState(st) {
  try {
    localStorage.setItem(K_EVOL, JSON.stringify({
      processados: (st.processados || []).slice(-400),
      historico: (st.historico || []).slice(-50),
      totalEvolucoes: Number(st.totalEvolucoes || 0)
    }));
    return true;
  } catch {
    return false;
  }
}

function criarSnapshotLimpeza() {
  const chaves = [K_FAIL, K_CORR, K_ERROS_ADM, K_EVOL];
  const valores = Object.create(null);
  try {
    for (const chave of chaves) valores[chave] = localStorage.getItem(chave);
  } catch {
    return null;
  }
  return { chaves, valores };
}

function contarItensSnapshot(valor) {
  if (typeof valor !== "string") return 0;
  try {
    const parseado = JSON.parse(valor);
    return Array.isArray(parseado) ? parseado.length : 0;
  } catch { return 0; }
}

function restaurarSnapshotLimpeza(snapshot) {
  const falhas = [];
  for (const chave of snapshot.chaves) {
    try {
      const valor = snapshot.valores[chave];
      if (valor === null) localStorage.removeItem(chave);
      else localStorage.setItem(chave, valor);
      if (localStorage.getItem(chave) !== valor) falhas.push(chave);
    } catch { falhas.push(chave); }
  }
  return { ok: falhas.length === 0, falhas };
}

function solicitarLimpezaErros() {
  const snapshot = criarSnapshotLimpeza();
  if (!snapshot) {
    return { texto: "⚠️ Não consegui ler o armazenamento local com segurança. Nenhum registro foi apagado." };
  }
  const quantidade = {
    errosAdm: contarItensSnapshot(snapshot.valores[K_ERROS_ADM]),
    autoGuard: contarItensSnapshot(snapshot.valores[K_FAIL]),
    autoCorretor: contarItensSnapshot(snapshot.valores[K_CORR])
  };
  limpezaPendente = { solicitadoEm: Date.now(), snapshot, quantidade };
  return {
    texto: "⚠️ **Confirmação necessária para limpar a Central de Evolução.**\n\n" +
      "• Central ADM: **" + quantidade.errosAdm + "** registros\n" +
      "• AutoGuard: **" + quantidade.autoGuard + "** registros\n" +
      "• AutoCorretor: **" + quantidade.autoCorretor + "** registros\n\n" +
      "Isso remove os registros de erros/correções e zera a lista de IDs processados, mas preserva o histórico de evoluções.\n" +
      "Para confirmar, envie exatamente `/evoluir confirmar-limpeza`. Para desistir, use `/evoluir cancelar-limpeza`. A confirmação expira em 60 segundos."
  };
}

function confirmarLimpezaErros() {
  const pendente = limpezaPendente;
  if (!pendente) return { texto: "Não há limpeza pendente. Use `/evoluir limpar` para solicitar." };
  if (Date.now() - pendente.solicitadoEm > TEMPO_CONFIRMACAO_LIMPEZA_MS) {
    limpezaPendente = null;
    return { texto: "A confirmação expirou. Nenhum registro foi apagado; solicite a limpeza novamente." };
  }

  // O estado não pode ter mudado desde a tela/solicitação que o administrador viu.
  let atual;
  try {
    atual = criarSnapshotLimpeza();
  } catch { atual = null; }
  if (!atual || pendente.snapshot.chaves.some(chave => atual.valores[chave] !== pendente.snapshot.valores[chave])) {
    limpezaPendente = null;
    return { texto: "Os registros mudaram desde a solicitação. Por segurança, não apaguei nada. Solicite uma nova limpeza e confira as quantidades." };
  }

  try {
    localStorage.removeItem(K_FAIL);
    if (localStorage.getItem(K_FAIL) !== null) throw new Error("autoguard-nao-foi-removido");

    localStorage.removeItem(K_CORR);
    if (localStorage.getItem(K_CORR) !== null) throw new Error("autocorretor-nao-foi-removido");

    if (!ErrosADM.limparTudo() || localStorage.getItem(K_ERROS_ADM) !== null) {
      throw new Error("erros-adm-nao-foram-removidos");
    }

    const anterior = loadState();
    const salvo = saveState({
      processados: [],
      historico: anterior.historico,
      totalEvolucoes: anterior.totalEvolucoes
    });
    if (!salvo || loadState().processados.length !== 0) {
      throw new Error("estado-de-evolucao-nao-foi-atualizado");
    }

    limpezaPendente = null;
    return {
      texto: "✅ Limpeza concluída e verificada. Erros ADM, AutoGuard e AutoCorretor foram removidos; os IDs processados foram zerados e o histórico de evoluções foi preservado."
    };
  } catch (erro) {
    const restauracao = restaurarSnapshotLimpeza(pendente.snapshot);
    limpezaPendente = null;
    return {
      texto: restauracao.ok
        ? "⚠️ A limpeza falhou (" + String(erro?.message || erro).slice(0, 120) + "). Restaurei e conferi os registros anteriores; nenhum dado foi perdido."
        : "🚨 A limpeza falhou e a restauração automática ficou incompleta (" + String(erro?.message || erro).slice(0, 100) + "). Não repita a operação. Registros que precisam de recuperação: " + restauracao.falhas.join(", ") + "."
    };
  }
}

function caminhoPropostaValido(path) {
  if (typeof path !== "string" || !path.trim() || path.length > 240) return false;
  if (path.startsWith("/") || path.includes("\\")) return false;
  if (Array.from(path).some(ch => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127;
  })) return false;
  const partes = path.split("/");
  return partes.every(parte => parte && parte !== "." && parte !== "..");
}

export async function publicarArquivosDaProposta(proposta, deps = {}) {
  const arquivosOriginais = Array.isArray(proposta?.arquivosPropostos) ? proposta.arquivosPropostos : [];
  const porCaminho = new Map();
  const falhos = [];
  const publicados = new Set(
    Array.isArray(proposta?.publicados) ? proposta.publicados.filter(x => typeof x === "string") : []
  );

  for (const arq of arquivosOriginais) {
    const path = arq?.path;
    if (!caminhoPropostaValido(path) || typeof arq.codigo !== "string" || arq.codigo.length > MAX_ARQUIVO_BYTES) {
      falhos.push({ path: typeof path === "string" ? path : "(caminho inválido)", erro: "proposta-invalida" });
      continue;
    }
    if (porCaminho.has(path)) {
      if (porCaminho.get(path).codigo !== arq.codigo) {
        falhos.push({ path, erro: "duas-versoes-diferentes-no-mesmo-caminho" });
      }
      continue;
    }
    porCaminho.set(path, arq);
  }

  // Valide a proposta inteira antes de executar qualquer publicação.
  if (falhos.length) {
    if (proposta && typeof proposta === "object") proposta.publicados = [...publicados];
    return { completo: false, semConfig: false, publicados: [...publicados], falhos };
  }

  let conectado = false;
  try { conectado = Boolean(deps.hasGHFn?.() && typeof deps.publicarFn === "function"); }
  catch { conectado = false; }

  if (!conectado) {
    for (const path of porCaminho.keys()) {
      if (!publicados.has(path)) falhos.push({ path, erro: "sem-ghconfig" });
    }
    if (proposta && typeof proposta === "object") proposta.publicados = [...publicados];
    return {
      completo: falhos.length === 0 && [...porCaminho.keys()].every(path => publicados.has(path)),
      semConfig: true,
      publicados: [...publicados],
      falhos
    };
  }

  for (const [path, arq] of porCaminho) {
    if (publicados.has(path)) continue;
    try {
      try { deps.passo?.("🚀 Publicando `" + path + "` no GitHub..."); } catch {}
      const res = await deps.publicarFn(
        path,
        arq.codigo,
        "Auto-evolução ADM: " + path + " (" + String(arq.motivo || "").slice(0, 100) + ")",
        true
      );
      if (res?.ok === true) publicados.add(path);
      else falhos.push({ path, erro: String(res?.motivo || "publicacao-recusada").slice(0, 180) });
    } catch (erro) {
      falhos.push({ path, erro: String(erro?.message || erro || "falha-desconhecida").slice(0, 180) });
    }
  }

  if (proposta && typeof proposta === "object") proposta.publicados = [...publicados];
  const completo = [...porCaminho.keys()].every(path => publicados.has(path)) && falhos.length === 0;
  return { completo, semConfig: false, publicados: [...publicados], falhos };
}

function coletarTodosErrosDoSistema() {
  const adm = ErrosADM.listar("");
  const fails = readLS(K_FAIL, []);
  const corrs = readLS(K_CORR, []);
  const repStats = AutoReparo.getStats?.() || { totalCorrigidos: 0, aprendidos: 0, vocabularios: 0 };
  return { adm, fails, corrs, repStats };
}

function ehEntradaAproveitavel(txt) {
  const s = String(txt || "").trim();
  const n = norm(s);
  if (!n || s.startsWith("/") || s.length < 6 || s.length > 160) return false;
  if (/^\[monitor|^===|👤 Você:|🧠 BACH:/i.test(s)) return false;
  if (/^(?:oi|ola|ok|sim|nao|oxe|ue|uai|entendi|nah|saor|sair|erros?|deu erros?|cola la|guarda na memoria|mas ja falei|to te respondendo|extrair conversa)\b/.test(n)) return false;
  if (/\b(burr[oa]|idiota|pqp|crlh|merda|porra|errou|errado|errada|nada a ver)\b/.test(n)) return false;
  if (/\b(vc|voce|bach|bash|eu|meu|minha|comigo|mim|lembra|esqueceu|colar|la|aqui|disse|falei|mandei|respondeu)\b/.test(n)) return false;
  return n.split(" ").length >= 2;
}

function ehPerguntaConhecimento(txt) {
  const n = norm(txt);
  if (/\b(vc|voce|bach|eu|meu|minha|comigo|mim)\b/.test(n)) return false;
  return /^(?:o que e|o que sao|quem foi|quem e|qual e|quais sao|como funciona|onde fica|quando foi|porque|por que|quanto custa)\b/.test(n);
}

function limparChaveFato(pergunta) {
  return norm(pergunta)
    .replace(/^(?:me\s+)?(?:pesquise|pesquisa|busque|busca|procure|procurar|fale|fala|explique|explica|diga|diz)\s+(?:na internet\s+)?(?:sobre\s+)?/, "")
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

function verificarImportsLocais(arq, cod, modSet) {
  const problemas = [];
  if (!/\.js$/i.test(arq)) return problemas;
  const reImp = /(?:from\s+["']\.\/([^"'?]+)(?:\?[^"']*)?["']|loadMod\(\s*["'][^"']+["']\s*,\s*["']\.\/([^"'?]+))/g;
  let m;
  while ((m = reImp.exec(cod)) !== null) {
    const alvo = (m[1] || m[2] || "").trim();
    if (alvo && !modSet.has(alvo) && alvo !== "pesos_neurais.json") {
      problemas.push("• `" + arq + "`: importa `./" + alvo + "` que não está listado em `MODULOS_SITE`.");
    }
  }
  return problemas;
}

async function auditarModulosLocais(passo = () => {}, validarFn = null) {
  const alertas = [];
  const modSet = new Set(MODULOS_SITE);
  const fontes = {};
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
      fontes[arq] = cod;

      if (validarFn && /\.(js|json|html)$/i.test(arq)) {
        const err = validarFn(arq, cod);
        if (err) alertas.push("• `" + arq + "`: " + err);
      }

      const imps = verificarImportsLocais(arq, cod, modSet);
      for (const p of imps) alertas.push(p);

      const bytes = new Blob([cod]).size;
      if (bytes > MAX_ARQUIVO_BYTES) {
        alertas.push("• `" + arq + "`: perto do limite do GitHub (" + Math.round(bytes / 1024) + " KB)");
      }
    } catch {
      alertas.push("• `" + arq + "`: erro ao ler arquivo local");
    }
  }

  let patchBaseJs = null;
  if (fontes["base.js"]) {
    const faltantes = MODULOS_SITE.filter(m => !fontes["base.js"].includes('"' + m + '"'));
    if (faltantes.length) {
      alertas.push("• `base.js`: faltam " + faltantes.length + " módulo(s) na tabela `ARQUIVOS` (" + faltantes.join(", ") + ").");
      const codBase = montarPatchBaseJs(fontes["base.js"], faltantes, validarFn);
      if (codBase) patchBaseJs = { path: "base.js", codigo: codBase, motivo: "adicionar " + faltantes.join(", ") };
    }
  }

  return { total: MODULOS_SITE.length, lidos, alertas, patchBaseJs };
}

function montarPatchBaseJs(orig, faltantes, validarFn) {
  const m = orig.match(/export const ARQUIVOS = \[[\s\S]*?\n\];/);
  if (!m) return null;
  const blocoArr = m[0];
  const idxFim = blocoArr.lastIndexOf("];");
  if (idxFim < 0) return null;

  const linhasNovas = faltantes.map(f =>
    '  ["' + f + '", "Módulo integrado da BACH AI (' + f + ')"]'
  );
  const antes = blocoArr.slice(0, idxFim).trimEnd();
  const precisaVirgula = !antes.endsWith(",") && !antes.endsWith("[");
  const novoBloco = antes + (precisaVirgula ? "," : "") + "\n" + linhasNovas.join(",\n") + "\n];";
  const novoCodigo = orig.replace(blocoArr, novoBloco);

  if (new Blob([novoCodigo]).size > MAX_ARQUIVO_BYTES) return null;
  if (validarFn && validarFn("base.js", novoCodigo)) return null;
  return novoCodigo;
}

function relatorioTodosErros() {
  const { adm, fails, corrs, repStats } = coletarTodosErrosDoSistema();
  const lines = [
    "🚨 **VISÃO GERAL DE TODOS OS ERROS DA BACH AI**\n",
    "• **Central ADM (erros do público):** " + adm.length,
    "• **AutoGuard (erros técnicos JS/runtime):** " + fails.length,
    "• **AutoCorretor (reclamações/desvios):** " + corrs.length,
    "• **Auto-Reparo 24h:** " + (repStats.totalCorrigidos || 0) + " correção(ões) • " + (repStats.aprendidos || 0) + " aprendidos",
    ""
  ];

  if (adm.length) {
    lines.push("👤 **Últimos do Público (ErrosADM):**");
    adm.slice(0, 6).forEach((e, i) => {
      lines.push((i + 1) + ". [" + e.tipo + "] “" + e.entrada + "”" + (e.motivo ? " (" + e.motivo + ")" : ""));
    });
    lines.push("");
  }
  if (fails.length) {
    lines.push("⚙️ **Últimos Técnicos (AutoGuard):**");
    fails.slice(-5).reverse().forEach((f, i) => {
      lines.push((i + 1) + ". [" + f.module + "/" + f.type + "] " + (f.detail || f.input || ""));
    });
    lines.push("");
  }
  if (corrs.length) {
    lines.push("🔄 **Últimas Auto-Correções:**");
    corrs.slice(-4).reverse().forEach((c, i) => {
      lines.push((i + 1) + ". “" + c.pergunta + "” → " + c.motivo);
    });
    lines.push("");
  }

  lines.push("Comandos: `/evoluir` (auditar e gerar correções) • `/evoluir limpar` (limpar erros antigos)");
  return lines.join("\n");
}

async function gerarProposta(deps = {}) {
  const passo = deps.passo || (() => {});
  const st = loadState();
  const jaProc = new Set(st.processados);
  const { adm, fails, corrs, repStats } = coletarTodosErrosDoSistema();

  const todosNovosAdm = adm.filter(e => !jaProc.has(e.id));
  const novosAproveitaveis = todosNovosAdm.filter(e => ehEntradaAproveitavel(e.entrada));
  const ruidosIgnorados = todosNovosAdm.length - novosAproveitaveis.length;

  const auditoria = await auditarModulosLocais(passo, deps.validarFn);

  const candidatosPergunta = [];
  const vistos = new Set();
  for (const e of novosAproveitaveis) {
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
  const idsAnalisados = todosNovosAdm.map(e => e.id);

  if (candidatosPergunta.length && deps.pesquisarFn) {
    for (const item of candidatosPergunta) {
      passo("🌐 Pesquisando lacuna real: “" + item.entrada.slice(0, 45) + "”...");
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

  const arquivosPropostos = [];
  if (auditoria.patchBaseJs) {
    arquivosPropostos.push(auditoria.patchBaseJs);
  }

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
                arquivosPropostos.push({
                  path: "saberes.js",
                  codigo: novoCodigo,
                  motivo: "+" + adicionaveis.length + " conhecimento(s) novo(s)"
                });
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

  const temErroTecnico = fails.length > 0;
  if (!todosNovosAdm.length && !auditoria.alertas.length && !temErroTecnico && !arquivosPropostos.length) {
    propostaPendente = null;
    return {
      texto:
        "🧬 **AUTO-EVOLUÇÃO ADM (100% Motor Próprio):**\n\n" +
        "• **Módulos auditados:** " + auditoria.lidos + "/" + auditoria.total + " (sintaxe e imports OK!)\n" +
        "• **Erros novos no sistema:** 0 pendentes\n" +
        "• **Auto-Reparo 24h:** " + (repStats.aprendidos || 0) + " conhecimento(s) • " + (repStats.totalCorrigidos || 0) + " correção(ões)\n\n" +
        "✅ Tudo saudável! Use `/evoluir erros` para ver o histórico completo."
    };
  }

  propostaPendente = {
    criadoEm: Date.now(),
    idsAnalisados,
    novosSaberes,
    novosEnsinos,
    arquivosPropostos,
    auditoria
  };

  const linhas = [
    "🧬 **PROPOSTA DE AUTO-EVOLUÇÃO & DIAGNÓSTICO ADM**\n",
    "• **Módulos auditados:** " + auditoria.lidos + "/" + auditoria.total +
      (auditoria.alertas.length ? " (" + auditoria.alertas.length + " alerta(s))" : " (todos válidos!)"),
    "• **Erros no sistema:** " + todosNovosAdm.length + " novo(s) no público" +
      (ruidosIgnorados ? " (" + ruidosIgnorados + " pessoal/ruído filtrado)" : "") +
      " • " + fails.length + " técnico(s) • " + corrs.length + " autocorreção(ões)"
  ];

  if (auditoria.alertas.length) {
    linhas.push("\n⚠️ **Alertas detectados nos módulos:**\n" + auditoria.alertas.slice(0, 8).join("\n"));
  }

  if (fails.length) {
    linhas.push("\n⚙️ **Erros técnicos recentes (AutoGuard):**\n" +
      fails.slice(-4).reverse().map(f => "• [" + f.module + "] " + (f.detail || f.input || "erro")).join("\n"));
  }

  if (novosSaberes.length) {
    linhas.push("\n🌐 **Novos conhecimentos para `saberes.js` (" + novosSaberes.length + "):**");
    novosSaberes.forEach((s, i) => {
      linhas.push((i + 1) + ". `" + s.chave + "` ← *“" + s.perguntaOriginal + "”*");
    });
  } else if (novosAproveitaveis.length) {
    linhas.push("\n🧾 **Erros de conversa/fluxo que exigem revisão manual:**\n" +
      novosAproveitaveis.slice(0, 5).map(e => "• [" + e.tipo + "] “" + e.entrada + "”").join("\n"));
  }

  if (arquivosPropostos.length) {
    linhas.push("\n🛠️ **Arquivos prontos para auto-correção:**\n" +
      arquivosPropostos.map(a => "• `" + a.path + "` — " + a.motivo).join("\n"));
  }

  if (avisoSaberes) linhas.push("\n⚠️ " + avisoSaberes);

  if (arquivosPropostos.length || novosEnsinos.length || idsAnalisados.length) {
    linhas.push(
      "\n🔐 **Posso aplicar essas melhorias" +
      (arquivosPropostos.length ? (deps.hasGHFn?.() ? " e publicar no GitHub" : " e gerar os arquivos prontos") : " e marcar esses erros como tratados") +
      "?**\nPara autorizar, envie \`/evoluir aprovar\`. Para cancelar, envie \`/evoluir recusar\`."
    );
  } else {
    propostaPendente = null;
  }

  return { texto: linhas.join("\n") };
}

async function aplicarProposta(deps = {}) {
  const p = propostaPendente;
  if (!p) return { texto: "ℹ️ Não há nenhuma proposta pendente. Use `/evoluir` primeiro." };

  const propostos = Array.isArray(p.arquivosPropostos) ? p.arquivosPropostos : [];
  const publicacao = await publicarArquivosDaProposta(p, deps);
  if (!publicacao.completo && !publicacao.semConfig) {
    // Não perde a proposta nem marca os erros como tratados quando a publicação falha.
    propostaPendente = p;
    const nomes = publicacao.falhos.map(item => "`" + item.path + "` (" + item.erro + ")");
    const primeiroPendente = propostos.find(item => !publicacao.publicados.includes(item.path)) || propostos[0];
    return {
      texto: "⚠️ **Publicação parcial ou falhou.**\n• Arquivos publicados: " +
        publicacao.publicados.length + " de " + propostos.length +
        "\n• Pendências: " + (nomes.join(", ") || "verifique o GitHub") +
        "\n\nA proposta foi preservada. Revise a conexão e use `/evoluir aprovar` para tentar apenas os arquivos que faltam. Os erros ainda não foram marcados como processados.",
      arquivo: primeiroPendente?.path,
      codigo: primeiroPendente?.codigo
    };
  }

  if (publicacao.semConfig && propostos.length) {
    const primeiroCard = propostos.find(item => !publicacao.publicados.includes(item.path)) || propostos[0];
    // Mantém a proposta disponível para publicação posterior após configurar o GitHub.
    propostaPendente = p;
    return {
      texto: "📦 **Arquivos preparados, mas ainda não publicados.** Configure o GitHub com `/ghconfig` e depois use `/evoluir aprovar` para publicar. Nenhum erro foi marcado como processado nesta etapa.",
      arquivo: primeiroCard?.path,
      codigo: primeiroCard?.codigo
    };
  }

  let ensinosSalvos = 0;
  let falhasEnsino = 0;
  for (const e of (p.novosEnsinos || [])) {
    try {
      if (RizikBrain.learn?.(e.q, e.a)) {
        ensinosSalvos++;
        try { AutoReparo.aprenderSemRemover?.(e.q, e.a, "evolucao-adm"); } catch {}
      } else {
        falhasEnsino++;
      }
    } catch {
      falhasEnsino++;
    }
  }
  if (falhasEnsino) {
    propostaPendente = p;
    return {
      texto: "⚠️ A publicação dos arquivos foi concluída, mas " + falhasEnsino +
        " ensinamento(s) não puderam ser salvos na memória local. Libere espaço e use `/evoluir aprovar` para tentar finalizar; os arquivos já publicados não serão enviados novamente."
    };
  }

  const st = loadState();
  const procSet = new Set(st.processados);
  for (const id of (p.idsAnalisados || [])) procSet.add(id);
  st.processados = [...procSet].slice(-400);
  st.totalEvolucoes++;
  st.historico.push({
    at: Date.now(),
    saberes: p.novosSaberes?.length || 0,
    arquivos: propostos.length,
    ensinos: ensinosSalvos,
    errosLidos: p.idsAnalisados?.length || 0,
    arquivosPublicados: publicacao.publicados.length
  });
  if (!saveState(st)) {
    propostaPendente = p;
    return {
      texto: "⚠️ Os arquivos e aprendizados já foram aplicados, mas não consegui salvar o registro de evolução no armazenamento local. Libere espaço e use `/evoluir aprovar` para concluir o registro; arquivos publicados não serão enviados novamente."
    };
  }

  propostaPendente = null;
  if (!propostos.length) {
    return {
      texto: "✅ **Análise concluída!**\n• Ensinamentos locais salvos: " + ensinosSalvos +
        "\n• Erros marcados como analisados: " + (p.idsAnalisados?.length || 0)
    };
  }

  return {
    texto: "✅ **Auto-evolução concluída.**\n• Arquivos publicados: " +
      publicacao.publicados.map(path => "`" + path + "`").join(", ") +
      "\n• Ensinamentos locais salvos: " + ensinosSalvos +
      "\n• Erros analisados: " + (p.idsAnalisados?.length || 0) +
      "\n\n♻️ Se precisar reverter uma alteração, use `/desfazer_edicao`."
  };
}

function ativo(isAdm) {
  return Boolean(isAdm && propostaPendente);
}

async function comando(raw, isAdm, deps = {}) {
  const s = String(raw || "").trim();
  const acaoEvolucao = s.toLowerCase().startsWith("/evoluir") ? s.slice("/evoluir".length).trim().toLowerCase() : "";

  if (limpezaPendente && isAdm) {
    if (acaoEvolucao === "confirmar-limpeza") return confirmarLimpezaErros();
    if (acaoEvolucao === "cancelar-limpeza") {
      limpezaPendente = null;
      return { texto: "✅ Limpeza cancelada. Todos os registros continuam preservados." };
    }
    if (acaoEvolucao === "limpar") {
      return { texto: "A limpeza ainda está pendente. Use `/evoluir confirmar-limpeza` ou `/evoluir cancelar-limpeza`." };
    }
    if (s.toLowerCase().startsWith("/evoluir") && !["status", "erros", "todos"].includes(acaoEvolucao)) {
      return { texto: "Conclua ou cancele a solicitação de limpeza antes de iniciar outra ação de evolução." };
    }
  }

  if (propostaPendente && isAdm) {
    if (/^\/evoluir\s+(?:aprovar|aprovo|confirmar|confirmo)$/i.test(s)) {
      return await aplicarProposta(deps);
    }
    if (/^\/evoluir\s+(?:recusar|cancelar)$/i.test(s)) {
      const jaPublicados = Array.isArray(propostaPendente.publicados) ? propostaPendente.publicados : [];
      propostaPendente = null;
      return {
        texto: jaPublicados.length
          ? "⚠️ Proposta cancelada. Os arquivos já publicados permanecem no GitHub: " + jaPublicados.map(x => "\`" + x + "\`").join(", ") + ". As pendências restantes foram canceladas."
          : "❌ Proposta de evolução cancelada. Nenhum arquivo foi publicado."
      };
    }
    if (/^\/evoluir\s+limpar$/i.test(s)) {
      return { texto: "Há uma proposta pendente. Use \`/evoluir recusar\` antes de limpar os registros." };
    }
    if (/^\/evoluir\s*$/i.test(s)) {
      return { texto: "Já existe uma proposta pendente. Use \`/evoluir aprovar\` ou \`/evoluir recusar\`." };
    }
    if (!/^\/evoluir\s+(?:status|erros|todos)$/i.test(s)) {
      // Uma mensagem paralela não deve descartar uma autorização pendente.
      if (!/^\/evoluir\b/i.test(s)) return null;
      return { texto: "Conclua ou recuse a proposta pendente antes de criar outra." };
    }
  }
  if (!/^\/evoluir\b/i.test(s)) return null;
  if (!isAdm) return { texto: "🔒 O comando `/evoluir` é exclusivo do modo administrador." };

  const arg = acaoEvolucao;
  if (arg === "confirmar-limpeza") return { texto: "Não há solicitação de limpeza pendente. Use `/evoluir limpar` primeiro." };
  if (arg === "cancelar-limpeza") return { texto: "Não há solicitação de limpeza pendente para cancelar." };
  if (arg === "status") {
    const st = loadState();
    const { adm, fails, corrs } = coletarTodosErrosDoSistema();
    const pendentes = adm.filter(e => !st.processados.includes(e.id) && ehEntradaAproveitavel(e.entrada)).length;
    return {
      texto:
        "🧬 **STATUS DA AUTO-EVOLUÇÃO ADM (#52):**\n\n" +
        "• Evoluções aprovadas: **" + st.totalEvolucoes + "**\n" +
        "• Erros já processados: **" + st.processados.length + "**\n" +
        "• Novos erros aproveitáveis (público): **" + pendentes + "**\n" +
        "• Erros técnicos (AutoGuard): **" + fails.length + "** • Autocorreções: **" + corrs.length + "**\n" +
        "• GitHub automático (`/ghconfig`): " + (deps.hasGHFn?.() ? "🟢 Conectado" : "🟡 Não conectado") + "\n\n" +
        "Comandos: `/evoluir` • `/evoluir erros` • `/evoluir limpar` (exige confirmação)"
    };
  }

  if (arg === "erros" || arg === "todos") {
    return { texto: relatorioTodosErros() };
  }

  if (arg === "limpar") return solicitarLimpezaErros();

  if (arg === "aprovar") return await aplicarProposta(deps);
  if (arg === "recusar" || arg === "cancelar") {
    propostaPendente = null;
    return { texto: "❌ Proposta de evolução cancelada." };
  }

  return await gerarProposta(deps);
}

export const EvolucaoADM = {
  ativo,
  comando,
  publicarArquivosDaProposta
};
