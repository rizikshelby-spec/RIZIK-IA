// BACH roteador v17 — porta de conversa do SFT 60M (classe decidida em código).
// Só trata classes de conversa; o resto devolve null e o fluxo normal segue.
export const BACHRoteadorV17 = (() => {
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const tem = (t, ks) => ks.some(k => t.includes(k));
  function responder(texto) {
    const t = norm(texto).trim();
    if (!t || t.length > 160 || t.includes("\n")) return null;
    // Encerrar
    if (tem(t, ["tchau", "ate logo", "ate amanha", "vou dormir", "vou sair", "vou embora", "preciso ir", "vou deitar", "ate mais"])) {
      return { texto: "Encerro por aqui. Volte quando quiser.", rota: "ENCERRAR" };
    }
    // Sentimento (polaridade primeiro)
    if (tem(t, ["triste", "chorando", "para baixo", "sozinho", "sozinha", "vazio", "saudade", "envergonhado"])) {
      return { texto: "Sinto muito que você esteja assim. Estou aqui com você, quer me contar o que aconteceu?", rota: "SENTIMENTO" };
    }
    if (tem(t, ["ansioso", "ansiosa", "ansiedade", "nervoso", "nervosa", "medo", "preocupado", "preocupada"])) {
      return { texto: "Entendi, isso pesa mesmo. Respira devagar e me conta o que está te preocupando.", rota: "SENTIMENTO" };
    }
    if (tem(t, ["cansado", "cansada", "exausto", "exausta"])) {
      return { texto: "Poxa, cansaço pesa mesmo. Consegue descansar um pouco hoje?", rota: "SENTIMENTO" };
    }
    if (tem(t, ["feliz", "alegre", "contente", "animado", "animada", "radiante", "bom humor", "passei na prova"])) {
      return { texto: "Que bom saber disso! Fico feliz por você. O que deixou o dia bom?", rota: "SENTIMENTO" };
    }
    // Ajuda prática
    if (tem(t, ["parar de fumar", "deixar de fumar", "largar o cigarro", "paro de fumar"])) {
      return { texto: "Escolha uma data para parar, jogue fora os cigarros, avise alguém próximo e, quando der vontade, espere dez minutos bebendo água.", rota: "AJUDA" };
    }
    if (tem(t, ["juntar dinheiro", "economizar", "guardar dinheiro", "organizar minhas contas", "organizar as contas"])) {
      return { texto: "Defina um valor por semana, separe numa conta à parte e evite mexer até bater a meta. Anote quanto entra e quanto sai no mês.", rota: "AJUDA" };
    }
    if (tem(t, ["estudar", "prova"])) {
      return { texto: "Divida a matéria em blocos curtos, faça exercícios depois de cada bloco e revise os erros no fim do dia.", rota: "AJUDA" };
    }
    if (tem(t, ["rotina", "organizar meu dia", "organizar minha semana", "tarefas"])) {
      return { texto: "Escreva as três tarefas mais importantes, ponha horário nelas e comece pela mais rápida.", rota: "AJUDA" };
    }
    if (tem(t, ["acordar cedo", "dormir cedo"])) {
      return { texto: "Deixe o despertador longe da cama, durma no mesmo horário e abra a janela ao levantar.", rota: "AJUDA" };
    }
    if (tem(t, ["beber mais agua", "beber agua"])) {
      return { texto: "Deixe uma garrafa cheia perto de você e beba um copo a cada refeição.", rota: "AJUDA" };
    }
    if (tem(t, ["procrastinar", "adiando", "deixando tudo para depois"])) {
      return { texto: "Escolha a tarefa mais pequena, faça por dez minutos e marque o que terminou.", rota: "AJUDA" };
    }
    if (tem(t, ["exercicio", "exercicios", "caminhada"])) {
      return { texto: "Comece com uma caminhada de 20 minutos hoje e aumente um pouco a cada semana.", rota: "AJUDA" };
    }
    return null;
  }
  return { responder };
})();
