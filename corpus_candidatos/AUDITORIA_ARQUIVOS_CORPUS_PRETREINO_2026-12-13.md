# Auditoria do artefato de corpus usado no pré-treino — 13/12/2026

**Execução que produziu o artefato:** [GitHub Actions #49145330127](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/49145330127)  
**Artefato:** `bach-corpus-publico-inicial` (ID `16689860608`)  
**SHA-256 do ZIP recuperado:** `a0d3b01ab05a3b155787bee675f4000acb7c32c37be3c4da05b64d753f588591`  
**SHA-256 do manifesto `corpus/fontes.json`:** `d52b863591e4e5ae917639afb25b00841705d36bfdaed18ad87350e1ae242bee`  
**SHA-256 do relatório de auditoria do corpus:** `dbdd358b6123ba574d39740f59aa86d04aad2682da8aaa505d81b2dede3c9dd2`

## 1. Integridade do pacote

O ZIP contém 15 textos, `fontes.json`, `download-report.json`, `relatorio_auditoria.json`, um índice RAG e embeddings. Os hashes SHA-256 dos 15 textos foram recalculados e **todos correspondem** aos hashes individuais do manifesto e do relatório. Não foi encontrada divergência de bytes nos 15 arquivos.

O relatório automático do corpus informa:
- 15 documentos e 3.872.645 caracteres;
- zero documentos duplicados;
- 977 parágrafos repetidos, todos curtos;
- zero duplicatas substantivas acima do limite de 80 caracteres;
- estado `clean`.

Esse resultado mede integridade, cobertura de duplicatas e consistência do processamento; não é uma revisão jurídica, editorial ou de licença.

## 2. Divergência crítica no manifesto antigo

No manifesto arquivado, as 15 entradas estão marcadas como:
- `license = Public-Domain-Verified`;
- `training_permission = true`;
- `commercial_use_allowed = true`;
- `legal_reviewed = true`.

Mas, para **todas as 15 entradas**, `permission_reference` está ausente/nulo e não existem os objetos estruturados `rights_review`, `content_review` ou `commercial_use_review` exigidos posteriormente pelo validador reforçado.

O registro de revisão posterior mantido no repositório (`corpus_candidatos/revisao_usuario_declarada.json`) registra a declaração do usuário de que revisou o material, mas também explicita que não foram anexados documentos/links probatórios, nomes/mapeamento de revisores independentes ou notas contemporâneas, mantendo direitos, permissão de treinamento e uso comercial como não verificados.

**Tratamento de proveniência:** manter este manifesto e o pacote como evidência histórica imutável; não tratar as flags antigas como aprovação válida; não usar o pacote ou os embeddings derivados em novo pré-treino, SFT, RAG ou publicação até conciliação documentada e aprovação fonte-a-fonte. Não apagar nem sobrescrever o artefato histórico.

## 3. Inspeção da folha de rosto e do conteúdo inicial de cada arquivo

Os trechos abaixo foram lidos diretamente dos 15 arquivos extraídos do artefato, e não inferidos apenas do catálogo do Project Gutenberg.

| ID | Arquivo | SHA-256 do texto | Evidência direta da edição presente no arquivo | Observação de conteúdo/editorial |
|---|---|---|---|---|
| PG-55752 | `dom-casmurro.txt` | `22119569360067b6eb907f227b18be52d3883561c05b9070012eaf047cf4ac59` | Folha de rosto: Machado de Assis; H. Garnier; Rio de Janeiro / Paris. Não há ano impresso no bloco inicial extraído. | A bibliografia da BBM/USP registra primeira edição em 1899; a data não aparece na folha de rosto deste arquivo. Conferir exemplar digitalizado e correspondência da transcrição. |
| PG-55682 | `quincas-borba.txt` | `0476447eba5a37435d26a9090d8f467e3292c3109975f29574d3c92e6492c974` | Folha de rosto imprime Rio de Janeiro, B. L. Garnier, **1891**. | Evidência direta resolve o ano da edição contida no arquivo. A discussão 1891/1892 deve distinguir edição-fonte e descrições editoriais divergentes. |
| PG-69187 | `o-cortico.txt` | `cb8a872472ccf41609b64e86ce2721d71da11899948b428e674b88837c109a95` | Folha de rosto: **quarta edição**, H. Garnier, Rio de Janeiro/Paris; o ano não aparece no bloco inicial. | O catálogo do eBook identifica edição-fonte de 1897. Não confundir a quarta edição digitalizada com a primeira publicação de 1890. |
| PG-67740 | `iracema.txt` | `2fc49ea5e78695721cc361654bd6ec9a65fb42aebb326e938a1720c56c897c0e` | Folha de rosto: Companhia Nacional Editora, Lisboa, **1890**, 13ª série. | Esta é uma edição portuguesa posterior; não é a primeira edição brasileira de 1865. Inclui notícia biográfica do autor. |
| PG-28055 | `memorias-botanica-ficalho.txt` | `6f24a4bf033f1de1c1e1feb5b0eb9a3e752a8fc35ed75fb18d410e5361b4310f` | Folha de rosto: Typographia da Academia, Lisboa, **1878**, Conde de Ficalho. | Produzido de imagens do Google Book Search. Conferir detalhes do scan, tabelas, notas e eventuais materiais adicionais. |
| PG-31190 | `tratado-das-cores.txt` | `d4db1240a3742a8e6534aa74a0686ea108e6d0ff56cb54a50c3542574716ce1e` | O arquivo declara ser transcrição preparada por Júlio Reis e equipe PGDP; a página original está identificada como edição do século XVIII. | O próprio arquivo declara correções de erros de composição, reordenação do vocabulário, aplicação de errata e alteração da posição de notas; a versão HTML tem ilustrações. Rever separadamente o texto original e a camada editorial da transcrição. |
| PG-27715 | `eucalyptos-e-acacias.txt` | `044b143634c8043ded2f9b57981d45810d5f4f7aca4fc2a7eb3bfd9b281d70df` | Folha de rosto: Porto, Officinas do Commercio do Porto, **1920**. | O arquivo identifica digitalização disponibilizada pela bibRIA. O ano 1920 está no próprio texto e deve ser registrado como edição-fonte; o manifesto antigo o deixava nulo. |
| PG-44540 | `cinco-minutos-alencar.txt` | `f97bceef7f575721934b39ad297561188c8a2b2447224e177296c87c95dd453e` | Folha de rosto: edição especial, Typ. Mont'Alverne, Rio de Janeiro, **1894**. | Antes da folha de rosto, há nota editorial de Rita Farinha, datada de dezembro de 2013, explicando decisões de correção tipográfica. A camada editorial deve ser examinada separadamente. |
| PG-29040 | `como-e-porque-sou-romancista.txt` | `6a393b0b1de993003ea6425441dc202f8131300451074272d699ffc02e8c723e` | Folha de rosto: Typ. de G. Leuzinger & Filhos, Rio de Janeiro, **1893**. | O próprio texto editorial de abertura informa publicação póstuma, organizada/antecipada por Mário de Alencar. Revisar essa contribuição editorial. |
| PG-67724 | `o-guarany-volume-1.txt` | `cf15d19f57111f3793c85429431c3f1e7a0d46317f5eca5b353c00fe00a7620c` | Folha de rosto: **quinta edição**, B.-L. Garnier, Rio de Janeiro/Paris, tomo primeiro, **1883**. | O “Ao leitor” explica que a primeira edição foi publicada em 1857 e que esta quinta edição foi revista/corrigida pelo autor. A edição-fonte não é a primeira edição. |
| PG-38496 | `ubirajara-alencar.txt` | `8ad8eacb4d73fc6bb036fa878c6feacf64d0a423df842557a76c47923beee3cb` | Folha de rosto: Francisco Alves & Cia., Rio de Janeiro, **1911**. | Transcrição creditada a Júlio Reis, Fernanda Brojo, Manuela Alves, Rory O'Conor e equipe PGDP; inclui marcador de ilustração. |
| PG-24401 | `viagens-na-minha-terra.txt` | `f119b903eeb1bcf4cf7041b698a31a8d1b8592874b42ac0bbbc3784710db38d2` | Folha de rosto: Typographia da Gazeta dos Tribunaes, Lisboa, **1846**. | Nota editorial de Rita Farinha, janeiro de 2008, descreve decisões de correção de erros tipográficos e listas de errata nos volumes. Revisar a camada da transcrição. |
| PG-67535 | `triste-fim-policarpo-quaresma.txt` | `fb98663b0f6375220d5ef7f5ed1048bec519409a274878548bffb7cdb9a7e00b` | Folha de rosto: Typ. Revista dos Tribunaes, Rio de Janeiro, **1915**. | O texto fecha com indicação de publicação/continuação em Todos os Santos, janeiro–março de 1911. Registrar separadamente serialização e edição em livro. |
| PG-69229 | `a-falencia-julia-lopes.txt` | `d16f57302e0cbb9b16af4315a3ae26a17f893beebb052743a9c66e5af15392fd` | Folha de rosto: **2ª edição**, Officinas de Obras d'A Tribuna, Rio de Janeiro, **1901**. | Isto fixa a edição-fonte do artefato em 1901, mas não resolve sozinho a divergência catalográfica sobre qual exemplar foi a primeira edição. |
| PG-69239 | `era-uma-vez-julia-lopes.txt` | `f048682cf2e673a1eea002cbdfd70df261287b6a2c44c642cdc065d74637a8a7` | Folha de rosto: Jacintho Ribeiro dos Santos, Rio de Janeiro, **1917**. | O arquivo inclui dedicatória e poema atribuído a Filinto de Almeida antes do texto. Conferir separadamente a autoria e a situação desses elementos adicionais. |

## 4. Metadados corrigidos que o preparador deve registrar

O preparador passa a manter três datas distintas quando aplicáveis: início da serialização, primeira edição em livro e edição efetivamente representada pelos bytes do artefato. Isso evita usar a data de um folhetim como se fosse a edição em livro ou confundir a primeira edição com uma reedição digitalizada.

| ID | `serial_publication_year` | `original_publication` (primeira edição em livro) | `source_edition_year` (edição no artefato) |
|---|---:|---:|---:|
| PG-55752 | — | 1899 | 1899 (catálogo BBM; folha de rosto extraída sem ano) |
| PG-55682 | 1886 | 1891 | 1891 |
| PG-69187 | — | 1890 | 1897 (metadado de edição-fonte PG; folha de rosto indica 4ª edição) |
| PG-67740 | — | 1865 | 1890 |
| PG-28055 | — | 1878 | 1878 |
| PG-31190 | — | 1787 | 1787 |
| PG-27715 | — | 1920 | 1920 |
| PG-44540 | 1856 | 1856 | 1894 |
| PG-29040 | — | 1893 (publicação póstuma) | 1893 |
| PG-67724 | 1857 | 1857 | 1883 |
| PG-38496 | — | 1874 | 1911 |
| PG-24401 | — | 1846 | 1846 |
| PG-67535 | 1911 | 1915 | 1915 |
| PG-69229 | — | não resolvido | 1901 (2ª edição impressa no arquivo) |
| PG-69239 | — | 1917 | 1917 |

Para fins do manifesto, `original_publication` representa a primeira edição em livro quando conhecida; `serial_publication_year` registra o início de publicação em folhetim quando identificado; `source_edition_year` registra a edição usada para criar a transcrição. Em *A Falência*, a folha de rosto confirma a segunda edição de 1901, mas não determina sozinha o ano da primeira edição. As datas são metadados bibliográficos, não decisões jurídicas.

## 5. Decisão técnica para o corpus

1. Guardar o ZIP histórico, manifesto e relatório originais como artefatos de auditoria; não editá-los.
2. Marcar o manifesto antigo como **proveniência em conflito / revisão jurídica pendente**, porque as flags positivas não têm referências ou objetos de revisão compatíveis e a declaração posterior no repositório mantém a aprovação pendente.
3. Manter os 15 arquivos fora do corpus ativo de novo pré-treino, SFT, embeddings e RAG até reconciliação fonte-a-fonte dos direitos e da camada de edição/transcrição.
4. Usar os hashes registrados para mapear a revisão humana a exatamente os bytes que serão usados. Se qualquer texto mudar, gerar novo hash e revisar novamente.
5. Não inventar nomes ou pareceres de revisores, não converter a declaração de revisão do usuário em parecer independente e não alterar flags de permissão sem documentação humana verificável.

**Esta auditoria não aprova nenhuma das 15 fontes nem libera o modelo-base antigo.** Ela identifica, com base nos próprios arquivos, as edições efetivamente presentes e os pontos exatos que precisam de revisão.

## 6. Relação comprovada com o checkpoint-base BACHGPT v1

Os logs do workflow [Treinar BACHGPT próprio do zero — execução #49145442121](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/49145442121) demonstram que o job:

1. baixou explicitamente o artefato `bach-corpus-publico-inicial`, ID `16689860608), do workflow de preparação #49145330127;
2. conferiu o digest do ZIP baixado como `a0d3b01ab05a3b155787bee675f4000acb7c32c37be3c4da05b64d753f588591`, igual ao ZIP inspecionado nesta auditoria;
3. copiou os 15 arquivos de texto para `corpus/`;
4. executou a versão antiga de `validar_corpus.py`, que retornou `{"status":"approved_for_training_pipeline","kind":"text","documents":15,"sources":15}`;
5. pré-treinou o checkpoint v1 em 1.200 passos e exportou ONNX.

O modelo gerado registra 957.184 parâmetros, Byte-BPE v1, vocabulário 1.024, contexto 256, largura 128, 4 camadas, 4 cabeças; divisão 11 documentos de treino, 2 de validação e 2 de teste; perda de validação 4,88336 e perda de teste 4,94005. A equivalência ONNX/PyTorch passou com erro absoluto máximo de aproximadamente 2,38×10⁻⁶. Esses dados confirmam o histórico de execução e o formato do checkpoint; não aprovam a qualidade conversacional nem resolvem os direitos das fontes.

A saída antiga `approved_for_training_pipeline` foi produzida antes do validador mais rigoroso exigir os objetos individualizados `rights_review`, `content_review` e `commercial_use_review`. O manifesto antigo não tinha esses três objetos nem `permission_reference`, apesar de conter flags permissivas. A declaração posterior registrada no repositório mantém as permissões como não verificadas e pendentes de evidência independente.

**Conclusão de proveniência:** o checkpoint-base v1 deriva comprovadamente do pacote de 15 obras auditado aqui. Ele fica marcado como `provenance_quarantined_pending_rights_review`: não usar como base para novo SFT/pré-treino, como fonte de RAG, nem como candidato de publicação até a revisão por documento/hash ser concluída. O manifesto e os pesos históricos não foram alterados. O arquivo de estado correspondente é `artifacts/bach-core/provenance-review.json`.

Além da pendência de direitos, o checkpoint v1 é incompatível com o novo pipeline SFT Byte-BPE v2 com EOS. A nova base deve ser treinada separadamente, a partir de um corpus devidamente aprovado.

