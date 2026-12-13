# Memória contextual de longo prazo

`memoria_contextual.js` não cria um segundo banco de dados. Ele organiza, para o modelo generativo, lembranças já guardadas pelo `RizikBrain` no armazenamento local do navegador.

## O que pode entrar no contexto
- Nome e preferências já registradas no perfil.
- Projetos já registrados.
- Notas e exemplos aprendidos que tenham relevância para a pergunta atual.
- Os últimos itens do fio da conversa na sessão atual.

## Privacidade e limites
- A memória permanece no armazenamento local do navegador.
- O módulo não envia dados para APIs nem aprende silenciosamente com toda mensagem.
- Segredos com formatos comuns de tokens/chaves são filtrados.
- A recuperação é lexical/heurística; uma lembrança pode ser irrelevante e o modelo deve tratá-la como contexto, não como verdade infalível.
- Limpar os dados do site pode apagar a memória local. Faça exportação/backup antes de limpar o armazenamento.

A memória contextual só melhora respostas quando um checkpoint próprio estiver carregado e a geração local for efetivamente executada.
