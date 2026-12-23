# Auditoria das candidatas literárias e comparação de corpus — BACH AI

**Verificação:** 23/12/2026  
**Branch de pesquisa:** `research/rights-and-corpus-candidates-20261223`  
**Base da branch:** `f7dc61604c04a86d336f8dbb6e6ab5180e4d72fd`  
**Escopo:** registros de cinco obras discutidas, reconciliação com a quarentena existente, comparação textual reproduzível e bloqueios de direitos.  
**Segurança:** nenhum manifesto aprovado, corpus ativo, split, checkpoint ou peso foi alterado. Nenhum treinamento ou SFT foi iniciado.

## 1. Decisão resumida

As cinco candidatas não representam cinco novas entradas:

- **O Cortiço** (`gutenberg-69187`) e **A Falência** (`gutenberg-69229`) já estão entre os 14 textos preparados em quarentena. Não devem ser importadas novamente.
- **Os Sertões**, **O Cabeleira** e **Broquéis** têm registros bibliográficos institucionais localizados e podem seguir para aquisição controlada. Ainda não têm arquivo textual local verificado, SHA-256 próprio nem comparação textual com a base.

Todas permanecem bloqueadas para treinamento, uso comercial e distribuição de pesos. A estimativa de domínio público da obra-base não substitui a análise de edição, contribuições de terceiros, licença do exemplar digital e permissões de uso.

## 2. Base efetivamente comparada

**Corpus de referência:** pacote Actions `bach-approved-pretraining-corpus-candidate`, artefato **17638433909**, execução **51276222785**, commit de origem `5caf0c3abde3db94857aab7cf656a470d86c9b31`.

- SHA-256 do ZIP baixado e recalculado: `5b6658a3856fa95cb84a97177535248ab6a6159f6ba8f84e22c12423858dc0b8`.
- 23 arquivos: 12 obras Gutenberg já aprovadas no manifesto existente e 11 textos de legislação federal.
- Divisão declarada: 19 treino, 2 validação e 2 teste.
- O pacote está identificado como candidato de pré-treino combinado; a preparação informa que os hashes dos textos foram verificados e que treino, corpus ativo e checkpoints não foram modificados.

**Candidatas comparadas:** pacote de quarentena Gutenberg, artefato **17480671278**, execução **50898524396**; SHA-256 do ZIP recalculado: `c439037179e0dac304d9af28a500a647acec5320b01457aeb404fac40d7a77f7`.

- 14 arquivos de texto e 14 registros de fonte.
- 4.632.874 caracteres declarados no relatório.
- SHA-256 recalculado diretamente dos 14 arquivos: **14/14 coincidem** com o manifesto.
- As 14 entradas continuam `unassigned_quarantine`; não têm permissões de treino, uso comercial ou distribuição de checkpoint.

### Método da triagem de duplicação

Texto normalizado para minúsculas, remoção de diacríticos e tokenização alfanumérica; comparação de conjuntos de sequências contíguas de oito palavras (8-grams) por documento. Foram verificadas correspondências exatas por SHA-256 e sobreposição de 8-grams. Limites de alerta exploratórios: cobertura do documento candidato acima de 10% ou Jaccard acima de 5%.

**Resultado:** nenhum SHA-256 idêntico, nenhum par candidato-base ultrapassou os limites e nenhum par entre as 14 candidatas ultrapassou os limites. A maior cobertura observada foi **0,09071838%** (A Pata da Gazella contra Helena, 32 sequências de oito palavras). Para as duas obras da lista original: O Cortiço teve 0,04833954% (40 sequências) e A Falência 0,06054246% (45 sequências).

Isto é triagem lexical, não prova de ausência de plágio, paráfrase, versões relacionadas, citação extensa, conteúdo partilhado em coletâneas ou duplicação semântica. Também não substitui comparação de edição nem revisão humana.

## 3. Registros das cinco obras

Todos os registros usam `training_permission=false`, `commercial_use_allowed=false`, `checkpoint_distribution_permission=false`, `legal_reviewed=false`, sem split e sem promoção ao corpus ativo.

| Obra | Registro / estado | Evidência bibliográfica e de direitos | Texto / comparação |
|---|---|---|---|
| **O Cortiço** — Aluísio Azevedo | Já existe: `GUTENBERG-CANDIDATE-69187`; eBook 69187. Não é nova importação. | Ficha Gutenberg identifica edição H. Garnier de 1897 e autor falecido em 1913. A Brasiliana USP também registra uma edição de 1890, com direitos assinalados como domínio público, mas é exemplar diferente da transcrição Gutenberg. Prazo estimado da obra-base pelo art. 41: 01/01/1984. Epígrafes/citações e qualquer material editorial continuam pendentes. | 473.360 caracteres; SHA-256 limpo `5f96fd23691981af7a2d600c26a1738d4a173d2dc4723aa062f560c4e107b29b`; 8-gram coverage 0,04833954%; sem SHA idêntico. |
| **A Falência** — Júlia Lopes de Almeida | Já existe: `GUTENBERG-CANDIDATE-69229`; eBook 69229. Não é nova importação. | Ficha Gutenberg indica publicação de 1901 e autora falecida em 1934. Há registros bibliográficos que apontam variação de edição/ano; confirmar folha de rosto do exemplar usado antes de fechar o registro editorial. Prazo estimado da obra-base: 01/01/2005. Revisão de OCR e de prefácios/notas ainda pendente. | 433.111 caracteres; SHA-256 limpo `14bc4b8a5075bfabeaf6d5fbdece7fad81fae35c79d106279fde6d350ecf4cfe`; 8-gram coverage 0,06054246%; sem SHA idêntico. |
| **Os Sertões (Campanha de Canudos)** — Euclides da Cunha | Novo registro de pesquisa: `BACH-WORK-OS-SERTOES-1902`. Não importado. | Biblioteca Digital da Câmara identifica edição de 1902, Salvador: Laemmert & C. Editores, autor 1866–1909, 633 páginas; o próprio registro descreve mapas desdobráveis e gravuras. A área de licença mostra um anexo de “licença específica do item acordada no envio”; o conteúdo dessa licença ainda precisa ser obtido e lido. Prazo estimado da obra-base: 01/01/1980. O PDF tem cerca de 179,72 MB; mapas, gravuras, legendas e paratextos devem ser separados do texto autoral. | Arquivo original não baixado nesta execução; SHA-256 e hash do texto limpo ausentes; comparação lexical pendente. |
| **O Cabeleira: história pernambucana** — Franklin Távora | Novo registro de pesquisa: `BACH-WORK-O-CABELEIRA-1876`. Não importado. | Brasiliana USP registra Rio de Janeiro: Typographia Nacional, 1876, 317 páginas, autor 1842–1888 e campo “Direitos: Domínio público”. O PDF indicado é `019015_COMPLETO.pdf`, 6,73 MB. A página de rosto do PDF confirma título, autor e ano. Prazo estimado da obra-base: 01/01/1959. A carta/dedicatória de abertura e todo o paratexto precisam ser atribuídos antes da limpeza final. | PDF localizado e parcialmente inspecionado no navegador, mas não baixado em bytes nesta execução; SHA-256 próprio e comparação textual ainda pendentes. |
| **Broquéis** — Cruz e Sousa | Novo registro de pesquisa: `BACH-WORK-BROQUEIS-1893`. Não importado. | Wikimedia Commons identifica o PDF como digitalização de *Broquéis*, Magalhães & Cia. Editores, Rio de Janeiro, 1893, autor 1861–1898, 136 páginas; o arquivo está marcado como domínio público no Brasil. A página do arquivo declara SHA-1 `6faca51b6cfcba087476e03b16f4c43a0c9dc4b9`, que não substitui SHA-256 local. Prazo estimado da obra-base: 01/01/1969. Não reutilizar a transcrição Wikisource como se tivesse a mesma licença: a página textual declara CC BY-SA 4.0. Preferir o PDF original e revisar o conteúdo extraído. | PDF localizado e primeira página inspecionada; não baixado em bytes nesta execução; SHA-256 próprio e comparação textual ainda pendentes. |

### URLs de evidência por obra

- O Cortiço — Gutenberg: https://www.gutenberg.org/ebooks/69187 ; Brasiliana USP, edição de 1890: https://digital.bbm.usp.br/handle/bbm/4817
- A Falência — Gutenberg: https://www.gutenberg.org/ebooks/69229 ; Wikisource/edição: https://pt.wikisource.org/wiki/A_Fal%C3%AAncia
- Os Sertões — Biblioteca Digital da Câmara: https://bd.camara.leg.br/bd/items/3d4f1b9f-bc76-4be5-b284-c7ad047d7246
- O Cabeleira — Brasiliana USP: https://digital.bbm.usp.br/handle/bbm/3847 ; PDF: https://digital.bbm.usp.br/bitstream/bbm/3847/1/019015_COMPLETO.pdf
- Broquéis — arquivo PDF original no Commons: https://commons.wikimedia.org/wiki/File:Broqueis.pdf ; cópia direta: https://upload.wikimedia.org/wikipedia/commons/d/d9/Broqueis.pdf

## 4. Base legal de triagem

O art. 41 da Lei 9.610/1998 estabelece, em regra, prazo patrimonial de 70 anos contados de 1º de janeiro do ano seguinte ao falecimento do autor. O art. 42 trata de obras em coautoria indivisível. O cálculo aqui é apenas uma triagem da obra-base; ele não valida direitos de edição, organização, tradução, prefácio, notas, ilustração, fotografia, mapas, epígrafes, biografias ou conteúdo editorial de terceiros.

Texto oficial: https://www.planalto.gov.br/ccivil_03/leis/l9610.htm

## 5. Próximo gate técnico para Os Sertões, O Cabeleira e Broquéis

1. Baixar o arquivo original de cada instituição e guardar URL, data, tamanho, ETag/versão quando disponível e SHA-256 bruto.
2. Conferir folha de rosto, colofão, índice e páginas finais; atribuir prefácios, cartas, biografias, notas, ilustrações e mapas.
3. Extrair só o texto com OCR revisado contra páginas digitalizadas; registrar ferramenta, versão, codificação, páginas excluídas e SHA-256 limpo.
4. Comparar os textos integrais com os 23 arquivos de referência e com todos os candidatos já em quarentena; incluir duplicação exata, 8-grams, parágrafos e revisão semântica humana.
5. Criar manifesto e registro de direitos com permissões explícitas e parecer humano item a item. Manter HOLD até a documentação estar completa.

## 6. Estado final desta etapa

- O Cortiço e A Falência reconciliados com dois registros já existentes; não duplicar.
- 14/14 hashes limpos da quarentena conferidos.
- 14 candidatas comparadas contra 23 textos de referência; sem duplicação exata ou alerta lexical pelos limites declarados.
- Os Sertões, O Cabeleira e Broquéis registrados como prospectos bibliográficos; sem SHA-256 local e sem comparação textual concluída.
- Nenhuma permissão de treino/comercial/distribuição concedida por esta auditoria.
- Nenhum arquivo do corpus ativo, split, checkpoint ou peso alterado; nenhum treino iniciado.


## 7. Complemento de inspeção documental — 23/12/2026

A inspeção dos PDFs por extração textual do visualizador de documentos foi possível, embora os binários não tenham sido baixados para o workspace de auditoria. Portanto, isto acrescenta evidência de conteúdo e edição, mas **não** cria hash local, nem fecha a comparação lexical.

### O Cabeleira — edição de 1876

- O PDF da Brasiliana USP foi aberto e tem 335 páginas no visualizador, enquanto o catálogo informa 317 páginas físicas. Essa diferença precisa ser registrada como diferença entre páginas do arquivo digital e paginação física, não como erro automático.
- A extração OCR identifica a folha de rosto como *O Cabelleira — Historia Pernambucana*, Franklin Távora, Rio de Janeiro, Typographia Nacional, 1876.
- As páginas iniciais contêm uma carta/dedicatória dirigida a “Meu amigo”, assinada por Franklin Távora; a obra traz também a série *Litteratura do Norte*. O material parece integrar o próprio texto editorial da edição, mas deve ser preservado como segmento separado no manifesto até confirmação humana da autoria e da decisão de inclusão.
- Referência da extração: PDF oficial Brasiliana USP, https://digital.bbm.usp.br/bitstream/bbm/3847/1/019015_COMPLETO.pdf .
- Situação segue HOLD: nenhum binário local, SHA-256 bruto, texto limpo ou comparação integral.

### Broquéis — edição de 1893

- O PDF da Brasiliana USP foi aberto e o visualizador informa 137 páginas; o catálogo informa 124 páginas físicas. A diferença pode decorrer de folhas digitalizadas adicionais e deve ser reconciliada por folha de rosto/índice.
- A página do catálogo declara que itens DSpace são protegidos por direitos reservados salvo indicação em contrário; não há no registro aberto uma etiqueta explícita de domínio público. A página do Commons marca o scan como PD-BR, mas isso não substitui a revisão do arquivo, do scan e dos termos aplicáveis.
- A página do Commons informa checksum SHA-1 `6faca51b6cfcba087476e03b16f4c43a0c9dc4b9`; continua faltando SHA-256 calculado localmente.
- Preferir obter o exemplar diretamente da Brasiliana USP (2,72 MB, 124 páginas físicas) e documentar a licença/condições do item antes de ingestão. Não reutilizar a transcrição Wikisource CC BY-SA como se fosse o PDF original.
- Referência do PDF oficial: https://digital.bbm.usp.br/bitstream/bbm/3901/1/004478_COMPLETO.pdf .
- Situação segue HOLD: sem binário local, SHA-256 bruto, texto limpo ou comparação integral.

### Os Sertões — primeira edição

O registro da Câmara confirma 633 páginas, primeira edição de 1902 e arquivo de 179,72 MB. O bundle de licença está identificado como licença específica acordada no envio, mas o texto da licença ainda não foi recuperado e lido. Não baixar para o corpus nem processar para treino até revisar esse documento. Referências: https://bd.camara.leg.br/bd/items/3d4f1b9f-bc76-4be5-b284-c7ad047d7246 e https://bd.camara.leg.br/bd/items/3d4f1b9f-bc76-4be5-b284-c7ad047d7246/full .

**Conclusão do complemento:** dois PDFs foram inspecionados por extração OCR no visualizador; nenhum dos três prospectos recebeu hash local ou comparação textual integral. A decisão de HOLD permanece inalterada.
