# Auditoria geral da BACH AI — 24/12/2026

## Resultado executivo

A auditoria encontrou e corrigiu falhas em uma branch de trabalho; a PR #251 foi incorporada à `main` pelo merge commit `0826a62622ca7937bca5f8510711805529629c56`. Os gates principais de código e dados passaram nas execuções verificadas. **A BACH ainda não está aprovada como IA conversacional neural de produção.** Os módulos determinísticos passam; o Transformer próprio continua reprovado na avaliação neural direta. Não foi iniciado novo treinamento nesta auditoria, não foram substituídos pesos e nenhum modelo foi publicado.

## Correções aplicadas e incorporadas

1. Removida uma linha `with tempfile.TemporaryDirectory()` deslocada que causava `IndentationError` e impedia a suíte de coortes de iniciar.
2. Corrigido o fixture do teste lexical: a conversa estava declarada como `train`, mas reservada no registro como `validation`. O bloqueio da auditoria estava correto; o teste foi alinhado ao registro.
3. Ajustada a faixa de tamanho da assinatura estrutural para que diferenças pequenas no número de palavras não escondam conversas com estrutura aproximada equivalente. A fila continua sendo apenas uma indicação para revisão humana, nunca uma decisão automática de duplicidade semântica.
4. Fortalecidos os testes de proveniência para comparar o SHA-256 real do ONNX com manifesto, status e revisão, além de validar a cadeia de execução/artefato e o manifesto de preparação que originou o checkpoint.
5. Preservados os metadados de preparação OASST sem conversas nem dados pessoais, vinculados pelo hash exato do manifesto de origem.
6. Corrigida a documentação para distinguir o core experimental carregado, o candidato Gutenberg separado e os artefatos SFT; a contagem BPE exata foi vinculada ao artefato e à execução corretos.

## Estado dos dados

- `corpus_conversas/conversas.jsonl`: 232 exemplos legados. A fonte está identificada como `AI-Generated-Original`, com permissão de treinamento falsa. Correto manter bloqueado; não reutilizar em pré-treino, SFT, embeddings, RAG ou avaliação independente.
- Coleta humana v2: 30 coortes reservadas (24 treino, 3 validação, 3 teste), sem autores atribuídos e sem conversas coletadas. O plano exige consentimento explícito, cessão de direitos separada, privacidade e quatro revisões independentes por diálogo. Planejamento não é coleta nem autorização de treinamento.
- Oito obras Gutenberg adicionais: permanecem candidatas em revisão. Seus hashes de documento e aprovações estão pendentes; permissão de treinamento/comercial/distribuição continua falsa.
- OASST: existe preparação técnica com 780 conversas de origem (624 na partição de treino de origem, 73 validação externa e 83 teste externo), mas o pacote não passa automaticamente pelos requisitos atuais de revisão independente, autoria e escopo comercial. Preparação técnica ou licença de repositório não substituem autorização suficiente.
- Legislação oficial: o manifesto contém 10 atos, separa treino/validação/teste e mantém a Lei 11.340/2006 explicitamente excluída. Os testes do importador e das exclusões passaram.
- Classificador de intenção: 426 exemplos (282 treino, 72 validação, 72 teste), sem duplicatas normalizadas e sem interseção entre splits. A acurácia registrada é 83,33% em validação e teste. Isso mede a MLP de roteamento de intenções, **não** a qualidade do Transformer conversacional.

## Proveniência dos modelos — não misturar artefatos

- **Core experimental presente no repositório/runtime:** execução 50815117936, artefato 17445900135, pacote SHA-256 `7838ac9b4f3627884c9f712a9508228297f13f68f3dbc974dd4b4f711f9f606e`. O status aponta para `./artifacts/bach-core/`; ONNX SHA-256 `e8c0e740e83fa2187d7ddbb1d095f405a7de804117d38d6a28c1fd03ee79a581`. Uso somente experimental.
- **Candidato Gutenberg v2 separado:** execução 50875349309, artefato 17471332421, pacote SHA-256 `9e7ddfcf945445c7ddafd8cfca639ac601c5d80408e43b8eab006bbb4753f5e5`. Contém 12 obras (10/1/1) e não substituiu o diretório do core carregado pelo runtime.
- **Experimento SFT pareado:** execução 50885333622, artefato 17474672248, pacote SHA-256 `f2fb97425cd5a48c4684da71e892631ffc833833e40a95e83126d605acc5701a`. Os candidatos não foram publicados e falharam 0/31 no benchmark congelado.
- A contagem BPE exata de 1.080.113 tokens de treino (0,48757051 por parâmetro) pertence ao candidato Gutenberg da execução 50875349309, medida sem treino na execução 50889912567. Não atribuir essa contagem ao core OASST atualmente carregado.
- O estado de publicação segue `artifacts/bach-chat/status.json: published=false` e `avaliacao/aprovacao.json: approved=false`.

## Validações verificadas

- PR #251 incorporada em `0826a62622ca7937bca5f8510711805529629c56`.
- Validação geral completa na branch imediatamente antes do merge: execução 51625296786, sucesso.
- Núcleo generativo na mesma revisão: execução 51625296776, sucesso.
- Teste real do site na mesma revisão: execução 51625296719, sucesso no preview; o smoke de navegador ficou ignorado pelo desenho do workflow.
- Testes de fine-tuning: execução 51625296829, sucesso.
- Preflight estrito: execução 51625296739, sucesso.
- A nova regressão `test_current_v2_checkpoint_hash_and_source_lineage_are_reproducible` passou na execução 51625296786. Ela valida o hash do ONNX no arquivo e nos três registros de proveniência, o ID do run/artefato e o hash do manifesto de preparação OASST.
- Na `main`, o núcleo generativo do merge commit passou na execução 51625341700.
- A validação geral do HEAD posterior da `main` (`8ed294479ca9ff40ba4d1ae3d332c6a0600de5bf`) estava pendente na execução 51625645795 no momento deste registro; não declarar essa execução concluída.

## Falha que permanece — qualidade neural

A avaliação direta do Transformer na execução 51623962046 registrou:
- runtime determinístico: 23/23;
- checkpoint-base: 0/23 tarefas neurais;
- candidato SFT: 0/23 tarefas neurais e 0/23 tarefas de conteúdo;
- EOS do candidato: 2/23 (8,70%), abaixo do mínimo de 50%;
- pesos do candidato mudaram em 53/53 tensores e 2.608.511 valores, mas a mudança não produziu generalização mensurável;
- benchmark congelado de 31 casos permaneceu fora do treinamento e da avaliação dessa suíte.

Portanto, CI verde significa que código, testes e bloqueios passaram; não significa que o Transformer aprendeu a conversar. Não relaxar os gates nem promover o checkpoint.

## Pendências reais

1. Conseguir revisões independentes, item a item, de conteúdo, direitos no Brasil, uso comercial/distribuição e privacidade, vinculadas ao SHA-256 exato.
2. Ampliar obras longas autorizadas com autoria realmente diversa e recalcular tokens com o tokenizer final, sem misturar splits nem inflar contagens.
3. Coletar diálogos originais PT-BR com consentimento e concessão de direitos explícitos; manter autores e famílias disjuntos entre treino, validação e teste.
4. Corrigir a causa da baixa capacidade neural e só realizar novo pré-treino/SFT após preflight real aprovado.
5. Exigir atualização de pesos demonstrada, holdout independente, revisão humana e avaliação neural mínima de 20/23 com EOS >= 50%; só depois comparar os 31 casos congelados.

## Limites e rastreabilidade

Esta auditoria não baixa nem libera fontes, não concede direitos, não treina, não altera checkpoints, não promove pesos e não publica modelos. As correções de código, testes e documentação foram incorporadas na `main`; o checkpoint conversacional continua bloqueado.
