# Multimodalidade própria da BACH

## Regra de independência

A BACH não usa modelos de fala, visão ou linguagem pré-treinados por terceiros, nem APIs de inferência. Um modelo de modalidade só entra no produto quando a própria BACH o treinar, medir em dados separados e aprovar pelo gate automático e pela revisão humana.

O conteúdo enviado pelo usuário permanece no aparelho. Não enviar áudio, imagem ou vídeo a outro serviço.

## Estado real

- Texto: memória local, BM25/RAG, roteamento de ferramentas, cálculo determinístico e planejamento por etapas funcionam localmente. O checkpoint conversacional da BACH continua bloqueado: o estado publicado é falso e a qualidade atual não permite apresentá-lo como cérebro conversacional aprovado.
- Imagem: a BACH mede dimensões, tamanho, RGB médio, brilho e contraste com código próprio. Não reconhece objetos, pessoas, ações, relações nem texto.
- Áudio: a BACH mede duração, canais, frequência, RMS, pico e amostras quase silenciosas. Ainda não transcreve fala nem entende o conteúdo.
- Vídeo: a leitura local fica limitada a propriedades dos quadros e texto já fornecido pelo usuário. Não há reconhecimento autoral de ações, objetos ou fala.

## Caminho de treinamento autoral

1. Reunir exemplos criados pela equipe ou com autorização explícita, registrando origem, hash, idioma e condições de coleta.
2. Separar treino, validação e teste antes de qualquer ajuste. Não usar respostas de outras IAs como dados de treino.
3. Treinar componentes próprios separados para ASR, OCR/visão e linguagem; não compartilhar um benchmark com os dados de treino.
4. Medir cada modalidade em condições reais e variadas. Para fala: WER/CER. Para visão: OCR, detecção e perguntas visuais em avaliações distintas. Para texto: continuidade, raciocínio, programação, fundamentação e português.
5. Só conectar um componente após passar pelo gate e revisão humana. Mostrar a fonte e a incerteza de cada evidência sensorial.

Até esses passos terminarem, a interface informa as medições que consegue fazer e não inventa transcrições ou objetos.