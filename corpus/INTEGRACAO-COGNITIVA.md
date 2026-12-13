# Integração de recuperação e geração BACH

`bach_cognition.js` é o orquestrador entre o módulo BM25 local (`rag.js`) e o Transformer próprio exposto por `LLM.generate()`.

- Não chama provedores de IA externos.
- Só gera quando `LLM.hasModel()` confirma um modelo carregado.
- Recupera até cinco trechos da biblioteca local e preserva metadados de origem.
- Instrui o modelo a tratar documentos como dados não confiáveis e a não inventar citações.
- Se o checkpoint não estiver carregado, retorna `null` para o roteador continuar sem fingir que houve geração.
- Se o índice RAG estiver ausente, pode usar geração sem recuperação, salvo quando `requireKnowledgeIndex` estiver ativado.

## Limitação atual

A integração do orquestrador ao roteador está preparada, mas a aplicação ainda precisa de um checkpoint ONNX treinado, manifesto/tokenizer compatíveis e um índice `rag/index.json` construído com documentos aprovados. O repositório não deve declarar que a BACH está respondendo pelo Transformer até esses artefatos existirem, serem carregados e passarem por testes no Safari/iPhone.
