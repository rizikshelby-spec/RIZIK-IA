# Triagem de alternativas para expansão de português brasileiro

Data da triagem: 25/12/2026
Projeto: BACH AI
Estado geral: pesquisa documental; nenhum candidato aprovado para treinamento.

## Objetivo

Manter a expansão da BACH em andamento enquanto se aguarda resposta ao pedido de autorização do C-ORAL-BRASIL I. Esta nota não substitui a revisão dos 44 documentos existentes e não autoriza importação, treinamento ou uso de dados.

## Candidato A — Corpus Carolina (USP/C4AI)

- Página oficial: https://corpuscarolina.ime.usp.br/pt-br/docs
- Busca de documentos e metadados: https://corpuscarolina.ime.usp.br/pt-br/corpus/1_2_Ada/filter
- Descrição oficial: corpus de português brasileiro contemporâneo, com milhões de textos e metadados de procedência, tipologia, autoria e licença.
- Restrição identificada: as licenças são múltiplas; alguns documentos têm restrições comerciais. O cabeçalho do corpus está sob CC BY-NC-SA 4.0.
- Triagem: candidato para seleção individual de documentos. Não tratar a licença do cabeçalho como licença universal de todos os textos, nem assumir que acesso gratuito permite uso comercial.
- Bloqueio: conferir metadados e licença de cada documento; revisar condições de uso da coleção, atribuição, direitos sobre derivados e compatibilidade com pré-treino/SFT/checkpoints. Três pareceres humanos independentes continuam obrigatórios.
- Elegibilidade atual: treino=false; SFT=false; RAG=false até aprovação específica.

## Candidato B — Portuguese Call Center Speech Dataset (MaratDV)

- Página: https://huggingface.co/datasets/MaratDV/portuguese-call-center-speech-pt
- A página declara licença comercial, uso permitido para pesquisa interna, treinamento e avaliação, e proíbe redistribuição, revenda, sublicenciamento e hospedagem pública do conjunto completo.
- A página descreve 10.284 gravações e aproximadamente 1.605,47 horas, em cenários de atendimento. O idioma é listado como português; a página não comprova, por si só, que todo o material é especificamente pt-BR.
- Contato de licenciamento indicado na página: marat@menkroft.com.
- Triagem: oportunidade de solicitar confirmação escrita de variante pt-BR, direitos e cadeia de consentimento dos participantes, transcrições, uso em modelo generativo, treinamento, pesos/checkpoints derivados, retenção e auditoria.
- Não baixar nem importar amostras ou dados nesta etapa.
- Elegibilidade atual: treino=false; SFT=false; RAG=false.

## Candidato C — Nexdata: 104 horas de conversas telefônicas pt-BR

- Página: https://pt.nexdata.ai/datasets/speechrecog/1313
- A página descreve 118 falantes brasileiros, conversas telefônicas em pt-BR, transcrições e anotações.
- O produto é anunciado como dataset pago com licença comercial, mas os termos contratuais completos e o escopo de treinamento de LLM/checkpoints não estão publicados na página consultada.
- Triagem: solicitar contrato, amostra autorizada e confirmação expressa para pré-treino, SFT, uso comercial e checkpoints. Verificar consentimento, privacidade, retenção, anonimização, direitos das transcrições e limites de redistribuição.
- Elegibilidade atual: treino=false; SFT=false; RAG=false.

## Candidato D — Nexdata: 500 horas de fala pt-BR

- Página: https://pt.nexdata.ai/datasets/speechrecog/1334
- A página descreve entrevistas, diálogos e outros conteúdos de fala em português brasileiro, com transcrições e identificação de falantes.
- A página consultada apresenta informações de produto, mas não expõe os termos completos de licença nem comprova autorização para treinar LLMs e distribuir checkpoints.
- Triagem: não assumir que o produto seja adequado a conversação multi-turno; solicitar amostra, especificação de conteúdo e contrato com permissões explícitas.
- Elegibilidade atual: treino=false; SFT=false; RAG=false.

## Candidato E — Cadu 1.0 (Open Home Foundation)

- Página: https://mozilladatacollective.com/datasets/cmiuimd7e01fimf072njn3mbb
- Licença declarada: CC0-1.0.
- A descrição indica cerca de 1,5 hora de fala roteirizada de um único locutor, voltada a TTS.
- Restrição expressa: não tentar identificar o locutor.
- Triagem: pode ser estudado apenas como recurso auxiliar de fala/TTS após checagem de licença, integridade e privacidade. Não é conversa espontânea multi-turno e não deve ser contado como diálogo humano para SFT.
- Elegibilidade atual: pré-treino conversacional=false; SFT conversacional=false; avaliação de fala/TTS pendente de revisão.

## Critérios de aprovação mantidos

Nenhum candidato será usado antes de:
1. Verificar a fonte e a versão exatas, procedência, hash e integridade.
2. Obter licença/autorização que cubra expressamente os usos pretendidos: pré-treino, SFT, uso comercial, retenção de derivados e pesos/checkpoints.
3. Revisar privacidade, dados pessoais, consentimento dos participantes e direitos de transcrição/áudio.
4. Obter três pareceres humanos independentes: conteúdo; direitos autorais no Brasil; uso comercial e derivados.
5. Registrar a decisão e os documentos comprobatórios sem publicar correspondência privada ou dados pessoais.

## Estado desta ação

- Apenas triagem e registro de candidatos.
- Nenhum dado foi baixado, importado, processado ou adicionado ao corpus.
- Nenhum peso, checkpoint, tokenizer ou dataset existente foi alterado.
- Nenhum treinamento foi iniciado.
- Os 44 documentos existentes permanecem intactos.
- C-ORAL-BRASIL I continua aguardando resposta ao pedido de autorização enviado separadamente.
