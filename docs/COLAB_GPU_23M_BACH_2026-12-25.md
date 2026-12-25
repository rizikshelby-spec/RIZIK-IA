# Notebook Colab GPU da BACH — 23M parâmetros

**Branch:** `bach-colab-gpu-30m`  
**PR:** #351 (rascunho, sem merge)  
**Base técnica:** PR #350, branch `bach-conversa-rodada2`  
**Notebook:** `notebooks/BACH_GPU_23M_Treinamento_Proprio.ipynb`

## Arquitetura

Transformer decoder-only próprio, inicializado do zero; aproximadamente 23.443.840 parâmetros, largura 448, 8 blocos, 7 cabeças, contexto 1.024 e Byte-BPE 8.192. Não carrega pesos de outra IA e não usa API externa como cérebro. O tokenizer aprende somente no split de treino. Checkpoints retomáveis são gravados no Drive com estado do modelo, otimizador, scaler, passo, RNG, hashes e configuração.

O piso operacional é 20 tokens por parâmetro: aproximadamente 468.876.800 tokens de treino. O notebook bloqueia se a escala autorizada for insuficiente.

## Portão de dados — caminho solo

A regra segue `docs/PORTAO_DADOS_NOTEBOOK_COLAB.md` do PR #350. **A exigência de três revisões independentes não é condição de treino neste caminho.**

O histórico permanece fiel e separado da decisão atual: **44 documentos, 132 slots, 0 pareceres concluídos**. Nenhum parecer é inventado. Uma verificação solo do proprietário, mesmo com apoio de IA, não é rotulada como revisão independente.

O notebook importa `scripts/portao_dados_solo_colab.py` de um commit fixado. O portão avalia cada fonte individualmente e exige:

- identificação da fonte e caminho relativo do arquivo;
- licença clara com evidência verificável (URL HTTPS ou referência documental registrada);
- obrigação da licença registrada e não vazia, incluindo atribuição, preservação de aviso ou compartilhamento pela mesma licença quando aplicável;
- SHA-256 presente e idêntico ao arquivo real;
- uso comercial explicitamente permitido;
- finalidade de pré-treino ou conversa SFT registrada;
- ausência de quarentena, reprovação de qualidade e marcação de caso congelado.

Campos compatíveis:
- `license`: objeto com `name`, `verified: true`, `evidence_url`; ou formato legado com `license` como texto, `license_evidence_url` e `legal_reviewed: true`;
- `obligations` ou `attribution_obligations`: lista de obrigações;
- `commercial_use_allowed: true`;
- `uses`: lista contendo `pretraining` e/ou `sft`;
- `sha256`, `path`, `id`, `split` (`train`, `validation`, `test`);
- `status`, `quality_status`, `quarantine`, `rejected` e, se existir, `training_permission`.

Se `training_permission` estiver explicitamente false, a fonte é bloqueada. Fontes apenas `knowledge_with_source` não são usadas como treino. Licença só declarada sem evidência, fonte não comercial, quarentena, material reprovado, hash divergente, falta de obrigação ou caso congelado são bloqueados individualmente. O motivo é escrito em `relatorio_portao_dados.json`. Uma fonte bloqueada não impede outras fontes licenciadas de passar; o treino só para se nenhuma fonte elegível restar ou se os demais gates técnicos (splits, famílias, validação e escala) falharem.

O arquivo real `data/manifesto-solo-dados.json` não está versionado na branch consultada. Antes de rodar, disponibilize no Drive o manifesto solo e os arquivos nos caminhos nele registrados. O notebook não cria evidências, não presume licença nem muda decisões do proprietário.

## Arquivos e saídas

Estrutura esperada no Drive:

```text
Meu Drive/
└── BACH_CORPUS/
    ├── fontes.json
    └── [arquivos indicados pelos paths do manifesto]
```

Saídas em `Meu Drive/BACH_GPU_23M/`:
- `relatorio_portao_dados.json`: fontes liberadas, bloqueadas e motivos;
- `tokenizer.json`;
- baseline e checkpoints retomáveis;
- `integridade_tensores.json`: comparação de cada tensor antes/depois;
- candidato experimental e histórico da loss de validação;
- `avaliacao_200.json`, somente após treinamento real.

A avaliação de 200 perguntas tem hash fixo `379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db`, é aberta apenas depois do treino e serve somente para medir, nunca para treinar, selecionar hiperparâmetros ou recuperar conhecimento. Os 31 casos congelados não são lidos, copiados, treinados, recuperados ou avaliados pelo notebook.

## Uso com leitor de tela

1. Abra o notebook no Google Colab.
2. Em **Ambiente de execução → Alterar tipo de ambiente de execução**, selecione GPU.
3. Execute as células em ordem, uma por vez.
4. Autorize o Google Drive e coloque `fontes.json` e os arquivos conforme os paths do manifesto.
5. Mantenha `DRY_RUN = True` na primeira execução. Leia `relatorio_portao_dados.json` e confira cada motivo de bloqueio.
6. Só depois da conferência do proprietário, altere `DRY_RUN = False`. Não relaxe o portão para fazer uma fonte passar.
7. Se a sessão cair, abra o mesmo notebook e Drive; a retomada só ocorre se os hashes e a configuração coincidirem.

## Estimativa de tempo e custo

Com aproximadamente 468,9 milhões de tokens:
- 1.000 tokens/s: cerca de 130 horas;
- 3.000 tokens/s: cerca de 43 horas;
- 6.000 tokens/s: cerca de 22 horas.

São cenários matemáticos, não medições de GPU deste notebook. Colab gratuito custa R$ 0, mas não garante GPU nem sessões contínuas. Colab pago pode oferecer maior prioridade e saldo de computação, mas GPU e duração continuam sujeitos à disponibilidade e ao plano. Não existe preço/hora universal garantido; confira o consumo mostrado na sessão. Referências: [FAQ do Google Colab](https://research.google.com/colaboratory/faq.html) e [notebook oficial de planos](https://colab.research.google.com/notebooks/pro.ipynb).

## Testes e estado

- `scripts/testar_portao_dados_solo_colab.py`: 16 testes cobrindo licença/evidência, obrigações, uso comercial, hash divergente, quarentena, reprovação, casos congelados, histórico 44/132/0, uso apenas para conhecimento, permissão de treino negada e bloqueio individual sem impedir outra fonte válida.
- `.github/workflows/test-portao-dados-solo-colab.yml`: executa a suíte em push da branch e pull request.
- Primeira execução do CI: 15/16 passaram; uma asserção de teste comparava uma mensagem parcial de forma exata. A asserção foi corrigida; o novo commit ainda aguarda uma nova execução do workflow.
- Nenhum treinamento Colab foi executado. Nenhum checkpoint foi criado ou alterado. Nenhum resultado novo de loss ou benchmark foi produzido.

O PR #351 permanece aberto em rascunho e sem merge para a conferência do proprietário antes de qualquer execução no Colab.
