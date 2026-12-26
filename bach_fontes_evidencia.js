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
  limiarCobertura = 0.34,
  limiarNota = 0.5,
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

  /**
   * Busca evidência para uma pergunta factual. Devolve evidências com
   * citação completa ou recusa estruturada. Nunca devolve texto de
   * resposta pronto e nunca cita documento fora do manifesto.
   */
  function buscarEvidencia(pergunta, { limite = 3 } = {}) {
    const inicio = performance.now();
    const consulta = String(pergunta ?? "").trim();
    const resultados = consulta ? busca.buscar(consulta, { limite: Math.max(limite, 5) }) : [];
    const suficientes = resultados.filter((r) =>
      r.explicacao.cobertura >= limiarCobertura && r.nota >= limiarNota);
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
  validarDocumentoManifesto,
  criarBuscaFontes,
  medirFontes,
};
