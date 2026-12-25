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
  const dezenas = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
  const unidades = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9 };
  let texto = normalizado.replace(
    new RegExp(`\\b(${Object.keys(dezenas).join("|")}) e (${Object.keys(unidades).join("|")})\\b`, "g"),
    (m, d, u) => String(dezenas[d] + unidades[u]));
  return texto
    .replace(/\bdividido por\b/g, "/")
    .replace(/\b(mais|menos|vezes)\b/g, (m) => ({ mais: "+", menos: "-", vezes: "*" })[m])
    .replace(new RegExp(`\\b(${Object.keys(PALAVRAS_NUMERO).join("|")})\\b`, "g"),
      (m) => String(PALAVRAS_NUMERO[m]));
}

function semDatasComBarra(texto) {
  return texto.replace(/\b(\d{1,2})\/(\d{1,2})(\/\d{2,4})?\b/g,
    (m, dia, mes) => (Number(dia) <= 31 && Number(mes) <= 12 ? " data " : m));
}

function sinaisConta(textoOriginal, normalizado) {
  const texto = semDatasComBarra(textoOriginal);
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
  if (/\b(quanto|calcula|calcule|soma|subtrai|multiplica|divide)\b/.test(normalizado)
      && new RegExp(`${NUMERO}\\s*(?:\\+|-|\\*|/)\\s*${NUMERO}`).test(porExtenso)) {
    sinais.push("calculo_por_extenso");
  }
  if (new RegExp(`${NUMERO}\\s+(mais|menos|vezes)\\s+${NUMERO}`).test(porExtenso)
      || new RegExp(`${NUMERO}\\s+dividido por\\s+${NUMERO}`).test(normalizado)) {
    sinais.push("operacao_nomeada");
  }
  if (/\b(metade|dobro|triplo|quadruplo|raiz quadrada|ao quadrado|ao cubo|elevado a|terco|quarto) (de|do|da)?\s*\d/.test(normalizado)
      || /\b(dobra|triplica) \d/.test(normalizado)) {
    sinais.push("operacao_nomeada_unaria");
  }
  if (/\b(soma|diferenca|produto|resultado) (de|entre) \d+ (e|com) \d+/.test(normalizado)) {
    sinais.push("soma_ou_diferenca_nomeada");
  }
  if ((/\bdesconto de \d+\s*%/.test(texto) || /\d+\s*%\s*de desconto/.test(texto))
      && (texto.match(/\d+/g) || []).length >= 2) {
    sinais.push("desconto_percentual");
  }
  if (/\b\d+\s*por cento de \d+/.test(normalizado)) sinais.push("percentual_nomeado");
  const numeros = texto.match(/-?\d+(?:[.,]\d+)?/g) || [];
  if (numeros.length >= 2
      && /\b(quanto|quantas|quantos|sobra|sobrou|falta|faltam|total|troco|cada uma|cada um|ao todo|no total)\b/.test(normalizado)) {
    sinais.push("problema_de_palavras");
  }
  if (/\b(cada|por) \w+.*\b(quantas|quantos|quanto)\b/.test(normalizado) && numeros.length >= 1) {
    sinais.push("problema_de_palavras");
  }
  return sinais;
}

function sinaisData(texto, normalizado) {
  const sinais = [];
  const meses = "janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro";
  const pergunta = /\b(que dia|qual (e|é) a data|que data|quando (e|é|cai|vai ser)|quantos dias|quantas semanas|quantos meses|falta quanto|faltam quantos|em que dia|em quantos dias)\b/.test(normalizado);
  const numeroExtenso = "(\\d+|uma|um|duas|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta)";
  const expressao = new RegExp(`\\b(hoje|ontem|amanha|depois de amanha|semana passada|daqui a ${numeroExtenso} (dia|dias|semana|semanas|mes|meses)|proxima (segunda|terca|quarta|quinta|sexta|sabado|domingo)|semana que vem|ano novo|natal)\\b`).test(normalizado)
    || /\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/.test(texto)
    || new RegExp(`\\b\\d{1,2} de (${meses})\\b`).test(normalizado)
    || new RegExp(`\\bpara (${meses})\\b`).test(normalizado)
    || new RegExp(`\\bde (${meses}) de \\d{4}\\b`).test(normalizado);
  if (pergunta && expressao) sinais.push("pergunta_com_expressao_de_data");
  if (/\b(quantos dias|quantas semanas|quantos meses) (faltam|tem|ate|até|se passaram)\b/.test(normalizado)) sinais.push("prazo_em_dias");
  if (/\b(falta quanto tempo|quantos dias (eu )?tenho)\b/.test(normalizado)
      && (expressao || /\b(vence|aniversario|prazo|boleto)\b/.test(normalizado))) {
    sinais.push("prazo_nomeado");
  }
  if (/\b(que dia|qual dia|que data|qual e a data|data de|lembra a data)\b/.test(normalizado)
      && /\b(hoje|ontem|amanha|depois de amanha)\b/.test(normalizado)) {
    sinais.push("dia_relativo_nomeado");
  }
  if (new RegExp(`\\bquantos dias tem (o mes de )?(${meses})\\b`).test(normalizado)) {
    sinais.push("dias_do_mes");
  }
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
  const lista = texto.match(/-?\d+(?:[.,]\d+)?(?:\s*,\s*-?\d+(?:[.,]\d+)?){3,}/);
  if (lista && /\b(proximo|proxima|vem depois|continua|logica|padrao|sequencia|depois)\b/.test(normalizado)) {
    sinais.push("sequencia_por_contexto");
  }
  const vira = normalizado.match(/\d+\s+(vira|resulta em|transforma \d+ em|em)\s+\d+/g) || [];
  if (/\b(vira|resulta em|transforma)\b/.test(normalizado)
      && (texto.match(/-?\d+/g) || []).length >= 4) {
    sinais.push("transformacao_por_exemplos");
  }
  if (/\bcontinua a sequencia\b/.test(normalizado) && (texto.match(/-?\d+/g) || []).length >= 3) {
    sinais.push("sequencia_por_contexto");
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
  const extenso = { uma: 1, um: 1, duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, quinze: 15, vinte: 20, trinta: 30 };
  const ajustado = texto.replace(/daqui a (uma|um|duas|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta)\b/i,
    (m, palavra) => `daqui a ${extenso[normalizarTexto(palavra)]}`);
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

function evidenciaContaNomeada(texto) {
  const normalizado = normalizarTexto(texto);
  const numero = (m) => Number(String(m).replace(",", "."));
  let m = normalizado.match(/\b(metade|dobro|triplo|quadruplo|raiz quadrada|terco|quarto) (?:de|do|da)?\s*(\d+(?:[.,]\d+)?)/);
  if (m) {
    const valor = numero(m[2]);
    const resultado = {
      metade: valor / 2, dobro: valor * 2, triplo: valor * 3, quadruplo: valor * 4,
      "raiz quadrada": Math.sqrt(valor), terco: valor / 3, quarto: valor / 4,
    }[m[1]];
    return { tipo: "conta", operacao: m[1], entradas: [valor], valor: arred(resultado, 6) };
  }
  m = normalizado.match(/\b(\d+(?:[.,]\d+)?) ao (quadrado|cubo)\b/);
  if (m) {
    const valor = numero(m[1]);
    return { tipo: "conta", operacao: `ao ${m[2]}`, entradas: [valor], valor: arred(m[2] === "quadrado" ? valor ** 2 : valor ** 3, 6) };
  }
  m = normalizado.match(/\b(\d+(?:[.,]\d+)?) elevado a (\d+)\b/);
  if (m) return { tipo: "conta", operacao: "potencia", entradas: [numero(m[1]), Number(m[2])], valor: arred(numero(m[1]) ** Number(m[2]), 6) };
  m = normalizado.match(/\b(soma|diferenca|produto) (?:de|entre) (\d+(?:[.,]\d+)?) (?:e|com) (\d+(?:[.,]\d+)?)/);
  if (m) {
    const a = numero(m[2]); const b = numero(m[3]);
    const resultado = m[1] === "soma" ? a + b : m[1] === "diferenca" ? Math.abs(a - b) : a * b;
    return { tipo: "conta", operacao: m[1], entradas: [a, b], valor: arred(resultado, 6) };
  }
  m = texto.match(/desconto de (\d+(?:[.,]\d+)?)\s*%/i)
    || texto.match(/(\d+(?:[.,]\d+)?)\s*%\s*de desconto/i);
  if (m) {
    const percentual = numero(m[1]);
    const outros = (texto.replace(m[0], " ").match(/-?\d+(?:[.,]\d+)?/g) || []).map(numero);
    if (outros.length) {
      const preco = outros[0];
      return { tipo: "conta", operacao: "desconto", entradas: [preco, percentual], valor: arred(preco * (1 - percentual / 100), 6) };
    }
  }
  const numeros = (semDatasComBarra(texto).match(/-?\d+(?:[.,]\d+)?/g) || []).map(numero);
  if (numeros.length >= 2) {
    return { tipo: "conta", operacao: "problema_de_palavras", entradas: numeros, valor: null };
  }
  return null;
}

const CALCULADORES = {
  conta: (texto) => (/desconto/i.test(texto)
    ? evidenciaContaNomeada(texto) ?? evidenciaConta(texto)
    : evidenciaConta(texto) ?? evidenciaContaNomeada(texto)),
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
