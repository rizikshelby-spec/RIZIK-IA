# Coleta de diálogos humanos para SFT da BACH

**Estado:** plano de coleta; nenhum diálogo foi coletado ou aprovado por este documento.

## Meta verificável

A meta operacional é **1.200 diálogos originais em PT-BR**, produzidos por 20 grupos de autoria das respostas assistant, com 60 conversas por grupo. A divisão-alvo é 16 grupos para treino externo, dois para validação e dois para teste. Com o particionamento por grupos usado atualmente, a projeção é 960 candidatos de treino externo e cerca de 720 no treino interno após a segunda separação. Essa projeção não substitui a execução real do script.

O preflight continua exigindo pelo menos 500 conversas no treino interno, 500.000 tokens supervisionados de respostas assistant, cinco categorias, fontes aprovadas, hashes corretos e holdouts externos de pelo menos 25 exemplos por split.

## O que cada conversa precisa ser

Uma pessoa escreve a solicitação como participante user e outra pessoa escreve a resposta como participante assistant. O registro `message_authorship` identifica os pseudônimos dos dois participantes; `assistant_target_author_pseudonym` é a chave estável da família de autoria usada na separação. As duas mensagens devem ser originais, humanas, em português brasileiro e autorizadas para os usos registrados. A resposta assistant não pode ser escrita, completada, traduzida, reescrita ou polida por um modelo de IA. Revisores podem avaliar e pedir uma nova versão ao próprio autor humano, mas não devem fornecer uma resposta para ser inserida como se fosse humana.

Não aceitar exportações privadas de WhatsApp, Discord, e-mail ou mensagens de terceiros. Não aceitar participantes menores de 18 anos neste fluxo. Remover dados pessoais/sensíveis antes da revisão e manter assinaturas e documentos de identidade fora do GitHub público.

## Distribuição de autoria e splits

O split implementado em `treinar_conversas.py` conecta exemplos que compartilham pergunta normalizada ou qualquer valor de `families.origin`, `families.authorship`, `families.task` e `families.structure`. Portanto:

- `authorship` deve ser um pseudônimo estável do autor humano das respostas assistant; o mesmo autor fica inteiro em um único split.
- `origin` deve identificar a instância/conversa de origem, não um único ID de lote compartilhado por toda a coleta.
- `task` deve identificar a família de um cartão/tarefa específico, não a categoria ampla.
- `structure` deve identificar um molde específico, não rótulos genéricos como `two-turn` ou `multi-turn`.
- Categorias como matemática, programação e escrita ficam no campo `category`, nunca em `families.task`.
- Famílias de tarefa e estrutura não podem ser reutilizadas entre grupos/splits; perguntas duplicadas ou quase duplicadas precisam ser resolvidas antes da divisão.

Cada grupo de autoria deve cobrir as dez categorias definidas em `plano_coleta_v1.json`, com seis diálogos por categoria no alvo de 60 conversas. Os cartões de tarefa devem ser distribuídos por split antes da coleta. Não copiar os 31 casos congelados, seus gabaritos ou seus critérios para criar cartões.

## Revisão de cada registro

Cada conversa precisa de:
1. SHA-256 do conteúdo final exato e proveniência;
2. consentimento explícito de todos os participantes para armazenamento, treinamento generativo/SFT, uso comercial, adaptação e distribuição de checkpoint derivado;
3. confirmação de autoria humana, ausência de tradução automática e ausência de exportação privada/de terceiros;
4. revisão independente de qualidade do conteúdo, direitos/licença, escopo comercial/checkpoint e privacidade/PII;
5. notas de revisão e decisão final; qualquer pendência mantém a conversa em quarentena.

A rubrica dá notas de 1 a 5 para fidelidade às instruções, utilidade, exatidão/grounding, naturalidade PT-BR, coerência/continuidade, cumprimento de formato/restrições e privacidade/segurança. A meta é nota mínima 4 em cada dimensão. Consentimento incerto, direitos não comprovados, texto gerado/traduzido por IA, PII, cópia sem licença ou autoria assistant não comprovada são bloqueios absolutos.

## Ordem de execução

1. Pilotar apenas o formulário e o formato de metadados; o piloto não entra em treino.
2. Registrar os 20 grupos de autoria e reservar os grupos de validação/teste antes de coletar.
3. Recolher os diálogos originais e os comprovantes de consentimento em local privado.
4. Revisar cada diálogo, resolver PII, duplicatas e direitos, calcular hashes e preencher os manifestos.
5. Executar auditoria de famílias e preflight real nos arquivos finais.
6. Só um preflight aprovado libera um único SFT controlado. Depois, avaliar generalização e rodar os 31 casos congelados somente como teste independente.

**Não preencher lacunas com diálogos inventados, sintéticos ou escritos pelo modelo.** Até haver material humano real e revisão completa, o total aprovado deste plano permanece zero.
