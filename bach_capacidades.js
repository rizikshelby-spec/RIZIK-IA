/* BACH — ponte das capacidades próprias para o site.
 *
 * Liga as quatro camadas criadas para a BACH (ampliadas, avançadas, próprias
 * e profundas) ao fluxo de conversa, sem tocar em mente.js nem nos módulos
 * de consciência. Regra do mantenedor: só a BACH, nenhuma outra IA — tudo
 * aqui é local e determinístico.
 *
 * `responder` só assume intenções explícitas e de alta precisão (data
 * relativa, descoberta de regra, plano, memória pedida, análise de código,
 * status das capacidades). Qualquer outra mensagem retorna null e segue o
 * fluxo normal da BACH, sem atrapalhar os outros módulos.
 */

import {
  BACHCapacidadesAmpliadas,
  normalizarTexto,
} from "./capacidades_ampliadas.js";
import { BACHCapacidadesAvancadas } from "./capacidades_avancadas.js";
import {
  BACHCapacidadesProprias,
  interpretarDataRelativa,
} from "./capacidades_proprias.js";
import {
  BACHCapacidadesProfundas,
  sintetizarPrograma,
  regressaoSimbolica,
} from "./capacidades_profundas.js";

const CHAVE_MEMORIA = "bach_capacidades_memoria_v1";
const memoria = BACHCapacidadesAmpliadas.criarMemoriaConversa({ limiteMensagens: 300 });

function armazenamento() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function carregarMemoria() {
  const store = armazenamento();
  if (!store) return;
  try {
    const salvo = store.getItem(CHAVE_MEMORIA);
    if (salvo) memoria.importar(salvo);
  } catch { /* memória corrompida não pode derrubar a BACH */ }
}

function salvarMemoria() {
  const store = armazenamento();
  if (!store) return;
  try {
    store.setItem(CHAVE_MEMORIA, memoria.exportar());
  } catch { /* cota cheia: segue sem persistir */ }
}

carregarMemoria();

const CAMADAS = [
  {
    id: "ampliadas",
    nome: "Capacidades ampliadas",
    resumo: "raciocínio, código, conhecimento, ferramentas, memória, imagem e voz",
    modulo: BACHCapacidadesAmpliadas,
  },
  {
    id: "avancadas",
    nome: "Capacidades avançadas",
    resumo: "busca híbrida, grafo, memória em camadas, crítico, planejamento, guardrails e avaliação",
    modulo: BACHCapacidadesAvancadas,
  },
  {
    id: "proprias",
    nome: "Capacidades próprias",
    resumo: "embeddings da BACH, reranker aprendido, voz MFCC+DTW, OCR, bandit e aprendizado ativo",
    modulo: BACHCapacidadesProprias,
  },
  {
    id: "profundas",
    nome: "Capacidades profundas",
    resumo: "atenção, EWC, conformal, MCTS, síntese, regressão simbólica, causal e meta-aprendizado",
    modulo: BACHCapacidadesProfundas,
  },
];

function status() {
  return {
    ok: true,
    regra: "Só a BACH: nenhuma API/modelo de IA externa, nenhum modelo de terceiros.",
    camadas: CAMADAS.map(({ id, nome, resumo, modulo }) => ({
      id,
      nome,
      resumo,
      funcoes: Object.keys(modulo).length,
    })),
    memoria: {
      mensagens: memoria.mensagens().length,
      fatos: memoria.fatos().length,
    },
  };
}

function responderStatus() {
  const atual = status();
  const linhas = atual.camadas.map(
    (camada) => `• **${camada.nome}** (${camada.funcoes} funções): ${camada.resumo}.`);
  return {
    texto: [
      "Minhas capacidades próprias estão ligadas e rodando localmente — só eu, nenhuma outra IA:",
      ...linhas,
      `Memória de conversa desta camada: ${atual.memoria.mensagens} mensagens e ${atual.memoria.fatos} fatos guardados neste aparelho.`,
      "Experimente: “que dia é daqui a 10 dias?”, “descobre a regra: 1→3, 2→5, 3→7”, “monta um plano para estudar matemática” ou “lembra que meu projeto se chama BACH”.",
    ].join("\n"),
    origem: "🧠 capacidades próprias",
  };
}

function normalizarNumerosPorExtenso(texto) {
  const numeros = { um:"1", uma:"1", dois:"2", duas:"2", tres:"3", quatro:"4", cinco:"5", seis:"6", sete:"7", oito:"8", nove:"9", dez:"10", onze:"11", doze:"12", treze:"13", quatorze:"14", catorze:"14", quinze:"15", dezesseis:"16", dezessete:"17", dezoito:"18", dezenove:"19", vinte:"20", trinta:"30" };
  return String(texto).replace(/\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta)\b/gi, palavra => numeros[normalizarTexto(palavra)] || palavra);
}

function responderData(texto, normalizado) {
  const normalizadoData = normalizarTexto(normalizarNumerosPorExtenso(texto));
  const perguntaData = /\b(que dia|qual (e|é) a data|quantos dias|quando (e|é|vai ser|cai)|em que data|que data)\b/.test(normalizadoData);
  const expressaoData = /\b(amanha|depois de amanha|daqui a \d+|em \d+ dias?|proxima (segunda|terca|quarta|quinta|sexta|sabado|domingo)|semana que vem)\b/.test(normalizadoData);
  if (!expressaoData || (!perguntaData && !/\b(me diz|me diga|quero saber|pode dizer|calcula|calcule)\b/.test(normalizadoData))) return null;
  const textoData = normalizarNumerosPorExtenso(texto).replace(/\bem (\d+) dias?\b/gi, "daqui a $1 dias");
  const agora = new Date();
  // Referência no calendário local do usuário, sem deslocamento de fuso.
  const referencia = new Date(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()));
  const resultado = interpretarDataRelativa(textoData, referencia);
  if (!resultado) return null;
  const [ano, mes, dia] = resultado.data.split("-").map(Number);
  const dataLocal = new Date(ano, mes - 1, dia);
  const formatada = dataLocal.toLocaleDateString("pt-BR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  const prazo = resultado.diasAte === 0 ? "é hoje"
    : resultado.diasAte === 1 ? "é amanhã"
    : resultado.diasAte > 1 ? `faltam ${resultado.diasAte} dias`
    : `foi há ${Math.abs(resultado.diasAte)} dia(s)`;
  return {
    texto: `${resultado.descricao.charAt(0).toUpperCase() + resultado.descricao.slice(1)} cai em **${formatada}** (${prazo}).`,
    origem: "📅 capacidades próprias",
  };
}

function responderSintese(texto, normalizado) {
  const pedePadrao = /\b(descobre|descubra|descobrir|qual (e|é) a regra|qual (e|é) o padrao|qual padrao|qual (e|é) a relacao|o que esses numeros tem em comum|identifica|identifique|encontra|encontre|sintetiza|sintetize)\b/.test(normalizado);
  if (!pedePadrao) return null;
  const pares = [...texto.matchAll(/(-?\d+(?:[.,]\d+)?)\s*(?:->|→|=>|vira|resulta em)\s*(-?\d+(?:[.,]\d+)?)/g)]
    .map((m) => ({
      entrada: [Number(m[1].replace(",", ".")), 0],
      saida: Number(m[2].replace(",", ".")),
    }));
  if (pares.length < 3) return null;
  const sintese = sintetizarPrograma(pares);
  if (!sintese.encontrada) {
    // Sem regra exata pequena: tenta a fórmula aproximada que melhor explica.
    const regressao = regressaoSimbolica(
      pares.map((p) => ({ x: p.entrada[0], y: p.saida })));
    return {
      texto: `Não achei uma regra exata pequena para esses exemplos. A fórmula aproximada que melhor explica é **f(x) = ${regressao.expressao}** (erro médio ${regressao.rmse}). Se me der mais exemplos, eu refino.`,
      origem: "🧮 capacidades profundas",
    };
  }
  const proximo = pares[pares.length - 1].entrada[0] + 1;
  return {
    texto: `Descobri a regra: **f(x) = ${sintese.expressao}**. Ela acerta todos os ${pares.length} exemplos — por exemplo, f(${proximo}) = ${sintese.avaliar(proximo)}.`,
    origem: "🧮 capacidades profundas",
  };
}

function responderPlano(texto, normalizado) {
  const pedido = texto.match(/(?:monta|monte|cria|crie|faz|faça|faca|organiza|organize|prepara|prepare)\s+(?:um\s+)?plano\s+(?:para|pra|de)\s+(.+)/i)
    || texto.match(/(?:me ajuda a|ajude-me a|quero|preciso)\s+(?:planejar|organizar)\s+(.+)/i);
  if (!pedido && !/\b(plano passo a passo|me ajuda a planejar|me ajude a organizar)\b/.test(normalizado)) return null;
  const objetivo = (pedido?.[1] || texto).replace(/[?.!]+$/, "").trim();
  if (objetivo.length < 4) return null;
  const plano = BACHCapacidadesAmpliadas.decomporObjetivo(objetivo);
  const linhas = plano.passos.map(
    (passo, i) => `${i + 1}. ${passo.titulo}\n   ✓ Verificação: ${passo.verificacao}`);
  return {
    texto: `Plano para **${objetivo}** (complexidade ${plano.complexidade}):\n${linhas.join("\n")}`,
    origem: "🧭 capacidades ampliadas",
  };
}

function responderMemoria(texto, normalizado) {
  const guardar = texto.match(/^(?:bach[,\s]+)?(?:lembra|lembre|guarda|guarde|anota|anote|memoriza|memorize|registra|registre|salva|salve)(?:\s+(?:na|em)\s+(?:minha\s+)?mem[oó]ria)?\s+que\s+(.+)/i);
  if (guardar) {
    memoria.registrar("usuario", guardar[1].trim());
    salvarMemoria();
    return {
      texto: `Guardado na minha memória local: “${guardar[1].trim()}”. Fica neste aparelho, sem sair daqui.`,
      origem: "🧠 memória própria",
    };
  }
  const esquecer = texto.match(/^(?:bach[,\s]+)?esquece(?:r)?\s+(?:o que eu disse sobre\s+|sobre\s+)?(.+)/i);
  if (esquecer && esquecer[1].trim().length >= 3) {
    const removidos = memoria.esquecer(esquecer[1].trim());
    salvarMemoria();
    return {
      texto: removidos
        ? `Esqueci ${removidos} registro(s) sobre “${esquecer[1].trim()}” da minha memória local.`
        : `Não encontrei nada sobre “${esquecer[1].trim()}” na minha memória local.`,
      origem: "🧠 memória própria",
    };
  }
  const lembrar = texto.match(/o que (?:você|voce) lembra(?: sobre)?\s*(.*)/i);
  if (lembrar) {
    const consulta = (lembrar[1] || "").replace(/[?.!]+$/, "").trim();
    const fatos = memoria.fatos();
    const relevantes = consulta ? memoria.recuperar(consulta, { limite: 5 }) : [];
    if (!fatos.length && !relevantes.length) {
      return {
        texto: "Ainda não guardei nada nesta memória. Me diga “lembra que …” e eu guardo aqui no aparelho.",
        origem: "🧠 memória própria",
      };
    }
    const partes = [];
    if (fatos.length) {
      partes.push("Fatos guardados:\n" + fatos.map((f) => `• ${f.valor || f.texto || JSON.stringify(f)}`).join("\n"));
    }
    if (relevantes.length) {
      partes.push("Trechos relevantes:\n" + relevantes.map((m) => `• ${m.texto}`).join("\n"));
    }
    return { texto: partes.join("\n\n"), origem: "🧠 memória própria" };
  }
  void normalizado;
  return null;
}

function responderCodigo(texto, normalizado) {
  const temCodigo = /\x60\x60\x60(?:\w+)?\n[\s\S]+?\x60\x60\x60/.test(texto) || /\b(function|const|let|class|def|import|export)\b/.test(texto);
  const pedeRevisao = /\b(analisa|analise|revisa|revise|olha|olhe|olhada|da uma olhada|confere|confira|verifica|verifique|o que tem de errado|onde esta o erro|onde está o erro)\b/.test(normalizado);
  if (!temCodigo || !pedeRevisao) return null;
  const bloco = texto.match(/```(?:\w+)?\n([\s\S]+?)```/);
  const codigo = bloco?.[1] || texto.split(/:\s*\n/).slice(1).join("\n");
  if (!codigo || codigo.trim().length < 20) return null;
  const analise = BACHCapacidadesAmpliadas.analisarCodigo(codigo);
  const riscos = analise.riscos?.length
    ? analise.riscos.map((r) => `• ${typeof r === "string" ? r : r.tipo || r.mensagem || JSON.stringify(r)}`).join("\n")
    : "• Nenhum risco óbvio detectado na análise estática.";
  const testes = analise.testesSugeridos?.length
    ? `\nTestes sugeridos:\n${analise.testesSugeridos.map((t) => `• ${t}`).join("\n")}`
    : "";
  return {
    texto: `Análise estática local (${analise.linguagem || "linguagem não identificada"}, complexidade aproximada ${analise.complexidadeAproximada ?? "?"}):\n${riscos}${testes}\n\nLimite honesto: eu analiso o texto do código, não executo ele.`,
    origem: "💻 capacidades ampliadas",
  };
}

/**
 * Ponto de entrada no fluxo de conversa. Retorna { texto, origem } apenas
 * para intenções explícitas das capacidades; null para todo o resto.
 */
function responder(texto, _contexto = {}) {
  const bruto = String(texto ?? "").trim();
  if (!bruto) return null;
  const normalizado = normalizarTexto(bruto);
  try {
    // Status permanece disponível internamente por status(); não é comando de conversa.
    if (/^(?:\/capacidades|capacidades|status das capacidades|suas capacidades)\b/.test(normalizado)) {
      return null;
    }
    return responderMemoria(bruto, normalizado)
      || responderSintese(bruto, normalizado)
      || responderData(bruto, normalizado)
      || responderPlano(bruto, normalizado)
      || responderCodigo(bruto, normalizado);
  } catch {
    // Capacidade nunca pode derrubar a conversa: em erro, segue o fluxo normal.
    return null;
  }
}

export const BACHCapacidades = {
  responder,
  status,
  camadas: Object.fromEntries(CAMADAS.map((camada) => [camada.id, camada.modulo])),
  memoria,
};
