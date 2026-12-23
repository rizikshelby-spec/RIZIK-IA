# ReDial PT-BR — candidato humano em quarentena

## Origem

ReDial é um conjunto de diálogos humano-humano originalmente coletados em inglês para recomendação de filmes. O projeto original registra consentimento dos participantes, revisão ética e uma divisão de teste por trabalhadores diferentes da divisão de treino.

A versão PT-BR de terceiros informa que as mensagens foram traduzidas por API MariTalk. Portanto, ela é **diálogo de origem humana com tradução automática**, não conversa originalmente escrita ou revisada por falantes de português brasileiro.

## Direitos

O projeto upstream declara CC BY 4.0. O cartão do repositório derivado declara MIT. Essas declarações foram registradas separadamente no catálogo; não presumimos que a licença do pacote resolva os direitos da tradução, os termos do provedor ou a autorização para treinamento comercial. O material permanece sem permissão de treino, uso comercial ou aprovação legal.

## Implementação de quarentena

O importador:

- baixa somente os arquivos Parquet e o commit imutável definidos no catálogo;
- confere SHA-256 dos dois splits antes da leitura;
- preserva cada diálogo original em inglês ao lado da tradução PT-BR e agrupa mensagens adjacentes do mesmo participante num turno, sem perder a ordem;
- usa os IDs dos trabalhadores apenas em memória para conferir a separação treino/teste;
- falha caso qualquer participante apareça nos dois splits;
- não exporta IDs de trabalhadores;
- rejeita mensagens com participantes desconhecidos, turnos incompletos, desalinhamento de falantes ou indicadores óbvios de contato/PII; não exige que um participante específico seja o primeiro ou o último a falar;
- salva texto somente em artefato de auditoria, nunca no repositório;
- marca todos os registros e o manifesto com permissões false;
- não cria exemplos de SFT, RAG, embeddings, nem chama treinador.


## Resultado da auditoria técnica real (run 51279153802)

O importador baixou os dois arquivos do snapshot fixado e confirmou os SHA-256 registrados. Resultado agregado:

- 9.005 linhas-fonte no treino e 1.342 no teste;
- 8.960 diálogos preservados para quarentena no treino e 1.340 no teste;
- 910 participantes distintos no treino e 156 no teste;
- zero participantes compartilhados entre os dois splits oficiais;
- 24 registros de treino com turnos/metadados incompletos, um com somente um participante elegível e 20 com possível telefone foram excluídos; no teste, dois com possível telefone foram excluídos;
- nenhum ID bruto de trabalhador foi exportado; as famílias de participantes do artefato usam HMAC com sal aleatório por execução, sem salvar o sal.

**Limite estrutural descoberto:** o treino tem 17 componentes conectados de participantes, mas o maior contém 8.941 dos 8.960 diálogos (99,788%). O teste tem três componentes, com 1.338 dos 1.340 diálogos no maior (99,851%). Logo, apesar de o split oficial treino/teste ser disjunto, não é possível extrair uma validação interna de autoria independente a partir de cada split sem dividir grupos de participantes. O conjunto também é de domínio estreito (recomendação de filmes).

O artifact de auditoria foi preservado pelo workflow como `bach-redial-ptbr-quarantine` (ID 17639568914). Isso não libera uso: `human_translation_review_completed=false`, `derivative_rights_verified=false`, `training_permission=false`, `sft_ready=false` e `training_started=false`.

## Limite de uso

O domínio é recomendação de filmes. Mesmo após revisão, esse material só poderá ser considerado para habilidades conversacionais de recomendação e continuidade, com split de trabalhadores intacto. Não é substituto de diálogos gerais PT-BR, nem deve entrar no holdout independente dos 31 casos.

Antes de qualquer treino: verificar direitos upstream/derivados/provedor, fazer revisão linguística humana independente em amostra estratificada e nos casos sinalizados, inspecionar privacidade e segurança, obter autorização de uso pretendido e atualizar o manifesto somente após revisão real. Nenhuma dessas aprovações é inferida pelo importador.
