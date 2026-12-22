using UnityEngine;

namespace AnimeLegends
{
    public sealed class AnimeLegendsBootstrap : MonoBehaviour
    {
        private void Start()
        {
            GameProgress.Reset();
            QuestManager questManager = new GameObject("Quest Manager").AddComponent<QuestManager>();
            BuildLighting();
            BuildGround();
            BuildScenery();
            BuildWaterAndCliffs();
            BuildVillage();

            PlayerMotor player = BuildPlayer();
            BuildCamera(player.transform, player);
            BuildGuideNpc(player.transform, questManager);
            BuildEnemies(player.transform);
            BuildCrystals();
            BuildPortal();

            MobileHUD hud = new GameObject("Mobile HUD").AddComponent<MobileHUD>();
            hud.Initialize(player.GetComponent<CombatSystem>());
            MobileHUD.SetStatus("Vale do Começo — encontre os cristais e lute!");
        }

        private static void BuildLighting()
        {
            RenderSettings.ambientLight = new Color(0.55f, 0.62f, 0.72f);
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color(0.48f, 0.68f, 0.78f);
            RenderSettings.fogDensity = 0.0025f;

            GameObject sunObject = new GameObject("Sun");
            Light sun = sunObject.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.2f;
            sun.color = new Color(1f, 0.91f, 0.76f);
            sunObject.transform.rotation = Quaternion.Euler(48f, -32f, 0f);
        }

        private static void BuildGround()
        {
            GameObject ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "Vale — chão";
            ground.transform.position = new Vector3(0f, -0.12f, -18f);
            ground.transform.localScale = new Vector3(20f, 1f, 20f);
            ground.GetComponent<Renderer>().material = MakeMaterial(new Color(0.22f, 0.43f, 0.24f));

            GameObject path = GameObject.CreatePrimitive(PrimitiveType.Plane);
            path.name = "Trilha de pedra";
            path.transform.position = new Vector3(0f, -0.08f, -20f);
            path.transform.localScale = new Vector3(1.7f, 1f, 8.8f);
            path.GetComponent<Renderer>().material = MakeMaterial(new Color(0.46f, 0.42f, 0.34f));
        }

        private static void BuildVillage()
        {
            Material plaster = MakeMaterial(new Color(0.73f, 0.64f, 0.48f));
            Material timber = MakeMaterial(new Color(0.29f, 0.18f, 0.11f));
            Material roof = MakeMaterial(new Color(0.38f, 0.19f, 0.14f));
            Material glass = MakeMaterial(new Color(0.25f, 0.58f, 0.68f), true);

            BuildHouse("Casa da praça", new Vector3(-9f, 0f, 12f), plaster, timber, roof, glass);
            BuildHouse("Casa do moinho", new Vector3(10f, 0f, 17f), plaster, timber, roof, glass);

            GameObject well = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            well.name = "Poço da vila";
            well.transform.position = new Vector3(5f, 0.45f, 10f);
            well.transform.localScale = new Vector3(2.4f, 0.45f, 2.4f);
            well.GetComponent<Renderer>().material = MakeMaterial(new Color(0.42f, 0.45f, 0.48f));

            GameObject wellWater = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            wellWater.name = "Água do poço";
            wellWater.transform.position = new Vector3(5f, 0.93f, 10f);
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
            npc.transform.position = new Vector3(-1.8f, 0.05f, 9.2f);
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
                float radius = 12f + (i % 7) * 2.6f;
                float x = Mathf.Cos(angle) * radius;
                float z = -18f + Mathf.Sin(angle) * radius;
                if (Mathf.Abs(x) < 5f && z < 5f && z > -47f) continue;

                GameObject trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                trunk.name = "Árvore — tronco";
                trunk.transform.position = new Vector3(x, 1.1f, z);
                trunk.transform.localScale = new Vector3(0.38f, 1.1f, 0.38f);
                trunk.GetComponent<Renderer>().material = MakeMaterial(new Color(0.31f, 0.19f, 0.11f));

                GameObject leaves = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                leaves.name = "Árvore — copa";
                leaves.transform.position = new Vector3(x, 3.1f, z);
                leaves.transform.localScale = new Vector3(2.2f, 3f, 2.2f);
                leaves.GetComponent<Renderer>().material = MakeMaterial(new Color(0.10f, 0.34f, 0.19f));
            }

            for (int i = 0; i < 11; i++)
            {
                float x = (i - 5) * 19f;
                GameObject mountain = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                mountain.name = "Montanha distante";
                mountain.transform.position = new Vector3(x, 16f, -95f);
                mountain.transform.localScale = new Vector3(12f, 18f + (i % 3) * 4f, 12f);
                mountain.GetComponent<Renderer>().material = MakeMaterial(new Color(0.32f, 0.42f, 0.49f));
            }
        }

        private static void BuildWaterAndCliffs()
        {
            GameObject waterSurface = GameObject.CreatePrimitive(PrimitiveType.Plane);
            waterSurface.name = "Lago de Aurória — superfície";
            waterSurface.transform.position = new Vector3(23f, 0.035f, -28f);
            waterSurface.transform.localScale = new Vector3(2.3f, 1f, 2.9f);
            waterSurface.GetComponent<Renderer>().material = MakeMaterial(new Color(0.08f, 0.48f, 0.72f));

            Collider surfaceCollider = waterSurface.GetComponent<Collider>();
            if (surfaceCollider != null) Object.Destroy(surfaceCollider);

            GameObject waterVolume = GameObject.CreatePrimitive(PrimitiveType.Cube);
            waterVolume.name = "Lago de Aurória — volume de nado";
            waterVolume.transform.position = new Vector3(23f, 0.9f, -28f);
            waterVolume.transform.localScale = new Vector3(23f, 2f, 29f);
            waterVolume.GetComponent<Renderer>().enabled = false;
            waterVolume.GetComponent<Collider>().isTrigger = true;
            Rigidbody waterBody = waterVolume.AddComponent<Rigidbody>();
            waterBody.isKinematic = true;
            waterBody.useGravity = false;
            waterVolume.AddComponent<WaterVolume>();

            GameObject cliff = GameObject.CreatePrimitive(PrimitiveType.Cube);
            cliff.name = "Penhasco escalável";
            cliff.transform.position = new Vector3(-9f, 4f, -28f);
            cliff.transform.localScale = new Vector3(1.8f, 8f, 16f);
            cliff.GetComponent<Renderer>().material = MakeMaterial(new Color(0.35f, 0.39f, 0.44f));
            cliff.AddComponent<ClimbableSurface>();
        }

        private static PlayerMotor BuildPlayer()
        {
            GameObject player = new GameObject("Herói — Guardião");
            player.layer = LayerMask.NameToLayer("Ignore Raycast");
            player.transform.position = new Vector3(0f, 0.05f, 8f);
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
            camera.farClipPlane = 250f;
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

            foreach (Vector3 position in positions)
            {
                GameObject enemy = new GameObject("Saqueador do Vazio");
                enemy.transform.position = position;
                CapsuleCollider collider = enemy.AddComponent<CapsuleCollider>();
                collider.height = 1.9f;
                collider.radius = 0.48f;
                collider.center = new Vector3(0f, 0.95f, 0f);

                EnemyAgent agent = enemy.AddComponent<EnemyAgent>();
                agent.Initialize(player);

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

            foreach (Vector3 position in positions)
            {
                GameObject crystal = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                crystal.name = "Cristal de energia";
                crystal.transform.position = position;
                crystal.transform.localScale = Vector3.one * 0.8f;
                crystal.GetComponent<Renderer>().material = MakeMaterial(new Color(0.1f, 0.8f, 1f), true);
                SphereCollider collider = crystal.GetComponent<SphereCollider>();
                collider.isTrigger = true;
                Rigidbody pickupBody = crystal.AddComponent<Rigidbody>();
                pickupBody.isKinematic = true;
                pickupBody.useGravity = false;
                crystal.AddComponent<CrystalPickup>();
            }
        }

        private static void BuildPortal()
        {
            Material stone = MakeMaterial(new Color(0.32f, 0.35f, 0.42f));
            Material glow = MakeMaterial(new Color(0.1f, 0.55f, 0.95f), true);

            GameObject left = GameObject.CreatePrimitive(PrimitiveType.Cube);
            left.name = "Portal — coluna esquerda";
            left.transform.position = new Vector3(-2.3f, 2.4f, -55f);
            left.transform.localScale = new Vector3(0.65f, 4.8f, 0.8f);
            left.GetComponent<Renderer>().material = stone;

            GameObject right = GameObject.CreatePrimitive(PrimitiveType.Cube);
            right.name = "Portal — coluna direita";
            right.transform.position = new Vector3(2.3f, 2.4f, -55f);
            right.transform.localScale = new Vector3(0.65f, 4.8f, 0.8f);
            right.GetComponent<Renderer>().material = stone;

            GameObject top = GameObject.CreatePrimitive(PrimitiveType.Cube);
            top.name = "Portal — topo";
            top.transform.position = new Vector3(0f, 4.85f, -55f);
            top.transform.localScale = new Vector3(5.1f, 0.7f, 0.9f);
            top.GetComponent<Renderer>().material = stone;

            GameObject gate = GameObject.CreatePrimitive(PrimitiveType.Cube);
            gate.name = "Portal — energia";
            gate.transform.position = new Vector3(0f, 2.3f, -55.2f);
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
