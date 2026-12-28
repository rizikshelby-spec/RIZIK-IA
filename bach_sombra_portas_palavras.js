/* BACH: portas gerais + palavras PT em sombra, só registrando.
 * Classifica a porta (emergência, segurança, ajuda, saúde, conselho,
 * relação, sentimento, encerrar, matemática, identidade, memória,
 * esclarece ou sem porta) e, sem porta, consulta o dicionário shardado
 * de títulos/aliases. Guarda só metadados locais: porta, via da palavra,
 * distância, bytes do shard, latência, tamanho e horário. Nunca guarda
 * texto do usuário, título encontrado, resposta calculada nem dado
 * pessoal. Não muda nenhuma resposta do site: o resultado é ignorado
 * pelo fluxo e a consulta de palavras roda fora do caminho da resposta.
 * Sem modelo/API de IA externa, sem rede além dos shards do próprio
 * site (data/palavras/shards/, um shard por consulta). Se falhar, falha
 * em silêncio. Desliga com BACHSombraPortasPalavras.desligar(). */
import "./bach_portas_geral.js";
import { Buscador, loaderFetch, norm } from "./bach_palavras.js";

export const CHAVE_REGISTROS_PORTAS_PALAVRAS = "bach_sombra_portas_palavras_registros_v1";
export const CHAVE_DESLIGADA_PORTAS_PALAVRAS = "bach_sombra_portas_palavras_desligada_v1";
export const VERSAO_PORTAS_PALAVRAS = 1;
export const LIMITE_PADRAO_PORTAS_PALAVRAS = 500;

function termoCandidato(texto) {
  const t = norm(texto).replace(/[?.!,;]+$/g, "").trim();
  const m = t.match(/^(?:o que e|o que sao|o que significa|qual o significado de|defina|definicao de|quem e|quem foi|onde fica|me fala sobre|fale sobre|explique|explica)\s+(.+)$/);
  const termo = (m ? m[1] : t).replace(/^(?:o|a|os|as|um|uma)\s+/, "").trim();
  return termo && termo.length <= 80 ? termo : "";
}

function armazenamentoPadrao() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}
function relogioPadrao() {
  try { return globalThis.performance?.now?.() ?? Date.now(); } catch { return Date.now(); }
}

export function criarSombraPortasPalavras({
  storage = armazenamentoPadrao(),
  limite = LIMITE_PADRAO_PORTAS_PALAVRAS,
  agora = () => new Date().toISOString(),
  relogio = relogioPadrao,
  buscador = null,
  baseShards = "./data/palavras/shards/",
} = {}) {
  const teto = Math.min(5000, Math.max(1, Math.floor(Number(limite)) || LIMITE_PADRAO_PORTAS_PALAVRAS));
  let memoria = [];
  let desligadaNaMemoria = false;
  let sessao = null;
  let palavras = buscador;
  const ler = () => {
    try {
      const bruto = storage?.getItem(CHAVE_REGISTROS_PORTAS_PALAVRAS);
      const lista = bruto ? JSON.parse(bruto) : memoria;
      return Array.isArray(lista) ? lista : [];
    } catch { return memoria; }
  };
  const gravar = (lista) => {
    memoria = lista.slice(-teto);
    try { storage?.setItem(CHAVE_REGISTROS_PORTAS_PALAVRAS, JSON.stringify(memoria)); } catch {}
  };
  const ativo = () => {
    if (desligadaNaMemoria) return false;
    try { return storage?.getItem(CHAVE_DESLIGADA_PORTAS_PALAVRAS) !== "1"; } catch { return true; }
  };
  const api = {
    ativo,
    async registrar(texto) {
      try {
        if (!ativo()) return null;
        const mensagem = String(texto ?? "").trim();
        if (!mensagem) return null;
        const inicio = relogio();
        if (!sessao) sessao = globalThis.BachPortasGeral.criar();
        const r = sessao.responder(mensagem);
        const porta = r?.porta || "SEM_PORTA";
        let palavrasVia = null, palavrasDistancia = null, shardBytes = null;
        if (porta === "SEM_PORTA") {
          const termo = termoCandidato(mensagem);
          if (termo) {
            if (!palavras) palavras = new Buscador(loaderFetch(baseShards));
            const antes = palavras.bytesCarregados || 0;
            const achado = await palavras.buscar(termo);
            shardBytes = Math.max(0, (palavras.bytesCarregados || 0) - antes);
            palavrasVia = achado ? achado.via : "nulo";
            palavrasDistancia = achado ? (achado.distancia ?? 0) : null;
          }
        }
        const registro = {
          em: agora(),
          porta,
          palavrasVia,
          palavrasDistancia,
          shardBytes,
          latenciaMs: Math.max(0, Math.round((relogio() - inicio) * 1000) / 1000),
          tamanhoMensagem: mensagem.length,
          versao: VERSAO_PORTAS_PALAVRAS,
        };
        gravar([...ler(), registro]);
        return registro;
      } catch { return null; }
    },
    desligar() {
      desligadaNaMemoria = true;
      try { storage?.setItem(CHAVE_DESLIGADA_PORTAS_PALAVRAS, "1"); } catch {}
      return false;
    },
    ligar() {
      desligadaNaMemoria = false;
      try { storage?.removeItem(CHAVE_DESLIGADA_PORTAS_PALAVRAS); } catch {}
      return true;
    },
    limpar() { gravar([]); return true; },
    registros: ler,
    resumo() {
      const lista = ler();
      const porPorta = {}, porVia = {};
      for (const r of lista) {
        porPorta[r.porta] = (porPorta[r.porta] ?? 0) + 1;
        if (r.palavrasVia) porVia[r.palavrasVia] = (porVia[r.palavrasVia] ?? 0) + 1;
      }
      return { total: lista.length, porPorta, porVia, ativo: ativo(), limite: teto, versao: VERSAO_PORTAS_PALAVRAS };
    },
    exportar() {
      return JSON.stringify({
        descricao: "Registros da sombra de portas e palavras sem texto da mensagem, sem titulo encontrado, sem resposta e sem dado pessoal.",
        exportadoEm: agora(),
        resumo: api.resumo(),
        registros: ler(),
      }, null, 2);
    },
  };
  return api;
}

export const BACHSombraPortasPalavras = criarSombraPortasPalavras();
