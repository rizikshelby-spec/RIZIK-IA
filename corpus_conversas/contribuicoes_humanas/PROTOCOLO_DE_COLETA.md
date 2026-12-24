# Protocolo operacional de coleta humana para SFT da BACH

**Plano vigente:** `plano_coleta_v2.json`  
**Estado atual:** planejamento; zero diálogos desta coleta recebidos ou aprovados. Nenhum contato, pedido de amostra, contratação ou gasto foi autorizado por este protocolo.

## Meta verificável

A meta v2 é **1.800 diálogos originais em PT-BR**, com **30 coortes independentes de autoria das respostas assistant**. Cada coorte contém 60 diálogos, um autor humano de respostas assistant e três autores humanos de prompts user (20 diálogos por autor de prompt).

A divisão externa deve ser reservada antes da coleta: 24 coortes (1.440 diálogos) para candidatos de treino, três (180) para validação e três (180) para teste. O particionamento interno atual de 24 coortes de treino reserva duas coortes para validação, duas para teste e deixa aproximadamente 20 coortes/1.200 diálogos para treino interno. O resultado efetivo deve ser medido pelo script; a projeção não é um resultado aprovado.

O gate exige no mínimo **500 conversas no treino interno e 500.000 tokens BPE de respostas assistant aprovadas**. A meta de planejamento é 900.000 tokens assistant aprovados no treino interno (média-alvo de 750 por conversa). Isso é uma reserva de escala, não uma instrução para alongar respostas artificialmente. Só contam tokens reais, após revisão, deduplicação, particionamento e tokenização Byte-BPE v2 com EOS.

## Estrutura das coortes e autoria

- Cada coorte tem um único autor registrado das respostas assistant.
- Cada coorte tem três autores distintos de prompts user; cada pessoa escreve 20 prompts na própria coorte.
- São 30 autores assistant e 90 autores user, 120 participantes no total, todos adultos e com consentimento separado.
- Um participante não pode ser reutilizado em outra coorte nem trocar de função. Os pseudônimos são estáveis e nunca contêm nomes ou dados de identidade.
- A mensagem assistant precisa ter sido escrita integralmente pelo autor humano registrado. Não pode ser gerada, completada, traduzida, reescrita ou polida por IA.
- Os cartões de tarefa e os moldes de diálogo devem ser distribuídos por split e ter IDs específicos por coorte. Não reutilizar IDs genéricos como matemática, two-turn, multi-turn ou o ID de um lote.
- families.origin é único por conversa; families.authorship identifica o autor assistant; families.task e families.structure identificam famílias específicas de cartões/molde sem atravessar splits.
- As dez categorias do plano v2 recebem seis conversas por coorte. Categoria é metadado de estratificação, não família de autoria/tarefa.

## Categorias obrigatórias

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

Cartões novos devem ser escritos por pessoas, sem copiar casos, respostas, critérios ou formulações dos 31 casos congelados. O conteúdo dos holdouts precisa permanecer isolado antes, durante e depois da coleta.

## Direitos: dois registros separados

**1. Consentimento de tratamento de dados pessoais.** Cada participante recebe informação clara sobre controlador, finalidades, dados tratados, retenção, contato para direitos, segurança e possibilidade de revogação. A autorização deve ser específica, destacada e documentável; não usar uma autorização genérica para pesquisa.

**2. Concessão/licença de direitos sobre as contribuições textuais.** Cada pessoa que escreve conteúdo deve assinar um instrumento próprio, separado do consentimento LGPD, redigido ou revisado por profissional jurídico. O modelo de trabalho está em `CONCESSAO_DIREITOS_AUTORAIS_RASCUNHO.md`; não é contrato pronto para assinatura. Deve especificar reprodução/armazenamento, adaptação/formatação, treinamento generativo, SFT, operação comercial, checkpoint derivado, território, prazo, remuneração, atribuição, prestadores/sublicenciamento e retirada. O consentimento LGPD não substitui essa concessão de direitos autorais. O registro estruturado exige referência privada a esse instrumento e a cada escopo.

Não marque permissões como aprovadas apenas porque alguém aceitou participar, enviou um texto ou autorizou gravação/publicação. Uma permissão para áudio, ASR, TTS ou voice AI não prova autorização para treinamento textual de LLM.

## Privacidade e segurança

- Este fluxo recebe texto digitado; não gravar voz, vídeo ou tela.
- Não aceitar exportações privadas de WhatsApp, Discord, e-mail ou mensagens de terceiros.
- Não coletar nomes completos, endereços, telefones, e-mails, documentos, credenciais, dados médicos, financeiros, íntimos, biométricos ou outros dados sensíveis.
- Remover PII e conteúdo sensível de terceiros antes de qualquer revisão; se a remoção não for segura, rejeitar a conversa.
- Guardar identidades, contratos, assinaturas e documentos em repositório privado com controle de acesso. O GitHub público recebe apenas pseudônimos, referências opacas e hashes.
- Não coletar menores de 18 anos neste fluxo.
- Informar que retirar uma contribuição do corpus futuro não desfaz automaticamente a influência que ela possa ter tido em um checkpoint já treinado; não prometer desaprendizado automático.

## Registro de coortes e hash verificável

Antes de receber qualquer contribuição, usar `registro_coortes_v2.json` para reservar 24 coortes externas de treino, três de validação e três de teste. Os autores assistant e prompt devem ser atribuídos a uma coorte específica e não podem aparecer em outra. Ao iniciar uma coorte, registrar os pseudônimos autorizados e mudar seu estado de `reserved_unassigned` para `collecting`. Só marcar `complete` depois de 60 conversas, três autores prompt com 20 cada, seis por categoria e quatro revisões aprovadas por item.

Cada registro de consentimento v2 contém `cohort_id`. Cada conversa JSONL também deve conter `conversation_id`, `cohort_id`, `source_id`, categoria, autoria e famílias. `families.origin` deve ser igual ao `conversation_id`; `families.authorship` deve ser o pseudônimo do autor assistant; `task` e `structure` devem usar o namespace exclusivo da coorte. O campo `content_sha256` é calculado sobre o array `messages` serializado como JSON UTF-8 canônico com `ensure_ascii=False` e separadores compactos. Não é o hash do ficheiro JSONL inteiro.

O auditor global `scripts/auditar_coortes_coleta_humana.py` precisa ser executado durante a coleta em modo parcial e no final com `--strict-complete --require-approved`. Ele verifica o uso único de autores, separação dos papéis, vínculo de consentimento, hash, categorias e famílias. A aprovação desse auditor não substitui o preflight real nem libera treinamento.

## Revisão obrigatória de cada conversa

Cada item precisa de:
1. hash SHA-256 do conteúdo final exato e proveniência;
2. consentimento registrado de todos os participantes;
3. instrumento separado de direitos autorais de cada autor, com escopo explícito;
4. correspondência entre autores reais, pseudônimos e mensagens;
5. quatro revisões por pessoas distintas e independentes dos autores e do proprietário: qualidade, direitos/licença, escopo comercial/checkpoint e privacidade/PII;
6. rubrica de 1 a 5 com nota mínima 4 em fidelidade às instruções, utilidade, exatidão/grounding, naturalidade PT-BR, coerência/continuidade, formato/restrições e privacidade/segurança;
7. decisão final aprovada e referências privadas para as evidências.

Qualquer dúvida de consentimento, direitos, origem humana, atribuição, privacidade, duplicação ou autoria mantém o item em quarentena. Os arquivos e permissões não devem ser promovidos manualmente para approved sem evidência.

## Ordem de execução

1. Preencher os dados do controlador, contato de privacidade, retenção e procedimento de retirada; obter revisão jurídica dos textos de informação, consentimento e concessão de direitos.
2. Obter aprovação explícita do proprietário para orçamento, recrutamento pago, fornecedores ou pedidos de amostra. Até lá, não contatar fornecedores nem contratar.
3. Fazer um piloto somente de formulário, fluxo e metadados; dados do piloto não entram em treino.
4. Reservar as 30 coortes, os autores e os cartões de tarefa por split antes da coleta.
5. Coletar as contribuições originais, consentimentos e concessões de direitos em ambiente privado.
6. Fazer revisão de conteúdo, direitos, escopo comercial/checkpoint, privacidade, duplicatas e origem humana.
7. Gerar manifesto, hashes e contagem BPE v2 exata; executar auditoria de famílias e preflight real.
8. Só um preflight aprovado, com bloqueadores vazios, pode liberar um único SFT controlado.
9. Depois do SFT, avaliar generalização neural independente; somente depois executar os 31 casos congelados como teste final.

**Proibido:** inventar diálogos para preencher metas, usar respostas de modelo, misturar fontes com permissões diferentes, ou iniciar SFT antes da aprovação documental e do preflight.
