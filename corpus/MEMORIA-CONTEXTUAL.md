# Memória contextual e episódica BACH

A memória contextual organiza dados já guardados voluntariamente no RizikBrain local. A camada episódica arquiva seletivamente itens do fio da sessão quando há sinais explícitos de projeto, decisão, plano, meta, implementação, correção ou preferência.

## Como funciona
- Perfil e notas permanecem no armazenamento local existente.
- Episódios são deduplicados e guardados em `localStorage`, limitados aos 120 mais recentes.
- A recuperação usa sobreposição lexical simples com a pergunta atual; não é busca semântica por embeddings.
- A camada não guarda toda mensagem nem gera treinamento automático.
- Itens com sinais de credenciais ou termos sensíveis são descartados.
- `BACHMemory.listEpisodes()` lista episódios; `BACHMemory.clearEpisodes()` apaga somente o arquivo episódico.

## Privacidade e limites
Os episódios ficam no navegador e podem ser apagados ao limpar os dados do site. Não são enviados a APIs. O filtro é heurístico e não garante detecção de todo dado sensível; evite guardar informações confidenciais. A memória melhora continuidade, mas não altera os pesos do Transformer.
