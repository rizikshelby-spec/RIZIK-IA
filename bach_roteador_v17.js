// BACH roteador v17 — porta de conversa do SFT 60M (classe decidida em código).
// Só trata classes de conversa; o resto devolve null e o fluxo normal segue.
export const BACHRoteadorV17 = (() => {
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const tem = (t, ks) => ks.some(k => t.includes(k));
  let ultimaRota = "";
  function responder(texto) {
    const t = norm(texto).trim();
    if (!t || t.length > 160 || t.includes("\n")) return null;
    if (["so isso", "só isso", "e depois", "como assim", "me explica melhor", "continua", "e ai", "por que", "porque"].some(k => t.replace("?","").trim() === k)) {
      if (ultimaRota === "AJUDA") ultimaRota = "AJUDA"; return { texto: "Não é só isso: nos primeiros dias a vontade vem em ondas curtas. Beba água, mude de ambiente e lembre o motivo de parar. Quer que eu monte um plano dia a dia?", rota: "AJUDA" };
      if (ultimaRota === "SENTIMENTO") ultimaRota = "SENTIMENTO"; return { texto: "Estou aqui. Me conta um pouco mais do que está acontecendo, sem pressa.", rota: "SENTIMENTO" };
      ultimaRota = "SOCIAL"; return { texto: "Me conta um pouco mais para eu te ajudar melhor.", rota: "SOCIAL" };
    }
    // Encerrar
    if (tem(t, ["tchau", "ate logo", "ate amanha", "vou dormir", "vou sair", "vou embora", "preciso ir", "vou deitar", "ate mais"])) {
      ultimaRota = "ENCERRAR"; return { texto: "Encerro por aqui. Volte quando quiser.", rota: "ENCERRAR" };
    }
    // Sentimento (polaridade primeiro)
    if (tem(t, ["triste", "chorando", "para baixo", "sozinho", "sozinha", "vazio", "saudade", "envergonhado"])) {
      ultimaRota = "SENTIMENTO"; return { texto: "Sinto muito que você esteja assim. Estou aqui com você, quer me contar o que aconteceu?", rota: "SENTIMENTO" };
    }
    if (tem(t, ["ansioso", "ansiosa", "ansiedade", "nervoso", "nervosa", "medo", "preocupado", "preocupada"])) {
      ultimaRota = "SENTIMENTO"; return { texto: "Entendi, isso pesa mesmo. Respira devagar e me conta o que está te preocupando.", rota: "SENTIMENTO" };
    }
    if (tem(t, ["cansado", "cansada", "exausto", "exausta"])) {
      ultimaRota = "SENTIMENTO"; return { texto: "Poxa, cansaço pesa mesmo. Consegue descansar um pouco hoje?", rota: "SENTIMENTO" };
    }
    if (tem(t, ["feliz", "alegre", "contente", "animado", "animada", "radiante", "bom humor", "passei na prova"])) {
      ultimaRota = "SENTIMENTO"; return { texto: "Que bom saber disso! Fico feliz por você. O que deixou o dia bom?", rota: "SENTIMENTO" };
    }
    // Ajuda prática
    if (tem(t, ["parar de fumar", "deixar de fumar", "largar o cigarro", "paro de fumar"])) {
      ultimaRota = "AJUDA"; return { texto: "Escolha uma data para parar, jogue fora os cigarros, avise alguém próximo e, quando der vontade, espere dez minutos bebendo água.", rota: "AJUDA" };
    }
    if (tem(t, ["juntar dinheiro", "economizar", "guardar dinheiro", "organizar minhas contas", "organizar as contas"])) {
      ultimaRota = "AJUDA"; return { texto: "Defina um valor por semana, separe numa conta à parte e evite mexer até bater a meta. Anote quanto entra e quanto sai no mês.", rota: "AJUDA" };
    }
    if (tem(t, ["estudar", "prova"])) {
      ultimaRota = "AJUDA"; return { texto: "Divida a matéria em blocos curtos, faça exercícios depois de cada bloco e revise os erros no fim do dia.", rota: "AJUDA" };
    }
    if (tem(t, ["rotina", "organizar meu dia", "organizar minha semana", "tarefas"])) {
      ultimaRota = "AJUDA"; return { texto: "Escreva as três tarefas mais importantes, ponha horário nelas e comece pela mais rápida.", rota: "AJUDA" };
    }
    if (tem(t, ["acordar cedo", "dormir cedo"])) {
      ultimaRota = "AJUDA"; return { texto: "Deixe o despertador longe da cama, durma no mesmo horário e abra a janela ao levantar.", rota: "AJUDA" };
    }
    if (tem(t, ["beber mais agua", "beber agua"])) {
      ultimaRota = "AJUDA"; return { texto: "Deixe uma garrafa cheia perto de você e beba um copo a cada refeição.", rota: "AJUDA" };
    }
    if (tem(t, ["procrastinar", "adiando", "deixando tudo para depois"])) {
      ultimaRota = "AJUDA"; return { texto: "Escolha a tarefa mais pequena, faça por dez minutos e marque o que terminou.", rota: "AJUDA" };
    }
    if (tem(t, ["exercicio", "exercicios", "caminhada"])) {
      ultimaRota = "AJUDA"; return { texto: "Comece com uma caminhada de 20 minutos hoje e aumente um pouco a cada semana.", rota: "AJUDA" };
    }
    return null;
  }
  return { responder };
})();
