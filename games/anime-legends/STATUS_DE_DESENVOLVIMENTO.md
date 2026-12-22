# ANIME LEGENDS — Estado real do desenvolvimento

**Data do registro:** 22/12/2026  
**Branch:** `anime-legends`  
**Projeto:** `games/anime-legends/UnityProject`  
**Editor definido:** Unity 6000.3.31f1 — Unity 6.3 LTS  
**Destino:** Windows, Android e iOS

## O que já foi registrado no repositório

### Direção e planejamento
- GDD com história original de Asterra, regiões, exploração, party de quatro, combate, poderes, progressão e critérios de aceite.
- Arquitetura técnica com módulos de jogo, dados por ScriptableObjects, carregamento de regiões, save local e orçamento de performance.
- Primeira região desenhada como vertical slice: Vale de Aurória.
- Direção de IP original: não reutilizar personagens, nomes, mapas, músicas, modelos ou outros assets de Genshin Impact/animes.

### Código de protótipo
- Inicializador que gera uma região de teste com Terrain procedural (altura por ruído, clareira, caminho e bacia do lago), objetos provisórios e estruturas de vila.
- Personagem básico, CharacterController e câmera orbital com tentativa de prevenção de colisão.
- Movimento com corrida, stamina, salto, planagem simples, escalada por marcador e nado em volume de água.
- Quatro definições provisórias de personagens, com quatro modelos de bloco, braços/pernas, armas distintas, animação procedural simples, troca de visual e atributos por integrante.
- Vida individual por personagem, preservada durante a troca e incluída no save local.
- Mapa esquemático da região com posição do jogador e marcadores de vila, lago, penhasco, portal, chefe e três baús; mapa de mundo completo, zoom, arrasto e viagem rápida ainda pendentes.
- Três baús exploráveis com recompensas de Ecos de Memória e Fragmentos de Éter; os IDs impedem coleta duplicada, e inventário e baús abertos são salvos.
- Ataque básico, combo de três golpes com finalizador de dano ampliado e empurrão, esquiva, projétil elemental e seis forças com reações de protótipo.
- NPC guia Eira, missão inicial com coleta de cristais, derrota de saqueadores e chefe Sentinela da Cicatriz em duas fases; portal condicionado à conclusão.
- Barra de vida do chefe e desbloqueio do chefe após reunir três cristais e derrotar dois saqueadores.
- Inimigos simples que perseguem e atacam.
- Cristais colecionáveis e uma missão experimental.
- HUD de protótipo com joystick, arraste para câmera, botões touch, Safe Area e Input System UI Module.
- InputRouter com bindings de teclado, mouse e gamepad; movimentos, câmera, combate, interação, troca de equipe e UI já apontam para o novo Input System.
- Assistente Editor para criar/atribuir URP em Graphics e Quality, gerar a cena e diagnosticar configurações.
- Dependências atualizadas para Input System 1.20.2 e Addressables 2.10.3 na linha Unity 6000.3.
- Vila inicial com Eira, missão curta e portal que muda de estado quando a missão é concluída.
- Lago com volume de nado, penhasco marcado para escalada e movimento básico de corrida, salto e planagem.
- Equipe experimental de quatro personagens com troca e afinidades elementais.

## O que ainda NÃO está pronto

- **Não existe build APK, AAB, EXE ou IPA.**
- **O projeto ainda não foi aberto, compilado ou testado no Unity Editor nesta etapa.** As verificações feitas até aqui foram revisão estática dos arquivos e das ligações entre métodos; isso não prova compilação nem execução.
- A cena é um blockout com terreno procedural e objetos por primitivas; ainda não tem arte final, texturas e vegetação de produção, personagens com rigs/animações ou qualidade visual de um RPG AAA.
- Os quatro membros agora têm modelos provisórios separados, armas de formas diferentes e vida individual, com animação procedural de caminhada/corrida; continuam sem rigs e animações finais, movimentos próprios e movesets completos.
- A história ainda é apenas um prólogo de missão simples; diálogos completos, inventário, equipamento avançado, chefes de outras regiões, puzzles elaborados, domínios, mapa de mundo completo, viagem rápida e regiões streaming continuam pendentes.
- O save local agora registra progresso, missão, cristais, inimigos, chefe, baús abertos, materiais, posição segura, personagem ativo e saúde individual; sincronização entre PC/Android/iOS ainda não existe.
- O URP está declarado como dependência. O assistente Editor tenta criar e atribuir o URP Asset, mas essa ação ainda não foi executada no Unity Editor.
- O manifesto declara Input System, uGUI e os módulos nativos utilizados (áudio, JSON, física e Terrain); o diagnóstico do Editor verifica essas dependências. Ainda é necessário abrir o projeto e confirmar a resolução real no Package Manager.
- A migração dos scripts de gameplay e da UI para o Input System foi registrada no código; ainda é necessário compilar e verificar bindings, eventos touch, câmera e controle físico no Unity Editor.
- O terreno, água, escalada, planagem e troca de personagens foram registrados em código, mas ainda precisam de teste dentro do Unity e ajuste de colisões, câmera, altura do terreno e resposta dos controles.
- Sem validação de FPS, temperatura, bateria, consumo de memória, compatibilidade de controles ou estabilidade em aparelhos reais.

## Revisão estática adicional — 22/12/2026

- Conferida a propriedade `GameProgress.BossDefeated`: o conteúdo atual da branch a declara uma única vez e a utiliza na restauração, no reset e no fluxo do chefe. Uma leitura intermediária do diff mostrou uma duplicata temporária; a verificação atual confirmou que ela não permanece.
- Reforçada a recuperação do save: se o arquivo principal estiver ausente ou inválido, o carregador tenta recuperar um `.bak` válido e depois um `.tmp` válido antes de iniciar um progresso novo.
- Arquivos inválidos do save principal são preservados como `.old` antes da tentativa de recuperação.
- Se dados de vida da equipe estiverem ausentes no JSON, o carregador não os interpreta como quatro personagens com zero de vida; marca essa parte como indisponível para usar os valores iniciais.
- Foram revisadas as ligações entre progresso, save, missão, chefe, equipe, vida, controles e HUD. Isso é uma revisão estática dirigida, não uma compilação.
- Corrigido o nome da fonte interna do HUD de `Arial.ttf` para `LegacyRuntime.ttf`, seguindo a fonte padrão usada pelo código atual do uGUI; isso evita a exceção de fonte interna inválida em versões recentes do Unity.

## Dependências alinhadas à linha LTS escolhida

- Unity 6000.3.31f1.
- URP 17.3.0 (pacote core da linha 6000.3).
- uGUI 2.0.0, declarado explicitamente no manifesto.
- Input System 1.20.2 (listado na atualização 6000.3.31f1).
- Addressables 2.10.3 (versão liberada para Unity 6000.3).
- uGUI 2.0.0 declarado explicitamente no manifesto para o HUD baseado em `UnityEngine.UI`.
- Módulos nativos `audio`, `jsonserialize`, `physics` e `terrain` declarados porque o runtime usa áudio, `JsonUtility`, colisores/física e Terrain.

A seleção foi feita para evitar misturar pacotes destinados a linhas diferentes do Unity. A atualização 6000.3.31f1 foi publicada em 17/12/2026. O URP e o uGUI são pacotes core vinculados ao Editor; Addressables e Input System usam versões liberadas/atualizadas para a linha 6000.3.

## Próxima ordem de trabalho

1. Abrir o projeto no Unity 6000.3.31f1, resolver pacotes e executar o assistente de URP.
2. Gerar a cena de teste, executar Diagnosticar projeto e corrigir todos os erros da Console.
3. Compilar no Unity Editor e corrigir os erros e avisos relevantes da Console; executar o diagnóstico e gerar a cena.
4. Testar a missão completa: Eira → três cristais → dois saqueadores → Sentinela (duas fases) → retorno a Eira → portal.
5. Testar câmera, teclado, mouse, controle físico, touch, escalada, nado, planagem e mapa.
6. Testar save com fechar/reabrir, incluindo cristais, inimigos, chefe, missão, baús abertos, Ecos de Memória, Fragmentos de Éter, personagem ativo e saúde individual.
7. Substituir o blockout por modelos 3D, rigs, animações finais, VFX, áudio e UI de produção.
8. Expandir para ruínas, caverna e puzzles; acrescentar baús especiais com chaves/mecânicas, inventário expandido e equipamento; depois implementar viagem rápida e streaming por regiões.
9. Só depois preparar builds experimentais para Windows, Android e iOS e medir FPS, memória, bateria e estabilidade em hardware físico.

**Critério de honestidade:** não marcar um marco como concluído até haver evidência verificável de execução, teste ou build. Commit no GitHub significa que os arquivos foram registrados, não que o jogo já funciona.
