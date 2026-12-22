using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;
using UnityEngine.UI;

namespace AnimeLegends
{
    public sealed class MobileHUD : MonoBehaviour
    {
        public static Vector2 MoveInput { get; private set; }
        public static bool SprintToggled { get; set; }
        public static bool IsMapOpen { get; private set; }
        private static Vector2 lookDelta;
        private static bool jumpRequested;

        private static Text missionLabel;
        private static Text statusLabel;
        private static Text partyLabel;
        private static Text inventoryLabel;
        private static GameObject bossHealthPanel;
        private static Text bossNameLabel;
        private static Image bossHealthFill;
        private Text statsLabel;
        private Text contextualActionLabel;
        private CombatSystem combat;
        private PartyManager party;
        private PlayerVitals vitals;
        private PlayerMotor motor;
        private Transform playerTransform;
        private GameObject mapPanel;
        private RectTransform mapArea;
        private RectTransform playerMapMarker;
        private float previousTimeScale = 1f;

        public void Initialize(CombatSystem combatSystem)
        {
            combat = combatSystem;
            party = combatSystem != null ? combatSystem.GetComponent<PartyManager>() : null;
            vitals = combatSystem != null ? combatSystem.GetComponent<PlayerVitals>() : null;
            motor = combatSystem != null ? combatSystem.GetComponent<PlayerMotor>() : null;
            playerTransform = motor != null ? motor.transform : null;
            SprintToggled = false;
            jumpRequested = false;
            lookDelta = Vector2.zero;
            Build();
            RefreshMission();
            RefreshInventory();
            if (party != null) SetPartyInfo(party.TeamSummary);
        }

        public static void SetMoveInput(Vector2 value) => MoveInput = Vector2.ClampMagnitude(value, 1f);
        public static void AddLookDelta(Vector2 value) => lookDelta += value;
        public static Vector2 ConsumeLookDelta()
        {
            Vector2 value = lookDelta;
            lookDelta = Vector2.zero;
            return value;
        }
        public static void RequestJump() => jumpRequested = true;
        public static bool ConsumeJumpRequest()
        {
            bool value = jumpRequested;
            jumpRequested = false;
            return value;
        }

        public static void SetStatus(string value)
        {
            if (statusLabel != null) statusLabel.text = value;
        }

        public static void SetPartyInfo(string value)
        {
            if (partyLabel != null) partyLabel.text = value;
        }

        public static void SetBossStatus(string bossName, float health, float maximumHealth, bool visible)
        {
            if (bossHealthPanel == null) return;

            bool show = visible && health > 0f;
            if (bossHealthPanel.activeSelf != show)
                bossHealthPanel.SetActive(show);

            if (!show) return;

            if (bossNameLabel != null) bossNameLabel.text = bossName;
            if (bossHealthFill != null)
                bossHealthFill.fillAmount = maximumHealth > 0f
                    ? Mathf.Clamp01(health / maximumHealth)
                    : 0f;
        }

        public static void RefreshMission()
        {
            if (missionLabel == null) return;
            QuestManager quest = QuestManager.Instance;
            if (quest != null)
            {
                missionLabel.text = quest.QuestTitle + "\n" + quest.Objective +
                                    $"\nSaqueadores derrotados: {GameProgress.EnemiesDefeated}";
                return;
            }

            string objective = GameProgress.Crystals >= 3
                ? "Objetivo: derrote os saqueadores"
                : $"Objetivo: colete cristais ({GameProgress.Crystals}/3)";
            missionLabel.text = "MISSÃO 1 — DESPERTAR\n" + objective +
                                $"\nInimigos derrotados: {GameProgress.EnemiesDefeated}";
        }

        public static void RefreshInventory()
        {
            if (inventoryLabel == null) return;
            inventoryLabel.text = $"BOLSA  •  Ecos de Memória: {GameProgress.MemoryShards}  •  Fragmentos de Éter: {GameProgress.AetherFragments}";
        }

        private void OnDestroy()
        {
            if (IsMapOpen) Time.timeScale = previousTimeScale;
            IsMapOpen = false;
            MoveInput = Vector2.zero;
            SprintToggled = false;
        }

        private void Update()
        {
            if (InputRouter.MapPressed) ToggleMap();
            if (InputRouter.WardrobePressed) CycleWardrobe();
            if (mapPanel != null && mapPanel.activeSelf) UpdatePlayerMapMarker();
            if (statsLabel == null) return;

            int hp = vitals != null ? Mathf.CeilToInt(vitals.Health) : 100;
            int ki = combat != null ? Mathf.CeilToInt(combat.Energy) : 100;
            int stamina = motor != null ? Mathf.CeilToInt(motor.Stamina) : 100;
            statsLabel.text = $"VIDA {hp}   KI {ki}   FÔLEGO {stamina}";

            if (contextualActionLabel != null)
                contextualActionLabel.text = QuestNpc.NearbyNpc != null ? "FALAR" : "TROCAR";
        }

        private void Build()
        {
            if (FindFirstObjectByType<EventSystem>() == null)
                new GameObject("EventSystem", typeof(EventSystem), typeof(InputSystemUIInputModule));

            GameObject canvasObject = new GameObject("HUD Canvas", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            Canvas canvas = canvasObject.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;

            CanvasScaler scaler = canvasObject.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080);
            scaler.matchWidthOrHeight = 0.5f;

            GameObject safeAreaObject = new GameObject("HUD Safe Area", typeof(RectTransform));
            safeAreaObject.transform.SetParent(canvas.transform, false);
            RectTransform safeRect = safeAreaObject.GetComponent<RectTransform>();
            safeRect.anchorMin = Vector2.zero;
            safeRect.anchorMax = Vector2.one;
            safeRect.offsetMin = Vector2.zero;
            safeRect.offsetMax = Vector2.zero;
            safeAreaObject.AddComponent<SafeAreaFitter>();
            Transform hudRoot = safeAreaObject.transform;

            missionLabel = CreateText(hudRoot, "Mission", new Vector2(0f, 1f), new Vector2(0f, 1f),
                new Vector2(24f, -24f), new Vector2(560f, 130f), 28, TextAnchor.UpperLeft);
            missionLabel.color = Color.white;

            partyLabel = CreateText(hudRoot, "Party", new Vector2(0f, 1f), new Vector2(0f, 1f),
                new Vector2(24f, -160f), new Vector2(720f, 65f), 21, TextAnchor.UpperLeft);
            partyLabel.color = new Color(0.95f, 0.9f, 0.65f);

            inventoryLabel = CreateText(hudRoot, "Inventory", new Vector2(0f, 1f), new Vector2(0f, 1f),
                new Vector2(24f, -208f), new Vector2(850f, 45f), 18, TextAnchor.UpperLeft);
            inventoryLabel.color = new Color(0.76f, 0.88f, 0.9f);

            statusLabel = CreateText(hudRoot, "Status", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f),
                new Vector2(0f, -24f), new Vector2(760f, 60f), 26, TextAnchor.MiddleCenter);
            statusLabel.text = "Explore o vale e prepare-se para lutar.";
            BuildBossHealthBar(hudRoot);

            statsLabel = CreateText(hudRoot, "Stats", new Vector2(1f, 1f), new Vector2(1f, 1f),
                new Vector2(-24f, -24f), new Vector2(620f, 60f), 25, TextAnchor.UpperRight);
            statsLabel.text = "VIDA 100   KI 100   FÔLEGO 100";

            GameObject lookObject = new GameObject("Camera Look Area", typeof(RectTransform), typeof(Image));
            lookObject.transform.SetParent(hudRoot, false);
            RectTransform lookRect = lookObject.GetComponent<RectTransform>();
            lookRect.anchorMin = new Vector2(0.42f, 0f);
            lookRect.anchorMax = Vector2.one;
            lookRect.offsetMin = Vector2.zero;
            lookRect.offsetMax = Vector2.zero;
            lookRect.SetAsFirstSibling();
            Image lookImage = lookObject.GetComponent<Image>();
            lookImage.color = new Color(1f, 1f, 1f, 0.01f);
            lookImage.raycastTarget = true;
            lookObject.AddComponent<CameraLookArea>();

            GameObject stickBase = CreateImage(hudRoot, "Joystick Base", new Vector2(0f, 0f),
                new Vector2(0f, 0f), new Vector2(145f, 145f), new Vector2(220f, 220f),
                new Color(0.1f, 0.2f, 0.35f, 0.45f));
            RectTransform stickBaseRect = stickBase.GetComponent<RectTransform>();
            stickBaseRect.pivot = new Vector2(0.5f, 0.5f);
            GameObject stickHandle = CreateImage(stickBase.transform, "Joystick Handle", new Vector2(0.5f, 0.5f),
                new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(90f, 90f),
                new Color(0.35f, 0.8f, 1f, 0.75f));
            VirtualJoystick joystick = stickBase.AddComponent<VirtualJoystick>();
            joystick.Initialize(stickBase.GetComponent<RectTransform>(), stickHandle.GetComponent<RectTransform>());

            CreateButton(hudRoot, "ATAQUE", new Vector2(1f, 0f), new Vector2(-315f, 220f), () => combat.Attack());
            CreateButton(hudRoot, "ESQUIVA", new Vector2(1f, 0f), new Vector2(-190f, 220f), () => combat.Dodge());
            CreateButton(hudRoot, "PODER", new Vector2(1f, 0f), new Vector2(-65f, 220f), () => combat.KiBlast());
            CreateButton(hudRoot, "PULO / PLANAR", new Vector2(1f, 0f), new Vector2(-315f, 85f), RequestJump);
            CreateButton(hudRoot, "CORRER", new Vector2(1f, 0f), new Vector2(-190f, 85f), () => SprintToggled = !SprintToggled);
            contextualActionLabel = CreateButton(hudRoot, "TROCAR", new Vector2(1f, 0f), new Vector2(-65f, 85f), () =>
            {
                if (!QuestNpc.TryInteractNearby()) party?.SwitchNext();
            });

            CreateButton(hudRoot, "MAPA", new Vector2(0f, 0f), new Vector2(145f, 315f), ToggleMap);
            CreateButton(hudRoot, "ROUPAS", new Vector2(0f, 0f), new Vector2(145f, 455f), CycleWardrobe);
            BuildMapPanel(hudRoot);
        }

        private void CycleWardrobe()
        {
            if (party == null || party.ActiveVisual == null)
            {
                SetStatus("Equipe um personagem para trocar o visual.");
                return;
            }

            CharacterWardrobe wardrobe = party.ActiveVisual.GetComponent<CharacterWardrobe>();
            if (wardrobe == null)
            {
                SetStatus("Trajes especiais estão disponíveis para Nira e Suri no protótipo.");
                return;
            }

            SetStatus("Visual equipado: " + wardrobe.CycleNext());
        }

        private void BuildBossHealthBar(Transform parent)
        {
            bossHealthPanel = new GameObject("Boss Health HUD", typeof(RectTransform));
            bossHealthPanel.transform.SetParent(parent, false);

            RectTransform panelRect = bossHealthPanel.GetComponent<RectTransform>();
            panelRect.anchorMin = new Vector2(0.5f, 1f);
            panelRect.anchorMax = new Vector2(0.5f, 1f);
            panelRect.pivot = new Vector2(0.5f, 1f);
            panelRect.anchoredPosition = new Vector2(0f, -90f);
            panelRect.sizeDelta = new Vector2(570f, 58f);

            bossNameLabel = CreateText(bossHealthPanel.transform, "Boss Name",
                new Vector2(0.5f, 1f), new Vector2(0.5f, 1f),
                new Vector2(0f, -2f), new Vector2(570f, 34f), 21, TextAnchor.MiddleCenter);
            bossNameLabel.fontStyle = FontStyle.Bold;
            bossNameLabel.color = new Color(1f, 0.82f, 0.72f);

            GameObject barBackground = CreateImage(bossHealthPanel.transform, "Boss Health Background",
                new Vector2(0.5f, 0f), new Vector2(0.5f, 0f),
                new Vector2(0f, 3f), new Vector2(470f, 13f),
                new Color(0.08f, 0.06f, 0.08f, 0.92f));

            GameObject barFill = CreateImage(barBackground.transform, "Boss Health Fill",
                Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero,
                new Color(0.85f, 0.16f, 0.24f, 1f));
            RectTransform fillRect = barFill.GetComponent<RectTransform>();
            fillRect.offsetMin = Vector2.zero;
            fillRect.offsetMax = Vector2.zero;
            bossHealthFill = barFill.GetComponent<Image>();
            bossHealthFill.type = Image.Type.Filled;
            bossHealthFill.fillMethod = Image.FillMethod.Horizontal;
            bossHealthFill.fillOrigin = (int)Image.OriginHorizontal.Left;
            bossHealthFill.fillAmount = 1f;

            bossHealthPanel.SetActive(false);
        }

        private void BuildMapPanel(Transform parent)
        {
            mapPanel = CreateImage(parent, "Mapa de Aurória", new Vector2(0.06f, 0.08f),
                new Vector2(0.94f, 0.92f), Vector2.zero, Vector2.zero,
                new Color(0.035f, 0.07f, 0.11f, 0.97f));

            RectTransform panelRect = mapPanel.GetComponent<RectTransform>();
            panelRect.pivot = new Vector2(0.5f, 0.5f);
            panelRect.offsetMin = Vector2.zero;
            panelRect.offsetMax = Vector2.zero;
            Image panelImage = mapPanel.GetComponent<Image>();
            panelImage.raycastTarget = true;

            Text title = CreateText(mapPanel.transform, "Map Title",
                new Vector2(0.5f, 1f), new Vector2(0.5f, 1f),
                new Vector2(0f, -42f), new Vector2(700f, 60f), 30, TextAnchor.MiddleCenter);
            title.text = "VALE DE AURÓRIA";
            title.fontStyle = FontStyle.Bold;
            title.color = new Color(0.92f, 0.86f, 0.64f);

            mapArea = CreateImage(mapPanel.transform, "Mapa de terreno",
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                new Vector2(0f, -10f), new Vector2(720f, 430f),
                new Color(0.13f, 0.27f, 0.2f, 1f)).GetComponent<RectTransform>();
            mapArea.pivot = new Vector2(0.5f, 0.5f);

            CreateMapMarker("Vila de Aurória", 0f, 10f, new Color(1f, 0.82f, 0.35f), new Vector2(18f, 18f));
            CreateMapMarker("Lago", 23f, -28f, new Color(0.18f, 0.72f, 0.94f), new Vector2(18f, 18f));
            CreateMapMarker("Penhasco", -9f, -28f, new Color(0.75f, 0.78f, 0.82f), new Vector2(18f, 18f));
            CreateMapMarker("Portal", 0f, -55f, new Color(0.72f, 0.43f, 1f), new Vector2(22f, 22f));
            CreateMapMarker("Sentinela", 0f, -47f, new Color(0.95f, 0.2f, 0.26f), new Vector2(20f, 20f));
            CreateMapMarker("Baú", -18f, -13f, new Color(0.94f, 0.72f, 0.28f), new Vector2(16f, 16f));
            CreateMapMarker("Baú", 42f, -45f, new Color(0.94f, 0.72f, 0.28f), new Vector2(16f, 16f));
            CreateMapMarker("Baú", -48f, -82f, new Color(0.94f, 0.72f, 0.28f), new Vector2(16f, 16f));

            playerMapMarker = CreateMapMarker("Você", 0f, 8f,
                new Color(1f, 0.3f, 0.23f), new Vector2(24f, 24f));

            Text legend = CreateText(mapPanel.transform, "Map Legend",
                new Vector2(0.5f, 0f), new Vector2(0.5f, 0f),
                new Vector2(0f, 38f), new Vector2(720f, 42f), 18, TextAnchor.MiddleCenter);
            legend.text = "● Você   ● Vila   ● Lago   ● Penhasco   ● Portal   ● Baús";
            legend.color = Color.white;

            CreateButton(mapPanel.transform, "FECHAR", new Vector2(1f, 1f),
                new Vector2(-92f, -48f), ToggleMap);

            mapPanel.SetActive(false);
        }

        private RectTransform CreateMapMarker(string label, float worldX, float worldZ, Color color, Vector2 size)
        {
            Vector2 normalized = WorldToMap(worldX, worldZ);
            GameObject marker = CreateImage(mapArea, label + " Marker",
                normalized, normalized, Vector2.zero, size, color);
            RectTransform rect = marker.GetComponent<RectTransform>();
            rect.pivot = new Vector2(0.5f, 0.5f);

            if (label != "Você")
            {
                Text markerLabel = CreateText(mapArea, label + " Label",
                    normalized, normalized, new Vector2(35f, 0f),
                    new Vector2(170f, 30f), 16, TextAnchor.MiddleLeft);
                markerLabel.text = label;
                markerLabel.color = Color.white;
            }

            return rect;
        }

        private static Vector2 WorldToMap(float worldX, float worldZ)
        {
            float x = Mathf.InverseLerp(-110f, 110f, worldX);
            float y = Mathf.InverseLerp(-128f, 92f, worldZ);
            return new Vector2(x, y);
        }

        private void UpdatePlayerMapMarker()
        {
            if (playerTransform == null || playerMapMarker == null) return;
            Vector2 normalized = WorldToMap(playerTransform.position.x, playerTransform.position.z);
            playerMapMarker.anchorMin = normalized;
            playerMapMarker.anchorMax = normalized;
            playerMapMarker.anchoredPosition = Vector2.zero;
        }

        private void ToggleMap()
        {
            if (mapPanel == null) return;
            bool shouldOpen = !mapPanel.activeSelf;

            if (shouldOpen)
            {
                previousTimeScale = Time.timeScale;
                Time.timeScale = 0f;
                mapPanel.SetActive(true);
                IsMapOpen = true;
                mapPanel.transform.SetAsLastSibling();
                UpdatePlayerMapMarker();
            }
            else
            {
                mapPanel.SetActive(false);
                IsMapOpen = false;
                Time.timeScale = previousTimeScale;
            }
        }

        private static Text CreateText(Transform parent, string name, Vector2 anchorMin, Vector2 anchorMax,
            Vector2 position, Vector2 size, int fontSize, TextAnchor alignment)
        {
            GameObject go = new GameObject(name, typeof(RectTransform), typeof(Text));
            go.transform.SetParent(parent, false);
            RectTransform rect = go.GetComponent<RectTransform>();
            rect.anchorMin = anchorMin;
            rect.anchorMax = anchorMax;
            rect.pivot = new Vector2(anchorMin.x, anchorMax.y);
            rect.anchoredPosition = position;
            rect.sizeDelta = size;
            Text text = go.GetComponent<Text>();
            text.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            text.fontSize = fontSize;
            text.alignment = alignment;
            text.color = Color.white;
            text.horizontalOverflow = HorizontalWrapMode.Wrap;
            text.verticalOverflow = VerticalWrapMode.Overflow;
            text.raycastTarget = false;
            return text;
        }

        private static GameObject CreateImage(Transform parent, string name, Vector2 anchorMin, Vector2 anchorMax,
            Vector2 position, Vector2 size, Color color)
        {
            GameObject go = new GameObject(name, typeof(RectTransform), typeof(Image));
            go.transform.SetParent(parent, false);
            RectTransform rect = go.GetComponent<RectTransform>();
            rect.anchorMin = anchorMin;
            rect.anchorMax = anchorMax;
            rect.pivot = new Vector2(anchorMin.x, anchorMax.y);
            rect.anchoredPosition = position;
            rect.sizeDelta = size;
            go.GetComponent<Image>().color = color;
            return go;
        }

        private static Text CreateButton(Transform parent, string label, Vector2 anchor, Vector2 position, UnityEngine.Events.UnityAction action)
        {
            GameObject buttonObject = CreateImage(parent, label + " Button", anchor, anchor, position,
                new Vector2(112f, 112f), new Color(0.08f, 0.28f, 0.55f, 0.82f));
            Button button = buttonObject.AddComponent<Button>();
            button.onClick.AddListener(action);
            Text text = CreateText(buttonObject.transform, "Label", Vector2.zero, Vector2.one,
                Vector2.zero, Vector2.zero, 18, TextAnchor.MiddleCenter);
            text.rectTransform.anchorMin = Vector2.zero;
            text.rectTransform.anchorMax = Vector2.one;
            text.rectTransform.pivot = new Vector2(0.5f, 0.5f);
            text.rectTransform.offsetMin = Vector2.zero;
            text.rectTransform.offsetMax = Vector2.zero;
            text.text = label;
            text.fontStyle = FontStyle.Bold;
            text.color = Color.white;
            return text;
        }
    }

    public sealed class CameraLookArea : MonoBehaviour, IPointerDownHandler, IDragHandler
    {
        public void OnPointerDown(PointerEventData eventData) => MobileHUD.AddLookDelta(eventData.delta);
        public void OnDrag(PointerEventData eventData) => MobileHUD.AddLookDelta(eventData.delta);
    }

    public sealed class VirtualJoystick : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        private RectTransform background;
        private RectTransform handle;
        private float radius;

        public void Initialize(RectTransform baseRect, RectTransform handleRect)
        {
            background = baseRect;
            handle = handleRect;
            radius = Mathf.Min(background.sizeDelta.x, background.sizeDelta.y) * 0.36f;
        }

        public void OnPointerDown(PointerEventData eventData) => OnDrag(eventData);

        public void OnDrag(PointerEventData eventData)
        {
            if (background == null || handle == null) return;
            if (!RectTransformUtility.ScreenPointToLocalPointInRectangle(
                    background, eventData.position, eventData.pressEventCamera, out Vector2 localPoint))
                return;

            Vector2 value = Vector2.ClampMagnitude(localPoint / radius, 1f);
            handle.anchoredPosition = value * radius;
            MobileHUD.SetMoveInput(value);
        }

        public void OnPointerUp(PointerEventData eventData)
        {
            if (handle != null) handle.anchoredPosition = Vector2.zero;
            MobileHUD.SetMoveInput(Vector2.zero);
        }
    }
}
