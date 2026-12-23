# BACH — auditoria de proveniência do DataSeek PT-BR Public-Domain Books (23/12/2026)

## Resultado da pesquisa externa

O cartão do conjunto `dataseek/ptbr-books-publicos` declara CC0 1.0, 28.245 linhas, 355.905.094 caracteres, 79,09 milhões de tokens estimados (caracteres / 4,5) e ~213 MB comprimidos. A coleta é descrita como livros públicos brasileiros do Domínio Público e arquivos semelhantes, filtrados por categoria, idioma e taxa de caracteres. Essa escala supera o piso operacional de 44.305.920 tokens do modelo BACH atual, **caso todos os itens fossem realmente aptos e a contagem BPE real confirmasse**.

## Inconsistência de proveniência que impede aprovação

O schema apresentado na ficha pública enumera somente:
- `id`
- `filename`
- `book_type`
- `text`
- `n_chars`
- `timestamp`

A mesma ficha afirma que cada linha tem uma coluna `url`, `source` ou `doc_id` que retorna à origem. Essa promessa não aparece no schema visível. O preview mostra repetidas linhas para o mesmo nome de arquivo, por exemplo `ue000323.pdf`, com segmentos sequenciais de texto; portanto a unidade de linha é um fragmento, não uma obra com metadados bibliográficos completos.

Não há no schema visível campos de autor, título, edição, tradutor, licença por obra ou URL do PDF de origem. Um nome de arquivo sozinho não prova quem escreveu o livro, qual é a edição, qual tradução foi usada ou se há prefácio/notas/ilustrações de terceiros.

## Risco de privacidade e qualidade

A própria ficha informa que não houve varredura de dados pessoais (e-mail, telefone, URL, nomes pessoais) nem uma filtragem ampla de segurança. Uma triagem regex também não prova ausência de PII contextual. O importador proposto fará apenas contagem de sinais e hashes; nenhum conteúdo integral ou exemplo será guardado.

## Decisão

**QUARENTENA.** A licença CC0 geral declarada pelo publicador é um indício útil, mas a BACH exige proveniência por obra, checagem de direitos sobre obra/edição/tradução/contribuições e PII antes de aprovar o item. Não se converte esse conjunto em treino, nem se presume que a projeção de 79,09M tokens equivale a 79,09M tokens únicos BPE do próprio tokenizador BACH.

## O que a auditoria técnica fará

- Fixar o hash da revisão atual do dataset.
- Percorrer as 28.245 linhas em streaming sem materializar o texto num artefato.
- Agrupar fragmentos por nome de PDF e contar documentos/fragmentos/caracteres.
- Contar categorias por linha e por arquivo.
- Calcular SHA-256 dos fragmentos e hashes ordenados por arquivo.
- Contar duplicatas exatas e divergências entre `n_chars` e texto observado.
- Rodar padrões de e-mail, URL, CPF, CNPJ e telefone, salvando somente contagens.
- Registrar explicitamente as colunas de proveniência e direitos ausentes.
- Manter todas as permissões false e o estado de treino inalterado.

## Critério para sair da quarentena

O publicador ou a origem deve fornecer um manifesto verificável que associe cada PDF a título, autor, ano/edição, tradutor (se houver), URL primária do arquivo/catálogo e prova de domínio público/CC0 aplicável àquela edição. Em seguida, executar revisão item a item de direitos, deduplicação por obra e remoção de terceiros/PII; reconstruir as partições por obra inteira e autoria; medir tokens BPE BACH de treino e diversidade. Só depois se decide sobre importação isolada para corpus candidato e, separadamente, sobre pré-treino.

## Fontes

- Ficha e schema do dataset: https://huggingface.co/datasets/dataseek/ptbr-books-publicos
- API de metadados do Hugging Face: https://huggingface.co/docs/dataset-viewer/en/parquet
- Lei 9.610/1998, especialmente arts. 7º, 14º, 29º e 41: https://www.planalto.gov.br/ccivil_03/leis/l9610.htm
