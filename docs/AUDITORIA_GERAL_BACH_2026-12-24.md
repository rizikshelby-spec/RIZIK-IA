# Auditoria geral da BACH AI — 24/12/2026

## Resultado executivo

A auditoria encontrou e corrigiu falhas em uma branch de trabalho e confirmou que os gates principais de CI e de dados estão atuando. **A BACH ainda não está aprovada como IA conversacional neural de produção.** O runtime determinístico e os módulos passam nos testes; o Transformer próprio continua reprovado na avaliação neural direta. Não foi iniciado novo treinamento, não foram substituídos pesos e nenhum modelo foi publicado nesta auditoria.

## Correções aplicadas na branch de trabalho

Branch: `bach/rights-preflight-before-tokenizer-20261224`.

1. Removida uma linha `with tempfile.TemporaryDirectory()` deslocada que causava `IndentationError` e impedia o conjunto de testes de coortes de iniciar.
2. Corrigido o fixture do teste lexical: a conversa de validação estava sendo declarada como `train`, enquanto o registro a reservava em `validation`. A auditoria estava bloqueando corretamente a inconsistência; o teste foi alinhado ao registro.
3. Ajustada a faixa de tamanho da assinatura estrutural para que diferenças pequenas no número de palavras não escondam conversas com a mesma estrutura aproximada. A fila continua sendo apenas uma indicação para revisão humana, nunca uma decisão automática de duplicidade semântica.
4. Fortalecidos os testes de proveniência para confrontar o SHA-256 real do ONNX com o manifesto, o status e a revisão; também validam a cadeia de execução/artefato e o manifesto de preparação que originou o checkpoint.
5. Preservados os metadados de preparação OASST sem conversas nem dados pessoais, vinculados pelo hash exato do manifesto de origem.
6. Corrigida a documentação para distinguir o core experimental carregado, o candidato Gutenberg separado e os artefatos SFT; a contagem BPE exata foi vinculada ao artefato e à execução corretos.

## Estado dos dados

- `corpus_conversas/conversas.jsonl`: 232 exemplos legados. A fonte está identificada como `AI-Generated-Original`, com permissão de treinamento falsa. Correto manter bloqueado; não reutilizar em pré-treino, SFT, embeddings, RAG ou avaliação independente.
- Coleta humana v2: 30 coortes reservadas (24 treino, 3 validação, 3 teste), sem autores atribuídos e sem conversas coletadas. O plano exige consentimento explícito, cessão de direitos separada, privacidade e quatro revisões independentes por diálogo. O planejamento não é dado coletado nem autorização de treinamento.
- Oito obras Gutenberg adicionais: permanecem candidatas em revisão. Seus hashes de documento e aprovações estão pendentes; permissão de treinamento/comercial/distribuição continua falsa.
- OASST: existe preparação técnica com 780 conversas de origem (624 treino da partição de origem, 73 validação externa e 83 teste externo), mas o pacote não passa automaticamente pelos requisitos atuais de revisão independente, autoria e escopo comercial. Não tratar preparação técnica ou licença de repositório como autorização suficiente.
- Legislação oficial: o manifesto contém 10 atos, separa treino/validação/teste e mantém a Lei 11.340/2006 explicitamente excluída. Os testes do importador e das exclusões passaram.
- Classificador de intenção: 426 exemplos (282 treino, 72 validação, 72 teste), sem duplicatas normalizadas e sem interseção entre splits. A acurácia registrada é 83,33% em validação e teste. Isso mede a MLP de roteamento de intenções, **não** a qualidade do Transformer conversacional.

## Proveniência dos modelos — não misturar artefatos

- **Core experimental presente no repositório/runtime:** execução 50815117936, artefato 17445900135, pacote SHA-256 `7838ac9b4f3627884c9f712a9508228297f13f68f3dbc974dd4b4f711f9f606e`. O status aponta para `./artifacts/bach-core/`; ONNX SHA-256 `e8c0e740e83fa2187d7ddbb1d095f405a7de804117d38d6a28c1fd03ee79a581`. Uso somente experimental.
- **Candidato Gutenberg v2 separado:** execução 50875349309, artefato 17471332421, pacote SHA-256 `9e7ddfcf945445c7ddafd8cfca639ac601c5d80408e43b8eab006bbb4753f5e5`. Contém 12 obras (10/1/1) e não substituiu o diretório do core carregado pelo runtime.
- **Experimento SFT pareado:** execução 50885333622, artefato 17474672248, pacote SHA-256 `f2fb97425cd5a48c4684da71e892631ffc833833e40a95e83126d605acc5701a`. Os candidatos não foram publicados e falharam 0/31 no benchmark congelado.
- A contagem BPE exata de 1.080.113 tokens de treino (0,48757051 por parâmetro) pertence ao candidato Gutenberg da execução 50875349309, medida sem treino na execução 50889912567. Não atribuir essa contagem ao core OASST atualmente carregado.
- O estado de publicação segue `artifacts/bach-chat/status.json: published=false` e `avaliacao/aprovacao.json: approved=false`.

## Validações verificadas

- CI geral da aplicação na execução 51623962046: sucesso; sintaxe, módulos, roteamento, solucionador, português, RAG, memória, proteção de instruções, integridade de corpus e gates.
- CI do núcleo generativo na execução 51623962045: sucesso.
- Na branch de trabalho, a execução 51624226373 do núcleo generativo terminou com todos os passos verdes, incluindo as suítes de consentimento/coortes, importadores, corpus, RAG, memória, tokenizer/ONNX, treinamento, evidência neural e métricas multimodais.
- A execução 51624226288 de testes de fine-tuning e a execução 51624226195 de preflight estrito também passaram.
- A validação geral da branch foi rerodada separadamente; sua conclusão precisa ser conferida no Actions antes de declarar o conjunto inteiro da branch concluído.

## Falha que permanece — qualidade neural

A avaliação direta do Transformer na execução 51623962046 registrou:
- runtime determinístico: 23/23;
- checkpoint-base: 0/23 tarefas neurais;
- candidato SFT: 0/23 tarefas neurais e 0/23 tarefas de conteúdo;
- EOS do candidato: 2/23 (8,70%), abaixo do mínimo de 50%;
- pesos do candidato mudaram em 53/53 tensores e 2.608.511 valores, mas a mudança não produziu generalização mensurável;
- benchmark congelado de 31 casos permaneceu fora do treinamento e da avaliação dessa suíte.

Portanto, o CI verde significa que o código, os testes e os bloqueios passaram; não significa que o Transformer aprendeu a conversar. Não relaxar os gates nem promover o checkpoint.

## Pendências reais

1. Conseguir revisão independente, item a item, de conteúdo, direitos no Brasil, uso comercial/distribuição e privacidade, vinculada ao SHA-256 exato.
2. Ampliar obras longas autorizadas com autoria realmente diversa e recalcular os tokens com o tokenizer final, sem misturar splits nem inflar contagens.
3. Coletar diálogos originais PT-BR com consentimento e concessão de direitos explícitos; manter autores e famílias disjuntos entre treino, validação e teste.
4. Corrigir a causa da baixa capacidade neural e só realizar novo pré-treino/SFT após preflight real aprovado.
5. Exigir atualização de pesos demonstrada, holdout independente, revisão humana e avaliação neural mínima de 20/23 com EOS >= 50%; só depois comparar os 31 casos congelados.

## Limites e rastreabilidade

Esta auditoria não baixa nem libera fontes, não concede direitos, não treina, não altera checkpoints, não promove pesos e não publica modelos. As correções de código/documentação estão na branch indicada e ainda precisam passar pelo ciclo de revisão/merge do repositório.
