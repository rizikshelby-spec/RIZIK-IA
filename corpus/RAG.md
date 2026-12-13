# RAG local da BACH

O módulo `rag.js` implementa recuperação lexical BM25 no navegador, sem API de IA externa. Ele recupera trechos e devolve metadados de origem para a resposta poder citar de onde veio a informação.

## Construir o índice

O índice usa somente documentos declarados em um manifesto já aprovado pelo validador de corpus:

```bash
python construir_indice_rag.py --data corpus --manifest corpus/fontes.json --out rag/index.json
python -m unittest scripts.testar_indice_rag -v
```

## Usar no navegador

```js
import { BACHKnowledge } from "./rag.js";
const hits = await BACHKnowledge.search("Como funciona a fotossíntese?", {
  indexUrl: "./rag/index.json", limit: 5
});
```

Cada resultado contém texto, pontuação e origem (título, autor, licença, caminho e trecho). A aplicação deve mostrar essas fontes ao usuário e instruir a BACH a usar apenas os trechos relevantes, sem inventar fatos. O índice é lexical BM25, não embeddings nem entendimento semântico; consultas com sinônimos podem não recuperar o melhor trecho.

## Limites importantes

- O RAG recupera conhecimento; não altera os pesos do Transformer.
- O índice não é automaticamente incorporado à conversa principal: a integração do fluxo de chat é uma etapa separada e precisa respeitar a interface atual.
- Não inclua dados pessoais, privados ou sem licença verificada.
- Não trate pontuação como certeza factual. Exiba a fonte e permita abrir o documento original.
- O repositório atual ainda não contém um corpus grande e diversificado; o índice inicial será limitado aos documentos validados disponíveis.
