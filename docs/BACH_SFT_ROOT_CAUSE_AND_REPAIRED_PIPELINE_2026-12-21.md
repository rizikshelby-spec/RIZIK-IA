# BACHGPT — causa do SFT e fluxo corrigido (2026-12-21)

## Diagnóstico registrado

Os candidatos antigos foram preservados e não devem ser promovidos.

- O checkpoint que alimentou o SFT pareado recente veio de um pré-treino de apenas seis documentos, 164 conversas na partição de treino e cerca de 281 mil caracteres de texto. A avaliação conversacional não passou.
- A importação OASST posterior recuperou 411 caminhos de conversa, mas ela ocorreu depois da criação daquela base. Portanto, o SFT mais recente recebeu dados melhores que a base que estava tentando ajustar.
- O experimento SFT pareado usou contexto 512 sobre uma base treinada com contexto 220. O carregador interpolou os embeddings posicionais para estender a tabela; isso mudou o regime posicional aprendido e introduziu uma variável desnecessária.
- A comparação com EOS ponderado alterou a taxa de encerramento, mas não resolveu a qualidade linguística. Os dois candidatos reprovaram o benchmark e permaneceram não publicados.
- A exportação ONNX/PyTorch passou pela equivalência numérica. Isso valida a exportação do cálculo, não a qualidade das respostas.

## Fluxo proposto

1. **Pré-treino de linguagem isolado:** usar somente as dez obras Gutenberg autorizadas para treino. As obras 55797 (validação) e 67935 (teste) ficam inteiras fora do treino e do vocabulário BPE.
2. **Manifesto de splits explícitos:** motor_generativo.py respeita split de cada obra no fontes.json. Não recalcula a divisão pela ordem de arquivos.
3. **SFT separado:** usar as conversas OASST revisadas somente depois do pré-treino. O workflow compara controle e EOS ponderado usando a mesma partição OASST, sem misturar fontes do pré-treino e do SFT.
4. **Contexto invariável:** a base usa 220 tokens; o SFT também usa 220. O workflow exige base_context == context == 220 e context_extension_method == none.
5. **Avaliação e preservação:** gerar benchmark, previews, checkpoint, hashes e exportação ONNX. O workflow experimental apenas guarda artefatos; não altera artifacts/bach-chat/status.json nem publica o candidato.

## Direitos e proveniência

O lote de 12 obras usa o manifesto e o rights_registry.tsv do lote aprovado em 15/12/2026, copiados para data/gutenberg_approved/. O preparador:
- fixa o commit de origem do HARUNEXA;
- exige os 12 IDs e o mesmo registro de direitos para cada obra;
- exige autorização de treinamento, uso comercial e distribuição de checkpoint;
- confere SHA-256 e contagem de caracteres dos arquivos limpos;
- exige dez obras de treino, uma de validação e uma de teste;
- grava origem, atribuição, hash e split no fontes.json.

A marca Public-Domain-Reviewed-Brazil identifica esse tipo de registro item a item. O manifesto declara expressamente que a revisão foi confirmada pelo responsável do projeto; não a apresenta como parecer jurídico externo ou como revisão independente por três revisores. As obras são literatura histórica em português: melhoram o volume de texto autorizado para pré-treino, mas não representam português contemporâneo nem ensinam, por si só, conversação, programação ou raciocínio moderno.

## Regras de promoção

- Não reutilizar os SFTs anteriores como cérebro principal.
- Não usar o conjunto sintético HARUNEXA v3/v4 no SFT da BACH.
- Não aumentar contexto durante SFT sem um experimento arquitetural próprio.
- Não promover apenas porque a loss caiu ou o ONNX exportou.
- O candidato só pode ser publicado depois de passar o benchmark, a avaliação externa não vista no treino, a revisão linguística humana e a verificação de proveniência.
