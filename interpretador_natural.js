/* BACH AI — Interpretador de linguagem natural para ações comuns.
 * Adaptador conservador: converte pedidos inequívocos em operações internas já existentes.
 * Não executa ações destrutivas sem confirmação, não interpreta texto longo/código e
 * nunca altera a mensagem original exibida no histórico.
 */
function normalizarTexto(valor) {
  return String(valor || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[.!?]+$/g, "").replace(/\s+/g, " ");
}

function normalizarEntrada(raw) {
  const original = String(raw || "").trim();
  if (!original || original.length > 180 || original.includes("\n") ||
      original.startsWith("/") || /(?:```|<script\b|function\s*\(|=>)/i.test(original)) return original;

  const t = normalizarTexto(original);

  // Memória: apagar apenas inicia o fluxo de confirmação já implementado no brain.js.
  if (/^(?:mostre|ver|consultar|qual e|como esta) (?:o )?status (?:da )?memoria$/.test(t) ||
      /^(?:o que voce lembra|o que lembra) de mim$/.test(t)) return "/memoria status";
  if (/^(?:quero|preciso|pode) (?:apagar|limpar|esquecer) (?:toda a |a |minha |sua )?memoria(?: da bach)?$/.test(t) ||
      /^(?:apague|limpe) (?:toda a |a )?memoria(?: da bach)?$/.test(t)) return "/memoria limpar";
  if (/^(?:confirmo|confirmar exclusao|sim, pode apagar|sim pode apagar)$/.test(t)) return "/memoria confirmar";
  if (/^(?:cancele|cancelar|desistir) (?:a )?(?:limpeza|exclusao) da memoria$/.test(t)) return "/memoria cancelar";

  // Conversa e interface.
  if (/^(?:me )?mostre (?:a )?ajuda$|^(?:preciso de )?ajuda$|^como posso usar voce$/.test(t)) return "/ajuda";
  if (/^(?:comecar|iniciar) (?:uma )?nova conversa$|^limpar (?:esta |a )?conversa$/.test(t)) return "/clear";
  if (/^(?:copie|copiar|exporte|exportar) (?:a )?(?:conversa|chat)(?: inteiro| inteira)?$/.test(t)) return "/copiar";
  if (/^(?:abra|mostrar|mostre|ver) (?:o )?historico$/.test(t)) return "/historico";
  if (/^(?:sobre voce|sobre a bach|qual sua versao|informacoes da bach)$/.test(t)) return "sobre a bach";

  // Preferências de raciocínio: somente valores explícitos e reconhecidos.
  const profundidade = t.match(/^(?:mude|altere|ajuste|configure) (?:o )?(?:modo|nivel|profundidade) (?:de )?(?:raciocinio|pensamento) para (rapido|normal|profundo)$/);
  if (profundidade) return "/ia " + profundidade[1];
  if (/^(?:pense|raciocine) com mais profundidade$/.test(t)) return "/ia profundo";
  if (/^(?:responda|pense) mais rapido$/.test(t)) return "/ia rapido";

  // Auditoria é somente acionada por pedido direto; nunca por ocorrência casual de "erro".
  if (/^(?:audite|faca uma auditoria em|verifique) (?:esta |a )?(?:conversa|chat)$/.test(t)) return "/auditar";

  return original;
}

export const InterpretadorNatural = Object.freeze({ normalizarEntrada });
