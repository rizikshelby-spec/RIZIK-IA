using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace AnimeLegends
{
    public sealed class MobileHUD : MonoBehaviour
    {
        public static Vector2 MoveInput { get; private set; }
        private static Text missionLabel;
        private static Text statusLabel;
        private CombatSystem combat;
        private PlayerVitals vitals;
        private Text statsLabel;

        public void Initialize(CombatSystem combatSystem)
        {
            combat = combatSystem;
            vitals = combatSystem != null ? combatSystem.GetComponent<PlayerVitals>() : null;
            Build();
            RefreshMission();
        }

        public static void SetMoveInput(Vector2 value) => MoveInput = Vector2.ClampMagnitude(value, 1f);

        public static void SetStatus(string value)
        {
            if (statusLabel != null) statusLabel.text = value;
        }

        public static void RefreshMission()
        {
            if (missionLabel == null) return;
            string objective = GameProgress.Crystals >= 3
                ? "Objetivo: derrote os saqueadores"
                : $"Objetivo: colete cristais ({GameProgress.Crystals}/3)";
            missionLabel.text = "MISSÃO 1 — DESPERTAR\n" + objective +
                                $"\nInimigos derrotados: {GameProgress.EnemiesDefeated}";
        }

        private void Update()
        {
            if (statsLabel != null && vitals != null && combat != null)
                statsLabel.text = $"VIDA: {Mathf.CeilToInt(vitals.Health)}   KI: {Mathf.CeilToInt(combat.Energy)}";
        }

        private void Build()
        {
            if (FindFirstObjectByType<EventSystem>() == null)
            {
                GameObject eventObject = new GameObject("EventSystem", typeof(EventSystem), typeof(StandaloneInputModule));
            }

            GameObject canvasObject = new GameObject("HUD Canvas", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            Canvas canvas = canvasObject.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            CanvasScaler scaler = canvasObject.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080);
            scaler.matchWidthOrHeight = 0.5f;

            missionLabel = CreateText(canvas.transform, "Mission", new Vector2(0f, 1f), new Vector2(0f, 1f),
                new Vector2(24f, -24f), new Vector2(560f, 130f), 28, TextAnchor.UpperLeft);
            missionLabel.color = Color.white;

            statusLabel = CreateText(canvas.transform, "Status", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f),
                new Vector2(0f, -24f), new Vector2(620f, 60f), 26, TextAnchor.MiddleCenter);
            statusLabel.text = "Explore o vale e prepare-se para lutar.";

            statsLabel = CreateText(canvas.transform, "Stats", new Vector2(1f, 1f), new Vector2(1f, 1f),
                new Vector2(-24f, -24f), new Vector2(500f, 60f), 26, TextAnchor.UpperRight);
            statsLabel.text = "VIDA: 100   KI: 100";

            GameObject stickBase = CreateImage(canvas.transform, "Joystick Base", new Vector2(0f, 0f),
                new Vector2(0f, 0f), new Vector2(145f, 145f), new Vector2(220f, 220f),
                new Color(0.1f, 0.2f, 0.35f, 0.45f));
            GameObject stickHandle = CreateImage(stickBase.transform, "Joystick Handle", new Vector2(0.5f, 0.5f),
                new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(90f, 90f),
                new Color(0.35f, 0.8f, 1f, 0.75f));
            VirtualJoystick joystick = stickBase.AddComponent<VirtualJoystick>();
            joystick.Initialize(stickBase.GetComponent<RectTransform>(), stickHandle.GetComponent<RectTransform>());

            CreateButton(canvas.transform, "SOCO", new Vector2(1f, 0f), new Vector2(-260f, 190f), () => combat.Attack());
            CreateButton(canvas.transform, "ESQUIVA", new Vector2(1f, 0f), new Vector2(-135f, 85f), () => combat.Dodge());
            CreateButton(canvas.transform, "RAJADA KI", new Vector2(1f, 0f), new Vector2(-135f, 220f), () => combat.KiBlast());
            CreateButton(canvas.transform, "ENERGIA", new Vector2(1f, 0f), new Vector2(-260f, 85f), () => combat.ChargeEnergy());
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

        private static void CreateButton(Transform parent, string label, Vector2 anchor, Vector2 position, UnityEngine.Events.UnityAction action)
        {
            GameObject buttonObject = CreateImage(parent, label + " Button", anchor, anchor, position,
                new Vector2(112f, 112f), new Color(0.08f, 0.28f, 0.55f, 0.82f));
            Button button = buttonObject.AddComponent<Button>();
            button.onClick.AddListener(action);
            Text text = CreateText(buttonObject.transform, "Label", Vector2.zero, Vector2.one,
                Vector2.zero, Vector2.zero, 19, TextAnchor.MiddleCenter);
            text.rectTransform.pivot = new Vector2(0.5f, 0.5f);
            text.text = label;
            text.fontStyle = FontStyle.Bold;
            text.color = Color.white;
        }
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
