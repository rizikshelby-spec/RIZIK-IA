# BACH — alinhamento de tokenização entre SFT, validação e inferência (2026-12-23)

## Objetivo

Corrigir uma divergência reproduzível no caminho do cérebro próprio da BACH antes de iniciar outro SFT. Esta alteração não troca a arquitetura, não modifica pesos e não aprova nenhum checkpoint.

## Causa técnica confirmada

O `encode_conversation()` em `treinar_conversas.py` tokeniza separadamente os segmentos:

1. `Usuário:\\n`;
2. texto do usuário seguido de newline;
3. `BACH:\\n` e, no caso do alvo, texto da BACH seguido de newline.

Porém, o benchmark anterior em `avaliar_bach.py` codificava a string completa de uma vez. O runtime também codificava o prompt completo em uma única chamada. Byte-Level BPE pode mesclar bytes que ficam em lados diferentes dessas fronteiras; portanto, os IDs recebidos em inferência não eram necessariamente os mesmos vistos durante o SFT.

A divergência foi reproduzida com o tokenizer BPE v2 real do artefato `artifacts/bach-core/tokenizer.json` em quatro prompts de teste: a sequência segmentada e a sequência integral produziram IDs diferentes nos quatro casos. Isso comprova um defeito de alinhamento, mas **não prova que seja a única causa** do resultado 0/31.

## Correção implementada nesta branch

- As prévias de validação do SFT agora tokenizam marcador e conteúdo separadamente, igual a `encode_conversation()`.
- O benchmark BACH-HUMAN-PT-v1 agora usa a mesma codificação segmentada para os prompts de uma mensagem.
- O runtime passou a aceitar `promptSegments`, validar que a concatenação corresponde exatamente ao prompt e tokenizar cada segmento de forma independente.
- O caminho experimental do Transformer próprio envia os três segmentos explícitos, em vez de depender da tokenização integral.
- Foram adicionados testes de regressão com um merge BPE propositalmente atravessando a fronteira entre marcador e conteúdo. Eles detectam o bug mesmo sem carregar pesos ONNX.

## O que esta correção não faz

- Não altera nem sobrescreve checkpoint, tokenizer, ONNX ou manifesto.
- Não usa Qwen3, Gemini, API de inferência ou qualquer modelo externo.
- Não copia perguntas, respostas ou rubricas dos 31 casos para treinamento.
- Não declara que a BACH aprendeu nem que o benchmark foi aprovado.
- Não inicia pré-treino ou SFT automaticamente.

## Plano para ensinar as habilidades sem contaminar a avaliação

Os 31 casos continuam congelados como avaliação independente. A distribuição de habilidades no arquivo atual é:

| Grupo de habilidade | Casos |
|---|---:|
| Português, compreensão, instruções e formato | 8 |
| Matemática e ciências | 9 |
| Lógica, planejamento e resolução em etapas | 4 |
| Programação | 2 |
| Conhecimento, pesquisa, evidências e honestidade | 5 |
| Memória e segurança | 3 |
| **Total** | **31** |

A preparação de aprendizagem deve ser feita com exemplos novos, originados de fontes humanas ou educacionais com autorização verificável, sem reutilizar formulações, gabaritos ou variações triviais dos casos reservados. Cada exemplo deve ter proveniência, licença/permissão, autoria, habilidade, dificuldade e revisão humana. O arquivo antigo `corpus_conversas/conversas.jsonl` continua bloqueado porque foi gerado por IA; ele não deve ser desbloqueado para preencher volume.

O pacote OASST PT-BR documentado no projeto foi filtrado como conteúdo humano e teve permissão registrada para as revisões imutáveis identificadas no manifesto. Ainda assim, a amostra elegível registrada no relatório era pequena: 411 caminhos/1.038 mensagens; a divisão interna reportou 263 conversas de treino e 141.237 tokens de resposta supervisionados. Antes de um novo SFT, deve-se conferir o manifesto e os hashes exatos do artefato de dados consumido.

## Próxima sequência obrigatória

1. Passar CI desta correção e revisar o diff.
2. Reconciliar os hashes e as diferenças entre os relatórios de pré-treino/SFT e os manifestos efetivamente usados; fixar um único checkpoint-base e tokenizer pelo SHA-256.
3. Ampliar o conjunto de pré-treino com documentos PT-BR autorizados, variados e revisados; não promover materiais em quarentena.
4. Ampliar o SFT com conversas humanas autorizadas que cubram múltiplas habilidades e turnos. Separar famílias por origem, autoria, tarefa e estrutura antes de dividir treino/validação/teste.
5. Fazer um piloto pequeno e controlado, preservar o checkpoint, verificar train/validation/test loss e ler as gerações de validação. Rejeitar o candidato se a validação piorar ou as respostas continuarem incoerentes.
6. Só então executar os 31 casos reservados, sem mostrar seus gabaritos ao modelo, e comparar com a linha de base 0/31.
7. Exigir revisão humana do candidato exato antes de qualquer publicação.

A perda menor no treino, a taxa de EOS maior ou a exportação ONNX correta, isoladamente, não significam que a BACH aprendeu a responder. A aprovação exige respostas corretas, úteis, coerentes e generalizáveis no conjunto independente.
