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
        private static Vector2 lookDelta;
        private static bool jumpRequested;

        private static Text missionLabel;
        private static Text statusLabel;
        private static Text partyLabel;
        private Text statsLabel;
        private Text contextualActionLabel;
        private CombatSystem combat;
        private PartyManager party;
        private PlayerVitals vitals;
        private PlayerMotor motor;

        public void Initialize(CombatSystem combatSystem)
        {
            combat = combatSystem;
            party = combatSystem != null ? combatSystem.GetComponent<PartyManager>() : null;
            vitals = combatSystem != null ? combatSystem.GetComponent<PlayerVitals>() : null;
            motor = combatSystem != null ? combatSystem.GetComponent<PlayerMotor>() : null;
            SprintToggled = false;
            jumpRequested = false;
            lookDelta = Vector2.zero;
            Build();
            RefreshMission();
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

        private void Update()
        {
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

            statusLabel = CreateText(hudRoot, "Status", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f),
                new Vector2(0f, -24f), new Vector2(760f, 60f), 26, TextAnchor.MiddleCenter);
            statusLabel.text = "Explore o vale e prepare-se para lutar.";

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

            CreateButton(canvas.transform, "ATAQUE", new Vector2(1f, 0f), new Vector2(-315f, 220f), () => combat.Attack());
            CreateButton(canvas.transform, "ESQUIVA", new Vector2(1f, 0f), new Vector2(-190f, 220f), () => combat.Dodge());
            CreateButton(canvas.transform, "PODER", new Vector2(1f, 0f), new Vector2(-65f, 220f), () => combat.KiBlast());
            CreateButton(canvas.transform, "PULO / PLANAR", new Vector2(1f, 0f), new Vector2(-315f, 85f), RequestJump);
            CreateButton(canvas.transform, "CORRER", new Vector2(1f, 0f), new Vector2(-190f, 85f), () => SprintToggled = !SprintToggled);
            contextualActionLabel = CreateButton(canvas.transform, "TROCAR", new Vector2(1f, 0f), new Vector2(-65f, 85f), () =>
            {
                if (!QuestNpc.TryInteractNearby()) party?.SwitchNext();
            });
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
            text.font = Resources.GetBuiltinResource<Font>("Arial.ttf");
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
