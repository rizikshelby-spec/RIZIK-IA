# ANIME LEGENDS

RPG de ação e aventura anime **original** em 3D, com mundo aberto, câmera orbital em terceira pessoa, exploração, história e combate em equipe. Plataformas-alvo: Windows, Android e iOS.

## Direção do jogo

A meta é oferecer a estrutura de um RPG de ação anime em mundo aberto: regiões distintas, exploração livre, escalada, nado e planagem, missões, quebra-cabeças, equipe de até quatro personagens, troca rápida e poderes combináveis. A referência de gênero é Genshin Impact; universo, personagens, nomes, mapas, habilidades, interface, trilha e assets do ANIME LEGENDS serão próprios.

Leia primeiro:
- `GDD_ANIME_LEGENDS.md` — visão, história, exploração, combate, personagens, região inicial e critérios de aceite.
- `ARQUITETURA_TECNICA_OPEN_WORLD.md` — arquitetura Unity, streaming, dados, controles, performance e save.
- `STATUS_DE_DESENVOLVIMENTO.md` — o que existe de verdade, o que ainda falta e a ordem de trabalho.

## Estado atual

**Fundação de protótipo — ainda não é uma vertical slice validada nem uma versão pronta para instalação.** A branch contém:
- Projeto Unity inicial e geração de região de teste com Terrain procedural, vila, lago, penhasco e portal.
- Movimentação, câmera orbital, corrida, salto, planagem, tentativa de escalada/nado, combate, inimigos e cristais de teste.
- Quatro modelos provisórios com braços, pernas, armas e silhuetas distintas; troca de personagem com vida individual e animação procedural simples de caminhada/corrida.
- Mapa esquemático do Vale de Aurória com posição do jogador e marcadores de vila, lago, penhasco, portal, Sentinela e três baús.
- Três baús de exploração com materiais persistentes: Ecos de Memória e Fragmentos de Éter.
- Save local versionado com posição segura, progresso, missão, cristais, inimigos derrotados, chefe, baús abertos, materiais, personagem ativo e vida da equipe.
- Chefe Sentinela da Cicatriz com telegraph, duas fases, ataque em área e barra de vida.
- HUD touch experimental.
- Direção e arquitetura revisadas para evoluir a um RPG open-world com equipe, elementos e regiões.

O cenário atual gerado por primitivas é temporário. Não representa a qualidade visual final pretendida.

## Ferramentas e pacotes

- Unity **6000.3.31f1 (Unity 6.3 LTS)** — versão LTS atualizada em 17/12/2026.
- URP 17.3.0 (pacote core para gráficos escaláveis).
- Input System 1.20.2 (teclado, mouse e gamepad via Input Actions).
- Addressables 2.10.3.
- uGUI (pacote core fornecido pelo Editor).
- C# e Git.

O URP é a base para perfis gráficos escaláveis de PC a mobile. O pacote URP deve estar configurado também em **Project Settings > Graphics** e **Project Settings > Quality**; apenas adicionar a dependência ao manifest não cria nem seleciona automaticamente o asset de renderização. Ao abrir o projeto, confirme os pacotes resolvidos e gere/associe um URP Pipeline Asset pelo Unity Editor antes de começar a arte final.

## Abrir o projeto

1. Instale Unity Hub e Unity 6000.3.31f1.
2. Clone o repositório e abra `games/anime-legends/UnityProject` pelo Unity Hub.
3. Aguarde o Package Manager resolver os pacotes.
4. No Unity, execute **ANIME LEGENDS > 1 - Configurar URP multiplataforma**. O assistente cria/seleciona o URP Asset e o atribui em Graphics e Quality.
5. Execute **ANIME LEGENDS > 2 - Gerar arena de teste** para criar a cena inicial.
6. Execute **ANIME LEGENDS > 3 - Diagnosticar projeto** e confira a Console.
7. Abra `Assets/Scenes/AnimeLegendsPrototype.unity` e pressione Play.

## Controles do protótipo atual

**PC:** WASD/setas para mover; M ou Tab para abrir/fechar o mapa; mouse direito + movimento para girar a câmera; J ou clique esquerdo para atacar; Espaço para pular/planar; Ctrl esquerdo para esquivar; K ou E para poder elemental; R para carregar energia; F para falar com Eira; 1–4 para trocar integrante. Há bindings iniciais para controle Xbox/compatível.

**Android/iOS:** botão MAPA para abrir/fechar o mapa; analógico e arraste no lado direito para câmera; botões touch de ataque, esquiva, poder, pulo/planagem, corrida e ação contextual/troca.

O InputRouter cria as Input Actions em código durante a execução; os controles touch continuam ligados ao HUD, e a UI usa InputSystemUIInputModule. A calibração de sensibilidade, layouts e gamepad precisa de teste no Editor e em aparelhos reais.

## Build

No Unity, abra **File > Build Profiles**:
- Windows: módulo Windows Build Support.
- Android: Android Build Support, SDK, NDK e OpenJDK.
- iOS: iOS Build Support; a geração final e assinatura do aplicativo exigem macOS/Xcode ou uma infraestrutura de build na nuvem.

As três builds precisam ser testadas em aparelhos reais. Não considerar o Editor como validação de mobile.

## Próximos marcos

1. Abrir o projeto no Unity 6000.3.31f1, resolver pacotes, configurar URP e compilar todos os scripts.
2. Executar o diagnóstico e testar a missão completa, o chefe, a troca de personagens, o mapa e o save.
3. Corrigir colisões, câmera, física, escalada, nado, planagem e controles em PC e touch.
4. Substituir os modelos de bloco por personagens, rigs, animações, VFX e cenários autorais.
5. Expandir Aurória com ruínas, caverna, puzzles, baús, inventário e pontos de viagem.
6. Validar streaming de regiões e perfis gráficos; depois gerar e testar builds Windows, Android e iOS.

## Propriedade intelectual

Usar personagens, nomes, roupas, poderes, regiões, diálogos, música, efeitos e identidade visual próprios. Genshin Impact e animes conhecidos são apenas referências de gênero/experiência; não copiar assets, personagens, marcas ou conteúdo protegido.
