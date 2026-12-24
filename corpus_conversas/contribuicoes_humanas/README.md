# Contribuições humanas originais para o SFT da BACH

## Objetivo e estado real

Este diretório recebe somente conversas originais escritas por pessoas e autorizadas para o escopo específico de treinamento comercial da BACH. O plano vigente está em plano_coleta_v2.json; o procedimento completo está em PROTOCOLO_DE_COLETA.md. O brief de recrutamento está em BRIEF_RECRUTAMENTO_E_AQUISICAO.md. O texto informativo/consentimento de dados está em INFORMACAO_E_CONSENTIMENTO_RASCUNHO.md; a licença/concessão autoral separada está em CONCESSAO_DIREITOS_AUTORAIS_RASCUNHO.md. Ambos são rascunhos não aprovados, exigem instrumentos finais separados e revisão jurídica.

**Estado em 24/12/2026:** planejamento apenas. Nenhum diálogo desta coleta foi recebido ou aprovado; nenhum contato com fornecedor, pedido de amostra, contrato, recrutamento ou gasto foi realizado. Os arquivos descrevem requisitos, não prova de consentimento nem dados de treino.

## Alvo de coleta v2

- 1.800 diálogos originais em PT-BR;
- 30 coortes independentes de autoria assistant, 60 diálogos por coorte;
- por coorte: um autor assistant e três autores user (20 diálogos por autor user), sem reutilização entre coortes;
- 24 coortes externas de treino, três de validação e três de teste;
- meta de 900.000 tokens assistant aprovados no treino interno, mínimo rígido de 500.000 depois de revisão, deduplicação, split e tokenização BPE v2.

A meta v2 substitui a meta de 1.200 diálogos do plano v1, que permanece como histórico.

## Antes de coletar

1. Preencher controlador, canal de privacidade, retenção e retirada; obter revisão jurídica dos instrumentos.
2. Aprovar orçamento e recrutamento. Nenhum pedido de amostra ou compra pode ocorrer sem autorização expressa.
3. Obter consentimento separado de todos os participantes para tratamento de dados pessoais.
4. Obter uma concessão/licença de direitos autorais separada de cada autor de texto, com escopos explícitos para reprodução, adaptação, treinamento/SFT, uso comercial e distribuição de checkpoints.
5. Não aceitar exportações de WhatsApp, Discord, e-mail, fóruns privados ou mensagens de terceiros.
6. Não coletar nomes, contatos, endereço, credenciais, documentos, dados sensíveis ou PII. Não aceitar participantes menores de 18 anos neste fluxo.
7. Garantir revisão independente e manter assinaturas/documentos em armazenamento privado, nunca no GitHub público.

O consentimento LGPD e a concessão de direitos autorais são instrumentos diferentes. O primeiro não substitui o segundo. O schema consent-review.schema.json é um registro pseudonimizado, não um contrato; exige referência separada ao instrumento de direitos de cada participante.

## Papel das mensagens

Para SFT, use somente mensagens efetivamente escritas por humanos no papel indicado:

- user: solicitação escrita pelo participante prompt author;
- assistant: resposta escrita pelo participante assistant author.

Não transformar diálogos comuns entre duas pessoas em papéis user/assistant por conveniência. Não usar conteúdo gerado, completado, traduzido, reescrito ou polido por IA como exemplo humano.

O registro de autoria do assistente precisa corresponder a families.authorship. origin é único por diálogo; task e structure identificam famílias específicas por coorte/split, nunca categoria ampla ou rótulo genérico.

## Manifesto de consentimento e direitos

Cada conversa precisa de pelo menos dois participantes adultos e quatro revisores independentes para qualidade, direitos/licença, escopo comercial/checkpoint e privacidade/PII. Os revisores devem ser pessoas distintas, diferentes dos autores e independentes do proprietário do projeto.

O registro contém apenas pseudônimos e referências opacas. Assinaturas, documentos, nomes e comprovantes ficam em sistema privado. Não faça commit de consentimentos assinados no GitHub público. O validador confere estrutura, escopos, referências e hashes, mas não autentica assinaturas nem substitui revisão jurídica.

## Registro e auditoria global das coortes

O arquivo `registro_coortes_v2.json` reserva 30 coortes e os splits externos antes de qualquer coleta. Uma coorte só pode receber autores após atualizar os pseudônimos no registro privado/publicável permitido; o registro público contém pseudônimos, nunca identidade real.

Cada consentimento v2 inclui `cohort_id`; cada conversa JSONL inclui `conversation_id`, `cohort_id`, categoria, autoria e famílias. O campo `content_sha256` é o hash do array `messages` serializado em JSON UTF-8 canônico com `ensure_ascii=False` e separadores compactos (sem espaços). O auditor recalcula esse hash e verifica o pareamento conversa/consentimento.

Auditoria parcial (não libera treino):

```bash
python scripts/auditar_coortes_coleta_humana.py \
  --conversations caminho/para/conversas.jsonl \
  --consents caminho/para/consentimentos.jsonl \
  --cohorts corpus_conversas/contribuicoes_humanas/registro_coortes_v2.json
```

Gate de conjunto completo, somente depois de coletar 60 conversas por coorte, três autores prompt com 20 conversas cada, seis por categoria, consentimentos e revisões aprovados:

```bash
python scripts/auditar_coortes_coleta_humana.py \
  --conversations caminho/para/conversas.jsonl \
  --consents caminho/para/consentimentos.jsonl \
  --cohorts corpus_conversas/contribuicoes_humanas/registro_coortes_v2.json \
  --strict-complete --require-approved
```

Mesmo quando esse auditor retorna sucesso, ele **não** libera SFT: o resultado sempre declara `training_eligible=false`. O preflight real de escala, direitos, integridade e splits continua obrigatório.

## Escala e qualidade

O preflight real exige no mínimo 500 conversas no treino interno e 500.000 tokens de respostas assistant, além de autorização, proveniência, hashes, divisão por famílias e holdouts. A meta v2 é 900.000 tokens aprovados, mas nenhum token estimado substitui a contagem real BPE v2.

Os 31 casos congelados permanecem fora de recrutamento, cartões, treinamento, RAG, embeddings e ajuste. Eles só poderão ser executados como teste independente depois do treinamento aprovado.
