/* BACH — sombra ligada ao fluxo real, só registrando.
 *
 * Estágio zero: detecta, registra localmente e NÃO muda a resposta.
 * Sem comando, sem frase pronta, sem estágio um. Se qualquer coisa aqui
 * falhar, o site segue normal: registrar nunca lança erro para fora.
 *
 * Privacidade: o registro guarda horário, se teria acionado, tipo,
 * sinais genéricos do detector, latência e tamanho da mensagem.
 * Não guarda o texto da mensagem nem valores calculados.
 *
 * Como desligar: BACHSombraFluxo.desligar() no console do navegador,
 * ou gravar a chave bach_sombra_desligada_v1 com valor 1 no
 * armazenamento local. Para religar: BACHSombraFluxo.ligar().
 * Para apagar registros: BACHSombraFluxo.limpar().
 * Para exportar e rotular depois: BACHSombraFluxo.exportar().
 */

import { analisarEmSombra } from "./bach_evidencia_sombra.js";

export const CHAVE_REGISTROS = "bach_sombra_registros_v1";
export const CHAVE_DESLIGADA = "bach_sombra_desligada_v1";

function armazenamentoPadrao() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function criarSombraFluxo({
  storage = armazenamentoPadrao(),
  limite = 500,
  agora = () => new Date(),
} = {}) {
  const memoria = [];

  function lerRegistros() {
    try {
      const bruto = storage?.getItem(CHAVE_REGISTROS);
      const lista = bruto ? JSON.parse(bruto) : memoria;
      return Array.isArray(lista) ? lista : [];
    } catch {
      return [...memoria];
    }
  }

  function gravarRegistros(lista) {
    memoria.length = 0;
    memoria.push(...lista);
    try {
      storage?.setItem(CHAVE_REGISTROS, JSON.stringify(lista));
    } catch {
      // Sem armazenamento, fica só na memória da sessão.
    }
  }

  function ativo() {
    try {
      return storage?.getItem(CHAVE_DESLIGADA) !== "1";
    } catch {
      return true;
    }
  }

  function desligar() {
    try { storage?.setItem(CHAVE_DESLIGADA, "1"); } catch {}
    return false;
  }

  function ligar() {
    try { storage?.removeItem(CHAVE_DESLIGADA); } catch {}
    return true;
  }

  /**
   * Registra a análise em sombra de uma mensagem do fluxo real.
   * Retorna o registro ou nulo. Nunca lança erro e nunca devolve
   * texto para exibir: a resposta da BACH não passa por aqui.
   */
  function registrar(texto) {
    try {
      if (!ativo()) return null;
      const mensagem = String(texto ?? "");
      if (!mensagem.trim()) return null;
      const analise = analisarEmSombra(mensagem);
      const registro = {
        em: agora().toISOString(),
        acionaria: analise.acionaria,
        principal: analise.principal,
        tipos: analise.necessidades.map((n) => n.tipo),
        sinais: analise.necessidades.flatMap((n) => n.sinais),
        latenciaMs: analise.latenciaMs,
        dentroDoOrcamento: analise.dentroDoOrcamento,
        tamanhoMensagem: mensagem.length,
      };
      const lista = lerRegistros();
      lista.push(registro);
      gravarRegistros(lista.slice(-limite));
      return registro;
    } catch {
      return null;
    }
  }

  function registros() {
    return lerRegistros();
  }

  function resumo() {
    const lista = lerRegistros();
    const latencias = lista.map((r) => r.latenciaMs).sort((a, b) => a - b);
    const percentil = (p) => (latencias.length
      ? latencias[Math.min(latencias.length - 1, Math.floor(p * latencias.length))]
      : 0);
    const porTipo = {};
    for (const r of lista) {
      if (r.principal) porTipo[r.principal] = (porTipo[r.principal] ?? 0) + 1;
    }
    return {
      ativo: ativo(),
      total: lista.length,
      acionamentos: lista.filter((r) => r.acionaria).length,
      porTipo,
      latenciaP50Ms: percentil(0.5),
      latenciaP95Ms: percentil(0.95),
      foraDoOrcamento: lista.filter((r) => !r.dentroDoOrcamento).length,
    };
  }

  function exportar() {
    return JSON.stringify({
      descricao: "Registros da sombra da BACH, sem texto de mensagem. Rotular depois casando ordem e horario com a conversa.",
      exportadoEm: agora().toISOString(),
      resumo: resumo(),
      registros: lerRegistros(),
    }, null, 2);
  }

  function limpar() {
    memoria.length = 0;
    try { storage?.removeItem(CHAVE_REGISTROS); } catch {}
  }

  return { registrar, registros, resumo, exportar, limpar, ativo, desligar, ligar };
}

export const BACHSombraFluxo = criarSombraFluxo();
