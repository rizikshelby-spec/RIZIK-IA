/* BACH AI — execução rastreável de cadeias de ferramentas.
 * Não infere sucesso: cada etapa precisa retornar uma saída textual válida.
 * O diagnóstico é transitório; não grava entradas nem saídas no armazenamento.
 */

function redigir(valor, max = 180) {
  let texto = String(valor ?? "");
  texto = texto
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[EMAIL]")
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF]")
    .replace(/(?:\+?55\s*)?(?:\(?\d{2}\)?[ .-]?)9?\d{4}[ .-]?\d{4}\b/g, "[TELEFONE]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, "[NUMERO_RESTRITO]")
    .replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}\b/gi, "[TOKEN]")
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/gi, "[TOKEN]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,})\b/g, "[CHAVE]")
    .replace(/\b(Bearer)\s+\S{12,}/gi, "$1 [OCULTO]")
    .replace(/\b(senha|password|token|secret|api[_ -]?key)\s*[:=]\s*\S+/gi, "$1: [OCULTO]");
  return texto.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function lerSaida(answer) {
  if (typeof answer === "string") {
    const texto = answer.trim();
    return texto ? { ok: true, texto } : { ok: false, reason: "empty-output" };
  }
  if (answer === null || answer === undefined) {
    return { ok: false, reason: "empty-output" };
  }
  if (typeof answer !== "object" || Array.isArray(answer)) {
    return { ok: false, reason: "invalid-output" };
  }
  if (typeof answer.texto === "string") {
    const texto = answer.texto.trim();
    return texto
      ? { ok: true, texto, origem: answer.origem || null }
      : { ok: false, reason: "empty-output" };
  }
  const acoes = ["pesquisar", "criarApp", "apagar", "abrir", "executar", "navegar"];
  const acao = acoes.find(chave => typeof answer[chave] === "string" && answer[chave].trim());
  if (acao) return { ok: false, reason: "requires-specialized-flow", action: acao };
  return { ok: false, reason: "invalid-output" };
}

function criarResultado(status, etapas, texto, detalhes = {}) {
  return {
    status,
    sucesso: status === "success",
    texto,
    diagnostico: {
      schemaVersion: 1,
      status,
      totalEtapas: etapas.length,
      concluidas: etapas.filter(x => x.status === "success").length,
      etapas,
      ...detalhes
    }
  };
}

export function executarCadeiaAuditavel(rawSteps, handlers, opcoes = {}) {
  if (!Array.isArray(rawSteps) || !Array.isArray(handlers)) {
    throw new TypeError("Etapas e handlers precisam ser listas.");
  }
  const steps = rawSteps.map(item => typeof item === "string" ? item.trim() : "").filter(Boolean);
  if (steps.length < 2) {
    return criarResultado("invalid", [], "A cadeia precisa ter pelo menos duas etapas.", { reason: "too-few-steps" });
  }
  const maxSteps = Number.isInteger(opcoes.maxSteps) ? Math.max(2, Math.min(8, opcoes.maxSteps)) : 4;
  if (steps.length > maxSteps) {
    return criarResultado("invalid", [], "A cadeia aceita no máximo " + maxSteps + " etapas. Divida a tarefa em partes menores.", {
      reason: "too-many-steps",
      requestedSteps: steps.length,
      maxSteps
    });
  }

  const enabled = typeof opcoes.enabled === "function" ? opcoes.enabled : () => true;
  const guard = typeof opcoes.guard === "function" ? opcoes.guard : (_id, fn) => fn();
  const context = opcoes.context && typeof opcoes.context === "object" ? opcoes.context : {};
  const etapas = [];
  const resultados = [];

  for (let index = 0; index < steps.length; index++) {
    const step = steps[index];
    const etapa = {
      numero: index + 1,
      entrada: redigir(step, 120),
      status: "no-handler",
      tentativas: [],
      duracaoMs: 0
    };
    const inicio = Date.now();
    let encontrou = false;
    let excecao = false;

    for (const handler of handlers.slice(0, 40)) {
      if (!Array.isArray(handler) || typeof handler[0] !== "string" || typeof handler[1] !== "function") continue;
      const [id, fn, origem = id] = handler;
      if (!enabled(id)) continue;
      let erroCapturado = null;
      let resposta = null;
      try {
        resposta = guard(id, () => {
          try {
            return fn(step, context);
          } catch (erro) {
            erroCapturado = erro;
            throw erro;
          }
        });
      } catch (erro) {
        // Guard alternativo pode propagar; a falha continua sendo registrada por etapa.
        erroCapturado = erro;
      }

      if (erroCapturado) {
        excecao = true;
        etapa.tentativas.push({ handler: id, origem: redigir(origem, 70), status: "exception", erro: redigir(erroCapturado?.message || erroCapturado, 140) });
        continue;
      }
      if (resposta === null || resposta === undefined || resposta === false) {
        etapa.tentativas.push({ handler: id, origem: redigir(origem, 70), status: "no-match" });
        continue;
      }

      const saida = lerSaida(resposta);
      if (!saida.ok) {
        etapa.tentativas.push({
          handler: id,
          origem: redigir(origem, 70),
          status: saida.reason,
          ...(saida.action ? { action: saida.action } : {})
        });
        if (saida.reason === "requires-specialized-flow") {
          etapa.status = "requires-specialized-flow";
          etapa.handler = id;
          etapa.acao = saida.action;
          break;
        }
        continue;
      }

      encontrou = true;
      etapa.status = "success";
      etapa.handler = id;
      etapa.origem = redigir(saida.origem || origem, 70);
      etapa.duracaoMs = Math.max(0, Date.now() - inicio);
      resultados.push({ numero: index + 1, texto: saida.texto, origem: etapa.origem });
      etapa.tentativas.push({ handler: id, origem: etapa.origem, status: "success" });
      break;
    }

    if (!encontrou && etapa.status !== "requires-specialized-flow") {
      etapa.status = excecao ? "exception" : "no-handler";
    }
    if (!etapa.duracaoMs) etapa.duracaoMs = Math.max(0, Date.now() - inicio);
    etapas.push(etapa);

    if (!encontrou) {
      const parciais = resultados.map(item => "**Etapa " + item.numero + ":** " + item.texto).join("\n\n");
      const motivo = etapa.status === "exception"
        ? "ocorreu uma exceção nos departamentos consultados"
        : etapa.status === "requires-specialized-flow"
          ? "a etapa precisa de um fluxo especializado que não é executado dentro de uma cadeia"
          : "nenhum departamento habilitado produziu uma resposta válida";
      const aviso = "⚠️ **Cadeia interrompida na etapa " + etapa.numero + " de " + steps.length + "**: " + motivo + ".";
      const proximo = "A BACH não marcou a tarefa como concluída. Revise essa etapa ou envie-a separadamente.";
      return criarResultado("partial-failure", etapas, [parciais, aviso, proximo].filter(Boolean).join("\n\n"), {
        etapaFalha: etapa.numero,
        motivo: etapa.status
      });
    }
  }

  const texto = resultados.map(item => "**Etapa " + item.numero + " (" + item.origem + "):**\n" + item.texto).join("\n\n---\n\n");
  return criarResultado("success", etapas, "🧠 **Cadeia concluída — " + steps.length + " etapas verificadas:**\n\n" + texto);
}
