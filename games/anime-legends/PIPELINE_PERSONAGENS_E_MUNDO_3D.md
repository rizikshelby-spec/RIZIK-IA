# ANIME LEGENDS — pipeline de personagens e mundo 3D de produção

## Estado real do projeto

A cena atual é 3D, mas os quatro heróis ainda são blockouts montados com primitivas Unity. O projeto não contém modelos humanoides FBX/GLB finais, esqueletos/Avatars configurados, Animator Controllers ou clipes de animação autorados. O script \`CharacterVisualAnimator\` é explicitamente um animador provisório dos blocos. Portanto, ainda não há personagens 3D detalhados de produção.

## Infraestrutura adicionada nesta etapa

- \`com.unity.animation.rigging\` 1.3.0 foi incluído no Package Manager.
- \`HumanoidAnimationDriver.cs\` foi adicionado como ponte entre \`PlayerMotor\` e um \`Animator\` Humanoid real.
- O driver envia \`Speed\`, \`VerticalSpeed\`, \`Grounded\`, \`Sprinting\`, \`Swimming\`, \`Climbing\` e \`Gliding\`; expõe gatilhos para \`Attack\`, \`Jump\`, \`Land\`, \`Hit\` e \`Dodge\`, além de \`AttackIndex\` e \`Blocking\`.
- O movimento continua sob responsabilidade de \`CharacterController/PlayerMotor\`; \`applyRootMotion\` fica desligado para evitar conflito com o controlador atual.
- \`CharacterVisualAnimator\` continua sendo o fallback do elenco provisório. O novo driver só deve ser usado quando um prefab humanoide real for importado e configurado.

## Pipeline de arte para cada personagem

1. **Modelo base:** criar Aren, Nira, Kael e Suri em Blender com anatomia estilizada consistente, rosto legível, mãos/pés completos, cabelo em mechas e silhuetas diferentes.
2. **Retopologia e malha:** preparar malha deformável, separar olhos/dentes/cabelo e criar malhas próprias para roupa, acessórios, armas e peças de armadura.
3. **Materiais:** usar materiais URP Lit/PBR para pele, tecido, couro, metal, cabelo e efeitos; evitar um único material chapado para o corpo inteiro. Criar mapas de cor, normal e máscara onde necessário.
4. **Rig humanoide:** criar esqueleto com hierarquia humanoide consistente, pesos de skinning revisados em ombros, cotovelos, quadris, joelhos e dedos; exportar FBX com escala e transforms aplicados.
5. **Avatar:** no Import Settings do FBX, selecionar \`Rig > Animation Type = Humanoid\`, criar/configurar o Avatar e validar a pose de referência antes de usar animações.
6. **Animator Controller:** construir máquina de estados e Blend Trees com os parâmetros enviados pelo \`HumanoidAnimationDriver\`. Reutilizar clips Humanoid entre heróis por Avatar retargeting.
7. **Animação secundária:** adicionar rig constraints para mira de cabeça, IK das mãos em armas/objetos e movimentos secundários controlados de cabelo, capa e acessórios.
8. **Roupa modular:** cada conjunto deve ter peças próprias de roupa e material, com variantes de cor e acessórios. Não apenas mudar a cor da mesma forma geométrica.

### Biblioteca mínima de animações

- Idle respirando, idle alternativo e virada de 90/180 graus.
- Caminhada, corrida, sprint e início/fim de movimento.
- Salto decolando, subida, queda e aterrissagem.
- Natação, escalada e planagem.
- Esquiva, bloqueio, hit reaction e recuperação.
- Combo leve, ataque pesado, habilidade elemental, lançamento de projétil e finalização.
- Transições suaves e animações em camadas para parte superior do corpo quando apropriado.

## Animator Controller — contrato de parâmetros

| Parâmetro | Tipo | Uso |
|---|---|---|
| \`Speed\` | Float 0–1 | Blend Tree idle/walk/run |
| \`VerticalSpeed\` | Float | Diferenciar subida e queda |
| \`Grounded\` | Bool | Solo versus ar |
| \`Sprinting\` | Bool | Sprint e postura |
| \`Swimming\` | Bool | Locomoção aquática |
| \`Climbing\` | Bool | Locomoção vertical |
| \`Gliding\` | Bool | Pose e animação de planagem |
| \`Attack\` | Trigger | Iniciar combo/ataque |
| \`AttackIndex\` | Int | Selecionar variação do combo |
| \`Jump\`, \`Land\`, \`Hit\`, \`Dodge\` | Trigger | Eventos pontuais |
| \`Blocking\` | Bool | Manter defesa ativa |

O controller e os clips ainda precisam ser criados com os modelos importados; o driver apenas transmite estado e eventos.

## Mundo 3D: próxima direção visual

- Trocar o aspecto de protótipo por terreno com camadas de solo, trilhas com geometria própria, rochas e vegetação com silhuetas variadas.
- Criar árvores, arbustos, flores, pedras e objetos de cenário com LOD e instancing; controlar densidade para não sobrecarregar o celular.
- Fazer água com shader, transparência/reflexo controlados e margens naturais no lago.
- Dar identidade aos edifícios: telhados modelados, madeira, pedra, janelas, portas, varandas e interiores acessíveis.
- Usar iluminação URP/PBR consistente, sombras com orçamento definido, reflection probes/light probes e fog atmosférico sem esconder o horizonte.
- Dividir o mapa em áreas carregáveis e usar Addressables quando a escala do mundo justificar; evitar colocar todo o cenário detalhado no mesmo bloco carregado.

## Critérios de aceitação antes de dizer “3D pronto”

- Cada herói tem modelo completo, Avatar Humanoid válido e prefab próprio.
- Caminhada, corrida, salto/queda, natação, escalada e planagem não quebram a malha nem atravessam o chão.
- Ataques acompanham a arma e o elemento correto; mãos e cabeça usam IK quando necessário.
- Roupa, cabelo e acessórios permanecem ligados corretamente ao esqueleto em todas as animações.
- Uma cena de teste percorre todas as transições em Play Mode sem exceções e sem warnings críticos.
- Perfil de desempenho é medido no alvo mobile; qualidade visual não é aprovada apenas pelo Editor.

## Fontes técnicas oficiais

- Unity Humanoid Avatar e retargeting: https://docs.unity.com/en-us/engine/6000.6/manual/animation-section/animation-mecanim/avatar-creationand-setup/retargeting
- Importação FBX e Avatar Humanoid: https://docs.unity.com/en-us/engine/6000.6/manual/assets-and-media/asset-types/models/importing/fbximporter-rig
- Animation Rigging 1.3: https://docs.unity.cn/Packages/com.unity.animation.rigging%401.3/manual/index.html
- Workflow de Rig Builder/Rig/Constraints: https://docs.unity.cn/Packages/com.unity.animation.rigging%406.6/manual/RiggingWorkflow.html
- Materiais URP/PBR: https://docs.unity.com/en-us/engine/6000.3/manual/materials-and-shaders/built-in/shaders-in-universalrp/choose

**Limitação desta etapa:** a infraestrutura para animar modelos Humanoid foi preparada, mas nenhum modelo final, Avatar, Animator Controller, clip ou build jogável foi produzido ou validado nesta alteração.
