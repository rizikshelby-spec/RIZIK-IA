# OpenAssistant PT-BR — status de quarentena, licença e atribuição

Este pacote contém caminhos candidatos derivados de:

- OpenAssistant Conversations Dataset (OASST1): https://huggingface.co/datasets/OpenAssistant/oasst1
- OpenAssistant Conversations Dataset Release 2 (OASST2): https://huggingface.co/datasets/OpenAssistant/oasst2

Os cartões das fontes declaram Apache License 2.0. Essa declaração é registrada como uma alegação da ficha do dataset; por si só, não comprova que o conteúdo específico foi revisado para este projeto, nem substitui a inspeção de direitos de terceiros, privacidade, atribuição e adequação ao treinamento.

## Estado atual

**OASST1 e OASST2 permanecem em quarentena. Não há autorização registrada para usar estes dados no SFT da BACH.**

O relatório da importação registra `quarantined_pending_human_review`, `training_permission: false` e solicita revisão humana dos termos/licenças e inspeção amostral do corpus.

O arquivo `corpus_candidatos/revisao_usuario_declarada.json` cobre somente 15 títulos do Project Gutenberg. Ele declara expressamente que direitos, materiais de terceiros, privacidade e permissão de treinamento não foram verificados. Essa declaração não se estende a OASST1 nem a OASST2.

A importação remove IDs individuais de usuários e aplica filtros de idioma, moderação e conteúdo sintético. Isso não equivale a anonimização completa. A busca por padrões de e-mail, telefone, CPF, credenciais e IP é apenas uma triagem conservadora, não substitui inspeção de privacidade nem reconhecimento de entidades.

## Condições para eventual SFT

Antes de qualquer treinamento com OASST, cada fonte precisa ter revisão específica documentada: conteúdo, licença/termos, privacidade, atribuição, permissão para treinamento e compatibilidade com o uso pretendido. O manifesto original de fontes também precisa conter as permissões correspondentes. O workflow apenas verifica esses registros; não os cria nem os altera.

Quando houver autorização documentada, deve ser preservada uma cópia da licença Apache-2.0 e os avisos de atribuição exigidos. A aprovação dos dados não aprova o checkpoint resultante: benchmark independente e revisão específica do modelo continuam obrigatórios.

**Até lá, nenhum checkpoint treinado com este pacote pode ser publicado ou ativado.**
