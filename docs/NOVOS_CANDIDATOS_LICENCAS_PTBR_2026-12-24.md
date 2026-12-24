# BACH — novos candidatos de licença e fontes PT-BR

**Triagem pesquisada em:** 24/12/2026  
**Estado geral:** candidatos para revisão. Este documento não cria allowlist, não aprova treino e não autoriza aquisição paga.

## 1. Candidatos de corpus textual

| Fonte | O que declara | Estado recomendado |
|---|---|---|
| [Pessoana — Hugging Face](https://huggingface.co/datasets/vreabernardo/pessoana) | 84 obras literárias em português, 582.428 linhas e 39,5 MB; a compilação é CC BY-SA 4.0 e a ficha atribui os textos ao Projecto Adamastor. As obras subjacentes são descritas como domínio público. | **Quarentena/licença a revisar.** A licença ShareAlike e a obrigação de atribuição precisam de análise de compatibilidade com pesos e checkpoints derivados. Conferir autoria, edição, tradução e materiais editoriais por obra; não tratar domínio público das obras como licença automática da compilação. |
| [Dataseek PT-BR Legal & Government](https://huggingface.co/datasets/dataseek/ptbr-gov-legal) | 935.685 registros, cerca de 5,96 bilhões de caracteres; agrega `eduagarcia/LegalPT_dedup` e `kaggle/brazilian-legal-proceedings`. O cartão informa CC0 para atos oficiais federais, mas a parte LegalPT carrega CC BY-SA quando aplicável. | **Auditoria por origem obrigatória.** Separar linhas `legalpt:` das linhas `kaggle:`; verificar o ato e a origem oficial, restrições da agregação, PII, nomes de partes, advogados e dados de processos. A PR #184 já prepara auditoria de metadados; não duplicar a ingestão enquanto ela estiver pendente. |
| [Dataseek PT-BR Academic](https://huggingface.co/datasets/dataseek/ptbr-academic) | 1.862.793 registros; reúne resumos de teses CAPES, resumos/artigos SciELO e livros SciELO. O cartão descreve mistura de CC BY 4.0, CC BY-SA e condições acadêmicas institucionais. | **Não usar o agregado inteiro.** Filtrar por `source` e `meta_json`, verificar direitos na origem e selecionar apenas artigos/documentos com CC BY comercial comprovada. O cartão declara que não houve remoção abrangente de PII. |
| [SemFence PT-BR Sentences](https://huggingface.co/datasets/semfence/ptbr-sentences) | 10.675 frases. A ficha separa 4.200 de Common Voice (CC0), 5.355 geradas por Qwen3-8B e 1.120 criadas por templates; cada linha registra origem e licença da fonte. | **Não é diálogo humano.** Não importar o agregado. A parcela Common Voice pode ser avaliada separadamente, depois de fixar release e proveniência. As frases geradas por LLM não servem para cumprir a meta de diálogos humanos; as linhas de template precisam de revisão de procedência e política. |

### Observações que impedem aprovação em bloco

- Um selo `CC0-1.0` ou `CC-BY-4.0` no cartão de um agregado não elimina obrigações de fontes upstream com CC BY-SA ou termos institucionais.
- Uma obra oficial não torna automaticamente livres nomes, dados pessoais, anexos ou textos de terceiros dentro do registro.
- Documentos acadêmicos podem conter nomes de participantes, orientadores, autores, e-mails e informações sensíveis. A ficha do Dataseek Academic declara que o texto não passou por limpeza de PII; a do Gov/Legal também declara que não houve varredura NER abrangente.
- A licença e a permissão precisam cobrir o uso pretendido: pré-treino/SFT, uso comercial do modelo, embeddings/RAG e eventual distribuição de pesos/checkpoints, cada um registrado separadamente.

## 2. Candidatos de diálogos humanos por contratação

| Fornecedor | Evidência pública encontrada | O que falta antes de considerar |
|---|---|---|
| [FutureBeeAI — Portuguese (Brazil) General Conversation](https://www.futurebeeai.com/dataset/speech-dataset/general-conversation-portuguese-brazil) | Página informa 50 horas de conversas espontâneas, 70 participantes, transcrições manuais, pt-BR e disponibilidade para licenciamento comercial. A página diz que amostras estarão disponíveis em breve. | Solicitar somente após autorização de aquisição. Exigir contrato e consentimentos que citem expressamente transcrições para pré-treino/SFT de LLM textual, uso comercial, adaptação e distribuição de checkpoints; conferir direitos de cada participante, PII e hashes. “Commercial licensing” não especifica, sozinho, todos esses direitos. |
| [Spirelight — Portuguese (Brazilian)](https://www.spirelight.ai/datasets/portuguese-brazil) | Conversas espontâneas entre duas pessoas, gravadas sob encomenda; informa consentimento comercial assinado por participante, transcrição humana quando contratada e preço inicial público de US$ 65/hora. | Não está em estoque; piloto divulgado de 5 horas por US$ 500. Exigir escopo textual/LLM/checkpoint em contrato e revisar a amostra, o consentimento e a qualidade antes de qualquer compra. |
| [Nexdata — 127 Hours Brazilian Portuguese Speech](https://www.nexdata.ai/datasets/speechrecog/1209) | Página informa 127 horas, 142 falantes nativos, diálogos guiados por tópicos, transcrições, timestamps, identificadores de falante e PII redigida; comercializado como dataset pago. | A página de produto não substitui contrato. Exigir prova da autorização das transcrições para LLM textual, uso comercial e distribuição de pesos, termos de privacidade/retirada e proveniência por gravação. |

**Nenhuma solicitação, compra ou reserva foi feita.** Esses fornecedores são alternativas de aquisição, não datasets já disponíveis ou autorizados.

## 3. Fontes que já estão em trilhas de auditoria da BACH

- **SciELO:** PR #164 documenta seis artigos; quatro continuam candidatos CC BY e dois foram bloqueados por CC BY-NC. A licença precisa ser confirmada na página oficial de cada artigo, e direitos de figuras/tabelas, citações e PII continuam sob revisão.
- **Pirá:** PR #157 prepara importação controlada em quarentena. O repositório do Pirá declara CC BY 4.0, mas também descreve conteúdo Scopus sob acesso para mineração não comercial e relatórios das Nações Unidas. Não generalizar uma única licença para toda a mistura.
- **Common Voice 28 pt-BR:** PR #188 audita release e variante; o locale amplo `pt` não equivale automaticamente a `pt-BR`.
- **Dataseek Gov/Legal:** PR #184 é a trilha atual para a auditoria de origem, licença e PII do agregado. O estado desta triagem não a substitui.

## 4. Próximos controles

1. Fixar revisão imutável e SHA-256 de cada pacote/arquivo.
2. Mapear todas as origens e licenças por registro; bloquear linhas sem mapeamento verificável.
3. Revisar privacidade e conteúdo, além de direitos e compatibilidade comercial, por fonte exata.
4. Registrar atribuição, licença upstream, permissão de treinamento, uso comercial e distribuição de checkpoint em campos separados.
5. Gerar allowlist somente pelo validador existente, depois das revisões humanas independentes exigidas.
6. Só então medir diversidade, escala e integridade e executar o preflight estrito.

**Resultado desta nota:** quatro linhas de investigação textual e três fornecedores de dados de diálogo foram localizados, mas nenhuma fonte foi aprovada ou inserida no corpus ativo.
