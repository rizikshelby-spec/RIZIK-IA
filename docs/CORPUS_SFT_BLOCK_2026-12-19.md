# Bloqueio do corpus conversacional legado e autorização de SFT

Data da auditoria: 19/12/2026

## Resultado

O arquivo `corpus_conversas/conversas.jsonl` contém 232 exemplos históricos associados à fonte `BACH-ORIGINAL-001`. O manifesto identifica essa fonte como `AI-Generated-Original`, produzida nesta sessão para o projeto. Esse material fica preservado para rastreabilidade, mas não é elegível para pré-treinamento, SFT, embeddings, RAG ou avaliação independente.

O manifesto foi alterado para `training_permission=false`. O arquivo JSONL não foi apagado nem reescrito. A validação geral apenas audita sua estrutura e confirma que o treino continua bloqueado.

## Registro histórico do SFT de 13/12/2026

O histórico do GitHub Actions confirma que o workflow antigo executou o ajuste conversacional antes dos bloqueios atuais:

- Execução: `49141791854`.
- Job: `151168196466`, concluído com sucesso em 13/12/2026.
- Divisão registrada: 186 conversas de treino, 23 de validação e 23 de teste.
- O treinamento terminou na época 29; melhor loss de validação: `4.146848136549333`; loss de teste: `4.01602856624047`.
- ONNX exportado: 4.398.795 bytes.
- Artefato: `bach-chat-model`, ID `16687579101`, 7.608.842 bytes; SHA-256 do ZIP: `9aa54f4dc6dfb22916b34d3439b2043889e1a07a1d43b213eb0a3155f0955bf0`.

O artefato continua preservado no Actions para diagnóstico histórico e foi baixado e verificado em uma cópia ZIP de 7.608.842 bytes; o hash acima corresponde ao digest do upload original. A expiração indicada pelo GitHub é 12/01/2027. Não apagar, publicar, ativar nem reaproveitar esse checkpoint como base de um novo treino. O sucesso técnico do workflow não corrige a origem dos dados nem comprova qualidade conversacional.

O manifesto `artifacts/bach-chat/status.json` continua com `published=false`; nenhum checkpoint conversacional está aprovado para o chat principal.

## Bloqueios agora aplicados

1. `AI-Generated-Original` foi removida da lista de licenças elegíveis. O validador estrito rejeita conteúdo gerado por IA para treinamento.
2. O lote legado mantém a permissão de treino desativada. A auditoria de CI usa `--audit-only --expect-training-blocked`, que não concede autorização.
3. Um futuro registro conversacional precisa declarar categoria e quatro famílias: origem, autoria, tarefa e estrutura.
4. A divisão de treino/validação/teste une componentes que compartilham pergunta ou qualquer família. Se restarem menos de três componentes independentes, o SFT é bloqueado antes de carregar o checkpoint.
5. Os workflows de pré-treinamento e SFT só aceitam execução manual, exigem ID explícito do artefato e uma frase de autorização. O workflow de SFT executa o benchmark independente do checkpoint-base e exige `quality_gate.passed=true` antes de treinar.

## Critérios para voltar a considerar treinamento

Preparar outro conjunto com conteúdo escrito por pessoas ou fontes cuja licença individual permita treinamento, uso comercial quando aplicável e redistribuição pretendida; registrar proveniência, direitos e hashes; atribuir categorias e famílias reais; garantir componentes independentes em todos os conjuntos; obter revisão humana e benchmark independente. Não alterar os limiares para forçar a aprovação.

A revisão estrutural do código não aprova nenhum item de corpus nem autoriza o início de um treinamento.