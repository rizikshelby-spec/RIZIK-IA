/* BACH — conhecimento com fontes: busca local com evidência e citação.
 *
 * Frente separada. Regras: só a BACH, nenhuma outra IA, tudo local.
 * Só entram documentos do manifesto solo com licença clara:
 * Wikipédia em português sob CC BY-SA 4.0, com atribuição, e atos
 * oficiais. Documento sem fonte, sem endereço, sem licença permitida
 * ou sem atribuição é recusado na entrada e nunca é citado.
 *
 * Este módulo NÃO responde ao usuário, NÃO usa comando e NÃO produz
 * frase pronta. Ele devolve evidência estruturada com trecho, fonte,
 * endereço, licença e atribuição, para o gerador próprio da BACH
 * responder com as palavras dele citando a fonte. Quando não acha
 * evidência suficiente, devolve recusa estruturada, sem inventar
 * fonte, sem inventar trecho e sem inventar endereço.
 *
 * A avaliação de 200 só mede no fim e não entra aqui. Casos
 * congelados ficam fora de treino, de busca e de exemplos.
 */

import { criarBuscaHibrida } from "./capacidades_avancadas.js";
import { normalizarTexto, tokenizar } from "./capacidades_ampliadas.js";
import { treinarEmbeddingsProprios } from "./capacidades_proprias.js";

/* Sinônimos próprios da BACH, dicionário do projeto, sem outra IA e
 * sem modelo de terceiros. Serve para paráfrase: a pergunta usa uma
 * palavra e o documento do manifesto usa outra do mesmo grupo.
 * Desenvolvimento separado, sem ajustar nos casos já medidos. */
export const GRUPOS_SINONIMOS = [
  ["planeta", "terra"],
  ["astro", "lua", "sol", "estrela"],
  ["satelite", "lua"],
  ["guardar", "armazenar", "conter", "carregar"],
  ["guardadas", "armazenadas", "contidas"],
  ["codigo", "instrucoes", "informacao"],
  ["genetico", "geneticas", "genes", "hereditarias"],
  ["molecula", "polimero", "dna"],
  ["forca", "atracao", "gravidade"],
  ["puxar", "atrair", "atracao"],
  ["corpos", "massa", "massas"],
  ["separar", "separacao", "ruptura", "independencia"],
  ["rede", "internet", "computadores"],
  ["ligar", "interligadas", "conecta"],
  ["especies", "populacao", "seres"],
  ["mudar", "mudanca", "evolucao"],
  ["geracoes", "geracao", "hereditarias"],
  ["cargas", "carga", "eletrica"],
  ["mover", "movimento", "corrente"],
  ["fio", "condutor", "circuito"],
  ["norma", "lei", "codigo"],
  ["proteger", "protecao", "direitos"],
  ["informacoes", "informacao", "dados"],
  ["pessoais", "pessoal", "privacidade"],
  ["cidadaos", "pessoa", "titular"],
  ["comprar", "adquire", "consumidor"],
  ["uso", "utiliza", "destinatario"],
  ["planta", "plantas", "vegetal"],
  ["alimento", "materia", "organica", "substancias"],
  ["produzir", "formacao", "fotossintese"],
  ["cidade", "capital", "brasilia"],
  ["sede", "governo", "federal"],
  ["pedir", "acesso", "requerer"],
  ["publico", "publica", "estado"],
  ["floresta", "amazonia", "tropical"],
  ["rio", "bacia", "amazonas"],
  ["agua", "hidrologico", "evaporacao"],
  ["chuva", "precipitacao", "condensacao"],
  ["igualdade", "iguais", "direitos"],
  ["liberdade", "privacidade", "intimidade"],
  ["inventor", "aeronauta", "aviao"],
  ["voo", "voou", "dirigivel"],
];

const MAPA_SINONIMOS = new Map();
for (const grupo of GRUPOS_SINONIMOS) {
  for (const palavra of grupo) {
    if (!MAPA_SINONIMOS.has(palavra)) MAPA_SINONIMOS.set(palavra, new Set());
    for (const outra of grupo) {
      if (outra !== palavra) MAPA_SINONIMOS.get(palavra).add(outra);
    }
  }
}

/* Normalização própria de conversa real: abreviação comum do
 * português informal e remoção de contexto que dilui a cobertura.
 * Desenvolvimento separado, sem ajustar nos casos já medidos. */
export const ABREVIACOES_CONVERSA = {
  oq: "o que", q: "que", ne: "", msm: "", pra: "para", pro: "para o",
  to: "estou", ta: "esta", ai: "", hj: "hoje", pc: "computador",
  eai: "", vc: "voce", tb: "tambem", pq: "porque", obg: "",
  bach: "", cara: "", mano: "", rapidinho: "", rapido: "",
};
const CONTEXTO_CONVERSA = new Set([
  "oi", "ola", "me", "fala", "explica", "ajuda", "preciso", "prova",
  "escola", "trabalho", "estudando", "estudo", "prof", "professor",
  "mae", "pai", "irmao", "filho", "filha", "avo", "quer", "saber",
  "tava", "pensando", "vendo", "falaram", "aqui", "casa", "gente",
  "afinal", "serve", "tipo", "negocio", "coisa", "isso", "esse",
  "essa", "dele", "dela", "meu", "minha", "fazer", "fazendo",
]);

/** Normaliza abreviação e retira contexto, preservando termo-chave. */
export function normalizarConversa(pergunta) {
  /* Cláusula de contraste com negação nomeia o vizinho que não é o
   * alvo; ela dilui a cobertura e puxa a busca para o documento
   * errado, então sai da consulta. */
  const semContraste = normalizarTexto(pergunta).split(/\bnao\b/)[0];
  const brutos = semContraste.split(/[^a-z0-9]+/).filter(Boolean);
  const termos = [];
  for (const bruto of brutos) {
    const expandido = ABREVIACOES_CONVERSA[bruto] ?? bruto;
    for (const termo of expandido.split(" ").filter(Boolean)) {
      if (!CONTEXTO_CONVERSA.has(termo)) termos.push(termo);
    }
  }
  return termos.join(" ") || String(pergunta ?? "");
}

/* Pedido de número ou data: tema não é resposta. Se a pergunta pede
 * dado quantitativo ou data, o trecho precisa trazer dígito ou ano
 * por extenso, senão a evidência é recusada mesmo sendo do tema. */
export function pedeNumeroOuData(pergunta) {
  const texto = normalizarTexto(pergunta);
  return /\b(quantos|quantas|quanto|quantidade|em que ano|em que data|que dia|quando nasceu|quando foi|qual e a distancia|qual e a area|qual e a massa|qual e a populacao|qual e o orcamento|qual e o diametro|qual e a altura|qual e a profundidade|qual e o comprimento|temperatura media exata|idade exata)\b/.test(texto);
}

export function trechoTrazDado(trecho) {
  return /\d/.test(String(trecho ?? ""))
    || /\b(oito|doze|dezoito|sessenta|mil|milhao|milhoes)\b/.test(normalizarTexto(trecho));
}

/** Expande a consulta com sinônimos próprios, de forma auditável. */
export function expandirConsulta(pergunta) {
  const termos = tokenizar(pergunta);
  const usados = [];
  const extras = new Set();
  for (const termo of termos) {
    const sinonimos = MAPA_SINONIMOS.get(normalizarTexto(termo));
    if (!sinonimos) continue;
    for (const sinonimo of sinonimos) {
      if (!termos.includes(sinonimo) && !extras.has(sinonimo)) {
        extras.add(sinonimo);
        usados.push({ de: termo, para: sinonimo });
      }
    }
  }
  return {
    consultaExpandida: [...termos, ...extras].join(" "),
    sinonimosUsados: usados,
  };
}

export const LICENCAS_PERMITIDAS = ["CC BY-SA 4.0", "ato oficial"];

const arred = (v, casas = 4) => Number(Number(v).toFixed(casas));

/**
 * Confere um documento contra o manifesto solo. Retorna a lista de
 * problemas; lista vazia significa documento aceito.
 */
export function validarDocumentoManifesto(documento) {
  const problemas = [];
  if (!documento || typeof documento !== "object") return ["documento_ausente"];
  if (!String(documento.id ?? "").trim()) problemas.push("sem_id");
  if (!String(documento.titulo ?? "").trim()) problemas.push("sem_titulo");
  if (!String(documento.texto ?? "").trim()) problemas.push("sem_texto");
  if (!String(documento.fonte ?? "").trim()) problemas.push("sem_fonte");
  const url = String(documento.url ?? "").trim();
  if (!/^https:\/\/[^\s]+$/.test(url)) problemas.push("sem_endereco_https_valido");
  if (!LICENCAS_PERMITIDAS.includes(documento.licenca)) {
    problemas.push("licenca_fora_do_manifesto");
  }
  if (!String(documento.atribuicao ?? "").trim()) problemas.push("sem_atribuicao");
  if (documento.licenca === "CC BY-SA 4.0"
      && !/wikipedia\.org/.test(url)) {
    problemas.push("cc_by_sa_fora_da_wikipedia");
  }
  return problemas;
}

/**
 * Cria a busca local só com documentos aceitos pelo manifesto.
 * Documentos recusados ficam listados com o motivo e nunca aparecem
 * em resultado nem em citação.
 */
export function criarBuscaFontes(documentos = [], {
  limiarCobertura = 0.3,
  limiarNota = 0.5,
  limiarEmbedding = 0.8,
} = {}) {
  const aceitos = [];
  const recusados = [];
  const porId = new Map();

  for (const documento of documentos) {
    const problemas = validarDocumentoManifesto(documento);
    if (problemas.length) {
      recusados.push({ id: documento?.id ?? null, problemas });
      continue;
    }
    if (porId.has(documento.id)) {
      recusados.push({ id: documento.id, problemas: ["id_duplicado"] });
      continue;
    }
    const limpo = {
      id: String(documento.id),
      titulo: String(documento.titulo),
      texto: String(documento.texto),
      fonte: String(documento.fonte),
      url: String(documento.url),
      licenca: documento.licenca,
      atribuicao: String(documento.atribuicao),
      confiabilidade: documento.licenca === "ato oficial" ? 1 : 0.85,
    };
    aceitos.push(limpo);
    porId.set(limpo.id, limpo);
  }

  const busca = criarBuscaHibrida(aceitos);

  /* Embeddings próprios da BACH, PPMI mais SVD treinados só nos textos
   * aceitos pelo manifesto. Sem modelo de terceiros e sem rede. Com
   * corpus pequeno, eles são sinal auxiliar de paráfrase, nunca fonte
   * sozinhos: evidência continua precisando de documento do manifesto. */
  const embeddings = treinarEmbeddingsProprios(
    aceitos.map((d) => `${d.titulo} ${d.texto}`),
    { dimensao: 16, janela: 4, minFrequencia: 1, maxVocabulario: 600 });
  const vetorPorDocumento = new Map(aceitos.map((d) => [
    d.id, embeddings.vetorDocumento(`${d.titulo} ${d.texto}`),
  ]));
  const cosseno = (a, b) => {
    if (!a || !b || a.length !== b.length) return 0;
    let produto = 0; let na = 0; let nb = 0;
    for (let i = 0; i < a.length; i++) {
      produto += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i];
    }
    return na && nb ? produto / Math.sqrt(na * nb) : 0;
  };

  /**
   * Busca evidência para uma pergunta factual. Devolve evidências com
   * citação completa ou recusa estruturada. Nunca devolve texto de
   * resposta pronto e nunca cita documento fora do manifesto.
   */
  function buscarEvidencia(pergunta, { limite = 3 } = {}) {
    const inicio = performance.now();
    const consulta = normalizarConversa(String(pergunta ?? "").trim());
    const { consultaExpandida, sinonimosUsados } = expandirConsulta(consulta);
    const brutos = consulta ? busca.buscar(consulta, { limite: Math.max(limite, 5) }) : [];
    const expandidos = consultaExpandida !== consulta
      ? busca.buscar(consultaExpandida, { limite: Math.max(limite, 5) })
      : [];
    const vetorConsulta = embeddings.vetorDocumento(consultaExpandida);
    const porResultado = new Map();
    for (const r of [...brutos, ...expandidos]) {
      const anterior = porResultado.get(r.id);
      if (!anterior || r.nota > anterior.nota) porResultado.set(r.id, r);
    }
    const resultados = [...porResultado.values()].map((r) => ({
      ...r,
      explicacao: {
        ...r.explicacao,
        sinonimosUsados,
        similaridadeEmbedding: arred(cosseno(vetorConsulta, vetorPorDocumento.get(r.id)), 4),
      },
    })).sort((a, b) => (b.nota + b.explicacao.similaridadeEmbedding)
      - (a.nota + a.explicacao.similaridadeEmbedding));
    /* Aceite calibrado só no conjunto de desenvolvimento separado:
     * cobertura alta basta; cobertura média exige vários termos casados
     * e concordância dos embeddings próprios, para sinônimo solto não
     * virar evidência em pergunta sem cobertura. */
    const pedidoDado = pedeNumeroOuData(consulta);
    const suficientes = resultados.filter((r) => {
      const termos = r.explicacao.termosCasados.length;
      if (r.nota < limiarNota) return false;
      if (pedidoDado && (!trechoTrazDado(r.texto) || r.explicacao.cobertura < 0.5)) return false;
      const tituloTermos = tokenizar(porId.get(r.id)?.titulo ?? "");
      const termoChave = r.explicacao.termosCasados
        .some((t) => tituloTermos.includes(t) && t.length >= 4);
      if (termoChave && r.explicacao.cobertura >= 0.25) return true;
      if (r.explicacao.cobertura >= 0.5 && termos >= 1) return true;
      if (r.explicacao.cobertura >= limiarCobertura && termos >= 5) return true;
      return r.explicacao.cobertura >= limiarCobertura
        && termos >= 3
        && r.explicacao.similaridadeEmbedding >= limiarEmbedding;
    });
    const evidencias = suficientes.slice(0, limite).map((r) => {
      const documento = porId.get(r.id);
      return {
        id: documento.id,
        titulo: documento.titulo,
        trecho: r.texto,
        fonte: documento.fonte,
        url: documento.url,
        licenca: documento.licenca,
        atribuicao: documento.atribuicao,
        nota: r.nota,
        explicacao: r.explicacao,
      };
    });
    const latenciaMs = arred(performance.now() - inicio, 3);
    if (!evidencias.length) {
      return {
        encontrou: false,
        motivo: "sem_evidencia_suficiente_no_manifesto",
        evidencias: [],
        citacoes: [],
        latenciaMs,
      };
    }
    return {
      encontrou: true,
      motivo: "evidencia_encontrada",
      evidencias,
      citacoes: evidencias.map((e) => ({
        id: e.id,
        titulo: e.titulo,
        fonte: e.fonte,
        url: e.url,
        licenca: e.licenca,
        atribuicao: e.atribuicao,
      })),
      latenciaMs,
    };
  }

  /** Citação correta é a que bate exatamente com o manifesto. */
  function verificarCitacao(citacao) {
    const documento = porId.get(citacao?.id);
    if (!documento) return false;
    return citacao.url === documento.url
      && citacao.licenca === documento.licenca
      && citacao.atribuicao === documento.atribuicao
      && citacao.fonte === documento.fonte;
  }

  return {
    buscarEvidencia,
    verificarCitacao,
    total: () => aceitos.length,
    recusados: () => [...recusados],
    manifesto: () => aceitos.map(({ texto, ...resto }) => resto),
  };
}

/**
 * Mede acerto de fonte, citação correta, recusa correta e latência
 * em casos rotulados. Caso com fonte esperada tem fonteEsperada com o
 * id do documento. Caso de recusa tem fonteEsperada nula. Não usa a
 * avaliação de 200 nem casos congelados.
 */
export function medirFontes(buscaFontes, casos = []) {
  let comFonte = 0;
  let acertoTopo1 = 0;
  let acertoTopo5 = 0;
  let citacoesCorretas = 0;
  let citacoesEmitidas = 0;
  let recusasEsperadas = 0;
  let recusasCorretas = 0;
  let falsasRecusas = 0;
  const latencias = [];
  const erros = [];

  for (const caso of casos) {
    const resultado = buscaFontes.buscarEvidencia(caso.pergunta, { limite: 5 });
    latencias.push(resultado.latenciaMs);
    citacoesEmitidas += resultado.citacoes.length;
    citacoesCorretas += resultado.citacoes.filter((c) => buscaFontes.verificarCitacao(c)).length;

    if (!caso.fonteEsperada) {
      recusasEsperadas++;
      if (!resultado.encontrou) {
        recusasCorretas++;
      } else {
        erros.push({
          pergunta: caso.pergunta,
          esperado: "recusa",
          obtido: resultado.evidencias[0]?.id ?? null,
        });
      }
      continue;
    }

    comFonte++;
    const ids = resultado.evidencias.map((e) => e.id);
    if (ids[0] === caso.fonteEsperada) acertoTopo1++;
    if (ids.includes(caso.fonteEsperada)) {
      acertoTopo5++;
    } else if (!resultado.encontrou) {
      falsasRecusas++;
      erros.push({ pergunta: caso.pergunta, esperado: caso.fonteEsperada, obtido: "recusa" });
    } else {
      erros.push({ pergunta: caso.pergunta, esperado: caso.fonteEsperada, obtido: ids[0] ?? null });
    }
  }

  latencias.sort((a, b) => a - b);
  const percentil = (p) => (latencias.length
    ? latencias[Math.min(latencias.length - 1, Math.floor(p * latencias.length))]
    : 0);

  return {
    casos: casos.length,
    comFonte,
    acertoFonteTopo1: comFonte ? arred(acertoTopo1 / comFonte) : 0,
    acertoFonteTopo5: comFonte ? arred(acertoTopo5 / comFonte) : 0,
    citacoesEmitidas,
    citacaoCorreta: citacoesEmitidas ? arred(citacoesCorretas / citacoesEmitidas) : 1,
    recusasEsperadas,
    recusaCorreta: recusasEsperadas ? arred(recusasCorretas / recusasEsperadas) : 0,
    falsasRecusas,
    latenciaP50Ms: arred(percentil(0.5), 3),
    latenciaP95Ms: arred(percentil(0.95), 3),
    erros,
  };
}

export const BACHFontesEvidencia = {
  LICENCAS_PERMITIDAS,
  GRUPOS_SINONIMOS,
  ABREVIACOES_CONVERSA,
  normalizarConversa,
  pedeNumeroOuData,
  trechoTrazDado,
  expandirConsulta,
  validarDocumentoManifesto,
  criarBuscaFontes,
  medirFontes,
};
