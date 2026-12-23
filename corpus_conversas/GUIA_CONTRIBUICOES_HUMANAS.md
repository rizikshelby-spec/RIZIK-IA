# Guia de contribuições humanas para o SFT da BACH

## Finalidade

Aumentar o conjunto de diálogos brasileiros originais para ensinar instruções, continuidade, clareza, honestidade, matemática, ciência, programação, pesquisa e uso de ferramentas. Este guia define a coleta; não concede autorização por si só e não adiciona exemplos ao treino.

## Quem pode contribuir

- O autor deve ter escrito as mensagens ou deter autorização explícita para conceder os direitos necessários.
- Para uma conversa com mais de um participante, todos os titulares/autores relevantes precisam consentir com a reutilização do conteúdo.
- Não importar conversas privadas de WhatsApp, Discord, e-mail ou redes sociais de terceiros sem consentimento explícito de todos os participantes.
- Não enviar dados de menores, saúde, finanças pessoais, endereço, credenciais, informações sigilosas ou outros dados pessoais/sensíveis.
- Não aceitar respostas geradas por ChatGPT, Gemini, Claude ou qualquer outro modelo como conteúdo humano original. Não reescrever diálogos sintéticos para disfarçar sua origem.

## Permissões e proveniência por colaborador

Cada colaborador deve ter um ID pseudônimo estável, por exemplo `contributor:8f2a...`. Não gravar nome civil, e-mail, telefone, endereço ou documento de identidade nos registros de treino.

O manifesto de fonte precisa registrar:

- `id`: identificador pseudônimo do colaborador;
- `title`: contribuição original de diálogos PT-BR;
- `author`: identificador pseudônimo, nunca o nome real;
- `license`: `Original-Author` ou `Custom-Authorized`, conforme a autorização assinada;
- `training_permission`: `true` somente após autorização explícita;
- `commercial_use_allowed`: `true` somente se a autorização abranger uso comercial;
- `legal_reviewed`: `true` somente após revisão documental;
- `permission_reference`: referência interna não sensível ao comprovante de consentimento;
- `review_note`: escopo, data e limites da autorização.

A autorização precisa cobrir explicitamente reprodução, adaptação/curadoria, treinamento de IA, uso comercial quando pretendido e distribuição do checkpoint/modelo derivado quando aplicável. Permissões vagas como “pode usar meu texto” não são suficientes para inferir todos esses usos. Preserve o registro original de consentimento fora do corpus de treinamento, com acesso restrito.

## Formato de diálogo

Use JSONL, um objeto por conversa, com `messages` alternando `user` e `assistant`, começando por `user` e terminando em `assistant`. O validador atual aceita 2 a 24 turnos, até 4.000 caracteres por mensagem e até 16.000 caracteres por conversa.

Campos obrigatórios:

- `source_id`: fonte do colaborador no manifesto;
- `category`: habilidade principal;
- `families.origin`: grupo de origem/lote específico;
- `families.authorship`: ID pseudônimo estável do colaborador;
- `families.task`: ID da tarefa/família semântica específica;
- `families.structure`: ID de cenário/estrutura conversacional relacionada.

**Não use somente rótulos genéricos** como `matematica`, `programacao` ou `portugues` em `families.task` para todos os exemplos. O separador de treino une registros que compartilham qualquer valor de família; um único rótulo genérico poderia juntar o corpus inteiro numa única família e impedir a divisão independente. Identifique uma tarefa/variante concreta; mantenha perguntas equivalentes, reformulações e o mesmo cenário dentro de uma família comum.

Exemplo estrutural, ainda sem conteúdo elegível:

```json
{
  "source_id": "contributor-8f2a",
  "category": "compreensao",
  "families": {
    "origin": "intake-batch-2027-01-A",
    "authorship": "contributor:8f2a",
    "task": "compreensao:inferir-causa:task-004",
    "structure": "dialogue:contexto-cotidiano-004"
  },
  "messages": [
    {"role": "user", "content": "[pergunta original escrita por humano]"},
    {"role": "assistant", "content": "[resposta original escrita por humano]"}
  ]
}
```

O exemplo acima é apenas um modelo de formato: não o usar para treino.

## Revisão de qualidade

Cada conversa precisa ser revisada por uma pessoa que não seja o autor do exemplo. Registre revisor pseudônimo, data, resultado e notas. Verifique:

1. Naturalidade e gramática PT-BR, sem corrigir automaticamente todas as variantes regionais.
2. Resposta realmente atende à pergunta, sem inventar fatos ou ignorar condições.
3. Conteúdo técnico, matemática e código corretos; código precisa de teste executável quando possível.
4. Instruções e formato pedidos foram respeitados.
5. Continuidade multi-turn coerente e sem contradições.
6. Ausência de PII, dados confidenciais, conteúdo de terceiros sem licença e texto copiado.
7. Origem humana declarada e permissão compatível com o uso pretendido.

Divergências entre revisores devem ser preservadas e resolvidas antes de qualquer promoção. Não transformar os 31 casos congelados nem os seus gabaritos em exercícios, diálogos ou exemplos de treino.

## Metas do preflight

O último conjunto OASST medido tinha 263 conversas e 141.237 tokens-alvo assistant **no split interno de treino efetivamente usado**. O preflight exige pelo menos 500 conversas e 500.000 tokens-alvo assistant nesse mesmo split, cinco categorias, duas fontes autorizadas e holdouts externos independentes com pelo menos 25 conversas cada. Isso representa uma diferença mínima de 237 conversas e 358.763 tokens em relação à medição anterior; os números finais serão recalculados após deduplicação e split por famílias.

Não copiar exemplos, duplicar respostas, rebaixar a revisão ou relaxar os filtros para alcançar metas. O corpus precisa de vários autores e famílias de tarefa independentes. Os holdouts devem conter autores/tarefas que não apareçam no treino.

## Fontes que não substituem diálogos

- Common Voice PT-BR contém sentenças para leitura e ASR; usar somente como suplemento linguístico de pré-treino, nunca como diálogo assistant.
- Pirá 2.0 é QA científico em pares, não conversa multi-turn. Continua em quarentena por direitos dos textos de apoio e falta de identificadores individuais estáveis de autoria.
- Os 779 pares de preferência OASST permanecem separados do SFT; não os conte como 779 novas conversas.
- Dados de TalkBank/C-ORAL-BRASIL II, Aroeira CC BY-NC, diálogos traduzidos por modelos e datasets sintéticos permanecem excluídos conforme o catálogo de fontes da BACH.
- Os exercícios sintéticos da PR #148 continuam com permissões falsas e não contam para as metas de diálogos humanos.

## Aprovação do lote

O lote só pode receber permissões de treinamento depois da conferência dos consentimentos, revisão humana e validação de proveniência. Em seguida, executar `validar_corpus.py`, deduplicar por famílias, verificar a divisão e rodar o preflight SFT com os caminhos e hashes exatos. Passar no preflight permite somente um SFT experimental; não aprova o modelo. Os 31 casos, a avaliação de generalização e a revisão humana final continuam obrigatórios.
