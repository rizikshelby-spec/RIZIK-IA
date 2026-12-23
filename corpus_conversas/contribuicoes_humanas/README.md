# Contribuições humanas originais para o SFT da BACH

## Objetivo

Este diretório recebe somente conversas originais escritas por pessoas e autorizadas para o escopo específico de treinamento da BACH. O material não pode ser criado por outro modelo de IA, traduzido automaticamente ou copiado de conversas privadas sem autorização de todos os participantes.

O plano atual de coleta e isolamento está em `plano_coleta_v1.json`; o procedimento completo está em `PROTOCOLO_DE_COLETA.md`. Esses arquivos definem metas e controles, mas não representam conversas já coletadas nem autorizações concedidas.

## Antes de coletar

Para cada conversa:

1. Todas as pessoas que escreveram mensagens precisam concordar com o uso do conteúdo. Se uma pessoa não consentir, a conversa inteira fica fora.
2. A autorização deve indicar claramente treinamento/fine-tuning, operação comercial da BACH e distribuição de checkpoints derivados. Uma autorização genérica para "pesquisa" ou "publicação" não basta.
3. O responsável deve verificar autoria, origem, licença/termo, data e escopo; guardar os comprovantes de consentimento em local privado, nunca no repositório público.
4. O conteúdo deve ser original. Não enviar exports de WhatsApp, Discord, e-mail, fóruns privados ou mensagens de terceiros.
5. Não coletar nomes completos, endereços, telefones, e-mails, documentos, credenciais, dados médicos, dados financeiros, informações íntimas ou outros dados sensíveis. Não aceitar participantes menores de 18 anos neste fluxo.
6. A revisão humana deve confirmar português, correção, coerência, cumprimento de instruções, privacidade e ausência de conteúdo copiado.
7. O autor não pode ser o único revisor. Registre um segundo revisor humano independente.

## Manifesto verificável de consentimento

O contrato de metadados está em `consent-review.schema.json`. Cada conversa precisa de pelo menos dois participantes adultos e quatro revisões humanas separadas: qualidade de conteúdo, direitos/licença, escopo comercial/distribuição de checkpoint e privacidade/PII. Cada participante deve autorizar separadamente todos os usos necessários. Revisores devem ser distintos entre si e independentes dos participantes; o validador do projeto deve rejeitar pseudônimos repetidos. Qualquer campo pendente/rejeitado mantém todas as permissões false.

O schema registra somente pseudônimos e referências opacas. Assinaturas, nomes, e-mails, documentos e comprovantes ficam em armazenamento privado. Não faça commit de consentimentos assinados no GitHub público. O schema é um contrato de dados, não prova que consentimentos ou revisões ocorreram.

## Papel das mensagens

Para SFT, use somente mensagens efetivamente escritas por humanos no papel indicado:

- `user`: a solicitação escrita pelo participante que representa o usuário.
- `assistant`: a resposta escrita por um participante humano que assumiu explicitamente esse papel.

Não transformar diálogos comuns entre duas pessoas em `user` e `assistant` por conveniência. Conversas pessoa-pessoa como Conversa Brasileira podem ser avaliadas como texto conversacional de pré-treino, mas não viram exemplos SFT de assistente sem autoria e autorização apropriadas.

As mensagens devem alternar, começar com `user` e terminar com `assistant`. Respostas assistant devem ser originais, úteis e revisadas; não use conteúdo gerado por IA como substituto do trabalho humano.

## Modelo JSONL

Uma linha por conversa. Este é apenas um esquema ilustrativo; não contém exemplo de treinamento real:

```json
{
  "messages": [
    {"role": "user", "content": "[pergunta humana original]"},
    {"role": "assistant", "content": "[resposta humana original e revisada]"}
  ],
  "source_id": "BACH-HUMAN-CONSENT-001",
  "category": "portugues",
  "message_authorship": {
    "user_prompt_author_pseudonym": "person-a",
    "assistant_target_author_pseudonym": "person-b",
    "assistant_target_human_authored": true,
    "assistant_target_not_ai_generated": true
  },
  "families": {
    "origin": "conversation-001",
    "authorship": "person-b",
    "task": "task-card-cohortA-EXPLAIN-001",
    "structure": "structure-cohortA-2turn-001"
  }
}
```

IDs de participantes devem ser pseudônimos de projeto, não nomes, e os comprovantes privados não devem ser adicionados ao JSONL. O `message_authorship.assistant_target_author_pseudonym` deve corresponder ao `families.authorship`; a mesma pessoa que escreveu as respostas assistant permanece em um único split. `origin` é único por conversa; `task` e `structure` identificam cartões/molde específicos, não categorias ou rótulos genéricos compartilhados.

## Registro de autorização

O manifesto de fontes precisa identificar, no mínimo:

- source_id, título da contribuição, autor(es) sob pseudônimo, data de recebimento e URL/localização privada do comprovante;
- base de autorização/termo, licença ou concessão de direitos, escopo de treinamento, uso comercial, operação da BACH e distribuição de checkpoints;
- permissão explícita e revisão humana;
- SHA-256 do arquivo exato e data da revisão;
- política de atribuição acordada e procedimento para pedidos de retirada antes de novo treinamento.

Não marcar `training_permission=true` ou `commercial_use_allowed=true` antes da confirmação documental. A distribuição de pesos derivados precisa estar coberta separadamente. O consentimento não elimina direitos morais nem dispensa revisão jurídica do termo. Esta página é uma política operacional preliminar, não um contrato ou parecer jurídico.

## Limite sobre retirada e modelos já treinados

O participante precisa ser informado de que remover uma conversa do corpus futuro não desfaz automaticamente a influência que ela possa ter tido em um modelo já treinado. Por isso, não recolha material sem consentimento informado e sem uma política de tratamento documentada.

## Quantidade e qualidade

O objetivo atual do preflight é pelo menos 500 conversas no treino interno e 500.000 tokens de respostas assistant, além dos gates de categorias, fontes, separação, autorização e holdouts externos. O número de registros nunca substitui o contador de tokens BPE nem a revisão humana. Priorize diálogos variados e completos de português brasileiro, compreensão, instruções, continuidade, matemática, programação, conhecimento e honestidade.
