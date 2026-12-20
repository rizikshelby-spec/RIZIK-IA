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


## Avaliação independente da recuperação

`avaliacao-rag.json` guarda consultas e a fonte esperada. Acrescente apenas consultas escritas a partir de tarefas reais e revisadas por uma pessoa; não use respostas geradas por outro modelo como avaliação independente. Separe consultas de avaliação dos dados de treino e registre o tópico e o tipo de consulta quando disponível. O relatório mede recuperação e ranking da fonte, não correção factual, qualidade da resposta ou validade das citações. Casos cuja fonte esperada ainda não esteja no índice aprovado aparecem como indisponíveis e não entram nas métricas de recuperação. O gate exige que pelo menos 80% das fontes esperadas estejam indexadas, Hit@10 seja 100% entre os casos disponíveis e MRR seja ao menos 0,90; assim, fontes ausentes ficam explícitas sem serem tratadas como acertos.


## Expansão de fontes — catálogo auditável

O catálogo `fontes-candidatas.json` foi ampliado com fontes para texto, RAG, legislação, educação e código. A inclusão no catálogo **não é aprovação de uso** e não dispara download nem treinamento.

Novas candidatas:
- **Mozilla Common Voice PT-BR:** usar apenas texto CC0 da versão identificada; excluir áudio, IDs e dados demográficos. As frases são curtas e servem como complemento linguístico, não como corpus geral.
- **Biblioteca Nacional Digital:** selecionar obra por obra, verificando domínio público brasileiro, edição, tradução, notas, imagens e direitos de terceiros.
- **LexML:** priorizar RAG jurídico com fonte, versão e vigência; pré-treino depende de revisão de licença por coleção.
- **Jabuticaba:** dataset card declara CC BY-SA 4.0 e o acesso é restrito; manter bloqueado até obter acesso legítimo, revisar proveniência e obrigações da licença.
- **GitHub Code:** somente repositórios e arquivos com licença permissiva identificada (MIT/BSD/Apache-2.0), com commit, caminho, SPDX e hash.
- **GAIA-EDU:** candidato pequeno para RAG educacional, sujeito à revisão de autoria, fontes, data e conteúdo.

Fontes deliberadamente bloqueadas:
- Aroeira: CC BY-NC 4.0, incompatível com a política comercial atual.
- CORAA: CC BY-NC-ND 4.0 e foco em áudio; não integrar.
- SemFence PT-BR Sentences completo: mistura Common Voice CC0 e frases atribuídas a modelo externo; não importar o pacote inteiro.
- VeraCruz PT-BR: depende de licenças herdadas de mC4/OSCAR e contém alerta de dados pessoais/sensíveis; não importar sem proveniência por documento.

### Separação obrigatória das trilhas

- **Pré-treino:** texto longo, licenciado e deduplicado, com splits por documento/família.
- **RAG:** fontes factuais citáveis, com versão, data, vigência e URL; atualizar sem retreinar o cérebro.
- **SFT:** somente diálogos originais de autoria humana e autorizados; não usar conversas sintéticas de modelos externos.
- **Avaliação:** tarefas e gabaritos independentes, congelados e nunca misturados ao treino.
- **Código:** licença por arquivo, commit e SPDX; remover segredos e dados pessoais.

A política atual exige uso comercial permitido. Licenças NC são bloqueadas. Licenças SA não são automaticamente aprovadas: exigem análise de compatibilidade e obrigações. Acesso gratuito, dado público ou licença do cabeçalho de um corpus não substituem a licença do item específico.

### Referências oficiais para revisão

- Common Voice: https://common-voice.github.io/common-voice-docs/en/datasets/
- BNDigital: https://bndigital.bn.gov.br/orientacoes-de-uso-de-arquivos-digitais/
- LexML: https://projeto.lexml.gov.br/transparencia/dados-abertos
- Jabuticaba: https://huggingface.co/datasets/soberania/jabuticaba
- GitHub: https://github.com/
- GAIA-EDU: https://huggingface.co/datasets/CEIA-GAIA-EDU/gaia-edu-corpus-rag

Nenhum dos itens novos foi baixado, aprovado para treinamento ou incorporado ao corpus ativo nesta alteração.
