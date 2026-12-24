# Informação ao participante e consentimentos — rascunho para revisão jurídica

**Versão de trabalho:** 0.1 · **Estado:** não aprovado para uso com participantes.
**Importante:** este texto não é contrato nem parecer jurídico. Não coletar, assinar ou processar dados com base nele antes de preencher os campos do controlador, definir retenção/retirada e obter revisão jurídica.

## Identificação do projeto e do controlador

- Projeto: BACH AI — coleta de diálogos humanos originais em português brasileiro.
- Controlador dos dados: **[NOME/RAZÃO SOCIAL DO CONTROLADOR]**
- CNPJ/identificação, quando aplicável: **[IDENTIFICAÇÃO]**
- Contato de privacidade para acesso, correção, eliminação ou revogação: **[E-MAIL/CANAL PRIVADO]**
- Responsável por proteção de dados/encarregado, se aplicável: **[CONTATO]**
- Prazo de retenção dos textos e comprovantes: **[PRAZO E CRITÉRIO]**
- Procedimento de retirada e limites após treinamento: **[PROCEDIMENTO VALIDADO JURIDICAMENTE]**

Não iniciar a coleta enquanto os campos acima estiverem em branco.

## O que será solicitado

Você poderá escrever texto original em português brasileiro para compor diálogos com duas funções humanas: uma pessoa escreve a solicitação (user) e outra escreve a resposta (assistant). A BACH não deve gerar, completar, traduzir, reescrever ou polir as contribuições deste conjunto. O fluxo planejado é apenas textual; não solicita gravação de voz, vídeo ou tela.

O projeto pretende revisar as contribuições, remover dados pessoais desnecessários, guardar comprovantes em ambiente privado, criar pseudônimos e calcular hashes para verificar integridade. A inclusão não é automática: conteúdo sem autorização completa, com PII, cópia, baixa qualidade ou origem incerta será rejeitado.

## Como os textos poderão ser usados

Os usos pretendidos incluem preparação de conjunto de dados, treinamento generativo, fine-tuning supervisionado (SFT), adaptação do modelo BACH, operação comercial do modelo e possível distribuição de checkpoints derivados. A inclusão só ocorrerá quando os instrumentos separados de proteção de dados e de direitos sobre o texto autorizarem cada escopo, as revisões forem aprovadas e o preflight passar.

O texto bruto e os comprovantes de identidade/assinatura não serão publicados no repositório público por este plano. A distribuição de checkpoints é um uso separado e deve estar descrita de forma clara no instrumento de direitos.

## Participação voluntária e dados

A participação deve ser livre, sem pressão. Você pode deixar de responder ou interromper antes de enviar. Não envie nomes completos, endereço, telefone, e-mail, documentos, credenciais, dados médicos, financeiros, íntimos, biométricos, de terceiros ou outras informações sensíveis.

O projeto manterá apenas os dados mínimos necessários. O mapeamento entre identidade real e pseudônimo, os termos assinados e os comprovantes ficarão em armazenamento privado com acesso controlado. O repositório público receberá, quando autorizado, somente pseudônimos e referências opacas.

O tratamento deve observar finalidade específica, necessidade, transparência, segurança e os direitos previstos na LGPD. O titular poderá solicitar informações, correção e exercer os direitos aplicáveis pelos canais informados acima. O consentimento, quando esta for a base legal adotada, deverá ter procedimento gratuito e facilitado de revogação.

## Limite importante sobre retirada

Antes do treinamento, o projeto deve interromper o uso da contribuição após uma revogação válida e seguir o procedimento de eliminação/bloqueio aplicável. Depois que um modelo for treinado, retirar um texto do conjunto futuro não desfaz automaticamente a influência que ele possa ter tido nos pesos existentes. O projeto não deve prometer apagamento ou desaprendizado automático de checkpoints; as consequências e o procedimento precisam ser explicados e revisados juridicamente antes da coleta.

## Declarações separadas — não pré-selecionadas

Cada opção precisa ser apresentada separadamente. Um não em qualquer escopo obrigatório significa que a contribuição não poderá entrar no treino comercial/checkpoint da BACH.

### A. Consentimento para tratamento de dados pessoais

As opções abaixo são separadas e não podem vir pré-marcadas:

- [ ] Autorizo a coleta, o armazenamento protegido, a revisão, a pseudonimização e a verificação de integridade das minhas contribuições textuais.
- [ ] Autorizo o tratamento dos dados e do conteúdo que escrevi para treinamento generativo e SFT de modelo de linguagem, nos limites descritos neste documento.
- [ ] Autorizo o tratamento necessário para a operação comercial do modelo BACH resultante.
- [ ] Autorizo o tratamento necessário para adaptações técnicas/formatação do material, sem alterar a autoria humana.
- [ ] Autorizo o tratamento relacionado à possível distribuição de checkpoints derivados, dentro dos limites explicados e do instrumento de direitos separado.
- [ ] Confirmo que sou maior de 18 anos.
- [ ] Confirmo que não estou enviando mensagens privadas ou textos de terceiros sem autorização.

A recusa de qualquer escopo necessário significa que a contribuição não será usada para treinar ou distribuir o modelo comercial. A participação e a remuneração eventualmente aprovada não podem depender de aceitar um escopo opcional.

### B. Concessão/licença de direitos sobre o texto que escrevi

**Este instrumento é separado do consentimento de tratamento de dados e deve ser redigido/revisado por profissional jurídico. Não assinar esta seção enquanto o texto contratual final não estiver aprovado.**

- [ ] Autorizo a reprodução e o armazenamento das minhas contribuições para o corpus identificado.
- [ ] Autorizo as adaptações técnicas/editoriais estritamente descritas no instrumento final, sem apresentar texto gerado por IA como autoria minha.
- [ ] Autorizo expressamente o uso do texto em treinamento generativo e SFT de modelo de linguagem.
- [ ] Autorizo a operação comercial do modelo resultante, dentro do escopo contratual.
- [ ] Autorizo a distribuição de checkpoints derivados, dentro do escopo contratual.
- [ ] Recebi explicação sobre atribuição, remuneração (se houver), retirada e limites após treinamento.

### C. Confirmação de autoria

- [ ] Declaro que escrevi originalmente as mensagens associadas ao meu pseudônimo e que não usei saída de modelo, tradução automática ou texto copiado sem autorização.

## Registro da participação

- Pseudônimo atribuído pelo projeto: **[PSEUDÔNIMO]**
- Papel nesta coorte: **[AUTOR USER / AUTOR ASSISTANT]**
- Versão do documento: **[VERSÃO APROVADA]**
- Data: **[DATA]**
- Referência privada do instrumento assinado: **[ID OPACO — NÃO URL PÚBLICA]**

Assinatura/manifestação verificável: **[COLETAR SOMENTE EM SISTEMA PRIVADO APÓS REVISÃO JURÍDICA]**

## Fontes orientadoras

- LGPD, arts. 6º, 7º, 8º e 18: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- Guia orientativo da ANPD sobre consentimento, finalidade específica e revogação: https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_lgpd_final.pdf
