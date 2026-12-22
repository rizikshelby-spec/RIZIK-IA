# ANIME LEGENDS — Arquitetura técnica do mundo aberto

## Objetivo

Evoluir o protótipo atual de arena gerada por primitivas para um RPG de ação de mundo aberto, multiplataforma e escalável. A arquitetura será modular e orientada a dados; sistemas de jogo não devem ficar acoplados ao gerador de cenário.

## 1. Decisões de tecnologia

- **Editor:** Unity 6000.3.31f1 (Unity 6.3 LTS), atualização lançada em 17 de dezembro de 2026.
- **Renderização:** Universal Render Pipeline (URP) 17.3.0, fornecido como pacote core para a linha 6000.3.
- **Input:** Input System Package 1.20.2, listado na atualização do Editor 6000.3.31f1. InputRouter cria ações em código para teclado, mouse e gamepad; HUD touch fornece movimento e gesto da câmera.
- **Câmera:** câmera orbital própria no protótipo; Cinemachine não está instalado.
- **Conteúdo sob demanda:** Addressables 2.7.2, versão liberada para Unity 6000.3, para assets e cenas carregados por endereço e operações assíncronas.
- **Interface:** uGUI como pacote core fornecido pelo Editor; Safe Area e escalonamento para telas mobile.
- **Linguagem:** C#.
- **Dados:** ScriptableObjects para personagens, habilidades, armas, inimigos, itens, diálogos, missões e regiões.

URP 17.3.0 é a escolha de renderização deste projeto para manter uma base comum de gráficos escaláveis em mobile e PC. O protótipo não deve migrar de volta para Built-In sem uma decisão técnica documentada.

## 2. Camadas do projeto

`Core`
- Bootstrap, configurações, eventos e inicialização.
- Serviço de save e versão de dados.
- Gerenciamento de cenas e estados globais.

`Input`
- Actions: Move, Look, Jump, Sprint, Climb, Glide, Swim, Attack, Skill, Burst, SwitchCharacter, Interact, Pause.
- Action Maps para Gameplay, UI e Dialogue.
- Rebinding e sensibilidade por plataforma.

`Character`
- Motor de movimento.
- Stamina e estados de movimento.
- Câmera e foco.
- Animação e controle de personagem.

`Combat`
- Combo/ataque, esquiva, mira e hit detection.
- Habilidades e recarga.
- Sistema de elementos e reações.
- Alvo, dano, resistência, stagger e telegraph.

`Party`
- Formação de até quatro integrantes.
- Personagem ativo e cooldown de troca.
- Dados, nível, arma, atributos, talentos e elemento de cada membro.

`World`
- Regiões e subáreas.
- Pontos de interesse e viagem rápida.
- Puzzles, baús, recursos e coleta.
- NPCs, encontros e eventos.

`Quest`
- Objetivos, condições, diálogos, flags de história e recompensas.
- Missões principais, secundárias e histórias de personagem.

`Content`
- Prefabs, materiais, animações, áudio e dados.
- Addressables para carregar conteúdo de regiões e personagens.

`UI`
- HUD, mapa, inventário, equipe, personagem, diálogo, missão e configurações.

## 3. Mundo e streaming

Não criar uma única cena gigantesca com tudo ativo.

- Dividir a região em cenas/subáreas com limites claros.
- Manter uma cena bootstrap leve e uma cena persistente para sistemas globais.
- Carregar áreas vizinhas de forma assíncrona conforme o jogador se aproxima.
- Descarregar áreas distantes depois de salvar estado relevante.
- Addressables para grupos de prefabs, áudio, personagens e conteúdo de atualização.
- Cachear assets compartilhados e liberar handles corretamente.
- Evitar referências diretas que empacotem dependências repetidas em vários bundles.
- Gerar relatório de Build Layout para identificar assets duplicados.

A primeira região deve funcionar como uma zona aberta compacta, não um streaming mundial complexo. O streaming em células só entra quando o tamanho e as medições demonstrarem necessidade.

## 4. Sistema de dados

ScriptableObjects sugeridos:
- CharacterDefinition
- WeaponDefinition
- AbilityDefinition
- ElementDefinition
- ElementReactionDefinition
- EnemyDefinition
- ItemDefinition
- QuestDefinition
- RegionDefinition
- DialogueDefinition

Dados de balanceamento não devem ficar espalhados em números mágicos por scripts. Os componentes executam regras; os assets definem parâmetros e conteúdo.

## 5. Movimento em estados

Estados iniciais:
- Grounded
- Airborne
- Sprinting
- Climbing
- Swimming
- Gliding
- Dodging
- Stunned
- Interacting

Transições precisam ser explícitas e testadas. Stamina é um recurso comum de sprint, climb, swim e glide. O personagem deve sair de um estado com segurança quando a superfície ou água deixam de ser válidas.

## 6. Combate de equipe

- Até quatro slots.
- Troca do personagem ativo por input.
- Cada personagem recebe seu próprio CharacterDefinition.
- Ataques normais, habilidade e técnica suprema têm custos/recargas independentes.
- Elemento aplicado ao alvo tem duração e intensidade configuráveis.
- O ReactionResolver consulta combinações de dois estados e produz efeito padronizado.
- Efeitos devem ser reproduzíveis e determinísticos para facilitar balanceamento e futura sincronização online.

A equipe de quatro é parte importante da experiência de referência; as regras e personagens serão originais.

## 7. Câmera e controles

- Câmera orbital com limites verticais, damping e colisão.
- Recentragem suave atrás do personagem.
- Zoom limitado em mobile, PC e controle.
- Mouse, touch e gamepad usam o mesmo Input Action Asset.
- Touch: joystick esquerdo + área de drag da câmera + botões contextuais.
- Safe Area para notch, Dynamic Island e barras de sistema.

## 8. Renderização e orçamento mobile

- URP com perfis Low / Medium / High.
- Mobile começa em 30 FPS estáveis; 60 FPS é meta opcional por dispositivo.
- Controlar render scale, resolução, sombras, distância de desenho, transparência e pós-processamento.
- Usar LOD/Mesh LOD em árvores, rochas, prédios e objetos de fundo.
- Usar occlusion culling apenas em áreas onde a geometria e a medição justificarem; em espaços abertos pode custar mais CPU do que poupa.
- Usar pooling em projéteis, partículas e inimigos de spawn frequente.
- Instancing/batching e materiais compartilhados quando apropriado.
- Medir no aparelho real com Unity Profiler, Frame Debugger e profiler nativo do sistema.
- Registrar FPS, frame time, CPU, GPU, memória, temperatura, bateria e tempo de carregamento.

## 9. Save e cross-platform

Primeira versão:
- Save local versionado e validado.
- Guardar região, posição segura, missões, itens, personagens desbloqueados, recursos e configurações.
- Escrita atômica ou backup rotativo para reduzir risco de corromper save.

Fase online futura:
- Cross-save requer conta e serviço remoto; não acontece automaticamente apenas por compilar para três plataformas.
- O backend deve validar inventário e progressão se existir cooperação ou economia compartilhada.
- Não implementar multiplayer no primeiro vertical slice.

## 10. Ordem de migração do protótipo atual

1. Configurar URP e validar que materiais/shaders aparecem corretamente.
2. Validar o InputRouter e substituir bindings provisórios por um asset editável de Input Actions quando necessário.
3. Trocar a câmera fixa por câmera orbital com colisão.
4. Separar o gerador de arena do bootstrap de produção.
5. Criar CharacterDefinition e PartyManager.
6. Implementar seis forças originais e o ReactionResolver.
7. Implementar stamina, salto, escalada, nado e planagem.
8. Migrar a região para conteúdo por cenas/Addressables quando houver arte e escala suficiente.
9. Construir save local, quests e inventário.
10. Medir e ajustar PC, Android e iOS em hardware real.

## 11. Riscos que precisam permanecer visíveis

- Não é viável prometer escala, densidade de conteúdo ou qualidade visual de um jogo AAA sem equipe, tempo, assets e testes proporcionais.
- O protótipo atual é uma prova de código, não uma vertical slice validada.
- A qualidade visual depende de modelos 3D, rig, animação, shader, ambiente, iluminação, efeitos e direção de arte, não apenas de scripts.
- Compilação iOS exige macOS/Xcode em etapa de build.
- Cross-save/coop exigem infraestrutura, segurança, testes e custos operacionais.
- O escopo deve crescer por regiões concluídas, mantendo estabilidade nas três plataformas.

## Referências técnicas oficiais

- Unity 6000.3.31f1 (Unity 6.3 LTS): https://unity.com/releases/editor/whats-new/6000.3.31f1
- URP no Unity 6000.3: https://docs.unity.cn/6000.3/Documentation/Manual/com.unity.render-pipelines.universal.html
- Input System 1.20.2 e ações: https://docs.unity.cn/Packages/com.unity.inputsystem%401.20/manual/index.html
- Addressables (lista de pacotes lançados no Unity 6000.3): https://docs.unity.com/en-us/engine/6000.3/manual/packages-list/packages-all/pack-safe/com-unity-addressables
- Configurar URP no projeto: https://docs.unity.cn/6000.3/Documentation/Manual/urp/InstallURPIntoAProject.html
- LOD para reduzir polígonos em objetos distantes: https://docs.unity.cn/6000.3/Documentation/Manual/LevelOfDetail.html
- Performance URP: https://docs.unity.com/en-us/engine/6000.3/manual/analysis/graphics-performance-profiling/in-urp/understand-performance/understand-performance
- Unity Profiler e ferramentas nativas: https://unity.com/how-to/profiling-and-debugging-tools
- Genshin Impact — referência oficial de open world, exploração e equipe: https://genshin.hoyoverse.com/m/en/game
- Entrevista com diretor técnico sobre mundo e sistemas: https://blog.playstation.com/2020/08/28/genshin-impact-hits-ps4-september-28-bonuses-for-pre-orders-and-ps-players-detailed/

