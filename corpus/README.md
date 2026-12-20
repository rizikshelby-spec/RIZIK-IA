# Corpus de pré-treinamento do BACH

Adicione arquivos .txt somente quando houver autorização explícita e documentada para uso em treinamento.

1. Revise a licença de cada documento individualmente.
2. Registre cada origem em `fontes.json`: autor, título, URL, licença, data de acesso, permissão de treinamento e uso comercial, além da nota da revisão.
3. Associe cada arquivo em `documents` a um `source_id`.
4. Não presuma que todos os documentos de um mesmo site ou corpus compartilham uma licença.
5. A validação técnica não substitui análise jurídica.

Valide antes do treino:

```bash
python validar_corpus.py --kind text --data corpus --manifest corpus/fontes.json
```

Cada .txt precisa ter ao menos 500 caracteres; são necessários três documentos no mínimo, todos declarados. Use `fontes.example.json` como modelo.

Não inclua conversas privadas, dados pessoais, credenciais, chaves, conteúdo pago, livros recentes sem autorização ou respostas geradas por outro modelo. Separe documentos inteiros para treino, validação e teste. Não publique o corpus bruto sem verificar direitos.

No Brasil, a regra geral de direitos patrimoniais é vida do autor mais 70 anos, contados a partir de 1º de janeiro do ano seguinte ao falecimento, com regras específicas para coautoria, obras anônimas, fotografia e audiovisual. Verifique obra por obra e registre a justificativa. O mínimo técnico de três documentos não é volume suficiente para uma IA competente.


## Primeiro conjunto de fontes públicas

O workflow manual `Preparar corpus público da BACH para revisão` baixa obras candidatas em português de um espelho oficial do Project Gutenberg, limpa somente o cabeçalho/rodapé padrão do eBook e gera um pacote de revisão isolado em `corpus_candidatos/`, sem substituir o corpus ativo. Nenhuma fonte é autoaprovada: o manifesto usa `Public-Domain-Candidate`, `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false` até revisão humana documentada. O workflow não valida para treinamento, não treina embeddings, não constrói índice e não inicia treinamento neural. Gera:
- arquivos `.txt` das obras candidatas listadas no preparador (atualmente 15 itens);
- `fontes.json` com autoria, fonte, data, identificador, hash SHA-256 e permissões explicitamente bloqueadas para treinamento;
- `download-report.json` e `relatorio_auditoria.json`.

Obras selecionadas:
- `Dom Casmurro` — Machado de Assis (falecido em 1908), literatura, eBook 55752;
- `Quincas Borba` — Machado de Assis (falecido em 1908), literatura, eBook 55682;
- `O Cortiço` — Aluísio Azevedo (falecido em 1913), literatura, eBook 69187;
- `Iracema` — José de Alencar (falecido em 1877), literatura, eBook 67740;
- `Memórias sobre a influência dos descobrimentos portugueses no conhecimento das plantas` — Francisco Manuel de Melo Ficalho (falecido em 1903), botânica/história da ciência, eBook 28055;
- `Tratado das Cores` — Diogo de Carvalho e Sampaio (falecido em 1807), física/óptica, eBook 31190;
- `Eucalyptos e Acacias` — Jaime de Magalhães Lima (falecido em 1936), agricultura/silvicultura, eBook 27715.

O Project Gutenberg identifica os arquivos como domínio público nos Estados Unidos e alerta que usuários em outros países devem verificar a legislação local. A triagem brasileira considera a regra geral do art. 41 da Lei 9.610/1998 (70 anos a partir de 1º de janeiro do ano seguinte ao falecimento). Esta triagem não é parecer jurídico; confira a edição, eventuais elementos editoriais e o uso pretendido antes de exploração comercial.

Para preparar para revisão: GitHub → Actions → `Preparar corpus público da BACH para revisão` → Run workflow. O download automatizado usa o espelho oficial `gutenberg.pglaf.org`; os arquivos ficam em `corpus_candidatos/` e nunca são tratados como fontes aprovadas. O resultado fica como artefato temporário para revisão humana. **O pacote não está autorizado para treinamento e não é publicado no site.** Mesmo que o prazo autoral aparente tenha expirado, é necessário conferir a edição, coautoria, tradução, notas, ilustrações e direitos de terceiros. O conjunto continua sendo apenas um ponto de partida e não é volume suficiente para criar uma IA geral.


## Diversificação temática

A segunda versão do preparador inclui três obras técnicas históricas em português sobre botânica, física das cores e silvicultura. Elas ampliam a variedade temática, mas usam ortografia e terminologia antigas e não substituem fontes científicas modernas. O Project Gutenberg informa domínio público nos EUA; a triagem de prazo no Brasil considera as datas de falecimento e a regra geral do art. 41, mas não é parecer jurídico. A edição digital, créditos e eventuais elementos editoriais devem ser conferidos antes de qualquer uso comercial.


## Próxima expansão: catálogo de fontes candidatas

O arquivo `fontes-candidatas.json` registra repositórios oficiais para futura coleta temática. **Ele não autoriza download nem treinamento automaticamente.** Cada item precisa passar por revisão individual antes de entrar em `fontes.json`.

Fontes em avaliação:
- **SciELO:** selecionar artigos individuais com CC BY 4.0 explícita. O padrão CC BY adotado por periódicos indexados após 2015 não elimina a checagem da licença do artigo nem de material de terceiros.
- **eduCAPES:** aceitar apenas itens com licença que permita uso comercial e treinamento. Excluir CC BY-NC e CC BY-NC-SA, mesmo quando o acesso ao material é gratuito.
- **Dados.gov.br:** selecionar conjuntos com licença aberta indicada na ficha do conjunto, documentação e formato legível por máquina. A condição de dado público, por si só, não basta.

Critérios obrigatórios: licença por item, autorização de treinamento, uso comercial compatível, proveniência, hash, revisão documentada e exclusão de dados pessoais/sensíveis. Fontes sem licença clara ficam bloqueadas.

O catálogo é uma lista de candidatas, não uma declaração jurídica de que todos os itens desses portais podem ser usados. Consulte as condições oficiais:
- SciELO: https://www.scielo.org/pt-br/sobre-o-scielo/declaracao-de-acesso-aberto/
- eduCAPES: https://educapes.capes.gov.br/redirect?action=faq
- Dados abertos do Governo Federal: https://www.gov.br/acessoainformacao/pt-br/lai-para-sic/transparencia-ativa/copy_of_guia-de-transparencia-ativa/textos-complementares/formato-aberto


## Expansão do pré-treinamento: Corpus Carolina (candidato em quarentena)

O Corpus Carolina, da USP/C4AI, na versão atual 2.0.1 (Bea), declara 2.108.999 documentos e cerca de 15 GB em português brasileiro contemporâneo. Ele usa metadados TEI de autoria, origem, tipologia e licença. No cartão atual do Hugging Face, o cabeçalho do corpus é CC BY 4.0, mas os textos originais continuam com licenças heterogêneas. Cada texto precisa ser filtrado pela licença de origem em biblFull; a licença do cabeçalho não substitui a licença do conteúdo.

O workflow **Importar Corpus Carolina PT-BR por licença de documento** agora seleciona cada uma das sete taxonomias oficiais: dat (datasets e outros corpora), jud (Judiciário), leg (Legislativo), pub (obras de domínio público), soc (redes sociais), uni (universidades) e wik (wikis). Cada taxonomia tem seu próprio checksum.sha256. A rotina resolve o commit da versão 2.0.1, verifica o hash de cada XML descompactado e lê os documentos TEI em streaming. Nas taxonomias gerais, só inclui textos cuja licença de origem em biblFull seja reconhecida como CC0, CC BY 3.0/4.0 ou CC BY-SA 3.0/4.0. Na taxonomia pub, quando o documento não traz nó licence, o próprio agrupamento public_domain_works permite apenas classificá-lo como Public-Domain-Candidate — nunca como domínio público verificado. O lote inicial de pub teve 26 entradas: 15 candidatas após filtros de texto, 7 rejeitadas por possíveis dados pessoais e 4 por tamanho excessivo. Rejeita NC, ND, licença ausente nas demais taxonomias, ambígua ou desconhecida, metadados de conteúdo sintético, padrões evidentes de e-mail/CPF, textos curtos, duplicados e registros de baixa qualidade.

Os resultados ficam separados em corpus_candidatos/carolina_pub/, corpus_candidatos/carolina_wik/ e nas pastas correspondentes às demais taxonomias, como artefato bach-carolina-review-candidates por 14 dias. Cada documento mantém seu ID, autor, título, URL original, licença do conteúdo, shard de origem e SHA-256. O manifesto mantém training_permission=false, commercial_use_allowed=false e legal_reviewed=false: são candidatos de revisão, não uma autorização legal. A equipe precisa conferir a atribuição, obrigações ShareAlike, direitos sobre elementos de terceiros e adequação ao treinamento antes de promover qualquer item para corpus/.

Para iniciar a coleta, use GitHub → Actions → Importar Corpus Carolina PT-BR por licença de documento e selecione a taxonomia. A execução automática de PR testa pub e wik. Para coletar uma taxonomia individual, selecione dat, jud, leg, pub, soc, uni ou wik. O padrão limita a 50.000 documentos; informe 0 em max_documents e 0 em max_files para processar todos os arquivos daquela taxonomia. A coleta não altera o corpus ativo e não inicia pré-treinamento.


## Expansão do pré-treinamento: fontes Dataseek PT-BR (candidatas em quarentena)

Foram adicionadas duas fontes declaradas CC0 1.0:

- **PT-BR Public-Domain Books:** 28.245 registros, 355,9 milhões de caracteres e cerca de 79 milhões de tokens estimados. O cartão descreve livros do acervo Domínio Público/MEC, com tipos não portugueses e tipos protegidos filtrados antes da publicação.
- **Diário Oficial da União 2025–2026:** 20.124 artigos, 75,6 milhões de caracteres e cerca de 16,8 milhões de tokens estimados. O cartão identifica o portal INLABS/Imprensa Nacional como origem e limita a coleta às seções DO1 e DO1E.

O workflow **Importar fontes CC0 de pré-treinamento PT-BR (Dataseek)** resolve o commit de cada dataset, usa o loader streaming do Hugging Face, preserva IDs/nomes de arquivo/metadados/URL de PDF, normaliza Unicode, deduplica pelo SHA-256 do texto e aplica filtros de tamanho, português e padrões óbvios de e-mail, CPF, CNPJ e telefone.

**Limitação crítica:** os cartões de ambos os conjuntos informam que o conteúdo não passou por remoção completa de dados pessoais/NER. Os filtros de padrões não garantem anonimização e não removem nomes de pessoas. Por isso, os candidatos ficam em corpus_candidatos/dataseek_ptbr/, com training_permission=false, commercial_use_allowed=false e legal_reviewed=false, e não entram no corpus ativo nem no treinamento. Uma pessoa responsável ainda precisa revisar os direitos subjacentes, atribuição, amostras e privacidade antes de liberar qualquer item.

O workflow também constrói uma segunda representação em `corpus_candidatos/dataseek_ptbr/pretraining_text/`: agrupa todos os trechos do mesmo filename PDF em um único documento e todos os trechos da mesma `id_materia` do DOU em outro documento. Esse agrupamento evita separar páginas do mesmo livro ou partes da mesma matéria entre treino/validação/teste. O manifesto dessa representação lista o SHA-256 de cada arquivo .txt e preserva as famílias de origem; as permissões continuam falsas. A representação agrupada pode ser validada tecnicamente com `validar_corpus.py`, que deve bloquear seu uso no treino até aprovação documentada.

Essas são fontes de texto monolíngue para pré-treinamento/continuação de pré-treinamento. Não são diálogos nem exemplos de instrução-resposta; não resolvem sozinhas a etapa de SFT conversacional.

Para testar no GitHub Actions, use **Importar fontes CC0 de pré-treinamento PT-BR (Dataseek)**. A execução de PR processa 100 linhas por fonte. Depois que o workflow for integrado à main, a coleta automática processa todas as linhas dos dois conjuntos (max_rows_per_dataset=0); a execução manual também aceita 0 para importar tudo ou um limite menor para amostras. O artefato bach-dataseek-ptbr-candidate fica disponível por 14 dias.


## Avaliação independente da recuperação

`avaliacao-rag.json` guarda consultas e a fonte esperada. Acrescente apenas consultas escritas a partir de tarefas reais e revisadas por uma pessoa; não use respostas geradas por outro modelo como avaliação independente. Separe consultas de avaliação dos dados de treino e registre o tópico e o tipo de consulta quando disponível. O relatório mede recuperação e ranking da fonte, não correção factual, qualidade da resposta ou validade das citações. Casos cuja fonte esperada ainda não esteja no índice aprovado aparecem como indisponíveis e não entram nas métricas de recuperação. O gate exige que pelo menos 80% das fontes esperadas estejam indexadas, Hit@10 seja 100% entre os casos disponíveis e MRR seja ao menos 0,90; assim, fontes ausentes ficam explícitas sem serem tratadas como acertos.

`avaliacao-rag.json` guarda consultas e a fonte esperada. Acrescente apenas consultas escritas a partir de tarefas reais e revisadas por uma pessoa; não use respostas geradas por outro modelo como avaliação independente. Separe consultas de avaliação dos dados de treino e registre o tópico e o tipo de consulta quando disponível. O relatório mede recuperação e ranking da fonte, não correção factual, qualidade da resposta ou validade das citações. Casos cuja fonte esperada ainda não esteja no índice aprovado aparecem como indisponíveis e não entram nas métricas de recuperação. O gate exige que pelo menos 80% das fontes esperadas estejam indexadas, Hit@10 seja 100% entre os casos disponíveis e MRR seja ao menos 0,90; assim, fontes ausentes ficam explícitas sem serem tratadas como acertos.
