using System.Collections.Generic;
using UnityEngine;

namespace AnimeLegends
{
    public sealed class AnimeLegendsBootstrap : MonoBehaviour
    {
        private const int HeightmapResolution = 129;
        private const float TerrainWorldSize = 220f;
        private const float TerrainWorldHeight = 55f;
        private static Terrain generatedTerrain;

        private void Start()
        {
            SaveService saveService = new GameObject("Save Service").AddComponent<SaveService>();
            GameSaveData save = saveService.LoadGame();
            GameProgress.Restore(save);

            QuestManager questManager = new GameObject("Quest Manager").AddComponent<QuestManager>();
            questManager.RestoreState(save);

            BuildLighting();
            BuildGround();
            BuildScenery();
            BuildWaterAndCliffs();
            BuildVillage();

            PlayerMotor player = BuildPlayer();
            if (save.hasPlayerPosition)
                player.transform.position = save.playerPosition;

            PlayerVitals vitals = player.GetComponent<PlayerVitals>();
            if (vitals != null && save.hasPartyHealth)
                vitals.RestoreHealthValues(save.partyHealth);

            PartyManager party = player.GetComponent<PartyManager>();
            if (party != null)
                party.SwitchTo(Mathf.Clamp(save.activeCharacterIndex, 0, 3));

            BuildCamera(player.transform, player);
            BuildGuideNpc(player.transform, questManager);
            BuildEnemies(player.transform);
            BuildBoss(player.transform);
            BuildCrystals();
            BuildChests();
            BuildPortal();

            MobileHUD hud = new GameObject("Mobile HUD").AddComponent<MobileHUD>();
            hud.Initialize(player.GetComponent<CombatSystem>());
            MobileHUD.SetStatus(save.hasMetGuide
                ? "Vale de Aurória — continue sua jornada."
                : "Vale de Aurória — encontre Eira e inicie sua jornada.");
        }

        private static void BuildLighting()
        {
            RenderSettings.ambientLight = new Color(0.62f, 0.69f, 0.78f);
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color(0.56f, 0.72f, 0.82f);
            RenderSettings.fogDensity = 0.0018f;

            GameObject sunObject = new GameObject("Sol de Aurória");
            Light sun = sunObject.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.35f;
            sun.color = new Color(1f, 0.91f, 0.76f);
            sun.shadows = LightShadows.Soft;
            sunObject.transform.rotation = Quaternion.Euler(43f, -32f, 0f);
        }

        private static void BuildGround()
        {
            TerrainData terrainData = new TerrainData
            {
                heightmapResolution = HeightmapResolution,
                size = new Vector3(TerrainWorldSize, TerrainWorldHeight, TerrainWorldSize)
            };

            float[,] heights = new float[HeightmapResolution, HeightmapResolution];

            for (int z = 0; z < HeightmapResolution; z++)
            {
                for (int x = 0; x < HeightmapResolution; x++)
                {
                    float worldX = -TerrainWorldSize * 0.5f +
                                   x / (float)(HeightmapResolution - 1) * TerrainWorldSize;
                    float worldZ = -128f +
                                   z / (float)(HeightmapResolution - 1) * TerrainWorldSize;

                    float broad = Mathf.PerlinNoise((worldX + 210f) * 0.008f, (worldZ + 170f) * 0.008f);
                    float ridgeNoise = Mathf.PerlinNoise((worldX + 35f) * 0.018f, (worldZ + 90f) * 0.018f);
                    float fine = Mathf.PerlinNoise((worldX - 70f) * 0.045f, (worldZ + 15f) * 0.045f);
                    float ridge = 1f - Mathf.Abs(ridgeNoise * 2f - 1f);

                    float height = 0.018f + broad * 0.20f + ridge * 0.13f + fine * 0.025f;

                    // Clareira central da vila e caminho principal ficam acessíveis e quase planos.
                    float villageDistance = Vector2.Distance(new Vector2(worldX, worldZ), Vector2.zero);
                    float villageFlat = 1f - Mathf.SmoothStep(18f, 47f, villageDistance);
                    float roadFlat = 0f;
                    if (worldZ > -68f && worldZ < 18f)
                        roadFlat = 1f - Mathf.SmoothStep(8f, 19f, Mathf.Abs(worldX));

                    float flatFactor = Mathf.Max(villageFlat, roadFlat);
                    height *= 1f - flatFactor;

                    // Depressão suave para a bacia do lago.
                    float lakeDistance = Vector2.Distance(new Vector2(worldX, worldZ), new Vector2(23f, -28f));
                    float lakeBasin = 1f - Mathf.SmoothStep(11f, 27f, lakeDistance);
                    height = Mathf.Lerp(height, 0.0035f, lakeBasin);

                    heights[z, x] = Mathf.Clamp01(height);
                }
            }

            terrainData.SetHeights(0, 0, heights);

            Texture2D groundTexture = CreateGroundTexture();
            TerrainLayer groundLayer = new TerrainLayer
            {
                diffuseTexture = groundTexture,
                tileSize = new Vector2(24f, 24f),
                tileOffset = Vector2.zero
            };
            terrainData.terrainLayers = new[] { groundLayer };

            GameObject terrainObject = Terrain.CreateTerrainGameObject(terrainData);
            terrainObject.name = "Vale de Aurória — terreno";
            terrainObject.transform.position = new Vector3(-TerrainWorldSize * 0.5f, 0f, -128f);

            generatedTerrain = terrainObject.GetComponent<Terrain>();
            generatedTerrain.heightmapPixelError = 7f;
            generatedTerrain.basemapDistance = 260f;
            generatedTerrain.drawInstanced = true;

            Shader terrainShader = Shader.Find("Universal Render Pipeline/Terrain/Lit");
            if (terrainShader != null)
                generatedTerrain.materialTemplate = new Material(terrainShader);

            generatedTerrain.Flush();

            GameObject path = GameObject.CreatePrimitive(PrimitiveType.Plane);
            path.name = "Trilha de pedra";
            path.transform.position = new Vector3(0f, 0.025f, -22f);
            path.transform.localScale = new Vector3(0.9f, 1f, 8.6f);
            path.GetComponent<Renderer>().material = MakeMaterial(new Color(0.43f, 0.39f, 0.31f));
        }

        private static Texture2D CreateGroundTexture()
        {
            const int size = 64;
            Texture2D texture = new Texture2D(size, size, TextureFormat.RGBA32, false);
            Color[] pixels = new Color[size * size];

            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float noise = Mathf.PerlinNoise(x * 0.12f, y * 0.12f);
                    Color grass = Color.Lerp(
                        new Color(0.18f, 0.32f, 0.16f),
                        new Color(0.34f, 0.48f, 0.22f),
                        noise);
                    pixels[y * size + x] = grass;
                }
            }

            texture.SetPixels(pixels);
            texture.wrapMode = TextureWrapMode.Repeat;
            texture.filterMode = FilterMode.Bilinear;
            texture.Apply(false, true);
            return texture;
        }

        private static float GroundHeight(float worldX, float worldZ)
        {
            if (generatedTerrain == null) return 0f;
            return generatedTerrain.SampleHeight(new Vector3(worldX, 0f, worldZ));
        }

        private static void BuildVillage()
        {
            Material plaster = MakeMaterial(new Color(0.73f, 0.64f, 0.48f));
            Material timber = MakeMaterial(new Color(0.29f, 0.18f, 0.11f));
            Material roof = MakeMaterial(new Color(0.38f, 0.19f, 0.14f));
            Material glass = MakeMaterial(new Color(0.25f, 0.58f, 0.68f), true);

            BuildHouse("Casa da praça", new Vector3(-9f, GroundHeight(-9f, 12f), 12f), plaster, timber, roof, glass);
            BuildHouse("Casa do moinho", new Vector3(10f, GroundHeight(10f, 17f), 17f), plaster, timber, roof, glass);

            float wellY = GroundHeight(5f, 10f);
            GameObject well = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            well.name = "Poço da vila";
            well.transform.position = new Vector3(5f, wellY + 0.45f, 10f);
            well.transform.localScale = new Vector3(2.4f, 0.45f, 2.4f);
            well.GetComponent<Renderer>().material = MakeMaterial(new Color(0.42f, 0.45f, 0.48f));

            GameObject wellWater = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            wellWater.name = "Água do poço";
            wellWater.transform.position = new Vector3(5f, wellY + 0.93f, 10f);
            wellWater.transform.localScale = new Vector3(1.65f, 0.04f, 1.65f);
            wellWater.GetComponent<Renderer>().material = glass;
            Object.Destroy(wellWater.GetComponent<Collider>());
        }

        private static void BuildHouse(string label, Vector3 position, Material wall, Material wood, Material roof, Material window)
        {
            GameObject house = GameObject.CreatePrimitive(PrimitiveType.Cube);
            house.name = label + " — paredes";
            house.transform.position = position + new Vector3(0f, 1.65f, 0f);
            house.transform.localScale = new Vector3(5.5f, 3.3f, 5f);
            house.GetComponent<Renderer>().material = wall;

            GameObject door = GameObject.CreatePrimitive(PrimitiveType.Cube);
            door.name = label + " — porta";
            door.transform.position = position + new Vector3(0f, 1.05f, 2.56f);
            door.transform.localScale = new Vector3(1.15f, 2.1f, 0.08f);
            door.GetComponent<Renderer>().material = wood;

            for (int side = -1; side <= 1; side += 2)
            {
                GameObject pane = GameObject.CreatePrimitive(PrimitiveType.Cube);
                pane.name = label + " — janela";
                pane.transform.position = position + new Vector3(side * 1.7f, 2.15f, 2.57f);
                pane.transform.localScale = new Vector3(0.85f, 0.8f, 0.08f);
                pane.GetComponent<Renderer>().material = window;

                GameObject roofPiece = GameObject.CreatePrimitive(PrimitiveType.Cube);
                roofPiece.name = label + " — telhado";
                roofPiece.transform.position = position + new Vector3(side * 1.35f, 3.45f, 0f);
                roofPiece.transform.localScale = new Vector3(3.2f, 0.38f, 5.8f);
                roofPiece.transform.rotation = Quaternion.Euler(0f, 0f, side * -28f);
                roofPiece.GetComponent<Renderer>().material = roof;
            }
        }

        private static void BuildGuideNpc(Transform player, QuestManager questManager)
        {
            GameObject npc = new GameObject("Eira — guardiã do vale");
            npc.transform.position = new Vector3(-1.8f, GroundHeight(-1.8f, 9.2f), 9.2f);
            QuestNpc guide = npc.AddComponent<QuestNpc>();
            guide.Initialize(player, questManager);

            GameObject cloak = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            cloak.name = "Manto de Eira";
            cloak.transform.SetParent(npc.transform, false);
            cloak.transform.localPosition = new Vector3(0f, 0.95f, 0f);
            cloak.transform.localScale = new Vector3(0.82f, 0.95f, 0.82f);
            Object.Destroy(cloak.GetComponent<Collider>());
            cloak.GetComponent<Renderer>().material = MakeMaterial(new Color(0.12f, 0.34f, 0.30f));

            GameObject face = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            face.name = "Rosto de Eira";
            face.transform.SetParent(npc.transform, false);
            face.transform.localPosition = new Vector3(0f, 2.02f, 0f);
            face.transform.localScale = Vector3.one * 0.58f;
            Object.Destroy(face.GetComponent<Collider>());
            face.GetComponent<Renderer>().material = MakeMaterial(new Color(0.88f, 0.68f, 0.55f));

            GameObject hair = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            hair.name = "Cabelo de Eira";
            hair.transform.SetParent(npc.transform, false);
            hair.transform.localPosition = new Vector3(0f, 2.28f, -0.13f);
            hair.transform.localScale = new Vector3(0.66f, 0.55f, 0.7f);
            Object.Destroy(hair.GetComponent<Collider>());
            hair.GetComponent<Renderer>().material = MakeMaterial(new Color(0.2f, 0.17f, 0.28f));

            GameObject marker = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            marker.name = "Marcador de missão";
            marker.transform.position = npc.transform.position + Vector3.up * 3.15f;
            marker.transform.localScale = Vector3.one * 0.34f;
            Object.Destroy(marker.GetComponent<Collider>());
            marker.GetComponent<Renderer>().material = MakeMaterial(new Color(1f, 0.75f, 0.18f), true);
        }

        private static void BuildScenery()
        {
            for (int i = 0; i < 42; i++)
            {
                float angle = i * 2.39996f;
                float radius = 15f + (i % 7) * 2.8f;
                float x = Mathf.Cos(angle) * radius;
                float z = -18f + Mathf.Sin(angle) * radius;
                if (Mathf.Abs(x) < 5f && z < 5f && z > -47f) continue;

                float groundY = GroundHeight(x, z);
                GameObject trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                trunk.name = "Árvore — tronco";
                trunk.transform.position = new Vector3(x, groundY + 1.1f, z);
                trunk.transform.localScale = new Vector3(0.38f, 1.1f, 0.38f);
                trunk.GetComponent<Renderer>().material = MakeMaterial(new Color(0.31f, 0.19f, 0.11f));

                GameObject leaves = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                leaves.name = "Árvore — copa";
                leaves.transform.position = new Vector3(x, groundY + 3.1f, z);
                leaves.transform.localScale = new Vector3(2.2f, 3f, 2.2f);
                leaves.GetComponent<Renderer>().material = MakeMaterial(new Color(0.10f, 0.34f, 0.19f));
            }

            for (int i = 0; i < 11; i++)
            {
                float x = (i - 5) * 19f;
                float z = -95f;
                float groundY = GroundHeight(x, z);
                GameObject mountain = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                mountain.name = "Montanha distante";
                float mountainHeight = 18f + (i % 3) * 4f;
                mountain.transform.position = new Vector3(x, groundY + mountainHeight, z);
                mountain.transform.localScale = new Vector3(12f, mountainHeight, 12f);
                mountain.GetComponent<Renderer>().material = MakeMaterial(new Color(0.32f, 0.42f, 0.49f));
            }
        }

        private static void BuildWaterAndCliffs()
        {
            const float waterLevel = 0.72f;

            GameObject waterSurface = GameObject.CreatePrimitive(PrimitiveType.Plane);
            waterSurface.name = "Lago de Aurória — superfície";
            waterSurface.transform.position = new Vector3(23f, waterLevel, -28f);
            waterSurface.transform.localScale = new Vector3(2.3f, 1f, 2.9f);
            waterSurface.GetComponent<Renderer>().material = MakeMaterial(new Color(0.08f, 0.48f, 0.72f));
            Collider surfaceCollider = waterSurface.GetComponent<Collider>();
            if (surfaceCollider != null) Object.Destroy(surfaceCollider);

            GameObject waterVolume = GameObject.CreatePrimitive(PrimitiveType.Cube);
            waterVolume.name = "Lago de Aurória — volume de nado";
            waterVolume.transform.position = new Vector3(23f, 0.32f, -28f);
            waterVolume.transform.localScale = new Vector3(23f, 1.35f, 29f);
            waterVolume.GetComponent<Renderer>().enabled = false;
            waterVolume.GetComponent<Collider>().isTrigger = true;
            Rigidbody waterBody = waterVolume.AddComponent<Rigidbody>();
            waterBody.isKinematic = true;
            waterBody.useGravity = false;
            waterVolume.AddComponent<WaterVolume>();

            float cliffBase = GroundHeight(-9f, -28f);
            GameObject cliff = GameObject.CreatePrimitive(PrimitiveType.Cube);
            cliff.name = "Penhasco escalável";
            cliff.transform.position = new Vector3(-9f, cliffBase + 4f, -28f);
            cliff.transform.localScale = new Vector3(1.8f, 8f, 16f);
            cliff.GetComponent<Renderer>().material = MakeMaterial(new Color(0.35f, 0.39f, 0.44f));
            cliff.AddComponent<ClimbableSurface>();
        }

        private static PlayerMotor BuildPlayer()
        {
            GameObject player = new GameObject("Herói — Guardião");
            player.layer = LayerMask.NameToLayer("Ignore Raycast");
            player.transform.position = new Vector3(0f, GroundHeight(0f, 8f) + 0.05f, 8f);
            player.transform.rotation = Quaternion.Euler(0f, 180f, 0f);
            player.AddComponent<InputRouter>();

            CharacterController controller = player.AddComponent<CharacterController>();
            controller.height = 1.9f;
            controller.radius = 0.42f;
            controller.center = new Vector3(0f, 0.95f, 0f);
            controller.stepOffset = 0.3f;

            PlayerMotor motor = player.AddComponent<PlayerMotor>();
            player.AddComponent<CombatSystem>();

            GameObject[] characterVisuals = BuildCharacterVisuals(player.transform, motor);
            PartyManager party = player.AddComponent<PartyManager>();
            party.Initialize(characterVisuals);

            PlayerVitals vitals = player.AddComponent<PlayerVitals>();
            vitals.Initialize(party);

            return motor;
        }

        private static GameObject[] BuildCharacterVisuals(Transform playerRoot, PlayerMotor motor)
        {
            GameObject[] visuals = new GameObject[4];

            // Aren — duelista de Brasa, roupa azul-marinho e espada curta.
            visuals[0] = CreateCharacterVisual(playerRoot, motor, "Aren — Brasa",
                new Color(0.12f, 0.27f, 0.58f), new Color(0.08f, 0.07f, 0.12f),
                new Color(1f, 0.42f, 0.12f), 0);

            // Nira — lanceira da Maré, manto turquesa e lança longa.
            visuals[1] = CreateCharacterVisual(playerRoot, motor, "Nira — Maré",
                new Color(0.08f, 0.48f, 0.58f), new Color(0.08f, 0.16f, 0.24f),
                new Color(0.32f, 0.9f, 1f), 1);

            // Kael — quebra-defesa do Trovão, armadura violeta e lâmina pesada.
            visuals[2] = CreateCharacterVisual(playerRoot, motor, "Kael — Trovão",
                new Color(0.32f, 0.18f, 0.53f), new Color(0.72f, 0.77f, 0.9f),
                new Color(0.72f, 0.46f, 1f), 2);

            // Suri — conjuradora de Vendaval, túnica verde e cajado arcano.
            visuals[3] = CreateCharacterVisual(playerRoot, motor, "Suri — Vendaval",
                new Color(0.16f, 0.42f, 0.27f), new Color(0.12f, 0.22f, 0.16f),
                new Color(0.55f, 1f, 0.72f), 3);

            return visuals;
        }

        private static GameObject CreateCharacterVisual(Transform playerRoot, PlayerMotor motor, string characterName,
            Color outfitColor, Color hairColor, Color weaponColor, int style)
        {
            GameObject visual = new GameObject(characterName);
            visual.transform.SetParent(playerRoot, false);
            visual.transform.localPosition = Vector3.zero;
            visual.transform.localRotation = Quaternion.identity;

            Material outfit = MakeMaterial(outfitColor);
            Material hair = MakeMaterial(hairColor);
            Material skin = MakeMaterial(new Color(0.9f, 0.68f, 0.54f));
            Material metal = MakeMaterial(weaponColor, true);
            Material dark = MakeMaterial(new Color(0.09f, 0.1f, 0.14f));

            GameObject leftArm = AddVisualPart(visual.transform, "Braço esquerdo", PrimitiveType.Capsule,
                new Vector3(-0.48f, 1.42f, 0f), new Vector3(0.22f, 0.62f, 0.22f),
                new Vector3(0f, 0f, -8f), outfit);
            GameObject rightArm = AddVisualPart(visual.transform, "Braço direito", PrimitiveType.Capsule,
                new Vector3(0.48f, 1.42f, 0f), new Vector3(0.22f, 0.62f, 0.22f),
                new Vector3(0f, 0f, 8f), outfit);
            GameObject leftLeg = AddVisualPart(visual.transform, "Perna esquerda", PrimitiveType.Capsule,
                new Vector3(-0.23f, 0.45f, 0f), new Vector3(0.25f, 0.45f, 0.26f),
                Vector3.zero, dark);
            GameObject rightLeg = AddVisualPart(visual.transform, "Perna direita", PrimitiveType.Capsule,
                new Vector3(0.23f, 0.45f, 0f), new Vector3(0.25f, 0.45f, 0.26f),
                Vector3.zero, dark);

            PrimitiveType torsoShape = PrimitiveType.Capsule;
            Vector3 torsoScale = style == 2
                ? new Vector3(0.92f, 0.95f, 0.82f)
                : style == 3
                    ? new Vector3(0.72f, 0.92f, 0.68f)
                    : style == 1
                        ? new Vector3(0.68f, 0.92f, 0.66f)
                        : new Vector3(0.74f, 0.94f, 0.72f);

            GameObject torso = AddVisualPart(visual.transform, "Traje", torsoShape,
                new Vector3(0f, 0.94f, 0f), torsoScale, Vector3.zero, outfit);
            GameObject face = AddVisualPart(visual.transform, "Rosto", PrimitiveType.Sphere,
                new Vector3(0f, 2.02f, 0f), new Vector3(0.58f, 0.62f, 0.58f),
                Vector3.zero, skin);

            CharacterVisualAnimator animator = visual.AddComponent<CharacterVisualAnimator>();
            animator.Initialize(motor, leftArm.transform, rightArm.transform, leftLeg.transform,
                rightLeg.transform, torso.transform, face.transform);

            if (style == 0)
            {
                AddVisualPart(visual.transform, "Cabelo espetado", PrimitiveType.Sphere,
                    new Vector3(0f, 2.36f, -0.06f), new Vector3(0.68f, 0.46f, 0.72f),
                    new Vector3(0f, 0f, 0f), hair);
                AddVisualPart(visual.transform, "Franja", PrimitiveType.Capsule,
                    new Vector3(0f, 2.52f, 0.18f), new Vector3(0.52f, 0.24f, 0.35f),
                    new Vector3(90f, 0f, 0f), hair);
                AddVisualPart(visual.transform, "Ombreira de Brasa", PrimitiveType.Sphere,
                    new Vector3(0.43f, 1.55f, 0f), new Vector3(0.36f, 0.28f, 0.34f),
                    Vector3.zero, metal);
                AddVisualPart(visual.transform, "Lâmina curta", PrimitiveType.Cube,
                    new Vector3(0.72f, 1.12f, -0.08f), new Vector3(0.12f, 0.9f, 0.1f),
                    new Vector3(0f, 0f, -18f), metal);
                AddVisualPart(visual.transform, "Cabo da espada", PrimitiveType.Cylinder,
                    new Vector3(0.86f, 0.62f, -0.08f), new Vector3(0.075f, 0.18f, 0.075f),
                    new Vector3(0f, 0f, -18f), dark);
            }
            else if (style == 1)
            {
                AddVisualPart(visual.transform, "Cabelo longo", PrimitiveType.Capsule,
                    new Vector3(0f, 2.22f, -0.2f), new Vector3(0.48f, 0.75f, 0.5f),
                    new Vector3(-12f, 0f, 0f), hair);
                AddVisualPart(visual.transform, "Franja lateral", PrimitiveType.Sphere,
                    new Vector3(-0.28f, 2.23f, 0.16f), new Vector3(0.28f, 0.52f, 0.3f),
                    new Vector3(0f, 0f, -18f), hair);
                AddVisualPart(visual.transform, "Manto de Maré", PrimitiveType.Capsule,
                    new Vector3(0f, 0.97f, -0.12f), new Vector3(0.88f, 0.9f, 0.76f),
                    Vector3.zero, metal);
                AddVisualPart(visual.transform, "Haste da lança", PrimitiveType.Cylinder,
                    new Vector3(0.72f, 1.2f, 0f), new Vector3(0.065f, 1.25f, 0.065f),
                    new Vector3(0f, 0f, -8f), dark);
                AddVisualPart(visual.transform, "Ponta da lança", PrimitiveType.Sphere,
                    new Vector3(0.9f, 2.42f, 0f), new Vector3(0.2f, 0.38f, 0.2f),
                    new Vector3(0f, 0f, -8f), metal);
            }
            else if (style == 2)
            {
                AddVisualPart(visual.transform, "Cabelo prateado", PrimitiveType.Sphere,
                    new Vector3(0f, 2.4f, -0.04f), new Vector3(0.7f, 0.4f, 0.68f),
                    Vector3.zero, hair);
                AddVisualPart(visual.transform, "Ombreira pesada", PrimitiveType.Cube,
                    new Vector3(0.52f, 1.56f, 0f), new Vector3(0.5f, 0.42f, 0.58f),
                    new Vector3(0f, 0f, -12f), metal);
                AddVisualPart(visual.transform, "Braçadeira", PrimitiveType.Cube,
                    new Vector3(-0.48f, 1.1f, 0f), new Vector3(0.25f, 0.72f, 0.28f),
                    Vector3.zero, dark);
                AddVisualPart(visual.transform, "Lâmina pesada", PrimitiveType.Cube,
                    new Vector3(0.85f, 1.32f, -0.08f), new Vector3(0.3f, 1.12f, 0.16f),
                    new Vector3(0f, 0f, -12f), metal);
                AddVisualPart(visual.transform, "Punho pesado", PrimitiveType.Cylinder,
                    new Vector3(1.02f, 0.58f, -0.08f), new Vector3(0.11f, 0.25f, 0.11f),
                    new Vector3(0f, 0f, -12f), dark);
            }
            else
            {
                AddVisualPart(visual.transform, "Capuz", PrimitiveType.Sphere,
                    new Vector3(0f, 2.36f, -0.08f), new Vector3(0.72f, 0.54f, 0.7f),
                    Vector3.zero, hair);
                AddVisualPart(visual.transform, "Túnica", PrimitiveType.Capsule,
                    new Vector3(0f, 0.95f, 0f), new Vector3(0.88f, 0.9f, 0.86f),
                    Vector3.zero, outfit);
                AddVisualPart(visual.transform, "Cajado", PrimitiveType.Cylinder,
                    new Vector3(0.76f, 1.35f, 0f), new Vector3(0.075f, 1.25f, 0.075f),
                    new Vector3(0f, 0f, -7f), dark);
                AddVisualPart(visual.transform, "Orbe do cajado", PrimitiveType.Sphere,
                    new Vector3(0.92f, 2.58f, 0f), Vector3.one * 0.32f,
                    Vector3.zero, metal);
                AddVisualPart(visual.transform, "Faixa", PrimitiveType.Cube,
                    new Vector3(0f, 1.05f, 0f), new Vector3(0.78f, 0.14f, 0.78f),
                    Vector3.zero, metal);
            }

            if (style == 1 || style == 3)
            {
                // Silhuetas de moda de fantasia adulta: peças estruturadas,
                // camadas divididas para movimento e botas de aventura.
                Material leather = MakeMaterial(new Color(0.10f, 0.12f, 0.18f));
                Material underlayer = MakeMaterial(new Color(0.72f, 0.78f, 0.82f));
                Material gold = MakeMaterial(new Color(0.88f, 0.64f, 0.25f), true);

                AddVisualPart(visual.transform, "Corselete de batalha", PrimitiveType.Capsule,
                    new Vector3(0f, 1.28f, 0.29f), new Vector3(0.45f, 0.43f, 0.16f),
                    Vector3.zero, outfit);
                AddVisualPart(visual.transform, "Painel do corselete", PrimitiveType.Cube,
                    new Vector3(0f, 1.27f, 0.435f), new Vector3(0.12f, 0.32f, 0.035f),
                    Vector3.zero, gold);
                AddVisualPart(visual.transform, "Cinto de cintura", PrimitiveType.Cylinder,
                    new Vector3(0f, 0.98f, 0f), new Vector3(0.39f, 0.075f, 0.34f),
                    Vector3.zero, gold);
                AddVisualPart(visual.transform, "Saia dividida esquerda", PrimitiveType.Capsule,
                    new Vector3(-0.27f, 0.55f, -0.02f), new Vector3(0.19f, 0.57f, 0.22f),
                    new Vector3(0f, 0f, -9f), outfit);
                AddVisualPart(visual.transform, "Saia dividida direita", PrimitiveType.Capsule,
                    new Vector3(0.27f, 0.55f, -0.02f), new Vector3(0.19f, 0.57f, 0.22f),
                    new Vector3(0f, 0f, 9f), outfit);
                AddVisualPart(visual.transform, "Painel frontal da saia", PrimitiveType.Cube,
                    new Vector3(0f, 0.55f, 0.24f), new Vector3(0.22f, 0.57f, 0.075f),
                    new Vector3(0f, 0f, 0f), underlayer);
                AddVisualPart(visual.transform, "Bota alta esquerda", PrimitiveType.Capsule,
                    new Vector3(-0.23f, 0.35f, 0.04f), new Vector3(0.28f, 0.39f, 0.29f),
                    Vector3.zero, leather);
                AddVisualPart(visual.transform, "Bota alta direita", PrimitiveType.Capsule,
                    new Vector3(0.23f, 0.35f, 0.04f), new Vector3(0.28f, 0.39f, 0.29f),
                    Vector3.zero, leather);
                AddVisualPart(visual.transform, "Capa curta de viagem", PrimitiveType.Capsule,
                    new Vector3(0f, 1.02f, -0.34f), new Vector3(0.72f, 0.86f, 0.18f),
                    new Vector3(-4f, 0f, 0f), outfit);
                AddVisualPart(visual.transform, "Broche arcano", PrimitiveType.Sphere,
                    new Vector3(0f, 1.47f, 0.43f), Vector3.one * 0.13f,
                    Vector3.zero, gold);
                AddVisualPart(visual.transform, "Ombreira ornamental", PrimitiveType.Sphere,
                    new Vector3(-0.42f, 1.57f, 0f), new Vector3(0.31f, 0.22f, 0.31f),
                    Vector3.zero, metal);
                AddVisualPart(visual.transform, "Detalhe de manga", PrimitiveType.Cylinder,
                    new Vector3(0.49f, 1.12f, 0f), new Vector3(0.16f, 0.07f, 0.16f),
                    Vector3.zero, gold);

                if (style == 1)
                {
                    AddVisualPart(visual.transform, "Presilha de Maré", PrimitiveType.Sphere,
                        new Vector3(-0.34f, 2.36f, 0.05f), Vector3.one * 0.16f,
                        Vector3.zero, metal);
                    AddVisualPart(visual.transform, "Mecha longa", PrimitiveType.Capsule,
                        new Vector3(0.38f, 1.75f, -0.18f), new Vector3(0.15f, 0.68f, 0.16f),
                        new Vector3(-10f, 0f, -8f), hair);
                }
                else
                {
                    AddVisualPart(visual.transform, "Diadema de Vendaval", PrimitiveType.Cube,
                        new Vector3(0f, 2.48f, 0.02f), new Vector3(0.56f, 0.07f, 0.16f),
                        Vector3.zero, gold);
                    AddVisualPart(visual.transform, "Fita de Vendaval", PrimitiveType.Capsule,
                        new Vector3(-0.48f, 1.7f, -0.24f), new Vector3(0.12f, 0.76f, 0.11f),
                        new Vector3(-12f, 0f, -12f), underlayer);
                }

                List<Renderer> fabricTargets = new List<Renderer>();
                List<Renderer> trimTargets = new List<Renderer>();
                Renderer[] allRenderers = visual.GetComponentsInChildren<Renderer>(true);
                for (int i = 0; i < allRenderers.Length; i++)
                {
                    string partName = allRenderers[i].gameObject.name;
                    if (partName.Contains("Traje") || partName.Contains("Manto de Maré") ||
                        partName.Contains("Túnica") || partName.Contains("Corselete") ||
                        partName.Contains("Saia dividida") || partName.Contains("Painel frontal") ||
                        partName.Contains("Capa curta"))
                        fabricTargets.Add(allRenderers[i]);

                    if (partName.Contains("Painel do corselete") || partName.Contains("Cinto de cintura") ||
                        partName.Contains("Broche arcano") || partName.Contains("Presilha") ||
                        partName.Contains("Diadema") || partName.Contains("Ombreira ornamental") ||
                        partName.Contains("Detalhe de manga"))
                        trimTargets.Add(allRenderers[i]);
                }

                CharacterWardrobe wardrobe = visual.AddComponent<CharacterWardrobe>();
                wardrobe.Initialize(fabricTargets.ToArray(), trimTargets.ToArray());
            }

            visual.SetActive(false);
            return visual;
        }

        private static GameObject AddVisualPart(Transform parent, string partName, PrimitiveType primitive,
            Vector3 localPosition, Vector3 localScale, Vector3 localEuler, Material material)
        {
            GameObject part = GameObject.CreatePrimitive(primitive);
            part.name = partName;
            part.transform.SetParent(parent, false);
            part.transform.localPosition = localPosition;
            part.transform.localRotation = Quaternion.Euler(localEuler);
            part.transform.localScale = localScale;

            Collider collider = part.GetComponent<Collider>();
            if (collider != null) Object.Destroy(collider);

            Renderer renderer = part.GetComponent<Renderer>();
            if (renderer != null) renderer.sharedMaterial = material;
            return part;
        }

        private static void BuildCamera(Transform target, PlayerMotor motor)
        {
            GameObject cameraObject = new GameObject("Main Camera");
            cameraObject.tag = "MainCamera";
            Camera camera = cameraObject.AddComponent<Camera>();
            camera.fieldOfView = 65f;
            camera.nearClipPlane = 0.1f;
            camera.farClipPlane = 300f;
            cameraObject.AddComponent<AudioListener>();
            ThirdPersonCamera rig = cameraObject.AddComponent<ThirdPersonCamera>();
            rig.SetTarget(target);
            motor.SetCamera(camera);
        }

        private static void BuildEnemies(Transform player)
        {
            Vector3[] positions =
            {
                new Vector3(5f, 0.05f, -7f),
                new Vector3(-6f, 0.05f, -17f),
                new Vector3(7f, 0.05f, -29f),
                new Vector3(-4f, 0.05f, -39f)
            };

            string[] enemyIds = { "raider_01", "raider_02", "raider_03", "raider_04" };

            for (int i = 0; i < positions.Length; i++)
            {
                Vector3 position = positions[i];
                string enemyId = enemyIds[i];
                if (GameProgress.IsEnemyDefeated(enemyId)) continue;

                GameObject enemy = new GameObject("Saqueador do Vazio");
                enemy.transform.position = new Vector3(position.x, GroundHeight(position.x, position.z) + 0.05f, position.z);
                CapsuleCollider collider = enemy.AddComponent<CapsuleCollider>();
                collider.height = 1.9f;
                collider.radius = 0.48f;
                collider.center = new Vector3(0f, 0.95f, 0f);

                EnemyAgent agent = enemy.AddComponent<EnemyAgent>();
                agent.Initialize(player, enemyId);

                GameObject body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                body.transform.SetParent(enemy.transform, false);
                body.transform.localPosition = new Vector3(0f, 0.95f, 0f);
                body.transform.localScale = new Vector3(0.75f, 0.95f, 0.75f);
                Object.Destroy(body.GetComponent<Collider>());
                body.GetComponent<Renderer>().material = MakeMaterial(new Color(0.35f, 0.12f, 0.47f));

                GameObject mask = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                mask.transform.SetParent(enemy.transform, false);
                mask.transform.localPosition = new Vector3(0f, 1.95f, 0.08f);
                mask.transform.localScale = Vector3.one * 0.55f;
                Object.Destroy(mask.GetComponent<Collider>());
                mask.GetComponent<Renderer>().material = MakeMaterial(new Color(0.65f, 0.35f, 0.72f));
            }
        }

        private static void BuildBoss(Transform player)
        {
            if (GameProgress.BossDefeated) return;

            GameObject boss = new GameObject("Sentinela da Cicatriz");
            boss.transform.position = new Vector3(0f, GroundHeight(0f, -47f) + 0.05f, -47f);

            CapsuleCollider collider = boss.AddComponent<CapsuleCollider>();
            collider.height = 3.6f;
            collider.radius = 1.12f;
            collider.center = new Vector3(0f, 1.8f, 0f);

            BossAgent agent = boss.AddComponent<BossAgent>();
            agent.Initialize(player);

            Material armor = MakeMaterial(new Color(0.16f, 0.12f, 0.22f));
            Material core = MakeMaterial(new Color(0.62f, 0.12f, 0.2f), true);
            Material horn = MakeMaterial(new Color(0.82f, 0.68f, 0.46f));

            GameObject body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            body.name = "Armadura da Sentinela";
            body.transform.SetParent(boss.transform, false);
            body.transform.localPosition = new Vector3(0f, 1.75f, 0f);
            body.transform.localScale = new Vector3(1.9f, 1.75f, 1.75f);
            Object.Destroy(body.GetComponent<Collider>());
            body.GetComponent<Renderer>().material = armor;

            GameObject chest = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            chest.name = "Núcleo da Cicatriz";
            chest.transform.SetParent(boss.transform, false);
            chest.transform.localPosition = new Vector3(0f, 2.05f, 0.78f);
            chest.transform.localScale = new Vector3(0.68f, 0.82f, 0.28f);
            Object.Destroy(chest.GetComponent<Collider>());
            chest.GetComponent<Renderer>().material = core;

            GameObject head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            head.name = "Máscara da Sentinela";
            head.transform.SetParent(boss.transform, false);
            head.transform.localPosition = new Vector3(0f, 3.35f, 0.02f);
            head.transform.localScale = new Vector3(1.08f, 0.92f, 0.9f);
            Object.Destroy(head.GetComponent<Collider>());
            head.GetComponent<Renderer>().material = armor;

            for (int side = -1; side <= 1; side += 2)
            {
                GameObject shoulder = GameObject.CreatePrimitive(PrimitiveType.Cube);
                shoulder.name = "Ombreira da Sentinela";
                shoulder.transform.SetParent(boss.transform, false);
                shoulder.transform.localPosition = new Vector3(side * 1.12f, 2.25f, 0f);
                shoulder.transform.localRotation = Quaternion.Euler(0f, 0f, side * -14f);
                shoulder.transform.localScale = new Vector3(0.72f, 0.72f, 0.82f);
                Object.Destroy(shoulder.GetComponent<Collider>());
                shoulder.GetComponent<Renderer>().material = armor;

                GameObject hornPart = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                hornPart.name = "Chifre da Sentinela";
                hornPart.transform.SetParent(boss.transform, false);
                hornPart.transform.localPosition = new Vector3(side * 0.52f, 4.02f, 0f);
                hornPart.transform.localRotation = Quaternion.Euler(0f, 0f, side * 24f);
                hornPart.transform.localScale = new Vector3(0.22f, 0.62f, 0.22f);
                Object.Destroy(hornPart.GetComponent<Collider>());
                hornPart.GetComponent<Renderer>().material = horn;
            }
        }

        private static void BuildCrystals()
        {
            Vector3[] positions =
            {
                new Vector3(-2.5f, 1f, -3f),
                new Vector3(2.2f, 1f, -20f),
                new Vector3(-1.5f, 1f, -34f),
                new Vector3(5.5f, 1f, -45f)
            };

            string[] crystalIds = { "crystal_01", "crystal_02", "crystal_03", "crystal_04" };

            for (int i = 0; i < positions.Length; i++)
            {
                Vector3 position = positions[i];
                string crystalId = crystalIds[i];
                if (GameProgress.IsCrystalCollected(crystalId)) continue;

                GameObject crystal = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                crystal.name = "Cristal de energia";
                crystal.transform.position = new Vector3(position.x, GroundHeight(position.x, position.z) + 1.2f, position.z);
                crystal.transform.localScale = Vector3.one * 0.8f;
                crystal.GetComponent<Renderer>().material = MakeMaterial(new Color(0.1f, 0.8f, 1f), true);
                SphereCollider collider = crystal.GetComponent<SphereCollider>();
                collider.isTrigger = true;
                Rigidbody pickupBody = crystal.AddComponent<Rigidbody>();
                pickupBody.isKinematic = true;
                pickupBody.useGravity = false;
                crystal.AddComponent<CrystalPickup>().Initialize(crystalId);
            }
        }

        private static void BuildChests()
        {
            Material wood = MakeMaterial(new Color(0.32f, 0.19f, 0.1f));
            Material trim = MakeMaterial(new Color(0.7f, 0.52f, 0.24f), true);
            Material lock = MakeMaterial(new Color(0.82f, 0.72f, 0.42f), true);

            CreateTreasureChest("chest_village_01", new Vector3(-18f, GroundHeight(-18f, -13f), -13f),
                5, 2, wood, trim, lock);
            CreateTreasureChest("chest_lake_02", new Vector3(42f, GroundHeight(42f, -45f), -45f),
                8, 3, wood, trim, lock);
            CreateTreasureChest("chest_ridge_03", new Vector3(-48f, GroundHeight(-48f, -82f), -82f),
                12, 5, wood, trim, lock);
        }

        private static void CreateTreasureChest(string chestId, Vector3 groundPosition,
            int memoryReward, int fragmentReward, Material wood, Material trim, Material lock)
        {
            GameObject chest = new GameObject("Baú — " + chestId);
            chest.transform.position = groundPosition + Vector3.up * 0.05f;

            BoxCollider trigger = chest.AddComponent<BoxCollider>();
            trigger.isTrigger = true;
            trigger.size = new Vector3(2.6f, 2.25f, 2.4f);
            trigger.center = new Vector3(0f, 1.05f, 0f);

            Rigidbody body = chest.AddComponent<Rigidbody>();
            body.isKinematic = true;
            body.useGravity = false;

            GameObject baseBox = GameObject.CreatePrimitive(PrimitiveType.Cube);
            baseBox.name = "Corpo do baú";
            baseBox.transform.SetParent(chest.transform, false);
            baseBox.transform.localPosition = new Vector3(0f, 0.53f, 0f);
            baseBox.transform.localScale = new Vector3(1.8f, 1.0f, 1.45f);
            baseBox.GetComponent<Renderer>().sharedMaterial = wood;
            Object.Destroy(baseBox.GetComponent<Collider>());

            GameObject frontBand = GameObject.CreatePrimitive(PrimitiveType.Cube);
            frontBand.name = "Faixa metálica";
            frontBand.transform.SetParent(chest.transform, false);
            frontBand.transform.localPosition = new Vector3(0f, 0.56f, 0.74f);
            frontBand.transform.localScale = new Vector3(1.86f, 0.16f, 0.08f);
            frontBand.GetComponent<Renderer>().sharedMaterial = trim;
            Object.Destroy(frontBand.GetComponent<Collider>());

            GameObject lid = GameObject.CreatePrimitive(PrimitiveType.Cube);
            lid.name = "Tampa do baú";
            lid.transform.SetParent(chest.transform, false);
            lid.transform.localPosition = new Vector3(0f, 1.12f, 0f);
            lid.transform.localScale = new Vector3(1.84f, 0.38f, 1.49f);
            lid.GetComponent<Renderer>().sharedMaterial = wood;
            Object.Destroy(lid.GetComponent<Collider>());

            GameObject latch = GameObject.CreatePrimitive(PrimitiveType.Cube);
            latch.name = "Fecho do baú";
            latch.transform.SetParent(chest.transform, false);
            latch.transform.localPosition = new Vector3(0f, 0.95f, 0.79f);
            latch.transform.localScale = new Vector3(0.25f, 0.38f, 0.1f);
            latch.GetComponent<Renderer>().sharedMaterial = lock;
            Object.Destroy(latch.GetComponent<Collider>());

            chest.AddComponent<TreasureChest>().Initialize(chestId, lid.transform,
                memoryReward, fragmentReward);
        }

        private static void BuildPortal()
        {
            Material stone = MakeMaterial(new Color(0.32f, 0.35f, 0.42f));
            Material glow = MakeMaterial(new Color(0.1f, 0.55f, 0.95f), true);
            float groundY = GroundHeight(0f, -55f);

            GameObject left = GameObject.CreatePrimitive(PrimitiveType.Cube);
            left.name = "Portal — coluna esquerda";
            left.transform.position = new Vector3(-2.3f, groundY + 2.4f, -55f);
            left.transform.localScale = new Vector3(0.65f, 4.8f, 0.8f);
            left.GetComponent<Renderer>().material = stone;

            GameObject right = GameObject.CreatePrimitive(PrimitiveType.Cube);
            right.name = "Portal — coluna direita";
            right.transform.position = new Vector3(2.3f, groundY + 2.4f, -55f);
            right.transform.localScale = new Vector3(0.65f, 4.8f, 0.8f);
            right.GetComponent<Renderer>().material = stone;

            GameObject top = GameObject.CreatePrimitive(PrimitiveType.Cube);
            top.name = "Portal — topo";
            top.transform.position = new Vector3(0f, groundY + 4.85f, -55f);
            top.transform.localScale = new Vector3(5.1f, 0.7f, 0.9f);
            top.GetComponent<Renderer>().material = stone;

            GameObject gate = GameObject.CreatePrimitive(PrimitiveType.Cube);
            gate.name = "Portal — energia";
            gate.transform.position = new Vector3(0f, groundY + 2.3f, -55.2f);
            gate.transform.localScale = new Vector3(3.7f, 4.4f, 0.12f);
            gate.GetComponent<Renderer>().material = glow;
            Object.Destroy(gate.GetComponent<Collider>());
            BoxCollider trigger = gate.AddComponent<BoxCollider>();
            trigger.isTrigger = true;
            Rigidbody portalBody = gate.AddComponent<Rigidbody>();
            portalBody.isKinematic = true;
            portalBody.useGravity = false;
            gate.AddComponent<PortalGate>();
        }

        private static Material MakeMaterial(Color color, bool emission = false)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            Material material = new Material(shader);
            material.color = color;
            if (emission)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", color * 1.5f);
            }
            return material;
        }
    }
}
