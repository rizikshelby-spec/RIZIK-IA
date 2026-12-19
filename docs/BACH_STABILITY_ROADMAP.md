# BACH AI — plano de estabilidade e evolução

## Princípios obrigatórios
- Preservar `RizikBrain`, a chave `rizik_brain_v1`, histórico e memória.
- Não substituir recursos existentes por um modelo remoto.
- Motor gerador opcional, desacoplado e reversível.
- Não executar SFT nem importar corpus sem direitos, autoria, diversidade e validação independentes.
- Não publicar dados privados.

## Prioridades técnicas
1. Estabilizar envio e resposta no Safari/iOS.
2. Corrigir renderização e persistência de mensagens sem perda de histórico.
3. Adicionar IDs idempotentes, fila de geração e retry explícito limitado.
4. Adicionar estados separados de conexão, prontidão do modelo e capacidade de gerar.
5. Adicionar streaming verdadeiro quando suportado.
6. Melhorar observabilidade sem registrar conteúdo privado.
7. Medir qualidade e latência antes de selecionar um modelo maior.

## Critérios mínimos de aceite
- Enviar uma mensagem produz exatamente uma entrada de usuário.
- Duplo toque não cria geração duplicada.
- Falha de rede preserva a pergunta e permite retry seguro.
- Histórico e memória continuam legíveis após recarregar a página.
- UTF-8 correto em português.
- Nenhum HTML remoto não confiável é executado.
- O fallback local continua funcionando se o motor externo ficar indisponível.
- Testes de regressão passam antes de publicar.

Consulte `docs/HARUNEXA_PROGRESS_TRANSFER.md` para os resultados técnicos transferidos e as limitações conhecidas.
