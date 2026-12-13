/* BACH AI — PLANEJADOR LOCAL DE TAREFAS
 * Decompõe objetivos em etapas verificáveis, identifica restrições explícitas
 * e diferencia estudo, software/IA, pesquisa e diagnóstico de bugs.
 * Não inventa prazos, preços, disponibilidade ou resultados de execução.
 */

const normalizar = valor => String(valor || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9\s+./-]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function extrairRestricoes(texto) {
  const t = normalizar(texto);
  const itens = [];
  if (/\b(celular|iphone|android|sem pc|sem computador|so pelo telefone)\b/.test(t)) itens.push("usar celular");
  if (/\b(gratis|gratuito|sem gastar|baixo custo|barato|economico|sem dinheiro)\b/.test(t)) itens.push("baixo custo");
  if (/\b(iniciante|do zero|nunca fiz|nunca programei|basico|leigo)\b/.test(t)) itens.push("nível iniciante");
  if (/\b(urgente|hoje|agora|rapido|pouco tempo)\b/.test(t)) itens.push("prioridade imediata");
  if (/\b(offline|sem internet|sem conexao)\b/.test(t)) itens.push("funcionar sem internet");
  if (/\b(seguro|seguranca|privacidade|dados pessoais)\b/.test(t)) itens.push("segurança e privacidade");
  return itens;
}

function classificarObjetivo(texto) {
  const t = normalizar(texto);
  if (/\b(bug|erro|falha|quebrou|travou|nao funciona|parou de funcionar|nao abre|nao carrega)\b/.test(t)) return "diagnostico";
  if (/\b(ia generativa|inteligencia artificial|modelo de linguagem|llm|transformer|rede neural|chatbot|assistente de ia|treinar uma ia|criar uma ia)\b/.test(t)) return "ia";
  if (/\b(estudar|estudo|aprender|aprendizado|curso|prova|simulado|memorizar|aprender a)\b/.test(t)) return "estudo";
  if (/\b(pesquisar|pesquisa|investigar|comparar fontes|levantamento|relatorio)\b/.test(t)) return "pesquisa";
  if (/\b(app|aplicativo|site|pagina|software|sistema|programa|jogo|codigo|programar|programacao)\b/.test(t)) return "software";
  return "geral";
}

const PLANOS = {
  diagnostico: {
    titulo: "Plano de diagnóstico e correção",
    etapas: [
      ["Reproduzir", "Registre o passo exato, o dispositivo, navegador, mensagem de erro e o resultado esperado. Não altere várias coisas ao mesmo tempo."],
      ["Isolar a causa", "Divida o fluxo em interface, estado/memória, módulo chamado, rede e armazenamento. Descubra em qual etapa o comportamento diverge."],
      ["Proteger antes de corrigir", "Faça backup do arquivo/dado envolvido e prepare uma forma de reverter. Não apague dados para testar uma hipótese."],
      ["Aplicar a menor correção", "Mude apenas o ponto comprovadamente responsável e registre o motivo da alteração."],
      ["Validar e prevenir regressão", "Repita o caso original, teste entradas inválidas e confirme que os fluxos vizinhos continuam funcionando."]
    ],
    pronto: "O erro original não se reproduz, os testes relacionados passam e existe um caminho de rollback."
  },
  ia: {
    titulo: "Plano de construção de uma IA própria",
    etapas: [
      ["Definir capacidades observáveis", "Liste tarefas concretas, entradas, saídas e critérios de acerto. Separe conversa, classificação de intenção, memória, pesquisa, ferramentas e geração de linguagem."],
      ["Auditar o motor existente", "Meça o que a rede atual realmente faz. Uma MLP classificadora de intenções ajuda a rotear tarefas, mas não substitui um modelo generativo."],
      ["Organizar dados e avaliação", "Curar exemplos com origem/licença, deduplicação, remoção de dados sensíveis e conjuntos separados de treino, validação e teste."],
      ["Construir o pipeline de conhecimento e ferramentas", "Recupere documentos/fontes relevantes, valide argumentos das ferramentas, trate conteúdo externo como dado não confiável e guarde a proveniência."],
      ["Desenvolver geração própria em etapas", "Para um LLM genuíno, planeje tokenizer, Transformer decoder-only, pré-treinamento, SFT e avaliação. Comece pequeno e meça custo, memória, latência e qualidade antes de escalar."],
      ["Red-team e liberar gradualmente", "Teste alucinação, prompt injection, XSS, privacidade, memória, falhas de rede, limites de aparelho e regressões. Publique primeiro em ambiente de teste com rollback."]
    ],
    pronto: "Cada capacidade tem teste de aceitação, evidência de funcionamento, limites declarados e uma avaliação independente."
  },
  software: {
    titulo: "Plano de desenvolvimento de software",
    etapas: [
      ["Definir o resultado", "Descreva quem vai usar, qual problema resolve, as três funções indispensáveis e o que ficará fora da primeira versão."],
      ["Desenhar o fluxo", "Liste telas, estados, dados, permissões e dependências. Defina uma interface simples entre os módulos."],
      ["Construir uma versão mínima utilizável", "Implemente primeiro um fluxo completo de ponta a ponta, em vez de muitos recursos incompletos."],
      ["Testar casos normais e de erro", "Valide entradas vazias, limites, perda de conexão, dados antigos, permissões negadas e telas pequenas."],
      ["Preparar publicação reversível", "Documente como instalar/publicar, faça backup, registre a versão e mantenha um caminho de rollback."]
    ],
    pronto: "O fluxo principal funciona no dispositivo-alvo, os critérios definidos foram testados e há instruções de recuperação."
  },
  estudo: {
    titulo: "Plano de aprendizagem",
    etapas: [
      ["Medir o ponto de partida", "Faça um pequeno teste ou explique o que já sabe. Identifique lacunas sem presumir seu nível."],
      ["Montar uma sequência", "Ordene os conceitos do básico para o avançado e marque quais dependem de outros."],
      ["Praticar ativamente", "Após cada conceito, resolva exercícios sem olhar a resposta e explique com suas próprias palavras."],
      ["Revisar os erros", "Registre o que errou, por que errou e crie novos exercícios para o mesmo conceito."],
      ["Verificar domínio", "Faça um teste diferente dos exemplos estudados. Só avance quando conseguir aplicar o conhecimento sem copiar."]
    ],
    pronto: "Você consegue resolver exercícios novos e explicar o assunto com suas próprias palavras."
  },
  pesquisa: {
    titulo: "Plano de pesquisa verificável",
    etapas: [
      ["Transformar o tema em perguntas", "Separe a pergunta principal das subperguntas e defina o que seria uma resposta suficiente."],
      ["Buscar fontes adequadas", "Priorize fontes primárias e documentação oficial; registre URL, autor, data de publicação e data do acontecimento."],
      ["Conferir e comparar", "Cruze afirmações importantes em fontes independentes e anote divergências ou dados ausentes."],
      ["Sintetizar com evidências", "Associe cada conclusão à fonte que a sustenta e diferencie fato confirmado, estimativa e hipótese."],
      ["Revisar atualidade", "Confirme novamente preços, versões, regras e notícias que possam ter mudado antes de concluir."]
    ],
    pronto: "As conclusões respondem à pergunta, têm fontes rastreáveis e deixam explícito o que não foi possível confirmar."
  },
  geral: {
    titulo: "Plano de execução",
    etapas: [
      ["Definir sucesso", "Escreva o resultado esperado em uma frase e como saberemos que foi alcançado."],
      ["Mapear restrições", "Registre recursos disponíveis, orçamento, aparelho, conhecimento, prazo real e riscos."],
      ["Dividir em entregas pequenas", "Organize as etapas por dependência e comece pelo primeiro bloqueio real."],
      ["Executar e conferir", "Conclua uma etapa por vez, registre o resultado e teste antes de avançar."],
      ["Revisar", "Compare o resultado com o critério de sucesso e ajuste o plano com base no que aconteceu."]
    ],
    pronto: "O resultado definido foi alcançado e pode ser conferido por um teste ou evidência concreta."
  }
};

function analisar(texto, contexto = {}) {
  const raw = String(texto || "").trim();
  const m = raw.match(/^(?:\/plano(?:\s+(?:simples|detalhado))?|planeje|planejar|organize|organizar|monte um plano para|montar um plano para)\s*:?\s*(.*)$/i);
  if (!m) return null;
  if (contexto.hasAI && !/^\/plano\s+simples\b/i.test(raw)) return null;

  const objetivo = String(m[1] || "").trim().slice(0, 240);
  if (!objetivo) {
    return {
      tipo: "ajuda",
      texto: "Diga o objetivo que deseja alcançar. Exemplo: /plano criar um app de tarefas no celular.",
      origem: "🗺️ planejamento"
    };
  }

  const tipo = classificarObjetivo(objetivo);
  const modelo = PLANOS[tipo];
  const restricoes = extrairRestricoes(objetivo);
  const linhas = [
    "🗺️ **" + modelo.titulo + "**",
    "",
    "**Objetivo:** " + objetivo,
    "",
    ...modelo.etapas.map(([nome, descricao], i) => "**" + (i + 1) + ". " + nome + "**\n" + descricao),
    "",
    "**Critério de conclusão:** " + modelo.pronto
  ];

  if (restricoes.length) {
    linhas.push("", "**Restrições detectadas:** " + restricoes.join(" • ") + ".");
    if (restricoes.includes("usar celular")) linhas.push("• Priorize ferramentas compatíveis com o navegador móvel; não presuma que existe um computador disponível.");
    if (restricoes.includes("baixo custo")) linhas.push("• Comece com recursos gratuitos e só proponha gasto depois de demonstrar necessidade.");
    if (restricoes.includes("nível iniciante")) linhas.push("• Explique termos técnicos na primeira ocorrência e não pule pré-requisitos.");
    if (restricoes.includes("funcionar sem internet")) linhas.push("• Identifique quais etapas exigem conexão e teste o modo offline separadamente.");
  }

  linhas.push("", "**Primeira ação:** " + modelo.etapas[0][1]);
  linhas.push("Não vou inventar prazos ou custos sem conhecer os recursos e limites do projeto.");

  return {
    tipo,
    objetivo,
    restricoes,
    etapas: modelo.etapas.map(([nome, descricao], i) => ({ id: i + 1, nome, descricao })),
    criterioConclusao: modelo.pronto,
    texto: linhas.join("\n"),
    origem: "🗺️ planejamento estruturado"
  };
}

function handle(texto, contexto = {}) {
  const resultado = analisar(texto, contexto);
  return resultado ? resultado.texto : null;
}

export const Planning = { handle, analisar, classificarObjetivo, extrairRestricoes };
