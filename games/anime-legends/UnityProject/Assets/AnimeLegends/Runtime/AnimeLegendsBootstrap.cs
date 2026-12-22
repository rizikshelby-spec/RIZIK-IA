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

            PartyManager party = player.GetComponent<PartyManager>();
            if (party != null)
                party.SwitchTo(Mathf.Clamp(save.activeCharacterIndex, 0, 3));

            BuildCamera(player.transform, player);
            BuildGuideNpc(player.transform, questManager);
            BuildEnemies(player.transform);
            BuildCrystals();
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
            player.AddComponent<PlayerVitals>();
            player.AddComponent<CombatSystem>();

            GameObject body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            body.name = "Corpo";
            body.transform.SetParent(player.transform, false);
            body.transform.localPosition = new Vector3(0f, 0.92f, 0f);
            body.transform.localScale = new Vector3(0.72f, 0.92f, 0.72f);
            Object.Destroy(body.GetComponent<Collider>());
            body.GetComponent<Renderer>().material = MakeMaterial(new Color(0.12f, 0.32f, 0.88f));

            PartyManager party = player.AddComponent<PartyManager>();
            party.Initialize(body.GetComponent<Renderer>());

            GameObject head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            head.name = "Cabeça";
            head.transform.SetParent(player.transform, false);
            head.transform.localPosition = new Vector3(0f, 2.02f, 0f);
            head.transform.localScale = Vector3.one * 0.62f;
            Object.Destroy(head.GetComponent<Collider>());
            head.GetComponent<Renderer>().material = MakeMaterial(new Color(0.96f, 0.72f, 0.55f));

            GameObject hair = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            hair.name = "Cabelo";
            hair.transform.SetParent(player.transform, false);
            hair.transform.localPosition = new Vector3(0f, 2.43f, 0f);
            hair.transform.localScale = new Vector3(0.66f, 0.78f, 0.66f);
            Object.Destroy(hair.GetComponent<Collider>());
            hair.GetComponent<Renderer>().material = MakeMaterial(new Color(0.08f, 0.08f, 0.13f));

            return motor;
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
