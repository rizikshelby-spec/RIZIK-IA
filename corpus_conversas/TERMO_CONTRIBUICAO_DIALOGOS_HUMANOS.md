# Termo de contribuição voluntária de diálogo original — minuta para revisão

> **Minuta operacional, não é parecer jurídico nem deve ser usada para coletar assinaturas antes de revisão jurídica e aprovação formal do projeto.** A licença e o escopo precisam ser explicados em linguagem clara a todos os participantes.

## Identificação privada do registro

- ID interno do consentimento: [consent-reference]
- Pseudônimo de atribuição escolhido pelo participante: [pseudonym]
- Data: [YYYY-MM-DD]
- ID da conversa: [conversation-id]
- Arquivo e hash SHA-256 do conteúdo apresentado: [filename / sha256]

A identidade real e qualquer comprovante assinado ficam em armazenamento privado, separado do corpus. O corpus usa somente pseudônimos e hashes.

## Declarações do participante

Ao aceitar este termo, declaro que:

1. Tenho 18 anos ou mais e participo livremente.
2. Escrevi pessoalmente as mensagens que atribuí a mim neste diálogo; elas não foram geradas, traduzidas ou reescritas por um modelo de IA.
3. Tenho os direitos necessários sobre essas mensagens e não copiei conversas privadas, livros, roteiros, sites, mensagens de terceiros ou conteúdo protegido de outra pessoa.
4. Não incluí dados pessoais, sensíveis, contatos, endereços, documentos, segredos, informações médicas ou dados de terceiros. Avisarei o projeto caso identifique algo desse tipo.
5. Li e compreendi que a contribuição poderá ser usada para treinar e avaliar modelos próprios de linguagem da BACH, inclusive em uso comercial, adaptação do material e distribuição de checkpoints/modelos derivados, conforme a licença abaixo.

## Licença e escopo pretendido

Concedo, para as mensagens originais identificadas neste registro, licença **Creative Commons Atribuição 4.0 Internacional (CC BY 4.0)**: https://creativecommons.org/licenses/by/4.0/

O uso pretendido inclui:
- pré-processamento, normalização, filtragem, deduplicação e adaptação técnica necessária ao treinamento;
- treinamento supervisionado (SFT) e avaliação interna de modelos próprios;
- uso comercial do modelo resultante e distribuição de checkpoints/modelos, preservando os avisos e atribuições aplicáveis;
- atribuição pelo pseudônimo escolhido, junto à referência pública do projeto, sem publicar a identidade civil do participante.

Esta licença não transfere a titularidade das mensagens ao projeto. O projeto deve manter os avisos de licença e os registros de atribuição exigidos pela CC BY 4.0.

## Limites e revisão

- Cada participante de cada conversa precisa aceitar o mesmo escopo. A autorização de uma pessoa não cobre mensagens escritas por outra.
- O material não será integrado ao treinamento apenas porque este termo foi preenchido. Ainda haverá revisão independente de direitos, autoria, privacidade, qualidade, duplicações e separação de partições.
- O participante pode solicitar a retirada do material enquanto ele ainda estiver em um pacote de dados não congelado. Depois que um modelo for treinado e seus pesos distribuídos, a remoção retroativa da influência de um texto pode não ser tecnicamente garantida; esta limitação deve ser explicada antes do consentimento.
- A identidade, assinatura e contato não serão copiados para os arquivos JSONL de treino ou para os artefatos públicos de CI. O projeto manterá o comprovante em local privado com acesso restrito.

## Confirmação

- Pseudônimo de atribuição: [pseudonym]
- Escopo: treinamento, uso comercial, adaptação e distribuição de checkpoints/modelos.
- Licença: CC BY 4.0.
- Consentimento registrado por: [responsável pelo registro]
- Referência privada do comprovante: [consent-reference]
- SHA-256 do comprovante: [64-character-hash]
- Data: [YYYY-MM-DD]

**Não adicionar a conversa ao corpus até que todos os participantes e o revisor independente tenham concluído a revisão.**
