# Biblioteca própria local da BACH

Esta biblioteca é separada do corpus de treinamento. Ela cria um índice BM25 local para consultar arquivos escritos por pessoas e aprovados por quem controla o projeto. Não treina pesos, não chama APIs e não usa embeddings ou conteúdo gerado por outras IAs.

## Adicionar conteúdo

1. Copie `fontes.example.json` para `fontes.json`.
2. Coloque seus arquivos `.md` ou `.txt` em `conteudo/`.
3. Cadastre cada origem e documento no manifesto, confirme autoria humana, titularidade e permissão de recuperação, e declare `ai_generated: false`.
4. Gere o índice:

```bash
node scripts/construir_biblioteca_local.mjs --manifest biblioteca/fontes.json --out rag/biblioteca-propria.json
```

A busca do navegador tenta carregar esse índice além da biblioteca pública aprovada. Sem o arquivo local, continua usando a biblioteca pública normalmente. O índice, o manifesto preenchido e o conteúdo pessoal ficam ignorados pelo Git por padrão. Se você decidir publicar qualquer um deles, revise o conteúdo e a exposição: arquivos e índice enviados ao repositório público ficam acessíveis na internet.

Não coloque nesta biblioteca conteúdo privado de terceiros, senhas, dados sensíveis ou material produzido por outra IA. O campo `training_permission` do índice fica sempre falso; recuperar um documento não o autoriza para pré-treinamento, SFT ou embeddings.
