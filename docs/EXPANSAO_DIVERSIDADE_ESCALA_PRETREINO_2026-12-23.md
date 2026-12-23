# Expansão de diversidade e escala do pré-treino BACH — 23/12/2026

## Decisão

O piloto reduziu a loss, mas as continuações livres do holdout não formaram português natural. O corpus atual não será repetido como se fosse expansão: são os mesmos 23 documentos e divisões (19 treino, 2 validação, 2 teste).

A prioridade é ampliar o corpus autorizado antes de retreinar. Não iniciar SFT nesta etapa.

**Estado desta implementação:** o PR adiciona o auditor, os testes e um workflow CI apenas de validação. A chamada automática do auditor dentro do workflow de treino ainda precisa ser ligada antes da próxima execução de treinamento; até lá, nenhum novo piloto deve ser disparado. A suíte de teste do auditor não é uma aprovação do corpus real.

## Auditoria do corpus atual

- São 12 obras Gutenberg e 11 atos oficiais.
- No treino literário, 9 de 10 obras são de Machado de Assis; a outra é de Lima Barreto.
- Medição nos arquivos atuais: Machado representa 2.998.523 de 3.397.461 caracteres literários de treino (88,26%); Lima Barreto representa 398.938 caracteres. A concentração por caracteres é mais informativa que contar só títulos.
- Validation e test literários são ambos Machado, sem autoria inédita em relação ao treino.
- Os atos acrescentam texto oficial, mas não substituem variedade de prosa contemporânea, ciência, divulgação, história, ensaio, teatro, crônica e poesia.
- O piloto pequeno (68.928 parâmetros) tinha 1.676.586 tokens e 24,32 tokens/parâmetro. Para 2.215.296 parâmetros, o mesmo gate de 20 exigiria 44.305.920 tokens; o corpus atual representa apenas 0,757 token/parâmetro nessa escala. Isso é um critério operacional, não uma lei universal.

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

## Lista curta de obras para revisão, ainda sem liberação

A página oficial atual do MEC Livros apresenta, entre outros, estes títulos de autores diferentes dos já usados: O Cortiço (Aluísio Azevedo), Os Sertões (Euclides da Cunha), A Falência (Júlia Lopes de Almeida), 14 de Julho na roça (Raul Pompeia), A Pata da Gazela (José de Alencar), Antonica da Silva (Joaquim Manuel de Macedo) e obras de Artur Azevedo. Essa lista é uma fila de inspeção, não um manifesto autorizado.

| Obra candidata | Autor / diversidade que acrescenta | Próxima verificação |
|---|---|---|
| O Cortiço | Aluísio Azevedo — romance naturalista | Já consta em HOLD no dossiê Gutenberg; conferir edição/transcrição específica e retirar créditos/imagens de terceiros |
| Os Sertões | Euclides da Cunha — ensaio/história e narrativa | Obter arquivo exato e revisar notas, mapas, prefácios, OCR e edição |
| A Falência | Júlia Lopes de Almeida — romance de autoria feminina | Conferir o item digital exato, edição e integridade |
| 14 de Julho na roça | Raul Pompeia — nova autoria; verificar classificação teatral/narrativa | Confirmar gênero, publicação original e texto íntegro |
| A Pata da Gazela | José de Alencar — romance | Confirmar edição digital e ausência de material editorial de terceiros |
| Antonica da Silva | Joaquim Manuel de Macedo — nova autoria | Confirmar ficha, gênero e edição |
| Obras de Artur Azevedo | Nova autoria e potencial gênero teatral/dramático | Priorizar os arquivos individuais já triados em HARUNEXA; todos continuam HOLD |

As biografias oficiais da ABL/BN confirmam que Aluísio Azevedo faleceu em 1913, Euclides da Cunha em 1909, Raul Pompeia em 1895, José de Alencar em 1877 e Joaquim Manuel de Macedo em 1882; a UFSC registra Júlia Lopes de Almeida (1862–1934). Isso serve para triagem inicial do prazo patrimonial da obra original, não para aprovar automaticamente a edição digital. A página do Gutenberg para O Cortiço declara publicação original em 1897 e domínio público nos EUA; essa declaração americana, sozinha, não substitui a revisão brasileira do arquivo e dos elementos creditados.

A BNDigital informa que, mesmo quando os conteúdos são reproduções de obras em domínio público, a reutilização dos arquivos depende da autorização do titular dos direitos autorais. Portanto, arquivos obtidos em acervos institucionais também exigem análise da obra e da edição; download gratuito não equivale a autorização irrestrita para treino e distribuição de checkpoints.

## Sequência

1. Auditar e preparar novas fontes aprovadas, sem treino.
2. Recombinar documentos inteiros preservando autor, origem, gênero e splits.
3. Passar gates de direitos, diversidade, duplicação e escala.
4. Treinar candidata isolada; checkpoints anteriores permanecem intocados.
5. Avaliar loss em train/validation/test e gerar continuações livres inéditas.
6. Fazer revisão humana de ortografia, gramática, léxico, repetição, coerência e continuidade.
7. Somente após aprovação da continuação abrir SFT. Até lá, SFT, ativação e publicação ficam bloqueados.
