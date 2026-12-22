using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(Collider), typeof(Renderer))]
    public sealed class PortalGate : MonoBehaviour
    {
        [SerializeField] private Color sealedColor = new Color(0.12f, 0.28f, 0.75f);
        [SerializeField] private Color openColor = new Color(0.12f, 0.9f, 0.62f);

        private Renderer portalRenderer;
        private MaterialPropertyBlock block;
        private bool lastOpenState;

        private void Awake()
        {
            portalRenderer = GetComponent<Renderer>();
            block = new MaterialPropertyBlock();
            RefreshVisual(true);
        }

        private void Update()
        {
            RefreshVisual(false);
        }

        private void RefreshVisual(bool force)
        {
            bool isOpen = QuestManager.Instance != null && QuestManager.Instance.IsFirstQuestComplete;
            if (!force && isOpen == lastOpenState) return;

            lastOpenState = isOpen;
            Color color = isOpen ? openColor : sealedColor;
            portalRenderer.GetPropertyBlock(block);
            block.SetColor("_BaseColor", color);
            block.SetColor("_Color", color);
            block.SetColor("_EmissionColor", color * (isOpen ? 2.5f : 0.8f));
            portalRenderer.SetPropertyBlock(block);
        }

        private void Reset()
        {
            Collider trigger = GetComponent<Collider>();
            trigger.isTrigger = true;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (other.GetComponentInParent<PlayerMotor>() == null) return;

            QuestManager quest = QuestManager.Instance;
            if (quest == null || !quest.IsFirstQuestComplete)
            {
                MobileHUD.SetStatus("PORTAL SELADO — conclua a missão de Eira primeiro.");
                return;
            }

            MobileHUD.SetStatus("PORTAL ATIVADO — a próxima região será construída no próximo capítulo.");
        }
    }
}
