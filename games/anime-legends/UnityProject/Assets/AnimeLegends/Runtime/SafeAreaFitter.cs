using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(RectTransform))]
    public sealed class SafeAreaFitter : MonoBehaviour
    {
        private RectTransform target;
        private Rect lastSafeArea;
        private int lastWidth;
        private int lastHeight;

        private void Awake()
        {
            target = GetComponent<RectTransform>();
            ApplySafeArea();
        }

        private void Update()
        {
            if (Screen.width == lastWidth && Screen.height == lastHeight &&
                Screen.safeArea == lastSafeArea) return;

            ApplySafeArea();
        }

        private void ApplySafeArea()
        {
            if (target == null) target = GetComponent<RectTransform>();
            Rect safe = Screen.safeArea;

            lastSafeArea = safe;
            lastWidth = Screen.width;
            lastHeight = Screen.height;

            Vector2 min = safe.position;
            Vector2 max = safe.position + safe.size;
            min.x /= Mathf.Max(1, Screen.width);
            min.y /= Mathf.Max(1, Screen.height);
            max.x /= Mathf.Max(1, Screen.width);
            max.y /= Mathf.Max(1, Screen.height);

            target.anchorMin = min;
            target.anchorMax = max;
            target.offsetMin = Vector2.zero;
            target.offsetMax = Vector2.zero;
        }
    }
}
