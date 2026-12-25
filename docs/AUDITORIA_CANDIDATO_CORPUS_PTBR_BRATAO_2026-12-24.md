# Auditoria de candidato — Corpus PT-BR v1 (25/12/2026)

## Decisão

**Quarentena integral.** O cartão público descreve um corpus volumoso em português brasileiro, mas a licença declarada para a compilação não resolve, por si só, os direitos e a proveniência de cada texto de origem. O lote não foi baixado nem importado para a BACH.

Fonte examinada: https://huggingface.co/datasets/bratao/corpus-ptbr-v1

## Escopo declarado pelo cartão

A ficha informa 8.399.857 documentos, aproximadamente 4,84 bilhões de palavras e 6,29 bilhões de tokens estimados. O tamanho é estimado/documentado, não uma contagem BPE reproduzida pela BACH.

| Subconjunto | Documentos declarados | Tokens estimados |
|---|---:|---:|
| real | 6.813.702 | ~5,33 bilhões |
| synthetic | 1.586.155 | ~961 milhões |

No subset `real`, as fontes declaradas são C4 em português (3.070.868 documentos) e FineWeb2 em português (3.742.834). No subset `synthetic`, a ficha identifica conteúdo gerado por múltiplos LLMs, incluindo Qwen, DeepSeek, Llama, Gemma e modelos Mistral.

## Pontos que impedem aprovação

1. **Licença e fonte subjacente:** o cartão declara ODC-By 1.0 e diz que o subset real herda a licença de C4/FineWeb2, sujeito também aos termos do Common Crawl. Isso ainda exige revisão jurídica e técnica da licença e dos termos de cada origem; a licença de uma base agregada não foi tratada como prova automática da autorização de todo texto incorporado.
2. **Subset sintético incompatível com a política da BACH:** 1.586.155 documentos são declarados como saídas de LLMs. A própria ficha alerta que os termos/licenças dos modelos geradores podem impor restrições. Todo esse subconjunto fica excluído, sem exceção automática.
3. **Proveniência granular insuficiente:** o schema descrito contém `text`, `source`, `subset`, `word_count`, `char_count` e `language`; não descreve URL ou autoria individual para cada documento. O rótulo `c4_pt` ou `fineweb2_pt` não basta para rastrear o titular e os direitos de um texto específico.
4. **Identidade/revisão não fixada:** a página auditada é `bratao/corpus-ptbr-v1`, mas o exemplo de carregamento na mesma ficha aponta para `Madras1/corpus-ptbr-v1`. A relação entre os repositórios e o snapshot imutável usado pelo exemplo precisam ser resolvidos antes de qualquer importação.
5. **Privacidade e integridade:** a revisão precisa detectar PII, dados sensíveis, conteúdo de terceiros, cópias e famílias de origem; a estimativa de tokens do cartão não substitui contagem real com o tokenizer BPE da BACH.

## Condições para reabrir a triagem

- Fixar repositório, commit/revisão, arquivos e hashes exatos.
- Resolver documentalmente a relação entre `bratao` e `Madras1`.
- Considerar somente registros `subset=real`, com `source` identificado como `c4_pt` ou `fineweb2_pt`.
- Exigir proveniência rastreável e evidência de licença/direitos da origem de cada item, incluindo termos de Common Crawl/FineWeb2 e obrigações de atribuição.
- Obter revisão para uso comercial em treinamento e para os derivados pretendidos, incluindo distribuição de checkpoints BACH.
- Excluir completamente `subset=synthetic`; não contabilizar suas linhas como dados humanos.
- Executar análise de PII, deduplicação, agrupamento por origem/família, split sem vazamento, hash-pinning, contagem BPE real e preflight estrito.

## Estado da BACH

- `training_permission=false`
- `commercial_use_allowed=false`
- `legal_reviewed=false`
- `checkpoint_distribution_permission=false`
- `sft_eligible=false`
- nenhum arquivo foi baixado/importado;
- nenhum split, RAG, embedding ou checkpoint foi alterado;
- nenhum treinamento foi iniciado.

A auditoria é documental e não constitui parecer jurídico nem aprovação do conjunto.

## Fonte primária

Cartão oficial do dataset no Hugging Face, consultado em 24/12/2026: https://huggingface.co/datasets/bratao/corpus-ptbr-v1
