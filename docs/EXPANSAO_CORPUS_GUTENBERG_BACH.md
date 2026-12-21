# Expansão controlada do corpus Gutenberg da BACH

Este procedimento adiciona obras ao pré-treinamento sem reutilizar textos em quarentena ou misturar conjuntos de avaliação.

## Regras obrigatórias por obra

Antes de uma obra entrar no manifesto e no rights_registry.tsv, o responsável pelo projeto deve verificar e registrar individualmente:

- autor e data de falecimento, aplicando a regra patrimonial brasileira pertinente;
- edição exata, tradutor, prefácios, notas, epígrafes e contribuições de terceiros;
- origem e proveniência do texto limpo, removendo capa, imagens, créditos e wrappers de plataforma não autorizados;
- hash SHA-256 e número exato de caracteres do arquivo limpo;
- licença/evidência, atribuição e permissões explícitas de treinamento, uso comercial e distribuição do checkpoint;
- decisão de aprovação, revisor confirmado e data ISO da revisão.

Não marque campos como aprovados por inferência, pelo título estar no Project Gutenberg ou por uma estimativa automática de domínio público. Os itens com revisão pendente permanecem em quarentena.

## Estrutura de origem fixada

Os arquivos limpos são recuperados somente do repositório HARUNEXA aprovado, em um commit Git completo e imutável:

- repositório permitido: rizikloop-creator/HARUNEXA;
- caminho por obra: data/raw/gutenberg_approved/{ebook_id}-clean.txt;
- manifesto precisa informar source_repository e source_commit (40 caracteres hexadecimais). Se não informar, o importador usa o commit legado fixado no código.

Não use main, master, tags móveis ou links de download que mudem com o tempo.

## Manifesto e splits

O manifesto deve conter:

- batch: identificador único do lote;
- approved_by: project_owner;
- evidence: referência de autorização explícita, iniciada por user-authorization:;
- source_repository e source_commit: origem imutável;
- held_out_whole_works: lista exata de IDs destinados a validação e teste;
- works: registros de cada obra, com ebook_id, título, autor, ano, URL, SHA-256, contagem exata de caracteres, evidência de licença e split.

O split é por obra inteira, nunca por páginas ou janelas. O lote precisa ter ao menos três obras de treino, uma de validação e uma de teste. A lista de holdouts deve coincidir exatamente com os IDs marcados como validation/test. Não reutilize os mesmos IDs ou famílias em partições incompatíveis.

## Rights registry

Cada ebook_id precisa de uma linha gutenberg-{ebook_id} no rights_registry.tsv. O conjunto de IDs do registro deve corresponder exatamente ao conjunto de obras do manifesto.

Para cada linha aprovada, os campos devem incluir:

- work_rights_status=verified_public_domain;
- translation_rights_status=not_applicable e translator vazio, ou uma futura regra de direitos de tradução revisada explicitamente;
- license=Public-Domain;
- training_permission=yes;
- commercial_use_permission=yes;
- checkpoint_distribution_permission=yes;
- decision=approve;
- reviewer=project_owner_confirmed;
- reviewed_at em formato ISO YYYY-MM-DD;
- evidência da licença, nota de direitos com justificativa item a item e obrigações de atribuição.

Se qualquer campo estiver ausente, divergente ou revogado, a preparação deve falhar.

## Validar e preparar, sem treinar

Depois da revisão e da inclusão no repositório de origem, execute:

    python -m py_compile scripts/preparar_gutenberg_bach.py scripts/testar_preparar_gutenberg_bach.py
    python -m unittest scripts.testar_preparar_gutenberg_bach -v
    python scripts/preparar_gutenberg_bach.py --manifest data/gutenberg_approved/manifest-YYYY-MM-DD.json --rights-registry data/gutenberg_approved/rights_registry.tsv --output-dir /tmp/bach-gutenberg-corpus
    python validar_corpus.py --kind text --data /tmp/bach-gutenberg-corpus --manifest /tmp/bach-gutenberg-corpus/fontes.json

A preparação apenas valida e monta o corpus; não inicia treinamento.

## Escala antes de treinar

O workflow de pré-treino exige um mínimo operacional configurado de 20 tokens BPE de treino por parâmetro. Para o modelo atual de 2.215.296 parâmetros, isso representa 44.305.920 tokens BPE únicos no split de treino. A conta é refeita pelo tokenizador do próprio checkpoint, não estimada a partir de bytes ou caracteres.

Esse piso é uma referência diagnóstica configurada para evitar desperdiçar ciclos com o corpus atual; não garante qualidade linguística e não substitui a avaliação independente. Os splits de validação e teste permanecem fora do treino.

## Estado da quarentena

Oito obras Gutenberg adicionais, os documentos do Corpus Carolina e os dados Dataseek citados no estado atual continuam bloqueados. Este procedimento não altera seus registros de permissão nem os adiciona automaticamente. Uma obra só deixa a quarentena após revisão própria e atualização explícita de manifesto e rights registry.
