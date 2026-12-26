/* BACH: conhecimento com fontes em sombra no fluxo, só registrando.
 * Não muda resposta, sem comando e sem frase pronta. Registra apenas
 * decisão, fonte encontrada, latência e tamanho da mensagem, sem texto
 * da mensagem e sem dado pessoal desnecessário. Se falhar, o site
 * segue normal. Desliga com BACHFontesSombra.desligar() no console. */
import { criarBuscaFontes } from "./bach_fontes_evidencia.js";

export const CHAVE_REGISTROS_FONTES = "bach_fontes_sombra_registros_v1";
export const CHAVE_DESLIGADA_FONTES = "bach_fontes_sombra_desligada_v1";

function armazenamentoPadrao() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function criarFontesSombra({ documentos = [], storage = armazenamentoPadrao(), limite = 500, agora = () => new Date().toISOString() } = {}) {
  let busca = null;
  try { busca = documentos.length ? criarBuscaFontes(documentos) : null; } catch { busca = null; }
  let memoria = [];
  const ler = () => {
    try {
      const bruto = storage?.getItem(CHAVE_REGISTROS_FONTES);
      const lista = bruto ? JSON.parse(bruto) : memoria;
      return Array.isArray(lista) ? lista : [];
    } catch { return memoria; }
  };
  const gravar = (lista) => {
    memoria = lista.slice(-limite);
    try { storage?.setItem(CHAVE_REGISTROS_FONTES, JSON.stringify(memoria)); } catch {}
  };
  const ativo = () => {
    try { return storage?.getItem(CHAVE_DESLIGADA_FONTES) !== "1"; } catch { return true; }
  };
  return {
    ativo,
    pronto: () => Boolean(busca),
    definirDocumentos(docs) {
      try { busca = criarBuscaFontes(docs ?? []); return true; } catch { busca = null; return false; }
    },
    registrar(texto) {
      try {
        if (!ativo() || !busca) return null;
        const mensagem = String(texto ?? "").trim();
        if (!mensagem) return null;
        const resultado = busca.buscarEvidencia(mensagem, { limite: 3 });
        const registro = {
          em: agora(),
          decisao: resultado.decisao ?? (resultado.encontrou ? "aceita_com_citacao" : "recusa_sem_correspondencia"),
          encontrou: Boolean(resultado.encontrou),
          fonteId: resultado.evidencias?.[0]?.id ?? null,
          totalEvidencias: resultado.evidencias?.length ?? 0,
          latenciaMs: resultado.latenciaMs ?? null,
          tamanhoMensagem: mensagem.length,
        };
        gravar([...ler(), registro]);
        return registro;
      } catch { return null; }
    },
    desligar() { try { storage?.setItem(CHAVE_DESLIGADA_FONTES, "1"); } catch {} return false; },
    ligar() { try { storage?.removeItem(CHAVE_DESLIGADA_FONTES); } catch {} return true; },
    limpar() { gravar([]); return true; },
    registros: ler,
    resumo() {
      const lista = ler();
      const porDecisao = {};
      for (const r of lista) porDecisao[r.decisao] = (porDecisao[r.decisao] ?? 0) + 1;
      return { total: lista.length, porDecisao, ativo: ativo(), pronto: Boolean(busca) };
    },
    exportar() {
      return JSON.stringify({
        descricao: "Registros de sombra de fontes sem texto da mensagem. Rotular depois por ordem e horario, sem olhar a decisao antes de rotular.",
        exportadoEm: agora(),
        resumo: this.resumo(),
        registros: ler(),
      }, null, 2);
    },
  };
}

export const BACHFontesSombra = criarFontesSombra();

/* No navegador, carrega o corpus do manifesto de forma opcional.
 * Falha de rede ou de leitura não derruba o site. */
try {
  if (typeof fetch === "function" && typeof window !== "undefined") {
    fetch("./data/fontes_semente_20261225.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((corpus) => { if (corpus?.documentos) BACHFontesSombra.definirDocumentos(corpus.documentos); })
      .catch(() => {});
  }
} catch {}

export default { BACHFontesSombra, criarFontesSombra, CHAVE_REGISTROS_FONTES, CHAVE_DESLIGADA_FONTES };
