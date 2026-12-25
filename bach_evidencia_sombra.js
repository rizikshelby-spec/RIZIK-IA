/* BACH — estágio zero em sombra: evidência calculada sem mudar a resposta.
 *
 * Frente separada. Regras: só a BACH, nenhuma outra IA, tudo local.
 * Este módulo NÃO responde ao usuário, NÃO usa comando e NÃO produz frase
 * pronta. Ele só detecta, durante o raciocínio, quando uma capacidade
 * calculada ajudaria (conta, data ou regra), calcula a evidência em formato
 * estruturado e registra o que teria feito. A resposta da BACH não muda.
 *
 * Portas decididas pelo proprietário em 25/12/2026:
 * - falso acionamento em conversa comum: no máximo 2%;
 * - revocação em pedidos claros de conta, data ou regra: no mínimo 90%;
 * - orçamento: no máximo 300 milissegundos extras antes de gerar.
 * A avaliação de 200 só mede no fim e não entra aqui. Casos congelados fora.
 */

import { normalizarTexto } from "./capacidades_ampliadas.js";
import { interpretarDataRelativa } from "./capacidades_proprias.js";
import { sintetizarPrograma } from "./capacidades_profundas.js";

export const PORTAS_ESTAGIO_ZERO = {
  falsoAcionamentoMaximo: 0.02,
  revocacaoMinima: 0.9,
  orcamentoMs: 300,
};

const arred = (v, casas = 4) => Number(Number(v).toFixed(casas));

/* ------------------------------------------------------------------ */
/* Detector de necessidade: sinais auditáveis, sem comando             */
/* ------------------------------------------------------------------ */

const NUMERO = "-?\\d+(?:[.,]\\d+)?";

const PALAVRAS_NUMERO = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5,
  seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
  treze: 13, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
  dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40,
  cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100,
};

function numerosPorExtensoParaDigitos(normalizado) {
  return normalizado
    .replace(/\bdividido por\b/g, "/")
    .replace(/\b(mais|menos|vezes)\b/g, (m) => ({ mais: "+", menos: "-", vezes: "*" })[m])
    .replace(new RegExp(`\\b(${Object.keys(PALAVRAS_NUMERO).join("|")})\\b`, "g"),
      (m) => String(PALAVRAS_NUMERO[m]));
}

function sinaisConta(texto, normalizado) {
  const sinais = [];
  const expressao = texto.match(
    new RegExp(`(${NUMERO}\\s*(?:\\+|-|\\*|x|×|/|÷)\\s*${NUMERO}(?:\\s*(?:\\+|-|\\*|x|×|/|÷)\\s*${NUMERO})*)`, "i"));
  if (expressao) sinais.push("expressao_aritmetica");
  if (/\b(quanto (e|é|da|dá|fica)|calcula|calcule|some|soma de|subtrai|multiplica|divide|dividido por|vezes|por cento|% de)\b/.test(normalizado)
      && /\d/.test(texto)) {
    sinais.push("pedido_de_calculo");
  }
  if (new RegExp(`${NUMERO}\\s*%\\s*de\\s*${NUMERO}`).test(texto)) {
    sinais.push("percentual");
  }
  const porExtenso = numerosPorExtensoParaDigitos(normalizado);
  if (/\b(quanto (e|da|fica)|calcula|calcule)\b/.test(normalizado)
      && new RegExp(`${NUMERO}\\s*(?:\\+|-|\\*|/)\\s*${NUMERO}`).test(porExtenso)) {
    sinais.push("calculo_por_extenso");
  }
  return sinais;
}

function sinaisData(texto, normalizado) {
  const sinais = [];
  const pergunta = /\b(que dia|qual (e|é) a data|quando (e|é|cai|vai ser)|quantos dias|falta quanto|em que dia)\b/.test(normalizado);
  const expressao = /\b(amanha|depois de amanha|daqui a (\d+|uma|um) (dia|dias|semana|semanas|mes|meses)|proxima (segunda|terca|quarta|quinta|sexta|sabado|domingo)|semana que vem)\b/.test(normalizado)
    || /\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/.test(texto);
  if (pergunta && expressao) sinais.push("pergunta_com_expressao_de_data");
  if (/\bquantos dias (faltam|tem|ate|até)\b/.test(normalizado)) sinais.push("prazo_em_dias");
  return sinais;
}

function sinaisRegra(texto, normalizado) {
  const sinais = [];
  const pares = texto.match(new RegExp(`${NUMERO}\\s*(?:->|→|=>)\\s*${NUMERO}`, "g")) || [];
  if (pares.length >= 3) sinais.push("tres_ou_mais_pares");
  if (/\b(descobre|descubra|qual (e|é) a regra|qual (e|é) o padrao|sequencia|sequência)\b/.test(normalizado)
      && (pares.length >= 2 || (texto.match(/-?\d+/g) || []).length >= 4)) {
    sinais.push("pedido_de_regra_com_numeros");
  }
  return sinais;
}

const DETECTORES = [
  ["conta", sinaisConta],
  ["data", sinaisData],
  ["regra", sinaisRegra],
];

/**
 * Detecta necessidade de capacidade calculada. Conversa comum sem sinal
 * forte não aciona nada. Cada acionamento carrega os sinais que o causaram,
 * para auditoria.
 */
export function detectarNecessidade(mensagem) {
  const texto = String(mensagem ?? "");
  const normalizado = normalizarTexto(texto);
  const necessidades = [];
  for (const [tipo, detector] of DETECTORES) {
    const sinais = detector(texto, normalizado);
    if (sinais.length) {
      necessidades.push({
        tipo,
        pontuacao: arred(Math.min(1, 0.6 + 0.2 * sinais.length), 2),
        sinais,
      });
    }
  }
  necessidades.sort((a, b) => b.pontuacao - a.pontuacao);
  return {
    acionaria: necessidades.length > 0,
    principal: necessidades[0]?.tipo ?? null,
    necessidades,
  };
}

/* ------------------------------------------------------------------ */
/* Evidência estruturada: valor calculado, nunca frase pronta          */
/* ------------------------------------------------------------------ */

function avaliarExpressaoSegura(expressao) {
  const limpa = expressao
    .replace(/[x×]/gi, "*")
    .replace(/÷/g, "/")
    .replace(/,/g, ".")
    .replace(/\s+/g, "");
  if (!/^-?\d+(?:\.\d+)?(?:[+\-*/]-?\d+(?:\.\d+)?)*$/.test(limpa)) return null;
  const tokens = limpa.match(/-?\d+(?:\.\d+)?|[+\-*/]/g) || [];
  // Primeiro multiplicação e divisão, depois soma e subtração.
  const valores = [Number(tokens[0])];
  const operadores = [];
  for (let i = 1; i < tokens.length; i += 2) {
    const operador = tokens[i];
    const valor = Number(tokens[i + 1]);
    if (operador === "*" || operador === "/") {
      const anterior = valores.pop();
      valores.push(operador === "*" ? anterior * valor : anterior / valor);
    } else {
      operadores.push(operador);
      valores.push(valor);
    }
  }
  let resultado = valores[0];
  operadores.forEach((operador, i) => {
    resultado = operador === "+" ? resultado + valores[i + 1] : resultado - valores[i + 1];
  });
  return Number.isFinite(resultado) ? arred(resultado, 6) : null;
}

function evidenciaConta(texto) {
  const porExtenso = numerosPorExtensoParaDigitos(normalizarTexto(texto));
  const expressaoExtenso = porExtenso.match(
    new RegExp(`(${NUMERO}\\s*(?:\\+|-|\\*|/)\\s*${NUMERO}(?:\\s*(?:\\+|-|\\*|/)\\s*${NUMERO})*)`));
  if (expressaoExtenso && !/\d/.test(texto)) {
    const valor = avaliarExpressaoSegura(expressaoExtenso[1]);
    if (valor !== null) {
      return { tipo: "conta", operacao: "expressao_por_extenso", expressao: expressaoExtenso[1].trim(), valor };
    }
  }
  const percentual = texto.match(new RegExp(`(${NUMERO})\\s*%\\s*de\\s*(${NUMERO})`, "i"));
  if (percentual) {
    const parte = Number(percentual[1].replace(",", "."));
    const todo = Number(percentual[2].replace(",", "."));
    return { tipo: "conta", operacao: "percentual", entradas: [parte, todo], valor: arred((parte / 100) * todo, 6) };
  }
  const expressao = texto.match(
    new RegExp(`(${NUMERO}\\s*(?:\\+|-|\\*|x|×|/|÷)\\s*${NUMERO}(?:\\s*(?:\\+|-|\\*|x|×|/|÷)\\s*${NUMERO})*)`, "i"));
  if (!expressao) return null;
  const valor = avaliarExpressaoSegura(expressao[1]);
  if (valor === null) return null;
  return { tipo: "conta", operacao: "expressao", expressao: expressao[1].trim(), valor };
}

function evidenciaData(texto, referencia) {
  const ajustado = texto.replace(/daqui a (uma|um)\b/i, "daqui a 1");
  const resultado = interpretarDataRelativa(ajustado, referencia);
  if (!resultado) return null;
  return {
    tipo: "data",
    dataCalculada: resultado.data,
    diasAte: resultado.diasAte,
    descricao: resultado.descricao,
  };
}

function evidenciaRegra(texto) {
  const pares = [...texto.matchAll(new RegExp(`(${NUMERO})\\s*(?:->|→|=>)\\s*(${NUMERO})`, "g"))]
    .map((m) => ({
      entrada: [Number(m[1].replace(",", ".")), 0],
      saida: Number(m[2].replace(",", ".")),
    }));
  if (pares.length < 3) return null;
  const sintese = sintetizarPrograma(pares);
  if (!sintese.encontrada) {
    return { tipo: "regra", encontrada: false, exemplos: pares.length };
  }
  return {
    tipo: "regra",
    encontrada: true,
    expressao: sintese.expressao,
    exemplos: pares.length,
    confereExemplos: pares.every((p) => sintese.avaliar(p.entrada[0]) === p.saida),
  };
}

const CALCULADORES = {
  conta: (texto) => evidenciaConta(texto),
  data: (texto, referencia) => evidenciaData(texto, referencia),
  regra: (texto) => evidenciaRegra(texto),
};

/**
 * Análise em sombra de uma mensagem. Não altera resposta nenhuma, não
 * devolve texto para exibir e mede o próprio custo em milissegundos.
 */
export function analisarEmSombra(mensagem, { referencia = new Date(), orcamentoMs = PORTAS_ESTAGIO_ZERO.orcamentoMs } = {}) {
  const inicio = performance.now();
  const texto = String(mensagem ?? "");
  const deteccao = detectarNecessidade(texto);
  const evidencias = [];
  for (const necessidade of deteccao.necessidades) {
    const evidencia = CALCULADORES[necessidade.tipo]?.(texto, referencia);
    if (evidencia) evidencias.push(evidencia);
  }
  const latenciaMs = arred(performance.now() - inicio, 3);
  return {
    modo: "sombra",
    alterouResposta: false,
    acionaria: deteccao.acionaria,
    principal: deteccao.principal,
    necessidades: deteccao.necessidades,
    evidencias,
    latenciaMs,
    orcamentoMs,
    dentroDoOrcamento: latenciaMs <= orcamentoMs,
  };
}

/* ------------------------------------------------------------------ */
/* Registro local limitado, para medir sem guardar conversa inteira    */
/* ------------------------------------------------------------------ */

export function criarRegistroSombra({ limite = 500 } = {}) {
  const registros = [];
  return {
    registrar(analise) {
      registros.push({
        acionaria: analise.acionaria,
        principal: analise.principal,
        tipos: analise.evidencias.map((e) => e.tipo),
        latenciaMs: analise.latenciaMs,
        dentroDoOrcamento: analise.dentroDoOrcamento,
      });
      if (registros.length > limite) registros.splice(0, registros.length - limite);
    },
    resumo() {
      const latencias = registros.map((r) => r.latenciaMs).sort((a, b) => a - b);
      const percentil = (p) => (latencias.length
        ? latencias[Math.min(latencias.length - 1, Math.floor(p * latencias.length))]
        : 0);
      return {
        total: registros.length,
        acionamentos: registros.filter((r) => r.acionaria).length,
        latenciaP50Ms: arred(percentil(0.5), 3),
        latenciaP95Ms: arred(percentil(0.95), 3),
        foraDoOrcamento: registros.filter((r) => !r.dentroDoOrcamento).length,
      };
    },
    limpar() { registros.length = 0; },
  };
}

/* ------------------------------------------------------------------ */
/* Medição das portas com casos rotulados de desenvolvimento           */
/* ------------------------------------------------------------------ */

/**
 * Mede o detector em casos rotulados. Caso positivo tem tipo esperado
 * conta, data ou regra. Caso negativo é conversa comum, tipo nulo.
 * Não usa a avaliação de 200 nem casos congelados.
 */
export function medirPortas(casos = [], { referencia = new Date() } = {}) {
  const porTipo = {};
  let falsosAcionamentos = 0;
  let negativos = 0;
  const latencias = [];
  const falhas = [];

  for (const caso of casos) {
    const analise = analisarEmSombra(caso.mensagem, { referencia });
    latencias.push(analise.latenciaMs);
    if (!caso.tipo) {
      negativos++;
      if (analise.acionaria) {
        falsosAcionamentos++;
        falhas.push({ mensagem: caso.mensagem, esperado: null, obtido: analise.principal });
      }
      continue;
    }
    porTipo[caso.tipo] ??= { total: 0, detectados: 0 };
    porTipo[caso.tipo].total++;
    if (analise.necessidades.some((n) => n.tipo === caso.tipo)) {
      porTipo[caso.tipo].detectados++;
    } else {
      falhas.push({ mensagem: caso.mensagem, esperado: caso.tipo, obtido: analise.principal });
    }
  }

  const revocacaoPorTipo = Object.fromEntries(
    Object.entries(porTipo).map(([tipo, dados]) => [
      tipo,
      { ...dados, revocacao: arred(dados.detectados / dados.total, 4) },
    ]));
  const totalPositivos = Object.values(porTipo).reduce((s, d) => s + d.total, 0);
  const totalDetectados = Object.values(porTipo).reduce((s, d) => s + d.detectados, 0);
  const revocacao = totalPositivos ? arred(totalDetectados / totalPositivos, 4) : 0;
  const falsoAcionamento = negativos ? arred(falsosAcionamentos / negativos, 4) : 0;
  latencias.sort((a, b) => a - b);
  const percentil = (p) => (latencias.length
    ? latencias[Math.min(latencias.length - 1, Math.floor(p * latencias.length))]
    : 0);
  const latenciaP95Ms = arred(percentil(0.95), 3);

  return {
    casos: casos.length,
    positivos: totalPositivos,
    negativos,
    revocacao,
    revocacaoPorTipo,
    falsoAcionamento,
    falsosAcionamentos,
    latenciaP50Ms: arred(percentil(0.5), 3),
    latenciaP95Ms,
    portas: {
      falsoAcionamento: falsoAcionamento <= PORTAS_ESTAGIO_ZERO.falsoAcionamentoMaximo,
      revocacao: revocacao >= PORTAS_ESTAGIO_ZERO.revocacaoMinima,
      orcamento: latenciaP95Ms <= PORTAS_ESTAGIO_ZERO.orcamentoMs,
    },
    aprovadoNasPortas:
      falsoAcionamento <= PORTAS_ESTAGIO_ZERO.falsoAcionamentoMaximo
      && revocacao >= PORTAS_ESTAGIO_ZERO.revocacaoMinima
      && latenciaP95Ms <= PORTAS_ESTAGIO_ZERO.orcamentoMs,
    falhas,
  };
}

export const BACHSombraEstagioZero = {
  PORTAS_ESTAGIO_ZERO,
  detectarNecessidade,
  analisarEmSombra,
  criarRegistroSombra,
  medirPortas,
};
