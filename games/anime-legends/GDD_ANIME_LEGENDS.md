# ANIME LEGENDS — Documento de Design (GDD)

**Versão:** 0.1 — direção de jogo  
**Plataformas-alvo:** Windows, Android e iOS  
**Motor:** Unity 6000.3.31f1 (Unity 6.3 LTS)  
**Gênero:** RPG de ação e aventura 3D em mundo aberto  
**Câmera:** terceira pessoa, orbital e com colisão  
**Modelo de produção:** jogo original inspirado no formato de RPGs de ação anime em mundo aberto.

---

## 1. Visão do jogo

ANIME LEGENDS é uma aventura de fantasia anime em que o jogador explora um continente formado por regiões muito diferentes, conhece personagens recrutáveis, monta uma equipe de até quatro integrantes e combina poderes especiais para superar inimigos, chefes, desafios ambientais e mistérios.

A referência de experiência é a estrutura de um RPG de ação em mundo aberto como Genshin Impact: liberdade para explorar, deslocamento vertical, troca rápida de personagens, poderes combináveis, missões narrativas e descobertas pelo mapa. O jogo terá universo, história, personagens, nomes, design visual, mapas, interface, música e efeitos próprios. Não serão reutilizados personagens, regiões, modelos, diálogos, trilhas, logos ou arquivos do Genshin Impact ou de outros animes.

## 2. Pilares de experiência

1. **Exploração que recompensa curiosidade:** lugares altos, cavernas, ruínas, caminhos escondidos, baús, recursos, puzzles e pontos de viagem.
2. **Movimento divertido:** correr, pular, escalar, nadar e planar; a stamina deve exigir escolhas sem transformar a exploração em trabalho.
3. **Combate de equipe:** quatro personagens selecionáveis rapidamente, cada um com arma, elemento, função e estilo próprio.
4. **Combinações estratégicas:** aplicar poderes diferentes em sequência cria reações com efeitos visuais e táticos próprios.
5. **Mundo com identidade:** cada região tem clima, silhueta, paleta, arquitetura, fauna, música, história e mecânicas ambientais.
6. **História e vínculos:** missão principal, histórias de personagens, missões secundárias e NPCs com diálogos.

## 3. Fantasia original

### Premissa provisória

O continente de **Asterra** foi atravessado por uma fratura celeste chamada **Cicatriz do Firmamento**. A fratura alterou as correntes naturais de energia e despertou criaturas chamadas Ecos. O protagonista, um viajante sem memória, procura a origem da Cicatriz e reúne aliados cujos poderes conseguem estabilizar ou distorcer essas correntes.

Esta premissa é um ponto de partida, não um roteiro final.

### Forças elementais originais

O sistema inicial terá seis forças, com nomes e regras próprias:

- **Brasa:** calor, combustão, pressão e dano contínuo.
- **Maré:** água, fluxo, cura situacional e controle.
- **Trovão:** energia, encadeamento e interrupção.
- **Vendaval:** movimento, agrupamento e deslocamento.
- **Rocha:** defesa, impacto e construção de cobertura.
- **Seiva:** crescimento, raízes e efeitos de área.

As interações serão desenhadas para o nosso jogo. Exemplos de protótipo:
- Brasa + Maré = **Névoa Escaldante**: área de vapor que reduz visibilidade e causa dano ao longo do tempo.
- Trovão + Maré = **Arco Condutor**: o dano salta entre alvos molhados.
- Vendaval + Brasa = **Ciclone Ígneo**: amplia e desloca uma zona de fogo.
- Seiva + Maré = **Enraizamento**: prende inimigos em uma área.
- Rocha + Trovão = **Fratura Sísmica**: quebra defesa e interrompe inimigos pesados.

As reações precisam de regras, limites, feedback visual e testes de balanceamento. Não copiar nomes, ícones, fórmulas ou efeitos específicos de jogos de referência.

## 4. Equipe de personagens

- Equipe de até **quatro personagens**.
- Troca instantânea entre os integrantes ativos, com pequeno intervalo de segurança para impedir spam.
- Cada personagem terá: arma, atributos, elemento, ataque normal, habilidade, técnica suprema, animações, voz/identidade e papel na equipe.
- Papéis de combate propostos: atacante, suporte, controle e defesa; um personagem poderá misturar papéis.
- A primeira demonstração terá quatro personagens originais simples; só um será controlável de cada vez.
- Companheiros não ativos aparecem no menu da equipe e não precisam seguir o personagem no cenário na primeira versão.

### Armas iniciais

Espada leve, lança, lâmina pesada e foco arcano. Arcos e outras armas entram após validar o núcleo de combate.

## 5. Exploração

### Movimento

- Andar com aceleração/desaceleração gradual e correr com stamina.
- Pular com controle no ar e possibilidade de converter a queda em planagem.
- Animações de locomoção devem diferenciar repouso, caminhada, corrida, salto, nado, escalada e planagem; no blockout, as primeiras poses são procedurais, substituídas por clips/Blend Trees com rigs finais.
- Escalar superfícies marcadas como escaláveis, consumindo stamina.
- Nadar na água, com stamina e pontos seguros.
- Planar a partir de altura, com controle limitado e consumo de stamina.
- Queda e dano por queda só depois de ajustar animações e telemetria.

### Descobertas

- Baús comuns e raros.
- Materiais de ascensão e fabricação.
- Recursos de cozinha/cura.
- Ruínas, mecanismos, desafios de tempo, santuários e cavernas.
- Pontos de viagem rápida desbloqueados ao explorar.
- Mapa com marcadores, bússola e registro de objetivos.

A primeira região terá densidade de conteúdo antes de ganhar tamanho. Não vamos criar um continente enorme vazio para fingir escala.

## 6. Combate

### Ciclo básico

1. Ler padrão e distância do inimigo.
2. Aplicar um elemento.
3. Trocar de personagem.
4. Combinar habilidades para produzir uma reação.
5. Esquivar, reposicionar e concluir com ataques normais ou suprema.

### Inimigos

- Criaturas leves em grupos.
- Guardiões com escudo ou armadura.
- Inimigos à distância.
- Elite regional com padrão telegráfico.
- Chefe da primeira região, com fases e vulnerabilidades legíveis.

Cada inimigo precisa de telegraph (aviso visual/sonoro), janelas de contra-ataque e resistência coerente. Dificuldade não será baseada somente em aumentar vida.

## 7. História e estrutura de missões

- Prólogo jogável que ensina movimento, combate, troca de personagem e exploração.
- Missão principal com objetivos claros e cenas curtas.
- Missões secundárias com NPCs e recompensas úteis.
- Histórias individuais para os personagens.
- Domínios/instâncias de combate com regras próprias e recompensa semanal só será avaliada em fase posterior.
- Chefes de mundo com ciclos de ataque e materiais específicos.

## 8. Primeira região: Vale de Aurória

**Identidade:** vale verde de altitude, rios claros, penhascos, ruínas antigas e uma vila de madeira e pedra.

Conteúdo do primeiro vertical slice:
- Uma vila-base pequena com NPCs.
- Campo aberto, rio, uma elevação escalável e uma caverna.
- Um ponto de viagem rápida.
- Uma área de puzzle ambiental.
- Três tipos de inimigo.
- Um chefe original, a Sentinela da Cicatriz, com duas fases, ataques anunciados, janela de esquiva e barra de vida.
- Uma missão principal curta: falar com Eira, reunir três cristais, derrotar dois saqueadores, vencer a Sentinela da Cicatriz e retornar a Eira para abrir o portal.
- Duas missões secundárias (planejadas, ainda não implementadas no protótipo).
- Quatro personagens de teste com ao menos duas forças elementais no total.
- Um pequeno domínio de combate.
- Baús e recursos distribuídos em rotas de exploração; os materiais da primeira região incluem Ecos de Memória e Fragmentos de Éter.

## 9. Progressão

A primeira versão terá progressão simples e transparente:
- Nível de conta/aventureiro.
- Nível individual do personagem.
- Melhoria de arma.
- Talentos de personagem.
- Equipamentos com atributos controlados.
- Materiais obtidos no mundo, em missões e em chefes.

**Monetização e gacha não estão definidos.** Não vamos implementar sorteios pagos, banners ou economia premium sem uma decisão explícita e um desenho justo. O protótipo será jogável sem compras.

## 10. Interface e controles

### PC
- WASD: movimento; mouse: câmera.
- Espaço: pular/planar; Shift: correr.
- U: próximo traje da personagem ativa quando houver guarda-roupa.
- E: habilidade; Q: suprema; 1–4: trocar personagem.
- Clique esquerdo: ataque normal; botão direito: mirar/ataque secundário conforme arma.
- F: interagir.

### Android/iOS
- Analógico virtual à esquerda.
- Arrastar no lado direito para girar a câmera.
- Botões de pulo/planagem, corrida, habilidade, suprema, ataque, interação, troca de personagem, mapa e guarda-roupa.
- Layout ajustável para telas com notch e proporções diferentes.
- Opções de tamanho, opacidade e posição dos botões.

### Acessibilidade
- Remapeamento de controles no PC.
- Opções de sensibilidade da câmera.
- Legendas, tamanho de texto e indicadores visuais para ataques perigosos.

## 11. Direção visual e sonora

- Personagens anime estilizados com silhuetas claras e proporções consistentes.
- Moda de fantasia adulta e elegante para personagens femininas, com opções marcantes: corseletes estruturados, casacos curtos, capas, saias em camadas/fendas laterais, botas altas, acessórios e trajes de batalha; sensualidade de figurino sem nudez explícita.
- Guarda-roupa com paletas e conjuntos temáticos (Noite Carmesim, Rainha de Ônix, Maré Safira, Véu Lunar, Rosa de Batalha e Tempestade Esmeralda). A primeira implementação é uma troca de paleta e detalhes nas personagens Nira e Suri; peças separadas, tecidos/physics e editor completo de personagem ficam para fase posterior.
- Materiais pintados/estilizados e contornos/sombreamento próprios, sem replicar os assets ou o estilo proprietário exato de outro jogo.
- Paletas fortes, iluminação clara, landmarks legíveis à distância.
- Vegetação, arquitetura e partículas específicas por região.
- Trilha original com temas regionais e camadas dinâmicas no combate.
- Efeitos de poderes devem comunicar alcance, duração, perigo e combinação.

## 12. Plataformas e desempenho

- Windows, Android e iOS a partir do mesmo projeto Unity.
- Universal Render Pipeline (URP) como pipeline gráfico.
- Perfis gráficos escaláveis: baixo, médio e alto.
- Alvo inicial: 30 FPS estáveis em dispositivos móveis suportados; 60 FPS como opção em aparelhos com capacidade comprovada.
- Reduzir custo de sombras, luzes adicionais, transparências, pós-processamento e resolução dinâmica conforme o perfil.
- LOD para cenários e objetos, pooling para efeitos/inimigos repetidos e carregamento/descarregamento assíncrono por região.
- Medir em aparelho real com Unity Profiler e ferramentas nativas; não aprovar performance somente pelo Editor.

## 13. Escopo realista e marcos

### Marco A — Fundamentos jogáveis
- URP e projeto multiplataforma.
- Controlador, câmera orbital com colisão, HUD e inputs unificados.
- Uma arena/vale com movimento, inimigo e ataque.

### Marco B — Vertical slice de exploração
- Vila, rio, penhasco, caverna e caminho entre landmarks.
- Escalada, nado, planagem, stamina e ponto de viagem.
- Baús, puzzle, missão e salvamento local.

### Marco C — RPG de equipe
- Quatro personagens originais.
- Troca de personagem.
- Seis forças e reações próprias.
- Habilidades, suprema, inimigos e chefe.

### Marco D — Construção de mundo
- Regiões carregadas em partes.
- Missões e diálogos.
- Conteúdo, áudio, animações e arte final.

### Marco E — Builds e validação
- Build Windows.
- Build Android testada em aparelhos reais.
- Build iOS compilada com Xcode/macOS e testada em aparelho real.
- Testes de estabilidade, memória, bateria, calor, controles e salvamento.

## 14. Critérios de aceite do primeiro vertical slice

O vertical slice só será considerado pronto quando:
- O jogador puder completar a missão inicial do começo ao fim.
- Movimento terrestre, câmera, salto, escalada, nado e planagem funcionarem sem travar.
- A troca entre quatro personagens funcionar em PC e touch.
- Duas forças e ao menos três reações forem demonstráveis em combate e/ou puzzle.
- Inimigos e chefe tiverem telegraphs e estados claros.
- Progresso e itens persistirem após fechar e reabrir o jogo.
- Não houver erros bloqueadores na Console.
- Houver medições básicas de FPS, CPU, GPU e memória em cada plataforma de teste.

---

## Referências externas de pesquisa

- Genshin Impact — recursos oficiais: https://genshin.hoyoverse.com/m/en/game
- Mapa e identidade das regiões de Teyvat (referência de estrutura, não de conteúdo a copiar): https://genshin.hoyoverse.com/en/map
- Diretor técnico da HoYoverse sobre o mundo aberto, combate elemental e desafios técnicos: https://blog.playstation.com/2020/08/28/genshin-impact-hits-ps4-september-28-bonuses-for-pre-orders-and-ps-players-detailed/
- Diretor técnico da HoYoverse sobre a evolução gráfica e sistema de carregamento personalizado: https://blog.playstation.com/2021/04/21/genshin-impact-comes-to-ps5-on-april-28-taking-the-open-world-experience-next-gen/
- Unity 6.3 LTS: https://unity.com/blog/unity-6.7-lts-is-now-available
- Unity URP: https://docs.unity.com/en-us/engine/6000.6/manual/render-pipelines/universal-render-pipeline
- Unity Addressables: https://docs.unity.com/en-us/engine/6000.6/manual/assets-and-media/assets-managing-runtime/introduction
- Unity Input System: https://docs.unity.com/en-us/engine/6000.6/manual/input/introduction
- Unity Profiler/URP performance: https://docs.unity.com/en-us/engine/6000.0/manual/analysis/graphics-performance-profiling/in-urp/understand-performance/understand-performance
- Tower of Fantasy — entrevista oficial sobre customização de aparência/roupas e exploração com várias opções de travessia: https://www.unrealengine.com/developer-interviews/tower-of-fantasy-leverages-unreal-engine-to-bring-open-world-action-to-mobile-pc-and-playstation
- Tchia — recursos oficiais de salto, planagem, escalada, nado e itens cosméticos: https://www.playstation.com/en-us/games/tchia/
- Black Desert — exemplos oficiais de coleções e silhuetas de figurinos: https://blackdesert.pearlabyss.com/Asia/en-Us/News/Notice/Detail?_boardNo=19733
- Unity — Blend Trees para misturar movimentos similares como caminhada e corrida: https://docs.unity3d.com/cn/2018.3/Manual/class-BlendTree.html

**Nota:** Genshin Impact é usado como referência de gênero e estrutura de jogo. ANIME LEGENDS deve permanecer uma propriedade intelectual original.
