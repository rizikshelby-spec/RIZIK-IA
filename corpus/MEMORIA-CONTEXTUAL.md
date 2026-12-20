# Memória contextual e episódica BACH

A memória contextual organiza dados salvos voluntariamente no RizikBrain local. Ela combina o perfil e as notas estáveis com episódios recentes da sessão para manter continuidade sem registrar toda a conversa.

## Camadas e recuperação
- O perfil e as notas ficam em `localStorage`; o estado de conversa de curto prazo fica em `sessionStorage`.
- Notas aceitam metadados locais de projeto, categoria, status e tags. Use `lembre [tag1, tag2]: conteúdo`; o formato antigo `lembre: conteúdo` continua válido.
- A busca combina BM25 local, campos ponderados (título, tags, projeto e conteúdo), stemming simples em português, sinônimos ensinados e similaridade por edição.
- Episódios são classificados por tipo, projeto, tags e estado, limitados aos 120 mais recentes.
- Uma captura posterior pode completar o resultado de um episódio já salvo, sem criar uma duplicata.
- O contexto recuperado distingue conhecimento estável de episódios anteriores e mostra seus rótulos antes de encaminhá-los ao motor local.
- A memória não treina automaticamente os pesos do Transformer.

## Privacidade e limites
Os dados ficam neste navegador e não são enviados a APIs pela camada de memória. Episódios com sinais de credenciais, dados sensíveis, e-mail, CPF ou telefone são descartados; o filtro é heurístico e pode não detectar tudo. Evite guardar informações confidenciais. A busca é lexical local e não usa embeddings nem fornece compreensão semântica geral.
