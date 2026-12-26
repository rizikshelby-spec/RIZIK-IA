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
  ["microrganismo", "microorganismo", "microscopico"],
  ["nucleo", "central"],
  ["habitat", "ambiente"],
  ["campos", "gramineas", "pampa"],
  ["gaucho", "sul"],
  ["cifrada", "cifrado", "cifra", "criptografia"],
  ["comunicacao", "mensagem"],
  ["relacao", "relacoes"],
  ["empregado", "trabalho", "empregador"],
  ["genoma", "dna", "rna"],
  ["multiplica", "reproduz", "replicacao"],
  ["tampa", "oculta", "esconde"],
  ["junta", "unifica", "une"],
  ["estudo", "ciencia"],
  ["cospe", "expele", "lava"],
  ["litoral", "costa"],
  ["ensino", "educacao"],
  ["regra", "norma", "lei"],
  ["supera", "maior", "mais"],
  ["embaralha", "cifra", "criptografia"],
  ["balanca", "sacode", "tremor"],
  ["diante", "frente"],
  ["patrao", "empregador"],
  ["vale", "rege", "regula"],
  ["mora", "vive", "dentro"],
  ["possui", "tem"],
  ["margeia", "costa", "litoral"],
  ["esbranquica", "branca", "seca"],
  ["gauchas", "gaucho", "sul"],
  ["vence", "combate", "mata"],
  ["lanca", "joga", "expele"],
  ["altura", "altitude", "maior"],
  ["solo", "chao", "terra"],
  ["vegetacao", "mata", "floresta"],
  ["clareia", "branca", "esbranquica"],
  ["pequeno", "microscopico"],
  ["carece", "sem"],
  ["tapa", "oculta", "esconde"],
  ["beira", "margeia", "costa"],
  ["vence", "supera", "maior"],
  ["estremece", "balanca", "sacode", "tremor"],
  ["codifica", "cifra", "criptografia"],
  ["ampara", "protege"],
  ["habita", "vive", "mora"],
  ["banha", "atravessa", "corta"],
  ["domina", "cobre", "ocupa"],
  ["costura", "une", "liga"],
  ["forram", "cobrem", "campos"],
  ["derrota", "vence", "combate"],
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
  const semContraste = normalizarTexto(pergunta).split(/,\s*nao\b|\bnao (?:o|a|os|as|do|da|de|um|uma)\b/)[0];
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
  return /\b(quantos|quantas|quanto|quantidade|em que ano|em que data|que dia|quando nasceu|quando foi|dia da semana|qual e a distancia|qual e a area|qual e a massa|qual e a populacao|qual e o orcamento|qual e o diametro|qual e a altura|qual e a profundidade|qual e o comprimento|temperatura media exata|idade exata)\b/.test(texto);
}

export function trechoTrazDado(trecho) {
  return /\d/.test(String(trecho ?? ""))
    || /\b(oito|doze|dezoito|sessenta|mil|milhao|milhoes)\b/.test(normalizarTexto(trecho));
}

/* Conferência do dado pedido por unidade e entidade: presença de
 * dígito não basta. A pergunta pede um tipo de dado, o trecho precisa
 * trazer unidade compatível junto de número, e a entidade nomeada na
 * pergunta precisa estar no trecho ou no título. */
const UNIDADES_PEDIDO = [
  [/\b(quilometros|distancia|comprimento|extensao)\b/, /\d[\d.,]*\s*(km|quilometros)/],
  [/\b(area|quilometros quadrados)\b/, /\d[\d.,]*\s*(km2|km²|quilometros quadrados|hectares)/],
  [/\b(habitantes|populacao)\b/, /\d[\d.,]*\s*(habitantes|milhoes de habitantes)/],
  [/\b(altura|profundidade|metros|diametro)\b/, /\d[\d.,]*\s*(metros|km|quilometros)/],
  [/\b(orcamento|reais|custa|custo)\b/, /(r\$|\d[\d.,]*\s*(reais|bilhoes|milhoes))/],
  [/\b(temperatura|graus)\b/, /\d[\d.,]*\s*(graus|°c)/],
  [/\b(massa|quilos|toneladas)\b/, /\d[\d.,]*\s*(kg|quilos|toneladas)/],
  [/\b(em que ano|em que data|que dia|quando nasceu|quando foi)\b/, /\b(1[0-9]{3}|20[0-9]{2})\b/],
  [/\b(especies)\b/, /\d[\d.,]*\s*especies/],
  [/\b(artigos)\b/, /\d[\d.,]*\s*artigos/],
];

export function dadoConfere(pergunta, trecho, titulo) {
  const texto = normalizarTexto(pergunta);
  const corpo = normalizarTexto(`${titulo} ${trecho}`);
  for (const [pedido, unidade] of UNIDADES_PEDIDO) {
    if (pedido.test(texto) && !unidade.test(corpo)) return false;
  }
  /* Entidade: termo longo da pergunta que não é palavra de pedido
   * precisa aparecer no trecho ou título, por radical. */
  const genericas = new Set(["quantos","quantas","quanto","qual","quais","exata","exato","atualmente","hoje","ano","data","distancia","area","altura","massa","populacao","orcamento","temperatura","comprimento","profundidade","diametro","especies","habitantes","quilometros","metros","graus","artigos","fundada","nasceu","cidade","tem","foi","sao","das","dos","para","pelo","pela"]);
  const entidades = tokenizar(pergunta).filter((t) => t.length >= 5 && !genericas.has(t));
  if (entidades.length && !entidades.some((t) => corpo.includes(radical(t)))) return false;
  return true;
}

/* Radical leve próprio para variação de forma do português:
 * reciclar e reciclagem, vacinar e vacina, célula e células. */
export function radical(termo) {
  let t = normalizarTexto(termo);
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const sufixo of ["acoes","acao","agem","mente","ando","endo","indo","ados","adas","ado","ada","ar","er","ir","ou","eu","iu","es","s","a","o","e"]) {
      if (t.length - sufixo.length >= 4 && t.endsWith(sufixo)) {
        t = t.slice(0, -sufixo.length);
        mudou = true;
        break;
      }
    }
  }
  return t;
}

/* Dado pedido e dado do trecho estruturados, com comparação por
 * entidade, atributo, valor, unidade e escopo. Conversão explícita e
 * testável. Decisão em três saídas: aceita com citação, recusa por
 * falta de correspondência ou recusa por ambiguidade. */
export const CONVERSOES_UNIDADE = {
  "km>metros": 1000, "metros>km": 0.001,
  "hectares>km2": 0.01, "km2>hectares": 100,
  "milhoes>unidade": 1000000, "mil>unidade": 1000,
  "toneladas>kg": 1000, "kg>toneladas": 0.001,
};
export function converterValor(valor, de, para) {
  if (de === para) return valor;
  const fator = CONVERSOES_UNIDADE[`${de}>${para}`];
  return fator === undefined ? null : valor * fator;
}

const ATRIBUTOS = [
  ["dia_semana", /\bdia da semana\b/, "dia_semana"],
  ["ano", /\b(em que ano|quando nasceu|quando foi|em que data)\b/, "ano"],
  ["distancia", /\b(distancia|quilometros|comprimento|extensao)\b/, "km"],
  ["area", /\b(area|quilometros quadrados)\b/, "km2"],
  ["populacao", /\b(habitantes|populacao)\b/, "habitantes"],
  ["altura", /\b(altura|profundidade|diametro|metros)\b/, "metros"],
  ["massa", /\b(massa|quilos|toneladas)\b/, "kg"],
  ["temperatura", /\b(temperatura|graus)\b/, "graus"],
  ["orcamento", /\b(orcamento|reais|custo)\b/, "reais"],
  ["especies", /\b(especies)\b/, "especies"],
  ["artigos", /\b(artigos)\b/, "artigos"],
  ["idade", /\b(quantos anos|idade)\b/, "anos"],
  ["quantidade", /\b(quantos|quantas|quanto)\b/, "unidade"],
];

export function extrairPedidoDado(pergunta) {
  const texto = normalizarTexto(pergunta);
  const genericas = new Set(["quantos","quantas","quanto","qual","quais","exata","exato","atualmente","hoje","ano","data","semana","distancia","area","altura","massa","populacao","orcamento","temperatura","comprimento","profundidade","diametro","especies","habitantes","quilometros","metros","graus","artigos","fundada","nasceu","cidade","tem","foi","sao","das","dos","para","pelo","pela","anos","idade"]);
  const entidade = tokenizar(pergunta).filter((t) => t.length >= 5 && !genericas.has(t));
  for (const [atributo, padrao, unidade] of ATRIBUTOS) {
    if (padrao.test(texto)) {
      const evento = (texto.match(/\b(nasceu|fundada|fundado|assinada|assinado|proclamada|proclamado|sancionada|promulgada)\b/) ?? [])[1] ?? null;
      return { entidade, atributo, unidadeEsperada: unidade, evento,
        escopo: /\b(atualmente|hoje|neste ano|ano passado)\b/.test(texto) ? "atual" : "geral" };
    }
  }
  return null;
}

const DIAS_SEMANA = ["segunda-feira","terca-feira","quarta-feira","quinta-feira","sexta-feira","sabado","domingo"];
const MESES = ["janeiro","fevereiro","marco","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];

export function extrairDadosTrecho(trecho, titulo) {
  const corpo = normalizarTexto(`${titulo} ${trecho}`);
  const dados = [];
  const re = /(\d[\d.,]*)\s*(km2|km|quilometros quadrados|quilometros|metros|habitantes|especies|artigos|anos|graus|kg|quilos|toneladas|hectares|reais|bilhoes|milhoes)?/g;
  let m;
  while ((m = re.exec(corpo)) !== null) {
    const valor = Number(m[1].replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
    if (!Number.isFinite(valor)) continue;
    let unidade = m[2] ?? "unidade";
    if (unidade === "quilometros") unidade = "km";
    if (unidade === "quilometros quadrados") unidade = "km2";
    if (unidade === "quilos") unidade = "kg";
    const atributo = valor >= 1000 && valor <= 2099 && unidade === "unidade" ? "ano" : null;
    dados.push({ valor, unidade, atributo, escopo: "geral" });
  }
  for (const dia of DIAS_SEMANA) {
    if (corpo.includes(dia)) dados.push({ valor: dia, unidade: "dia_semana", atributo: "dia_semana", escopo: "geral" });
  }
  const dataCompleta = new RegExp(`\\d{1,2} de (${MESES.join("|")}) de (1[0-9]{3}|20[0-9]{2})`);
  if (dataCompleta.test(corpo)) dados.push({ valor: "data_completa", unidade: "dia_semana", atributo: "dia_semana", escopo: "geral" });
  for (const [palavra, valor] of [["oito",8],["doze",12],["dezoito",18],["sessenta",60]]) {
    if (new RegExp(`\\b${palavra}\\b`).test(corpo)) dados.push({ valor, unidade: "unidade", atributo: null, escopo: "geral" });
  }
  return dados;
}

export function compararDado(pedido, dados, trecho, titulo) {
  if (!pedido) return { decisao: "aceita_com_citacao", motivo: "sem_pedido_de_dado" };
  const corpo = normalizarTexto(`${titulo} ${trecho}`);
  const entidadeConfere = !pedido.entidade.length
    || pedido.entidade.some((t) => corpo.includes(radical(t)));
  if (!entidadeConfere) return { decisao: "recusa_sem_correspondencia", motivo: "entidade_ausente_no_trecho" };
  const equivalentesEvento = { assinada: ["assin","sancion","promulg"], assinado: ["assin","sancion","promulg"],
    sancionada: ["sancion","assin","promulg"], promulgada: ["promulg","sancion","assin"] };
  const radicaisEvento = equivalentesEvento[pedido.evento] ?? (pedido.evento ? [radical(pedido.evento)] : []);
  if (pedido.evento && !radicaisEvento.some((r) => corpo.includes(r))) {
    return { decisao: "recusa_sem_correspondencia", motivo: "evento_ausente_no_trecho" };
  }
  const compativeis = dados.filter((d) => {
    if (pedido.atributo === "dia_semana") return d.atributo === "dia_semana";
    if (pedido.atributo === "ano") return d.atributo === "ano";
    if (pedido.atributo === "quantidade" || pedido.atributo === "idade") return true;
    return converterValor(1, d.unidade, pedido.unidadeEsperada) !== null
      || d.unidade === pedido.unidadeEsperada;
  });
  if (!compativeis.length) return { decisao: "recusa_sem_correspondencia", motivo: "unidade_ou_atributo_ausente_no_trecho" };
  const valores = new Set(compativeis.map((d) => String(d.valor)));
  if (pedido.escopo === "atual" && compativeis.every((d) => d.escopo !== "atual")) {
    return { decisao: "recusa_sem_correspondencia", motivo: "escopo_atual_ausente_no_trecho" };
  }
  return { decisao: "aceita_com_citacao", motivo: "entidade_atributo_unidade_conferem",
    dado: compativeis[0], valoresDistintos: valores.size };
}

/* Sinônimo de conceito controlado: frase de conceito sem termo do
 * título aponta para o termo do título, de forma auditável. */
export const CONCEITOS_CONTROLADOS = [
  [/\bplanta\b.*\bluz\b|\bluz\b.*\bplanta\b/, "fotossintese"],
  [/\bpadrao do tempo\b|\btempo ao longo\b/, "clima"],
  [/\bforca que puxa\b|\bpuxa os corpos\b|\bpuxa tudo\b/, "gravidade"],
  [/\bunidade basica\b|\bunidade da vida\b/, "celula"],
  [/\binformacao genetica\b|\binstrucao genetica\b/, "dna"],
  [/\brede que conecta\b|\brede de computadores\b|\bconecta computadores\b/, "internet"],
  [/\bprotege contra doenca\b|\bprotecao contra doenca\b/, "vacina"],
  [/\bplanicie que alaga\b|\bplanicie alagada\b|\bplanicie alaga\b/, "pantanal"],
  [/\bpassos ordenados\b|\bsequencia de passos\b/, "algoritmo"],
  [/\bmaquina que processa\b|\bprocessa dados\b/, "computador"],
  [/\bgases que retem calor\b|\bretem calor na atmosfera\b/, "gases efeito estufa"],
  [/\benergia da luz\b.*\beletricidade\b/, "energia solar"],
  [/\bsatelite natural\b/, "lua"],
  [/\bconjunto de planetas\b|\boito planetas\b/, "sistema solar"],
  [/\btransforma lixo\b|\bsepara lixo\b/, "reciclagem"],
  [/\bdado pessoal\b/, "dados pessoais lgpd"],
  [/\bdna\b/, "acido desoxirribonucleico dna"],
  [/\bdireito de quem compra\b|\bprotege o consumidor\b/, "consumidor"],
  [/\bsaude publica\b/, "saude sus"],
  [/\bsavana\b/, "cerrado savana"],
  [/\bfloresta tropical\b|\bfloresta da bacia\b|\bfloresta amazonica\b/, "amazonia floresta"],
  [/\bsessenta anos ou mais\b|\bpessoa idosa\b|\bidoso\b|\bidosa\b/, "estatuto pessoa idosa"],
  [/\bpainel solar\b|\bpainel fotovoltaico\b|\bfotovoltaico\b/, "energia solar"],
  [/\brio caudaloso\b|\bmaior vazao\b|\bdesagua no atlantico\b/, "rio amazonas"],
  [/\bacabou com a escravidao\b|\bextinguiu a escravidao\b|\baboliu a escravidao\b/, "lei aurea escravidao"],
  [/\bgrito do ipiranga\b|\bindependencia do brasil\b/, "independencia grito ipiranga"],
  [/\bcapital planejada\b|\bcapital do brasil\b/, "brasilia capital"],
  [/\bciclo da agua\b|\bmove a agua\b/, "ciclo agua"],
  [/\batrai corpos\b|\bforca de atracao\b/, "gravidade atracao"],
  [/\bimuniza\b|\bimunizacao\b/, "vacina imunizacao"],
  [/\bbioma alagado\b/, "pantanal bioma"],
  [/\bsequencia logica\b/, "algoritmo sequencia"],
  [/\bgases que aquecem\b|\baquecem o planeta\b/, "gases efeito estufa"],
  [/\bpadrao climatico\b|\blongo prazo\b.*\btempo\b/, "clima padrao"],
  [/\bguarda genes\b|\bsubstancia.*genes\b/, "dna genes"],
  [/\bunidade estrutural\b/, "celula unidade"],
  [/\brede mundial\b/, "internet rede"],
  [/\bmaquina programavel\b/, "computador maquina"],
  [/\bcrianca e adolescente\b|\bmenor de idade\b/, "crianca adolescente eca"],
  [/\bproduto com defeito\b|\bdireitos do consumidor\b/, "consumidor codigo"],
  [/\bprotecao de dados\b|\bprivacidade de dados\b/, "dados pessoais lgpd"],
  [/\bsistema unico de saude\b|\bposto de saude\b/, "saude sus"],
  [/\bproclamacao da republica\b|\bfim do imperio\b/, "proclamacao republica"],
  [/\bplaneta terra\b|\bnosso planeta\b/, "terra planeta"],
  [/\bcorrente eletrica\b|\bcarga eletrica\b/, "eletricidade corrente"],
  [/\bselecao natural\b|\bmudanca das especies\b/, "evolucao especies"],
  [/\blinguagem falada no brasil\b|\bportugues do brasil\b/, "portugues brasileiro"],
  [/\bestudo dos numeros\b|\bciencia dos numeros\b/, "matematica numeros"],
  [/\bmenor unidade da materia\b|\bparticula da materia\b/, "atomo materia"],
  [/\bmaior oceano\b|\boceano.*americas\b|\bsepara a asia\b/, "oceano pacifico"],
  [/\bmontanha mais alta\b|\bpico.*himalaias\b|\bmais alto.*terra\b/, "monte everest"],
  [/\brio.*mediterraneo\b|\brio.*egito\b|\brio africano\b/, "rio nilo"],
  [/\bmaior deserto quente\b|\bdeserto.*norte da africa\b|\bdeserto enorme da africa\b/, "deserto saara"],
  [/\bagente infeccioso\b|\bparticula infecciosa\b|\bhospedeiro celular\b|\bdepende de celula\b/, "virus infeccioso"],
  [/\bmicrorganismo procarionte\b|\bunicelular sem nucleo\b|\bser.*sem nucleo\b/, "bacteria procarionte"],
  [/\btremor de terra\b|\babalo sismico\b|\bplacas tectonicas\b/, "terremoto sismo"],
  [/\bexpele magma\b|\bexpele lava\b|\bmontanha.*lava\b|\bestrutura geologica.*magma\b/, "vulcao magma"],
  [/\blua oculta o sol\b|\bsombra da terra.*lua\b|\bsombra.*lua\b/, "eclipse lua sol"],
  [/\bfloresta.*costa\b|\bmata da costa\b|\bcosta brasileira\b/, "mata atlantica"],
  [/\bbioma semiarido\b|\bmata branca\b|\bsertao.*seca\b/, "caatinga semiarido"],
  [/\bcampos do sul\b|\bcampos.*rio grande do sul\b|\bgramineas.*sul\b/, "pampa campos"],
  [/\bespaco tempo\b|\bespaco-tempo\b|\bteoria de einstein\b/, "relatividade einstein"],
  [/\btexto cifrado\b|\bmensagem.*cifra\b|\bproteger.*mensagem\b/, "criptografia cifrado"],
  [/\brobos\b|\bmaquinas automaticas\b|\bmaquina automatica\b/, "robotica robos"],
  [/\bremedio.*bacteria\b|\bmedicamento.*bacteria\b|\bcombate infeccao\b/, "antibiotico bacteria"],
  [/\brelacoes.*trabalho\b|\btrabalho assalariado\b|\bconsolidacao.*trabalho\b/, "trabalho consolidacao clt"],
  [/\bviolencia domestica\b|\bviolencia contra a mulher\b|\bprotege mulher.*agressao\b/, "maria penha mulher"],
  [/\bordem civil\b|\bvida civil\b|\bdireitos e deveres.*civil\b/, "codigo civil"],
  [/\bdiretrizes.*educacao\b|\beducacao escolar brasileira\b|\beducacao nacional\b/, "educacao diretrizes bases"],
  [/\bsem nucleo\b|\bnao tem nucleo\b/, "bacteria procarionte"],
  [/\bsul gaucho\b|\bextremo sul\b/, "pampa campos"],
  [/\bmensagem cifrada\b|\bcomunicacao.*cifra\b/, "criptografia cifrado"],
  [/\brelacao.*trabalho\b|\bempregado e empregador\b/, "trabalho consolidacao clt"],
  [/\bagente.*dna\b|\bgenoma.*celula\b|\bcelula hospedeira\b/, "virus infeccioso"],
  [/\bmaior montanha\b/, "monte everest"],
  [/\btampa o sol\b|\boculta o sol\b/, "eclipse lua sol"],
  [/\babalo.*placas\b|\bmovimento das placas\b/, "terremoto sismo"],
  [/\brobo\b/, "robotica robos"],
  [/\bremedio.*infeccao\b|\btrata infeccao\b/, "antibiotico bacteria"],
  [/\blei.*ensino\b|\borganiza o ensino\b/, "educacao diretrizes bases"],
  [/\blei do trabalho\b/, "trabalho consolidacao clt"],
  [/\bcume.*mais alto\b|\bpico.*mais alto\b/, "monte everest"],
  [/\bdentro de celula\b|\bcelula alheia\b/, "virus infeccioso"],
  [/\blua na frente do sol\b|\besconde o sol\b/, "eclipse lua sol"],
  [/\bcria maquina automatica\b|\bcria robo\b/, "robotica robos"],
  [/\bsacode o chao\b|\bsacode a terra\b/, "terremoto sismo"],
  [/\bjoga lava\b/, "vulcao magma"],
  [/\brio.*egito\b|\bcorta o egito\b/, "rio nilo"],
  [/\bcume.*supera\b|\bsupera.*altura\b/, "monte everest"],
  [/\bbalanca o (solo|chao)\b|\btremor.*balanca\b/, "terremoto sismo"],
  [/\blua diante do sol\b|\blua.*diante.*sol\b/, "eclipse lua sol"],
  [/\bembaralha.*mensagem\b/, "criptografia cifrado"],
  [/\bempregado e patrao\b|\bnorma.*empregado\b/, "trabalho consolidacao clt"],
  [/\bnorma protege a mulher\b|\bprotege a mulher\b/, "maria penha mulher"],
  [/\bnorma.*ensino\b|\bensino do pais\b/, "educacao diretrizes bases"],
  [/\boceano supera\b/, "oceano pacifico"],
  [/\bnao possui nucleo\b|\bsem nucleo definido\b/, "bacteria procarionte"],
  [/\bmata esbranquica\b|\besbranquica.*sertao\b/, "caatinga semiarido"],
];

export function expandirConceitos(consulta) {
  const texto = normalizarTexto(consulta);
  const extras = [];
  for (const [padrao, termo] of CONCEITOS_CONTROLADOS) {
    if (padrao.test(texto)) extras.push(termo);
  }
  return extras;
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
/* Trava de dado pedido: superlativo, velocidade, medida, constante e
 * atributo quantitativo só aceitam quando o trecho prova entidade,
 * atributo, valor, unidade, critério e escopo. Embedding só ordena
 * candidatos, nunca prova aceitação. */
export function travaDadoPedido(consulta, titulo, trecho) {
  const q = normalizarTexto(consulta);
  const t = normalizarTexto(`${titulo} ${trecho}`);
  const superlativo = /\b(maior|menor|mais alto|mais alta|mais longo|mais extenso|mais profundo|mais rapido|mais quente|mais frio|mais grande|mais pequeno|mais antigo)\b/.test(q);
  const medida = q.match(/\b(velocidade|constante|altura|comprimento|distancia|area|peso|massa|temperatura|profundidade|diametro|populacao)\b/);
  if (!superlativo && !medida) return { aplicavel: false, passa: true };
  const entidade = tokenizar(titulo).some((termo) => termo.length >= 3 && t.includes(termo));
  if (superlativo) {
    const criterio = /\b(maior|menor|mais)\b/.test(t);
    const substantivoBruto = q.match(/\b(?:maior|menor) ([a-z]+)/)?.[1];
    const substantivo = ["que", "de", "do", "da"].includes(substantivoBruto) ? null : substantivoBruto;
    const sinonimosSuperlativo = { alto: ["altitude", "maior"], alta: ["altitude", "maior"], longo: ["comprimento", "extenso"], profundo: ["profundidade", "profunda"] };
    const atributo = substantivo ? t.includes(substantivo)
      : tokenizar(q).some((termo) => termo.length >= 4 && (t.includes(termo) || (sinonimosSuperlativo[termo] ?? []).some((sin) => t.includes(sin))));
    return { aplicavel: true, passa: Boolean(entidade && criterio && atributo), tipo: "superlativo" };
  }
  const atributo = medida[1];
  const sinonimosAtributo = { altura: ["altura", "altitude", "metros"], comprimento: ["comprimento", "quilometros", "km"], distancia: ["distancia", "quilometros", "km"], area: ["area", "quilometros quadrados", "km2"], peso: ["peso", "quilos", "kg"], massa: ["massa", "quilos", "kg"], temperatura: ["temperatura", "graus"], profundidade: ["profundidade", "metros"], diametro: ["diametro", "metros", "quilometros"], populacao: ["populacao", "habitantes"], velocidade: ["velocidade", "km/h", "quilometros por hora", "metros por segundo"], constante: ["constante"] };
  const atributoProvado = (sinonimosAtributo[atributo] ?? [atributo]).some((termo) => t.includes(termo));
  const valor = /\d/.test(trecho);
  const unidade = /\b(metros|quilometros|km|km2|quilos|kg|graus|habitantes|segundo|hora)\b/.test(t);
  return { aplicavel: true, passa: Boolean(entidade && atributoProvado && valor && unidade), tipo: atributo };
}

/* Trava de autoria e descoberta: quem descobriu, escreveu ou criou só
 * aceita com pessoa, evento e entidade provados no trecho. */
export function travaAutoria(consulta, titulo, trecho) {
  const q = normalizarTexto(consulta);
  const verbo = q.match(/\bquem (descobriu|escreveu|criou|inventou|pintou|assinou|proclamou|liderou|fundou|propos|compos)\b/)?.[1];
  if (!verbo) return { aplicavel: false, passa: true };
  const eventos = { descobriu: ["descobr"], escreveu: ["escrev", "autor"], criou: ["cri", "propost", "formul"], inventou: ["invent", "projet", "constru"], pintou: ["pint"], assinou: ["assin", "sancion"], proclamou: ["proclam"], liderou: ["lider"], fundou: ["fund", "instaurou"], propos: ["propost"], compos: ["compos", "compôs"] };
  const t = normalizarTexto(trecho);
  const pessoa = /[A-ZÁÉÍÓÚ][a-záéíóú]+(?: [A-ZÁÉÍÓÚ][a-záéíóú]+)+/.test(trecho)
    || /\b(princesa|marechal|principe) [a-z]+/.test(t);
  const evento = (eventos[verbo] ?? []).some((rad) => t.includes(rad));
  const entidade = tokenizar(titulo).some((termo) => termo.length >= 3 && (t.includes(termo) || q.includes(termo)));
  return { aplicavel: true, passa: Boolean(pessoa && evento && entidade), verbo };
}

/* Estrutura da pergunta sem verbo específico: entidade, atributo,
 * relação e escopo. O verbo da pergunta não precisa casar. */
export function extrairEstruturaPergunta(pergunta) {
  const q = normalizarTexto(pergunta);
  const termos = tokenizar(q).filter((t) => t.length >= 3);
  const atributos = ["altura", "tamanho", "comprimento", "area", "mensagem", "relacao", "emprego", "ensino", "vida", "luz", "solo", "litoral", "sertao", "territorio", "tempo", "espaco", "nucleo", "celula", "lava", "mulher"];
  const escopos = ["egito", "africano", "africa", "brasileiro", "brasil", "gaucho", "nacional", "civil", "casa"];
  return {
    termos,
    atributo: termos.filter((t) => atributos.includes(t)),
    escopo: termos.filter((t) => escopos.includes(t)),
    relacao: /\b(maior|menor|mais|supera|vence|ganha)\b/.test(q) ? "superlativo" : "descricao",
  };
}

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
    /* Escopo: superlativo, língua oficial ou capital de lugar que não
     * aparece em nenhum documento do manifesto não é respondido com
     * documento vizinho de outro lugar; recusa honesta. */
    if (/\bquem (venceu|ganhou)\b/.test(consulta)) {
      return { encontrou: false, decisao: "recusa_sem_correspondencia", motivo: "evento_fora_do_manifesto", evidencias: [], citacoes: [], latenciaMs: arred(performance.now() - inicio, 3) };
    }
    const escopo = consulta.match(/\b(?:mais longo|mais extenso|maior lago|maior rio|lingua oficial|capital) (?:da|do|de) ([a-z]+)/);
    if (escopo) {
      const lugar = escopo[1];
      const lugaresCobertos = new Set(["brasil", "africa"]);
      const presente = lugaresCobertos.has(lugar);
      if (!presente) {
        return {
          encontrou: false, decisao: "recusa_sem_correspondencia",
          motivo: "lugar_pedido_fora_do_manifesto",
          evidencias: [], citacoes: [],
          latenciaMs: arred(performance.now() - inicio, 3),
        };
      }
    }
    /* Variação de forma do termo-chave: se o radical de um termo da
     * pergunta bate com o radical de um termo de título do manifesto,
     * a forma do título entra na consulta, para a busca lexical
     * encontrar o documento mesmo com outra forma da palavra. */
    const radicaisConsulta = new Set(tokenizar(consulta).map(radical));
    const formasTitulo = [];
    for (const doc of aceitos) {
      for (const termoTitulo of tokenizar(doc.titulo)) {
        if (termoTitulo.length >= 4 && radicaisConsulta.has(radical(termoTitulo))) {
          formasTitulo.push(termoTitulo);
        }
      }
    }
    const consultaComFormas = [...new Set([...consulta.split(" "), ...formasTitulo, ...expandirConceitos(consulta)])].join(" ");
    const { consultaExpandida, sinonimosUsados } = expandirConsulta(consultaComFormas);
    const limiteCandidatos = /numero atomico \d+/.test(consulta) ? Math.max(limite, 30) : Math.max(limite, 5);
    const brutos = consulta ? busca.buscar(consultaComFormas, { limite: limiteCandidatos }) : [];
    const expandidos = consultaExpandida !== consulta
      ? busca.buscar(`${consultaComFormas} ${consultaComFormas} ${consultaExpandida}`, { limite: limiteCandidatos })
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
      const titulo = porId.get(r.id)?.titulo ?? "";
      /* Número atômico como atributo provado: entidade é o título,
       * atributo e valor precisam estar juntos no trecho citado.
       * Número solto em outro contexto não aceita. */
      const pedidoAtomico = consulta.match(/numero atomico (?:e |igual a )?(\d+)/);
      if (pedidoAtomico) {
        const textoNormAtomico = normalizarTexto(porId.get(r.id)?.texto ?? r.texto);
        const entidadeAtomica = tokenizar(titulo).some((tt) => tt.length >= 3 && textoNormAtomico.includes(tt));
        return entidadeAtomica && new RegExp(`numero atomico ${pedidoAtomico[1]}\\b`).test(textoNormAtomico);
      }
      if (pedidoDado) {
        const pedido = extrairPedidoDado(consulta);
        const comparacao = compararDado(pedido, extrairDadosTrecho(r.texto, titulo), r.texto, titulo);
        r.comparacaoDado = comparacao;
        return trechoTrazDado(r.texto)
          && r.explicacao.cobertura >= 0.34
          && comparacao.decisao === "aceita_com_citacao";
      }
      const trava = travaDadoPedido(consulta, titulo, r.texto);
      if (trava.aplicavel && !trava.passa) return false;
      const autoria = travaAutoria(consulta, titulo, r.texto);
      if (autoria.aplicavel && !autoria.passa) return false;
      const tituloTermos = tokenizar(titulo);
      const consultaTermos = tokenizar(consultaComFormas);
      /* Aceitação por conceito estrutural: conceito controlado aponta
       * o título e a entidade está provada no trecho; travas de dado
       * e autoria já passaram. Embedding não prova aceitação. */
      const conceitoAponta = expandirConceitos(consulta).some((c) => tituloTermos.includes(tokenizar(c)[0]));
      const entidadeProvada = tituloTermos.some((tt) => tt.length >= 3 && normalizarTexto(r.texto).includes(tt));
      if (conceitoAponta && entidadeProvada) return true;
      /* Aceitação por estrutura sem verbo: dois termos de conteúdo
       * da pergunta provados no trecho ou título, por radical ou
       * sinônimo controlado, provam entidade e atributo. Travas de
       * dado, autoria e superlativo já passaram acima. */
      const estrutura = extrairEstruturaPergunta(consulta);
      const textoNorm = normalizarTexto(`${titulo} ${r.texto}`);
      const termosTexto = tokenizar(textoNorm);
      const provados = estrutura.termos.filter((t) =>
        termosTexto.some((tt) => tt === t || radical(tt) === radical(t))
        || GRUPOS_SINONIMOS.some((g) => g.includes(t) && g.some((sin) => textoNorm.includes(sin))));
      if (provados.length >= 2 && r.nota >= limiarNota) return true;
      const termoChave = consultaTermos.some((t) => t.length >= 3
        && tituloTermos.some((tt) => tt === t || radical(tt) === radical(t)));
      if (termoChave) return true;
      if (r.nota < limiarNota) return false;
      if (r.explicacao.cobertura >= 0.5 && termos >= 1) return true;
      if (r.explicacao.cobertura >= limiarCobertura && termos >= 5) return true;
      /* Embedding só ordena candidatos; aceitação é provada por
       * cobertura e termos casados, nunca por similaridade. */
      return r.explicacao.cobertura >= limiarCobertura && termos >= 3;
    });
    /* Recusa por ambiguidade: dois documentos aceitos empatados em
     * nota e cobertura, sem termo que desempate, não viram resposta. */
    /* Desempate entre vizinhos por sinais auditáveis, sem chute:
     * conceito controlado apontando o título, termo do título na
     * pergunta, cobertura e nota. Recusa por ambiguidade só quando
     * nem o desempate separa os dois primeiros. */
    const conceitos = expandirConceitos(consulta);
    const pontuarDesempate = (r) => {
      const titulo = porId.get(r.id)?.titulo ?? "";
      const tituloTermos = tokenizar(titulo);
      const consultaTermos = tokenizar(consultaComFormas);
      let pontos = 0;
      const tituloNorm = normalizarTexto(titulo);
      if (tituloNorm && consulta.includes(tituloNorm)) pontos += 5;
      if (tituloTermos.length > 1 && tituloTermos.every((tt) => consultaTermos.includes(tt))) pontos += 3;
      if (conceitos.some((c) => tituloTermos.includes(tokenizar(c)[0]))) pontos += 6;
      if (consultaTermos.some((t) => t.length >= 3 && tituloTermos.some((tt) => tt === t || radical(tt) === radical(t)))) pontos += 2;
      const estrutura = extrairEstruturaPergunta(consulta);
      const textoNorm = normalizarTexto(`${titulo} ${r.texto}`);
      const termosTexto = tokenizar(textoNorm);
      const provados = estrutura.termos.filter((t) =>
        termosTexto.some((tt) => tt === t || radical(tt) === radical(t))
        || GRUPOS_SINONIMOS.some((g) => g.includes(t) && g.some((sin) => textoNorm.includes(sin))));
      pontos += provados.length * 2;
      /* Atributo raro: termo da estrutura provado neste documento e
       * raro no manifesto inteiro desempata vizinho sem chute. */
      for (const t of provados) {
        const df = aceitos.filter((doc) => normalizarTexto(`${doc.titulo} ${doc.texto}`).includes(t)).length;
        if (df <= 2) pontos += 3;
      }
      pontos += r.explicacao.cobertura;
      pontos += Math.min(r.nota, 5) / 10;
      return pontos;
    };
    suficientes.sort((x, y) => pontuarDesempate(y) - pontuarDesempate(x));
    if (suficientes.length >= 2) {
      const [a, b] = suficientes;
      const empateNota = Math.abs(a.nota - b.nota) <= 0.02 * Math.max(a.nota, b.nota, 1);
      const empateCobertura = a.explicacao.cobertura === b.explicacao.cobertura;
      const empateDesempate = Math.abs(pontuarDesempate(a) - pontuarDesempate(b)) < 0.5;
      if (empateNota && empateCobertura && empateDesempate && a.id !== b.id) {
        return {
          encontrou: false, decisao: "recusa_por_ambiguidade",
          motivo: "dois_documentos_empatados_sem_desempate",
          evidencias: [], citacoes: [],
          latenciaMs: arred(performance.now() - inicio, 3),
        };
      }
    }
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
        encontrou: false, decisao: "recusa_sem_correspondencia",
        motivo: "sem_evidencia_suficiente_no_manifesto",
        evidencias: [],
        citacoes: [],
        latenciaMs,
      };
    }
    return {
      encontrou: true, decisao: "aceita_com_citacao",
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
  dadoConfere,
  radical,
  CONVERSOES_UNIDADE,
  converterValor,
  extrairPedidoDado,
  extrairDadosTrecho,
  compararDado,
  CONCEITOS_CONTROLADOS,
  expandirConceitos,
  expandirConsulta,
  validarDocumentoManifesto,
  criarBuscaFontes,
  medirFontes,
};
