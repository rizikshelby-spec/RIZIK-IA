# Common Voice Scripted Speech 26.0 PT-BR — recebimento e verificação do arquivo

**Dataset ID:** `cmruxo9ew00d3md07veethj6k`  
**Arquivo:** `common-voice-scripted-speech-26-0-brazil-2e99282f.tar.gz`  
**Release MDC:** 21/07/2026  
**Licença exibida no registro do dataset:** CC0-1.0  
**Tamanho informado:** 122,18 MB  
**Estado BACH:** arquivo oficial e checksum do publicador ainda não recebidos; importação bloqueada.

## Registro oficial

Página do Mozilla Data Collective:  
https://mozilladatacollective.com/datasets/cmruxo9ew00d3md07veethj6k

A página identifica o dataset, release, licença, nome do arquivo, tamanho e campos presentes nos TSVs. Ela lista 3.762 sentenças em train, 862 em dev e 427 em test (5.051 no total). Os TSVs também contêm campos de locutor e demográficos que não podem ser exportados.

A documentação do Common Voice informa que os datasets são distribuídos exclusivamente pelo Mozilla Data Collective; datasets de idioma usam CC0, mas cada registro deve ser conferido. As regras também proíbem tentar identificar falantes. A API do MDC exige uma chave de API e aceite dos termos do dataset antes de liberar download; o checksum do publicador deve vir da resposta autenticada do MDC.

## Procedimento de recebimento

1. A pessoa responsável acessa o registro oficial e aceita os termos do dataset com sua própria conta.
2. Baixa exatamente o arquivo listado acima, sem substituir por mirror, Hugging Face, cópia de terceiros ou versão diferente.
3. Obtém o checksum SHA-256 publicado pela API autenticada do MDC. Não enviar a chave de API ao repositório ou ao chat.
4. Disponibiliza o arquivo original e o checksum oficial para a etapa de verificação do projeto (anexo seguro/artefato temporário). Não editar nem recomprimir o arquivo recebido.
5. Executa o importador somente após o recebimento e a correspondência entre o SHA-256 local e o checksum oficial.
6. O importador lê apenas os TSVs train/dev/test; não extrai nem persiste MP3, client_id, path, idade, gênero, sotaque ou outros metadados de locutor.
7. Deduplica sentenças repetidas entre splits segundo a regra documentada, preserva os três grupos originais, calcula os hashes de saída e gera relatório de quarentena.
8. Uma revisão humana amostral de texto/PII/qualidade continua obrigatória. O filtro automático de padrões não prova ausência de dados pessoais.

## Comando de importação

O importador exige agora o checksum SHA-256 oficial:

```bash
python scripts/preparar_common_voice_ptbr.py \
  --archive /caminho/common-voice-scripted-speech-26-0-brazil-2e99282f.tar.gz \
  --expected-sha256 <SHA256_PUBLICADO_PELO_MDC> \
  --output-dir corpus_candidatos/common_voice_ptbr_26
```

O comando falha antes de ler o TAR se o checksum não tiver 64 caracteres hexadecimais ou se não corresponder ao arquivo local.

## Restrições

- Common Voice é um suplemento de sentenças lidas para ampliar ortografia e variedade lexical; não é diálogo humano e não conta para o volume de SFT.
- Não usar áudio, identificação de falantes ou dados demográficos.
- `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false` continuam até a revisão e aprovação da BACH.
- O pacote não deve ser incorporado ao corpus ativo enquanto o hash oficial, o hash calculado e a revisão humana não estiverem registrados.

**Estado final:** metadados e licença identificados; download oficial pendente da conta que aceitou os termos; checksum publicado pendente; nenhum arquivo ou texto importado.
