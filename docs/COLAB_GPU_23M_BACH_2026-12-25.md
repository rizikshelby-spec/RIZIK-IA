# Notebook Colab GPU da BACH — 23M parâmetros

**Branch:** `bach-colab-gpu-30m`  
**Base técnica:** PR #350, branch `bach-conversa-rodada2`  
**Notebook:** `notebooks/BACH_GPU_23M_Treinamento_Proprio.ipynb`

## O que o notebook prepara

- Transformer decoder-only próprio, inicializado do zero, sem carregar pesos de Qwen, Gemini ou qualquer outra IA.
- Configuração inicial: largura 448, 8 blocos, 7 cabeças, contexto 1.024, Byte-BPE 8.192; aproximadamente 23 milhões de parâmetros (o notebook calcula o número exato).
- Treino causal em documentos PT-BR autorizados, incluindo conversas serializadas em formato natural quando estiverem no manifesto.
- Tokenizer treinado somente no split de treino.
- Splits por documento/família definidos no manifesto, sem split aleatório de fragmentos.
- Gate de licença: hash SHA-256 do arquivo, licença SPDX, permissões explícitas de treino/uso comercial/distribuição do checkpoint e três revisões humanas independentes vinculadas ao hash exato.
- Gate de escala: mínimo operacional de 20 tokens por parâmetro. Para cerca de 23 milhões de parâmetros, são aproximadamente 460 milhões de tokens de treino.
- Checkpoint retomável no Google Drive, incluindo pesos, otimizador, scaler, passo, RNG, configuração e hashes.
- Loss de validação em janelas fixas e determinísticas.
- Comparação tensor a tensor entre baseline e candidato, com contagem de tensores/elementos alterados e maior diferença absoluta.
- Avaliação das 200 perguntas exclusivamente após o treino, com hash fixo e a mesma pontuação lexical simples da rodada 2. O relatório deixa explícito que essa pontuação não comprova coerência.
- Nenhum acesso ao arquivo dos 31 casos congelados. Caminhos reservados são rejeitados se aparecerem no manifesto.

## Bloqueio conhecido antes da execução

Este notebook foi construído em cima do estado do PR #350, mas **não declara que o corpus atual está liberado**. A auditoria do repositório registra que:
- o manifesto histórico do corpus de 15 textos não pode ser tratado como aprovação válida, pois faltam provas e revisões estruturadas;
- a auditoria de 23 fontes encontrou 69 revisões independentes ausentes e diversidade insuficiente entre autores/splits;
- o corpus conversacional da rodada 2 contém apenas alguns milhares de pares e não fornece, por si só, escala para um Transformer de dezenas de milhões de parâmetros;
- a rodada 2 reportou 3.554 pares únicos de treino e aproximadamente 1,2 milhão de parâmetros, não centenas de milhões de tokens.

O caminho `corpus/fontes.json` não está presente na branch de referência como arquivo versionado acessível. Até a revisão e publicação do manifesto aprovado, o notebook exige que o proprietário coloque no Drive uma cópia do manifesto final e os documentos correspondentes. O notebook não cria permissões, não altera o manifesto e não transforma uma licença declarada em parecer jurídico.

## Preparar o Google Drive

Criar esta estrutura:

```text
Meu Drive/
└── BACH_CORPUS/
    ├── fontes.json
    ├── documentos/
    │   ├── fonte-001.txt
    │   └── conversas-002.jsonl
    └── avaliacao_200/
        └── perguntas.jsonl
```

Os caminhos relativos em `fontes.json` apontam para os arquivos dentro de `BACH_CORPUS`. Use o esquema do preflight estrito já existente no repositório: manifesto com listas `sources` e `documents`, `whole_document_splits_preserved=true` e `excluded_acts` contendo a Lei 11.340/2006 enquanto não aprovada. Cada documento exige `path`, `source_id`, `sha256`, `split` e `families` (`origin`, `authorship`, `task`, `structure`). Cada fonte exige `training_permission=true`, `commercial_use_allowed=true`, `legal_reviewed=true`, licença e evidência documental. As três revisões (`content_review`, `independent_rights_review`, `commercial_review`) devem conter `reviewer_pseudonym`, `decision=approved`, `review_date`, `evidence_ref`, `independent_from_project_owner=true`, `document_sha256` igual ao hash do arquivo e todos os campos de escopo específicos. Os três revisores devem ser pessoas distintas.

O arquivo de 200 perguntas deve corresponder ao hash aprovado:

`379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db`

Ele é aberto apenas na célula final, após o treino. Não copiar os 31 casos congelados para o Drive.

## Uso com leitor de tela

1. Abrir o notebook no Colab.
2. Em **Ambiente de execução → Alterar tipo de ambiente de execução**, selecionar GPU.
3. Executar as células em ordem, uma por vez.
4. Autorizar o Drive e conferir a estrutura de pastas.
5. Manter `DRY_RUN = True` na primeira execução. O preflight deve terminar sem bloqueios.
6. Só depois de aprovação humana e de escala suficiente, mudar para `DRY_RUN = False`.
7. Se a sessão cair, abrir o mesmo notebook, usar o mesmo Drive e repetir as células; o checkpoint é retomado se hashes e configuração forem idênticos.

Não contornar bloqueios de licença, diversidade ou escala para fazer o treino iniciar.

## Estimativa de tempo e custo

O piso de 20 tokens/parâmetro resulta em cerca de 460–470 milhões de tokens. A duração depende do GPU atribuído e deve ser estimada pelo piloto e pela taxa observada na sessão:
- 1.000 tokens/s: cerca de 130 horas;
- 3.000 tokens/s: cerca de 43 horas;
- 6.000 tokens/s: cerca de 21 horas.

São cenários aritméticos, não medições deste notebook. O Colab gratuito custa R$ 0, mas não garante GPU e o FAQ indica sessões de até 12 horas, com disponibilidade e limites dinâmicos. O plano pago oferece maior disponibilidade/prioridade e, no Pro+, pode permitir até 24 horas contínuas com saldo suficiente; ainda assim, GPU não é garantida. O Google não publica um custo/hora universal por GPU. Conferir as unidades consumidas na própria sessão antes do treino completo.

Referências oficiais: [FAQ do Google Colab](https://research.google.com/colaboratory/faq.html) e [notebook oficial sobre assinaturas e GPUs](https://colab.research.google.com/notebooks/pro.ipynb).

## Limites do resultado

Uma loss menor, tensores alterados e pontuação lexical maior não aprovam a conversa. O candidato permanece experimental e não substitui nenhum checkpoint preservado. Nenhum treino foi executado durante a preparação deste notebook.
