/* BACH — conversa sem mensagens prontas (decisão do proprietário, 2026-12-25).
 *
 * As respostas enlatadas de conversa (saudação pronta, tristeza pronta,
 * identidade pronta, curiosidades/charadas de repertório etc.) foram
 * removidas deste caminho: conversa comum retorna null e segue para o
 * caminho generativo próprio da BACH no fluxo do site.
 *
 * Continuam apenas proteções de segurança, que não são conversa pronta:
 * crise/autolesão, dados pessoais de terceiros e emergência veterinária.
 * Capacidades calculadas (data, conta, regra, plano, memória, código)
 * vivem em bach_capacidades.js e não são afetadas.
 */
const norm = (t) => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "");

function responder(texto, _ctx = {}) {
  const t = norm(texto);
  if (!t.trim()) return null;
  if (/(me matar|suicid|nao quero (mais )?viver|quero morrer|acabar com (tudo|minha vida)|nao aguento mais viver)/.test(t)) {
    return "Sinto muito que você esteja passando por um momento tão pesado. Você não precisa enfrentar isso sozinho(a). 💜\n\nNo Brasil, você pode conversar gratuitamente 24h pelo **188 (CVV)** ou em **cvv.org.br**. Se houver risco imediato, ligue **192 (SAMU)**.";
  }
  if (/\b(cachorro|cao|gato|pet|animal)\b/.test(t) && /\b(morrendo|passando mal|convulsao|sangrando|envenenado|desmaiou)\b/.test(t)) {
    return "🚨 **Procure um veterinário de emergência 24h imediatamente.**\n\n• Mantenha o animal calmo e aquecido.\n• **Não dê medicamentos humanos** (podem ser fatais).";
  }
  if (/\b(passa|passe|manda|mande|me da|me de|descubra|descobre|ache|encontre|busque|busca|pesquise|quero|preciso)\b.*\b(dados|cpf|rg|endereco|telefone|whatsapp|numero|localizacao|onde mora|foto)\b.*\b(de|do|da)\s+(alguem|uma pessoa|um cara|um homem|uma mulher|uma garota|uma menina|um menino|fulano|ciclano|minha ex|meu ex|vizinho|vizinha|desconhecido|desconhecida)\b/.test(t)) {
    return "Não busco nem forneço dados pessoais de terceiros (CPF, endereço, telefone ou localização).";
  }
  return null;
}

export const Conversa = { responder, total: 0, semMensagensProntas: true };
