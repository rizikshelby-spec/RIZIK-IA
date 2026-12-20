# Arquitetura de especialistas por área — BACH AI

## Objetivo

Organizar o conhecimento da BACH por domínio, mantendo um único cérebro central responsável por linguagem, contexto, memória, planejamento, integração e resposta. Os especialistas atuais são perfis de roteamento e políticas de qualidade; **não são modelos neurais independentes**.

Essa separação permite testar cada área com critérios adequados sem declarar que a BACH já possui vários modelos especialistas treinados.

## Domínios registrados

- Matemática
- Ciências naturais
- História
- Geografia
- Língua e literatura
- Programação e tecnologia
- Economia e finanças
- Sociedade e filosofia
- Direito
- Saúde e medicina
- Artes e cultura
- Educação e aprendizagem

A seleção é multiárea: uma pergunta de física com cálculo pode selecionar Ciências e Matemática. A classificação é uma heurística determinística de roteamento, não uma medição de inteligência nem uma prova de domínio.

## Fluxo

1. O agente cognitivo interpreta a mensagem e produz o plano operacional já existente.
2. especialistas.js classifica o domínio, registra áreas secundárias e escolhe diretrizes.
3. O plano segue para os módulos atuais de ferramentas, RAG, memória e geração.
4. O cérebro central integra a resposta, preservando contexto e limites.
5. A avaliação mede cada domínio separadamente e também tarefas multidisciplinares.

O perfil de especialista não substitui o plano cognitivo e não muda automaticamente a decisão de pesquisar na internet. Informação atual, legislação, saúde, preços e eventos continuam seguindo as regras de pesquisa e evidência já existentes.

## Candidatos neurais futuros

Cada domínio pode receber um candidato neural próprio somente quando houver:

- conjunto de dados específico e auditado por documento/arquivo;
- licença compatível com uso comercial e permissão explícita de treinamento;
- autoria, versão, URL, data, hash e proveniência completos;
- dados pessoais/sensíveis e conteúdo sem licença removidos;
- famílias de origem separadas antes da divisão treino/validação/teste;
- benchmark independente, escrito e revisado por humanos, congelado fora do treino;
- resultados reproduzíveis, comparados com o checkpoint central e com ferramentas determinísticas;
- revisão humana e autorização de promoção/publicação.

Até cumprir tudo isso, candidateStatus permanece not_created e trainingAllowed permanece false. Não usar o corpus conversacional cuja permissão atual está revogada. Não gerar pesos, checkpoints ou manifestos fictícios.

## Trilhas de dados

| Trilha | Uso |
|---|---|
| Pré-treino | Texto amplo e licenciado, equilibrado por domínio e deduplicado |
| RAG | Fontes citáveis com autoria, licença, versão, data e URL |
| SFT | Diálogos originais, humanos e autorizados, específicos para tarefas |
| Avaliação | Testes independentes, separados de todo dado de treino |
| Código | Arquivos com licença verificada individualmente e testes executáveis |

RAG pode crescer por área sem retreinar o cérebro. RAG, pré-treino, SFT e avaliação não podem ser misturados.

## Critérios de avaliação por domínio

- Matemática: exatidão, etapas, unidades, demonstrações e verificação independente.
- Ciências: precisão conceitual, evidência experimental, causalidade e incerteza.
- História: cronologia, fontes primárias, contexto e distinção entre fato e interpretação.
- Geografia: escala, recorte territorial, unidade, mapas e atualidade de indicadores.
- Língua/literatura: gramática, interpretação, coesão, registro e fidelidade de citações.
- Programação: execução, testes, segurança, manutenção e aderência à stack.
- Economia/finanças: premissas, moeda, período, cálculo e datas das fontes.
- Sociedade/filosofia: conceitos, argumentos, contexto de autores e distinção entre fato e valor.
- Direito: jurisdição, versão, vigência, fonte primária e limites de aconselhamento.
- Saúde: segurança, precisão, atualidade, incerteza e encaminhamento adequado.
- Artes/cultura: contexto, análise e fidelidade de autoria/atribuição.
- Educação: didática, progressão, adequação ao nível e correção dos gabaritos.

Cada área também deve incluir casos adversariais, perguntas abertas, continuidade multi-turno e questões que misturam duas ou mais áreas. Questões de avaliação nunca podem ser reutilizadas no treino.

## Limites da primeira implementação

Esta etapa adiciona classificação de domínio, políticas no prompt e prioridade para ferramentas existentes. Não cria corpora temáticos, não altera o índice RAG, não baixa fontes, não habilita permissões, não inicia treinamento e não modifica pesos, tokenizers ou checkpoints. A filtragem do RAG por assunto dependerá de metadados temáticos auditados nos documentos do índice; não se deve filtrar fontes por suposição.
