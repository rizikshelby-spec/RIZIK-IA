# Integração de recuperação e geração BACH

`bach_cognition.js` integra o módulo BM25 local (`rag.js`) ao Transformer próprio exposto por `LLM.generate()`.

- Não chama provedores de IA externos.
- Preserva histórico, memória contextual e metadados das fontes recuperadas.
- Trata documentos recuperados como dados não confiáveis.
- Exige que o manifesto confirme ajuste conversacional supervisionado: `initialized_from_pretrained: true` e `training_objective: "assistant-only next-token loss"`.
- O checkpoint-base atual (`BACHGPT-byte-bpe-decoder-v1`) foi pré-treinado em um corpus pequeno e literário. A avaliação mostrou saídas incoerentes em perguntas, matemática e programação; por isso ele não pode ser apresentado como assistente conversacional.
- Quando o modelo não tem ajuste conversacional válido, o orquestrador retorna `null` para o restante do fluxo da aplicação, sem fingir que houve geração.

## Próxima etapa obrigatória

Construir e revisar `corpus_conversas/conversas.jsonl`, treinar o checkpoint herdado, exportar ONNX, executar o benchmark independente e revisar manualmente as respostas antes de ativar o manifesto de chat.
