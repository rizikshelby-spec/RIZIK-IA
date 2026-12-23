# Expansão de diversidade e escala do pré-treino BACH — 23/12/2026

## Decisão

O piloto reduziu a loss, mas as continuações livres do holdout não formaram português natural. O corpus atual não será repetido como se fosse expansão: são os mesmos 23 documentos e divisões (19 treino, 2 validação, 2 teste).

A prioridade é ampliar o corpus autorizado antes de retreinar. Não iniciar SFT nesta etapa.

## Auditoria do corpus atual

- São 12 obras Gutenberg e 11 atos oficiais.
- No treino literário, 9 de 10 obras são de Machado de Assis; a outra é de Lima Barreto.
- Validation e test literários são ambos Machado, sem autoria inédita em relação ao treino.
- Os atos acrescentam texto oficial, mas não substituem variedade de prosa contemporânea, ciência, divulgação, história, ensaio, teatro, crônica e poesia.
- O piloto pequeno (68.928 parâmetros) ultrapassou o gate experimental de 20 tokens/parâmetro, mas isso não corrigiu a concentração autoral nem a qualidade. Para 2.215.296 parâmetros, a mesma regra pede 44.305.920 tokens de treino. Isso é um critério operacional, não uma lei universal.

## Fontes e estado de autorização

| Fonte | Situação | Decisão |
|---|---|---|
| 12 obras Gutenberg do lote 15/12 | Aprovadas individualmente no registro HARUNEXA para treino/comercial/distribuição de checkpoint | Preservar, sem substituir ou duplicar |
| 11 atos oficiais Planalto | Preparados com exclusão expressa da Lei 11.340/2006 | Manter em família jurídica separada |
| Common Voice 26.0 pt-BR (CC0-1.0) | Importador texto-only em branch de auditoria; TSVs oficiais e hashes não incorporados | Suplemento de frases curtas, nunca diálogo/SFT |
| Corpus Carolina | Sem autorização por documento: divergência de versão/termos e licenças heterogêneas | Quarentena |
| MEC Livros — O caminho da porta, A Marcelina, A Nota de Cem Mil-Réis | Arquivos/edições digitais, OCR, notas e permissões específicas ainda em HOLD | Não treinar até revisão e autorização item a item |
| SciELO, Dataseek, C-ORAL/TalkBank, conteúdo sintético/traduzido | Bloqueados/quarentena por direitos, proveniência, privacidade ou origem | Não usar |

Disponibilidade pública ou rótulo genérico de domínio público não substitui revisão da edição digital e autorização do uso pretendido.

## Gates operacionais

O novo auditor fail-closed (scripts/auditar_diversidade_pretraining.py) precisa rodar antes de criar o otimizador:

1. Pelo menos 4 autorias literárias distintas em train.
2. Autor dominante não pode representar mais de 50% dos caracteres literários em train.
3. Validation e test precisam conter, cada um, ao menos uma autoria literária ausente de train.
4. Pelo menos 3 gêneros explícitos em train, documentados no manifesto.
5. Cada texto precisa de SHA-256 íntegro, fonte autorizada para treino/comercial, split explícito e proveniência.
6. Nenhum arquivo de texto integralmente duplicado.
7. Pelo menos 20 tokens de treino por parâmetro da arquitetura escolhida; registrar também a quantidade absoluta de tokens.

Os limites de autores/gêneros/concentração são gates internos do projeto, não regras universais de treinamento.

## Próximas fontes, sem relaxar direitos

- Priorizar obras originais em português de autores diferentes dos já presentes; incluir autoria inédita em validation e outra em test.
- Diversificar gêneros: romance, conto, poesia, teatro, ensaio, crônica, divulgação científica e história.
- Revisar primeiro os candidatos do MEC Livros já triados no HARUNEXA. Sem prova da edição/OCR e dos direitos do arquivo exato, continuam em HOLD.
- Obter Common Voice exclusivamente pelo Mozilla Data Collective; registrar SHA-256 dos três TSVs, reter só texto, remover IDs/áudio/demografia e manter dev/test isolados.
- Para cada nova obra: fonte canônica, arquivo exato, autoria/tradução/edição, licença/base legal, terceiros/privacidade, hash, permissão de treino/comercial/distribuição e decisão humana documentada.
- Não repetir passos nem duplicar textos para inflar tokens. Aumentar conteúdo autorizado ou alterar explicitamente a arquitetura experimental.

## Sequência

1. Auditar e preparar novas fontes aprovadas, sem treino.
2. Recombinar documentos inteiros preservando autor, origem, gênero e splits.
3. Passar gates de direitos, diversidade, duplicação e escala.
4. Treinar candidata isolada; checkpoints anteriores permanecem intocados.
5. Avaliar loss em train/validation/test e gerar continuações livres inéditas.
6. Fazer revisão humana de ortografia, gramática, léxico, repetição, coerência e continuidade.
7. Somente após aprovação da continuação abrir SFT. Até lá, SFT, ativação e publicação ficam bloqueados.
