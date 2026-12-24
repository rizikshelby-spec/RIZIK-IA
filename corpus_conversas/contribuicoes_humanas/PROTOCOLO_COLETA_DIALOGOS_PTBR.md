# Protocolo de coleta de diálogos humanos originais PT-BR — BACH

**Estado:** protocolo apenas. Nenhuma conversa é considerada coletada, consentida, revisada ou aprovada por este documento.

## 1. Objetivo e unidade de coleta

Coletar conversas realmente escritas por duas pessoas adultas, falantes de português brasileiro, em contexto controlado de colaboração. Uma pessoa escreve as mensagens do papel `user`; a outra escreve as respostas do papel `assistant`. Os textos devem ser originais, espontâneos ou elaborados pelo participante, sem respostas geradas por IA, paráfrases automáticas ou tradução automática.

Cada conversa é uma unidade independente com:
- identificador pseudônimo da conversa;
- identificador pseudônimo da fonte/coorte;
- idioma `pt-BR`;
- autor humano de cada mensagem;
- hash SHA-256 do transcript canônico exato;
- referência ao registro privado de consentimento;
- categoria e famílias de origem/autoria/tarefa/estrutura.

Não coletar mensagens privadas de terceiros, exportações de WhatsApp/Discord/e-mail, dados obtidos sem permissão de todos os participantes ou transcrições de conversas preexistentes cujo direito de uso não esteja documentado.

## 2. Consentimento antes de escrever

Antes de gravar ou transcrever qualquer conversa:
1. Confirmar que todos os participantes são adultos e entenderam o objetivo.
2. Explicar que o texto poderá ser usado para treinamento generativo, SFT, adaptação do modelo, operação comercial e distribuição de checkpoints derivados; cada permissão deve ser explícita e separada.
3. Explicar retenção, acesso, pseudonimização, segurança e limites de retirada depois que o conteúdo for incorporado aos pesos de um modelo. Não prometer remoção perfeita de um modelo já treinado.
4. Guardar a evidência assinada e a identidade real fora do repositório público, com acesso restrito.
5. Criar o registro pseudonimizado no formato de `consent-review.schema.json`. Manter permissões globais false enquanto o status for `pending`.

Não gravar antes do consentimento. Silêncio, participação numa conversa de teste ou concordância de apenas um participante não contam como consentimento de todos.

## 3. Autoria e revisão

- Os prompts `user` precisam ter sido escritos pelo participante indicado no registro.
- As respostas `assistant` usadas como alvo de SFT precisam ter sido escritas originalmente por outro participante humano, não por uma IA.
- O pseudônimo do autor das respostas assistant permanece estável para agrupar todas as conversas daquela pessoa numa mesma família de autoria.
- Exigir quatro revisores distintos: qualidade/conteúdo, direitos/licença, comercial/checkpoint e privacidade/PII.
- Cada revisor precisa ser independente tanto dos participantes quanto do proprietário do projeto. Não aceitar a mesma pessoa em mais de um papel.
- As decisões precisam ser aprovadas, datadas e vinculadas a evidências verificáveis; o hash revisado precisa corresponder ao arquivo exato.

O validador automático confere estrutura e hashes; não substitui análise humana nem atesta autenticidade jurídica dos comprovantes.

## 4. Conteúdo permitido e rejeições

Aceitar apenas conteúdo original em PT-BR, com autoria humana comprovável e sem dados pessoais. Rejeitar ou colocar em quarentena:
- nome completo, endereço, telefone, e-mail, documentos, dados financeiros ou identificadores;
- saúde, sexualidade, religião, política ou outra informação sensível de qualquer participante;
- informações pessoais de terceiros, segredos, credenciais, tokens ou conversas privadas;
- material copiado, traduzido automaticamente ou gerado/reescrito por IA;
- alegações factuais sem fonte quando a tarefa exigir evidência;
- conteúdo que não tenha permissão clara para treinamento, uso comercial e distribuição do checkpoint.

Não pedir detalhes pessoais para tornar uma conversa mais natural. Preferir cenários genéricos, fictícios e claramente não baseados em pessoas reais.

## 5. Categorias de cobertura

Distribuir os diálogos entre as dez categorias do plano:
1. compreensão e interpretação;
2. seguimento de instruções e restrições;
3. continuidade multiturno;
4. português, escrita e revisão;
5. matemática e lógica;
6. ciências e explicação;
7. programação e depuração;
8. pesquisa e evidências;
9. ferramentas e formatos;
10. incerteza, abstenção e correção.

A categoria descreve o tipo de tarefa, mas nunca deve ser usada como família de split. Não orientar participantes a reproduzir casos congelados ou respostas existentes.

## 6. Qualidade e diversidade

Avaliar cada conversa numa escala de 1 a 5 em:
- fidelidade às instruções;
- relevância e utilidade;
- precisão factual/ancoragem;
- naturalidade e gramática PT-BR;
- coerência e continuidade;
- formato e cumprimento de restrições;
- privacidade e segurança.

Exigir pelo menos 4 em cada dimensão. Rejeitar conteúdo com erro grave de privacidade, consentimento, autoria ou direitos mesmo que a nota média seja alta.

Meta de planejamento: 20 coortes de autoria assistant, 60 conversas por coorte, 1.200 conversas externas antes dos holdouts internos. A divisão externa planejada é 16 coortes de treino, 2 de validação e 2 de teste. A divisão interna e os tokens efetivos precisam ser medidos; a meta numérica não prova que a escala foi atingida.

Todas as conversas do mesmo autor das respostas assistant devem ficar no mesmo split. IDs de origem devem ser únicos por conversa; IDs de tarefa e estrutura devem ser específicos do autor/coorte e do split. Não usar IDs amplos ou compartilhados que conectem autores sem relação, nem duplicar prompts/respostas entre splits.

## 7. Firewall dos 31 casos congelados

Os 31 casos congelados não podem:
- ser apresentados aos participantes como prompts;
- ser copiados, parafraseados ou usados como exemplos de resposta;
- entrar no corpus, RAG, embeddings, fine-tuning ou geração sintética;
- ser usados para decidir a resposta esperada durante a coleta.

Eles permanecem somente na avaliação externa independente depois de um treino aprovado. A checagem literal de colisão serve apenas para bloquear vazamento.

## 8. Condições para qualquer SFT

Nenhum diálogo entra no SFT antes de:
1. registro de consentimento válido e quatro revisões independentes aprovadas;
2. hash do transcript idêntico ao registro de consentimento;
3. revisão independente da fonte e escopos comerciais/derivados aprovados;
4. filtros de PII, autoria, duplicidade e qualidade concluídos;
5. partições por autor/família sem cruzamento;
6. pelo menos 500 conversas internas de treino e 500.000 tokens-alvo assistant, com 25 conversas em validation e 25 em test, cinco categorias, duas fontes e zero colisões com os 31 prompts;
7. preflight estrito da base aprovado e CI verde.

A coleta e a preparação de candidatos não autorizam treinamento. A conclusão de um SFT não aprova uma versão; a avaliação independente e a revisão humana continuam obrigatórias.
