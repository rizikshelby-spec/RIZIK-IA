using UnityEngine;

namespace AnimeLegends
{
    public sealed class QuestNpc : MonoBehaviour
    {
        [SerializeField] private float interactionDistance = 3.6f;
        private Transform player;
        private QuestManager questManager;
        private bool wasNearby;

        public static QuestNpc NearbyNpc { get; private set; }

        public void Initialize(Transform playerTransform, QuestManager manager)
        {
            player = playerTransform;
            questManager = manager;
            wasNearby = false;
        }

        private void Update()
        {
            if (player == null || questManager == null) return;

            Vector3 difference = player.position - transform.position;
            difference.y = 0f;
            bool nearby = difference.sqrMagnitude <= interactionDistance * interactionDistance;

            if (nearby)
                NearbyNpc = this;
            else if (NearbyNpc == this)
                NearbyNpc = null;

            if (nearby && !wasNearby)
                MobileHUD.SetStatus("EIRA — toque em AÇÃO para conversar.");
            wasNearby = nearby;

            if (nearby && Input.GetKeyDown(KeyCode.F))
                Interact();
        }

        public void Interact()
        {
            if (player == null || questManager == null) return;

            Vector3 direction = player.position - transform.position;
            direction.y = 0f;
            if (direction.sqrMagnitude > 0.01f)
                transform.rotation = Quaternion.LookRotation(direction.normalized, Vector3.up);

            questManager.InteractWithGuide();
        }

        public static bool TryInteractNearby()
        {
            if (NearbyNpc == null) return false;
            NearbyNpc.Interact();
            return true;
        }

        private void OnDestroy()
        {
            if (NearbyNpc == this) NearbyNpc = null;
        }
    }
}
