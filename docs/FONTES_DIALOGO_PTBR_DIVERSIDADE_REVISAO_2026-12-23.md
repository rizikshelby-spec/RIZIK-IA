# Fontes humanas PT-BR para ampliar a diversidade do SFT (23/12/2026)

## Decisão

Não ampliar o corpus com fontes de licença não comercial, desconhecida, mistura de licenças sem filtro item a item, respostas geradas por IA ou materiais que não sejam diálogos/respostas humanas autorizadas. A necessidade de exemplos não altera os requisitos de direitos.

## Fonte ativa

### OpenAssistant OASST1 e OASST2
- Licença registrada: Apache-2.0, com revisão imutável, atribuição e filtros de privacidade no manifesto.
- Filtro: pt-BR, revisão positiva, não removido, não sintético, árvore exportável, moderação e redaction de PII.
- Resultado da importação fixada: 411 caminhos, 1.038 mensagens elegíveis e 779 pares com preferência humana.
- Na preparação SFT, 306 respostas escolhidas por ranking humano foram adicionadas; 345 trocas já existiam; 128 pares eram duplicados; zero respostas rejeitadas usadas.
- É a única fonte conversacional deste experimento. Não usar outras línguas traduzidas automaticamente.

## Candidatas avaliadas — ainda não autorizadas para SFT

### PortugueseChat
- Página: https://huggingface.co/datasets/rishiraj/portuguesechat
- O cartão declara CC BY-NC 4.0 e mostra 9.500 exemplos de treino e 500 de teste.
- Decisão: BLOQUEADO para o SFT comercial da BACH por restrição NonCommercial. Não baixar nem usar respostas.

### Canarim-Instruct PT-BR
- Página: https://huggingface.co/datasets/dominguesm/Canarim-Instruct-PTBR-Dataset
- O cartão declara CC BY-NC 4.0 e 316.413 exemplos de treino e 1.519 de teste.
- Decisão: BLOQUEADO por restrição NonCommercial; autoria/origem de cada resposta também precisaria ser avaliada. A contagem grande não justifica importar.

### ASSIN 2
- Página: https://huggingface.co/datasets/nilc-nlp/assin2
- O cartão descreve 6.500 pares de treino, 500 de validação e aproximadamente 2.448 de teste em português brasileiro, anotados manualmente para inferência textual e similaridade semântica.
- O campo de licença da página está como unknown; o dataset não é uma conversa user/assistant.
- Decisão: HOLD. Solicitar confirmação escrita dos direitos de reutilização comercial para treinamento e checkpoint. Mesmo com autorização, só poderia servir a uma trilha de tarefa de inferência, não ser convertido automaticamente em diálogo.

### Pirá 1.0 / 2.0
- Página institucional: https://sites.usp.br/keml/en/datasets/
- O projeto descreve 2.261 pares de perguntas e respostas em português e inglês; algumas tarefas auxiliares são manuais, enquanto traduções e múltipla escolha são automáticas.
- A licença reutilizável para treino comercial não está confirmada no catálogo consultado. O material não é um diálogo multi-turno.
- Decisão: HOLD. Exigir licença, proveniência da versão pt-BR, separação entre texto original e tradução, e autorização comercial para treinamento/checkpoint antes de qualquer uso.

### Quati
- Página: https://huggingface.co/datasets/unicamp-dl/quati
- O cartão declara CC BY 4.0 e descreve passagens originais em pt-BR e consultas criadas por falantes nativos.
- É um recurso de recuperação de informação, não um corpus de diálogos humanos com respostas conversacionais.
- Decisão: NÃO INCLUIR NO SFT. Pode ser avaliado separadamente para RAG após revisão de proveniência, atribuição, texto das passagens e condição dos documentos subjacentes.

### LARI / plndataset
- Página: https://huggingface.co/datasets/jjuliar/plndataset
- O cartão descreve 464 trios de contexto, pergunta e resposta; as respostas foram geradas por modelo e depois avaliadas por especialistas humanos, com origem num livro de PLN.
- Decisão: NÃO INCLUIR NO SFT humano. Revisão humana de conteúdo gerado por IA não transforma a resposta em diálogo originalmente humano; direitos do livro-fonte também precisam de revisão específica.

### Pt-Corpus-Instruct
- Página: https://huggingface.co/datasets/nicholasKluge/Pt-Corpus-Instruct
- O agregado combina componentes com licenças distintas, incluindo licenças não comerciais e termos de modelo.
- Decisão: BLOQUEADO como corpus agregado. Não usar o pacote inteiro; qualquer fonte individual exigiria segregação, prova de autoria e licença autorizada.

## Lacunas medidas no OASST pt-BR atual

Com a nova taxonomia baseada somente em prompts, os exemplos de treino externos classificados em algumas capacidades ainda ficam abaixo de 20:
- memória/continuidade: 1;
- português/gramática: 5;
- pesquisa/fundamentação: 6;
- instrução/formato: 9;
- raciocínio lógico: 11;
- planejamento: 12;
- segurança: 8.

A auditoria de diversidade bloqueou o conjunto quando essas categorias foram individualizadas. Esse bloqueio é correto: um amostrador balanceado não cria exemplos inexistentes e pode sobreajustar categorias com 1–12 respostas. Não reduzir os limites apenas para iniciar o SFT.

## Próximo passo de aquisição

Priorizar mais árvores pt-BR de OASST que já cumpram a mesma licença e revisão, e pedir autorização/documentação item a item a autores/organizações que possam fornecer diálogos humanos originais em português brasileiro. Guardar fonte, autor ou unidade de autoria, revisão, licença, permissão de treino/comercial/distribuição de checkpoint, IDs de proveniência, hashes, filtros de PII/moderação e resultado de revisão. Não iniciar outro SFT capability-balanced até que as categorias raras tenham volume e variedade próprios suficientes.
