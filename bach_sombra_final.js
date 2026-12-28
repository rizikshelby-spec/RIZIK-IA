/* BACH: sombra do sistema final, primeiro só registrando.
 * Classifica a porta provável da mensagem de forma leve e determinística
 * (sem índice, sem modelo externo) e guarda só metadados locais: porta,
 * tipo, latência, tamanho da mensagem e horário. Nunca guarda o texto do
 * usuário, valores calculados nem dado pessoal. Não muda nenhuma resposta
 * do site: o resultado é ignorado pelo fluxo. Se falhar, falha em silêncio
 * e o site segue normal. Desliga com BACHSombraFinal.desligar() no console;
 * BACHSombraFinal.exportar() devolve os registros para medição futura e
 * BACHSombraFinal.limpar() apaga os registros locais. */

export const CHAVE_REGISTROS_SOMBRA_FINAL = "bach_sombra_final_registros_v1";
export const CHAVE_DESLIGADA_SOMBRA_FINAL = "bach_sombra_final_desligada_v1";
export const VERSAO_SOMBRA_FINAL = 1;
export const LIMITE_PADRAO_SOMBRA_FINAL = 500;

const NUMEROS_EXTENSO =
  "zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|duzentas|trezentos|trezentas|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos|mil";

function normalizar(texto) {
  return String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function ehMatematica(t) {
  // Expressão com dígitos e operador: "2 + 2", "quanto e 15% de 200".
  if (/\d\s*(?:[+\-*/x×÷]|\bmais\b|\bmenos\b|\bvezes\b|\bdividido\b)\s*\d/.test(t)) return "expressao";
  if (/\d+\s*%\s*(?:de|do|da)\s*\d+/.test(t)) return "porcentagem";
  // Verbo de operação com número em dígito ou por extenso.
  const verbo = "(?:some|somar|adicione|adicionar|acrescente|acrescentar|subtraia|subtrair|diminua|multiplique|multiplicar|divida|dividir|calcule|calcular)";
  const numero = `(?:\\d+(?:[.,]\\d+)?|(?:${NUMEROS_EXTENSO})(?:\\s+e\\s+(?:${NUMEROS_EXTENSO}))*)`;
  if (new RegExp(`\\b${verbo}\\b[^.!?]*\\b${numero}\\b`).test(t)) return "verbo_operacao";
  // Extenso com operador por palavra: "vinte e cinco mais dezessete".
  if (new RegExp(`\\b(?:${NUMEROS_EXTENSO})\\b[^.!?]*\\b(?:mais|menos|vezes)\\b[^.!?]*\\b(?:${NUMEROS_EXTENSO}|\\d+)\\b`).test(t)) return "extenso";
  return null;
}

function ehIdentidade(t) {
  if (/\b(?:quem e voce|quem eh voce|seu nome|qual o seu nome|voce e uma ia|voce e um robo|voce e humano|quem te criou|quem criou voce|quem e a bach|o que e a bach|o que voce e|o que voce faz|o que voce sabe fazer|voce e a bach)\b/.test(t)) return "pergunta_identidade";
  return null;
}

function ehMemoria(t) {
  if (/\b(?:meu nome e|me chamo|moro em|tenho \d+ anos|minha idade e|nasci em|meu aniversario e)\b/.test(t)) return "declaracao";
  if (/\b(?:qual (?:e )?meu nome|qual (?:e )?minha cidade|onde eu moro|quantos anos eu tenho|qual (?:e )?minha idade|lembra (?:do )?meu|voce lembra|o que voce sabe sobre mim|o que voce lembra de mim)\b/.test(t)) return "consulta";
  if (/\b(?:esquece isso|esqueca isso|apaga isso|apague isso|na verdade meu nome|corrige|corrija)\b/.test(t)) return "correcao_ou_esquecimento";
  return null;
}

function ehSocial(t) {
  const limpo = t.replace(/[!?.…,]+$/g, "").trim();
  if (/^(?:oi+|ola|oie+|e ai|eae|opa|bom dia|boa tarde|boa noite|boa madrugada)(?:\s+(?:bach|chat|tudo bem|como vai|como voce esta))?$/.test(limpo)) return "saudacao";
  if (/^(?:tchau|ate logo|ate mais|fui|boa noite pra voce)$/.test(limpo)) return "despedida";
  if (/^(?:obrigado|obrigada|valeu|muito obrigado|muito obrigada|brigado|brigada)(?:\s+(?:bach|viu|ta))?$/.test(limpo)) return "agradecimento";
  if (/^(?:tudo bem|como vai|como voce esta|beleza|blz|ok|entendi|certo)$/.test(limpo)) return "conversa_curta";
  return null;
}

function ehAmbiguo(t) {
  // Referência vaga sem objeto nomeado: o sistema final esclareceria.
  if (/^(?:e )?(?:isso|aquilo|ele|ela|esse|essa|este|esta)(?:\s+(?:ai|la|mesmo))?\s*\??$/.test(t)) return "referencia_vaga";
  if (/^(?:o que e|quem e|onde fica|quando foi|por ?que|como assim|me explica melhor|explica melhor|e depois|e ai depois)\s*(?:isso|aquilo|ele|ela)?\s*\??$/.test(t)) return "pergunta_sem_objeto";
  return null;
}

function ehVerbeteCandidato(t) {
  if (/^(?:o que e|o que sao|o que significa|qual o significado de|defina|definicao de)\s+\S+/.test(t)) return "definicao";
  if (/^(?:quem e|quem foi|quem eram|quem foram)\s+(?!voce\b)\S+/.test(t)) return "pessoa_ou_entidade";
  if (/^(?:onde fica|onde esta|quando foi|quando aconteceu|quando nasceu|quando morreu)\s+\S+/.test(t)) return "fato_nomeado";
  if (/^(?:qual e a capital|qual a capital|qual e o maior|qual e a maior|qual e o menor|qual e a menor)\b/.test(t)) return "fato_nomeado";
  if (/^(?:me fala sobre|fale sobre|me conte sobre|conte sobre|explique|explica)\s+\S+/.test(t)) return "tema_nomeado";
  return null;
}

/* Classificação pura e determinística da porta provável, na prioridade do
 * sistema final: matemática, identidade, memória, social, ambíguo (vago),
 * verbete candidato e, por fim, fora. Devolve só porta e tipo, sem ecoar
 * nenhum trecho da mensagem. */
export function classificarPorta(texto) {
  const t = normalizar(texto).replace(/^[.!?…,\s]+/, "");
  if (!t) return { porta: "fora", tipo: "vazio" };
  const matematica = ehMatematica(t);
  if (matematica) return { porta: "matematica", tipo: matematica };
  const identidade = ehIdentidade(t);
  if (identidade) return { porta: "identidade", tipo: identidade };
  const memoria = ehMemoria(t);
  if (memoria) return { porta: "memoria", tipo: memoria };
  const social = ehSocial(t);
  if (social) return { porta: "social", tipo: social };
  const ambiguo = ehAmbiguo(t);
  if (ambiguo) return { porta: "ambiguo", tipo: ambiguo };
  const verbete = ehVerbeteCandidato(t);
  if (verbete) return { porta: "verbete_candidato", tipo: verbete };
  return { porta: "fora", tipo: "sem_porta" };
}

function armazenamentoPadrao() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function relogioPadrao() {
  try { return globalThis.performance?.now?.() ?? Date.now(); } catch { return Date.now(); }
}

export function criarSombraFinal({
  storage = armazenamentoPadrao(),
  limite = LIMITE_PADRAO_SOMBRA_FINAL,
  agora = () => new Date().toISOString(),
  relogio = relogioPadrao,
} = {}) {
  const teto = Math.min(5000, Math.max(1, Math.floor(Number(limite)) || LIMITE_PADRAO_SOMBRA_FINAL));
  let memoria = [];
  let desligadaNaMemoria = false;
  const ler = () => {
    try {
      const bruto = storage?.getItem(CHAVE_REGISTROS_SOMBRA_FINAL);
      const lista = bruto ? JSON.parse(bruto) : memoria;
      return Array.isArray(lista) ? lista : [];
    } catch { return memoria; }
  };
  const gravar = (lista) => {
    memoria = lista.slice(-teto);
    try { storage?.setItem(CHAVE_REGISTROS_SOMBRA_FINAL, JSON.stringify(memoria)); } catch {}
  };
  const ativo = () => {
    if (desligadaNaMemoria) return false;
    try { return storage?.getItem(CHAVE_DESLIGADA_SOMBRA_FINAL) !== "1"; } catch { return true; }
  };
  const api = {
    ativo,
    classificar: classificarPorta,
    registrar(texto) {
      try {
        if (!ativo()) return null;
        const mensagem = String(texto ?? "").trim();
        if (!mensagem) return null;
        const inicio = relogio();
        const { porta, tipo } = classificarPorta(mensagem);
        const latenciaMs = Math.max(0, Math.round((relogio() - inicio) * 1000) / 1000);
        const registro = {
          em: agora(),
          porta,
          tipo,
          latenciaMs,
          tamanhoMensagem: mensagem.length,
          versao: VERSAO_SOMBRA_FINAL,
        };
        gravar([...ler(), registro]);
        return registro;
      } catch { return null; }
    },
    desligar() {
      desligadaNaMemoria = true;
      try { storage?.setItem(CHAVE_DESLIGADA_SOMBRA_FINAL, "1"); } catch {}
      return false;
    },
    ligar() {
      desligadaNaMemoria = false;
      try { storage?.removeItem(CHAVE_DESLIGADA_SOMBRA_FINAL); } catch {}
      return true;
    },
    limpar() { gravar([]); return true; },
    registros: ler,
    resumo() {
      const lista = ler();
      const porPorta = {};
      for (const r of lista) porPorta[r.porta] = (porPorta[r.porta] ?? 0) + 1;
      return { total: lista.length, porPorta, ativo: ativo(), limite: teto, versao: VERSAO_SOMBRA_FINAL };
    },
    exportar() {
      return JSON.stringify({
        descricao: "Registros da sombra do sistema final sem texto da mensagem, sem valores calculados e sem dado pessoal. Rotular depois por ordem e horario, sem olhar a porta antes de rotular.",
        exportadoEm: agora(),
        resumo: api.resumo(),
        registros: ler(),
      }, null, 2);
    },
  };
  return api;
}

export const BACHSombraFinal = criarSombraFinal();
