# Notebook GPU da BACH — Colab e Kaggle — 23M parâmetros

**Branch:** `bach-colab-gpu-30m`  
**PR:** #351 (rascunho, sem merge)  
**Notebook:** `notebooks/BACH_GPU_23M_Treinamento_Proprio.ipynb`

## Arquitetura e regras preservadas

Transformer decoder-only próprio, inicializado do zero. O perfil completo preserva cerca de 23,44 milhões de parâmetros (largura 448, 8 blocos, 7 cabeças, contexto 1.024 e Byte-BPE 8.192), com piso de 20 tokens/parâmetro (aproximadamente 468,9 milhões de tokens). O perfil inicial `small_446k` usa largura 96, 3 blocos, 4 cabeças, contexto 256 e Byte-BPE 2.048: estimativa de 446.304 parâmetros e piso de 8.926.080 tokens. Para os cerca de 59,5 milhões de caracteres de treino atuais, uma estimativa ilustrativa de 4 caracteres/token resulta em aproximadamente 14,875 milhões de tokens; a contagem real só será conhecida ao treinar o tokenizer, depois do preflight. O piso de 20 tokens/parâmetro não é reduzido. Nenhum peso de outra IA e nenhuma API externa como cérebro.

O portão solo continua sendo a autoridade final. Não exige três pareceres independentes e não inventa pareceres. Histórico preservado: **44 documentos, 132 slots, 0 pareceres concluídos**. Exige licença clara com evidência, obrigações, uso comercial, permissão de treino, hash idêntico e ausência de quarentena, reprovação e casos congelados. Fonte bloqueada não impede outras fontes válidas.

Os 200 itens só são abertos após treino completo e apenas para medição. Os 31 casos congelados não são usados nem abertos. Não há mensagens prontas no treino.

## Kaggle

O notebook detecta o ambiente Kaggle e CUDA. O relatório do portão solo e o validador baixado são gravados dentro da pasta `OUT` do ambiente: `/kaggle/working/BACH_GPU_23M` no Kaggle e `/content/drive/MyDrive/BACH_GPU_23M` no Colab. Com `DRY_RUN=True`, o notebook pode executar o preflight em CPU mesmo que o Kaggle ainda não libere o acelerador; termina após salvar e imprimir o relatório, sem treinar tokenizer, medir tokens ou verificar o piso de escala. CUDA é exigida somente para o treino real. O manifesto deve estar num Dataset de entrada e ser o único arquivo chamado `fontes.json` encontrado sob `/kaggle/input`. Se houver mais de um, o notebook para para evitar escolher o manifesto errado.

Para cada fonte, a célula Kaggle primeiro verifica metadados essenciais de licença, evidência, obrigação, uso comercial, finalidade de treino, status e SHA-256 válido. Só então:
- copia o arquivo de um Dataset de entrada, se encontrar exatamente um arquivo correspondente e o hash coincidir; ou
- baixa o campo opcional `download_url`, exclusivamente se for HTTPS, para um arquivo temporário, verifica SHA-256 e só então move para o corpus.

Depois disso, o portão solo completo roda sobre os arquivos locais e valida novamente os bytes. Fonte sem prova de licença, sem autorização comercial, em quarentena/reprovada, de finalidade não treinável ou com hash inválido não é baixada. Falha ou divergência fica no relatório. Não se presume licença por estar hospedado no Kaggle.

Saída de treino: `/kaggle/working/BACH_GPU_23M`. Cache temporário: `/kaggle/temp/bach_gpu_cache`. O Kaggle gratuito pode oferecer aproximadamente 30 horas semanais e sessões de até 12 horas, mas cotas e disponibilidade variam e não são garantidas para toda conta. O notebook usa limite conservador de 10 horas por sessão e checkpoints a cada 50 passos.

Para preservar a saída, use **Save Version** e salve os outputs. Para retomar em nova sessão, adicione a versão salva como Dataset de entrada. O notebook procura baseline/checkpoints com assinatura compatível; se manifesto, tokenizer ou configuração mudarem, não retoma o checkpoint incompatível. A GPU pode variar de sessão para sessão.

## Instruções com leitor de tela

1. Acesse [kaggle.com](https://www.kaggle.com/) e escolha Register. Crie a conta por e-mail ou uma opção de login disponível e confirme o e-mail se solicitado.
2. Abra as configurações de conta e complete a verificação por telefone se o Kaggle solicitar para habilitar aceleradores. Siga os passos exibidos no site; os requisitos podem variar.
3. Baixe o notebook pelo [GitHub](https://github.com/rizikshelby-spec/RIZIK-IA/blob/bach-colab-gpu-30m/notebooks/BACH_GPU_23M_Treinamento_Proprio.ipynb).
4. No Kaggle, abra Code → New Notebook e use Import Notebook no menu File para selecionar o arquivo .ipynb.
5. Em Add Input, anexe um Dataset com o manifesto `fontes.json` e, quando aplicável, os arquivos-fonte. Anexe também a avaliação aprovada em `avaliacao_200/perguntas.jsonl`.
6. Em Settings → Accelerator, selecione GPU. Ative Internet apenas se fontes elegíveis precisarem de download HTTPS.
7. Execute as células em ordem mantendo `DRY_RUN = True`. Leia `relatorio_portao_dados.json` e confira fontes bloqueadas/liberadas e ações de download.
8. Só depois da conferência e autorização do proprietário, altere `DRY_RUN = False`. O notebook pausa com checkpoint após o limite seguro da sessão; isso não significa treino concluído.
9. Use Save Version para salvar os outputs. Para retomar, adicione a versão salva como Dataset de entrada e execute novamente o notebook. O checkpoint é validado antes da retomada.

## Saídas

- `relatorio_portao_dados.json`: decisões do portão, motivos e ações de download/cópia.
- `tokenizer.json`, baseline e checkpoints.
- `integridade_tensores.json`: comparação tensor a tensor, contagem de passos e histórico da loss de validação.
- candidato experimental, somente após treino completo.
- `avaliacao_200.json`, somente após treino completo, apenas para medição.

## Testes e limites

`scripts/testar_portao_dados_solo_colab.py` contém 16 testes do portão. `scripts/testar_notebook_kaggle.py` valida sintaxe, nomes globais, perfil pequeno, isolamento da avaliação 200 e os controles de download/checkpoint. Também executa o preflight Kaggle, o portão solo real com três arquivos temporários licenciados, o tokenizer simulado e a instanciação de `BACHGPT` em dois cenários: CUDA disponível e CPU. O simulador para imediatamente após `model.to(device)`; não cria otimizador, não executa passos de treino e não abre as 200 perguntas. O ambiente de teste usa módulos simulados, sem baixar fontes externas ou acessar dados reais.

O modo normal `DRY_RUN=True` continua encerrando após o portão solo em CPU, sem tokenizer nem modelo. Os testes de execução simulada não equivalem a uma sessão de GPU real do Kaggle. Nenhum treino Kaggle/Colab foi executado nesta correção; nenhum checkpoint, loss de treino ou resultado de avaliação 200 foi produzido.
